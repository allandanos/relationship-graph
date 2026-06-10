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
    private final String schemaPrefix;

    private final Cache<String, AdjacencyGraph> graphCache;
    private final Cache<String, BfsResult> bfsCache;

    public BfsService(JdbcTemplate jdbcTemplate,
                      @org.springframework.beans.factory.annotation.Value("${graph.schema:}") String schema) {
        this.jdbcTemplate = jdbcTemplate;
        this.schemaPrefix = schema == null || schema.trim().isEmpty() ? "" : schema + ".";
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

    public List<String> getNeighborIds(String nodeId) {
        AdjacencyGraph graph = getGraph();
        List<String> neighbors = graph.getNeighbors(nodeId);
        return neighbors != null ? neighbors : Collections.emptyList();
    }

    private AdjacencyGraph getGraph() {
        return graphCache.get("global", k -> loadGraph());
    }

    private AdjacencyGraph loadGraph() {
        log.debug("Loading full adjacency graph from MB_RELATED_PARTIES + MB_CUSTOMER_ACCOUNT_RELATIONSHIP");
        long start = System.currentTimeMillis();

        Map<String, List<String>> adjacency = new HashMap<>();

        // Direct relationships (active only)
        jdbcTemplate.query(
                "SELECT CUSTOMER_NUMBER, RELATED_PARTY_NUMBER FROM " + schemaPrefix + "MB_RELATED_PARTIES WHERE STATUS = 'ACTIVE'",
                rs -> {
                    String from = rs.getString(1);
                    String to = rs.getString(2);
                    adjacency.computeIfAbsent(from, key -> new ArrayList<>()).add(to);
                    adjacency.computeIfAbsent(to, key -> new ArrayList<>()).add(from);
                });

        // Joint holder relationships: scan once, group by account in Java (avoids O(N^2) self-join)
        Map<String, List<String>> accounts = new HashMap<>();
        jdbcTemplate.query(
                "SELECT ACCOUNT_NUMBER, CUSTOMER_NUMBER FROM " + schemaPrefix + "MB_CUSTOMER_ACCOUNT_RELATIONSHIP WHERE JOIN_HOLDER_TYPE IS NOT NULL AND STATUS = 'ACTIVE'",
                rs -> {
                    accounts.computeIfAbsent(rs.getString(1), k -> new ArrayList<>()).add(rs.getString(2));
                });

        int jointEdges = 0;
        for (List<String> customers : accounts.values()) {
            for (int i = 0; i < customers.size(); i++) {
                for (int j = i + 1; j < customers.size(); j++) {
                    String a = customers.get(i);
                    String b = customers.get(j);
                    adjacency.computeIfAbsent(a, key -> new ArrayList<>()).add(b);
                    adjacency.computeIfAbsent(b, key -> new ArrayList<>()).add(a);
                    jointEdges++;
                }
            }
        }

        long elapsed = System.currentTimeMillis() - start;
        log.info("Adjacency graph loaded: {} nodes, {} joint edges in {}ms", adjacency.size(), jointEdges, elapsed);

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
