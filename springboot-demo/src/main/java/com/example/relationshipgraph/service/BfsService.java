package com.example.relationshipgraph.service;

import com.example.relationshipgraph.model.dto.BfsResult;
import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.concurrent.TimeUnit;

@Slf4j
@Service
public class BfsService {

    private final JdbcTemplate jdbcTemplate;

    private final Cache<String, AdjacencyGraph> graphCache;
    private final Cache<String, BfsResult> bfsCache;

    public BfsService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
        this.graphCache = Caffeine.newBuilder()
                .maximumSize(1)
                .expireAfterWrite(10, TimeUnit.MINUTES)
                .build();
        this.bfsCache = Caffeine.newBuilder()
                .maximumSize(500)
                .expireAfterWrite(10, TimeUnit.MINUTES)
                .build();
    }

    @Transactional(readOnly = true)
    public BfsResult computeBfs(String rootCustomer, int maxDegree) {
        String cacheKey = rootCustomer + "|" + maxDegree;
        return bfsCache.get(cacheKey, k -> {
            AdjacencyGraph graph = getGraph();
            return runBfs(graph, rootCustomer, maxDegree);
        });
    }

    public void warmup() {
        long start = System.currentTimeMillis();
        AdjacencyGraph graph = getGraph();
        long elapsed = System.currentTimeMillis() - start;
        log.info("Graph warmup complete: {} nodes in {}ms", graph.size(), elapsed);
    }

    public void refresh() {
        graphCache.invalidateAll();
        bfsCache.invalidateAll();
        log.info("Graph cache invalidated, will reload on next request");
    }

    private static final int MAX_VISIBLE_NODES = 200;

    /**
     * Bounded BFS that only discovers nodes that will be visible, using per-level caps.
     * Replaces full focal BFS + computeVisibleSet for O(visible_nodes) instead of O(all_neighbors).
     */
    public BfsResult computeBoundedBfs(String focalId, int maxDegree,
                                        int degree1Page, int degree1PageSize,
                                        int degree2PageSize, Set<String> pinnedNodes) {
        AdjacencyGraph graph = getGraph();
        long start = System.currentTimeMillis();

        Map<String, Integer> nodeDegrees = new LinkedHashMap<>();
        Map<String, List<String>> childrenOf = new LinkedHashMap<>();
        Map<String, String> parentOf = new LinkedHashMap<>();
        Set<String> allVisited = new LinkedHashSet<>();

        // Pinned nodes: always visible, no degree assigned yet
        if (pinnedNodes != null) {
            for (String id : pinnedNodes) {
                allVisited.add(id);
            }
        }

        // Focal node
        nodeDegrees.put(focalId, 0);
        allVisited.add(focalId);

        // Level 1: paginated neighbors of focal
        int degree1Total = 0;
        int degree1TotalPages = 1;
        List<String> allNeighbors = graph.getNeighbors(focalId);
        if (allNeighbors != null && maxDegree >= 1) {
            // Count unique unvisited neighbors for pagination metadata
            for (String neighbor : allNeighbors) {
                if (!allVisited.contains(neighbor)) {
                    degree1Total++;
                }
            }
            degree1TotalPages = Math.max(1, (int) Math.ceil((double) degree1Total / degree1PageSize));
            int clampedPage = Math.max(0, Math.min(degree1Page, degree1TotalPages - 1));
            int startIdx = clampedPage * degree1PageSize;
            int endIdx = Math.min(startIdx + degree1PageSize, allNeighbors.size());

            int added = 0;
            for (int i = 0; i < allNeighbors.size() && added < endIdx - startIdx; i++) {
                String neighbor = allNeighbors.get(i);
                if (allVisited.add(neighbor)) {
                    nodeDegrees.put(neighbor, 1);
                    parentOf.put(neighbor, focalId);
                    childrenOf.computeIfAbsent(focalId, k -> new ArrayList<>()).add(neighbor);
                    added++;
                }
            }
        }

        // Level 2+: per visible parent, keep first degree2PageSize unvisited neighbors
        int budgetRemaining = MAX_VISIBLE_NODES - allVisited.size();
        for (int d = 2; d <= maxDegree && budgetRemaining > 0; d++) {
            final int prevDegree = d - 1;
            List<String> parents = new ArrayList<>();
            for (Map.Entry<String, Integer> entry : nodeDegrees.entrySet()) {
                if (entry.getValue() == prevDegree) {
                    parents.add(entry.getKey());
                }
            }

            for (String parentId : parents) {
                if (budgetRemaining <= 0) break;
                List<String> neighbors = graph.getNeighbors(parentId);
                if (neighbors == null) continue;

                int kept = 0;
                for (String neighbor : neighbors) {
                    if (kept >= degree2PageSize || budgetRemaining <= 0) break;
                    if (allVisited.add(neighbor)) {
                        nodeDegrees.put(neighbor, d);
                        parentOf.put(neighbor, parentId);
                        childrenOf.computeIfAbsent(parentId, k -> new ArrayList<>()).add(neighbor);
                        kept++;
                        budgetRemaining--;
                    }
                }
            }
        }

        long elapsed = System.currentTimeMillis() - start;
        log.debug("Bounded BFS: focal={}, {} visible nodes (d1Total={}) in {}ms",
                focalId, allVisited.size(), degree1Total, elapsed);

        return BfsResult.builder()
                .nodeDegrees(nodeDegrees)
                .childrenOf(childrenOf)
                .parentOf(parentOf)
                .allVisited(allVisited)
                .degree1Total(degree1Total)
                .degree1TotalPages(degree1TotalPages)
                .build();
    }

    private AdjacencyGraph getGraph() {
        return graphCache.get("global", k -> loadGraph());
    }

    private AdjacencyGraph loadGraph() {
        log.debug("Loading full adjacency graph from MB_RELATED_PARTIES");
        long start = System.currentTimeMillis();

        Map<String, List<String>> adjacency = new HashMap<>();

        jdbcTemplate.query(
                "SELECT CUSTOMER_NUMBER, RELATED_PARTY_NUMBER FROM MB_RELATED_PARTIES",
                rs -> {
                    String from = rs.getString(1);
                    String to = rs.getString(2);
                    adjacency.computeIfAbsent(from, key -> new ArrayList<>()).add(to);
                    adjacency.computeIfAbsent(to, key -> new ArrayList<>()).add(from);
                });

        long elapsed = System.currentTimeMillis() - start;
        log.info("Adjacency graph loaded: {} nodes in {}ms", adjacency.size(), elapsed);

        return new AdjacencyGraph(adjacency);
    }

    private BfsResult runBfs(AdjacencyGraph graph, String root, int maxDegree) {
        log.debug("Running in-memory BFS: root={}, maxDegree={}", root, maxDegree);
        long start = System.currentTimeMillis();

        Map<String, Integer> nodeDegrees = new LinkedHashMap<>();
        Map<String, List<String>> childrenOf = new LinkedHashMap<>();
        Map<String, String> parentOf = new LinkedHashMap<>();
        Set<String> allVisited = new LinkedHashSet<>();

        Deque<String> queue = new ArrayDeque<>();
        queue.add(root);
        nodeDegrees.put(root, 0);
        allVisited.add(root);

        while (!queue.isEmpty()) {
            String current = queue.poll();
            int currentDegree = nodeDegrees.get(current);
            if (currentDegree >= maxDegree) {
                continue;
            }

            List<String> neighbors = graph.getNeighbors(current);
            if (neighbors == null) {
                continue;
            }

            for (String neighbor : neighbors) {
                if (allVisited.add(neighbor)) {
                    int newDegree = currentDegree + 1;
                    nodeDegrees.put(neighbor, newDegree);
                    parentOf.put(neighbor, current);
                    childrenOf.computeIfAbsent(current, k -> new ArrayList<>()).add(neighbor);
                    queue.add(neighbor);
                }
            }
        }

        long elapsed = System.currentTimeMillis() - start;
        log.debug("BFS complete: {} nodes discovered in {}ms", allVisited.size(), elapsed);

        return BfsResult.builder()
                .nodeDegrees(nodeDegrees)
                .childrenOf(childrenOf)
                .parentOf(parentOf)
                .allVisited(allVisited)
                .build();
    }

    private static class AdjacencyGraph {
        private final Map<String, List<String>> adjacency;

        AdjacencyGraph(Map<String, List<String>> adjacency) {
            this.adjacency = adjacency;
        }

        List<String> getNeighbors(String nodeId) {
            return adjacency.get(nodeId);
        }

        int size() {
            return adjacency.size();
        }
    }
}
