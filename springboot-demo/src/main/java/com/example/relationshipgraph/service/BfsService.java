package com.example.relationshipgraph.service;

import com.example.relationshipgraph.model.dto.BfsResult;
import com.example.relationshipgraph.model.enums.CounterPartyType;
import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;

@Slf4j
@Service
public class BfsService {

    private static final int ORACLE_IN_LIMIT = 999;

    private final NamedParameterJdbcTemplate namedTemplate;
    private final String schemaPrefix;

    private final Cache<String, BfsResult> bfsCache;

    public BfsService(org.springframework.jdbc.core.JdbcTemplate jdbcTemplate,
                      @org.springframework.beans.factory.annotation.Value("${graph.schema:}") String schema) {
        this.namedTemplate = new NamedParameterJdbcTemplate(jdbcTemplate);
        this.schemaPrefix = schema == null || schema.trim().isEmpty() ? "" : schema + ".";
        this.bfsCache = Caffeine.newBuilder()
                .maximumSize(500)
                .expireAfterWrite(10, TimeUnit.MINUTES)
                .build();
    }

    @Transactional(readOnly = true)
    public BfsResult computeBfs(String rootCustomer, int maxDegree, Set<CounterPartyType> allowedTypes, boolean includeJointHolders) {
        String cacheKey = buildCacheKey(rootCustomer, maxDegree, allowedTypes, includeJointHolders);
        return bfsCache.get(cacheKey, k -> runDbBfs(rootCustomer, maxDegree, allowedTypes, includeJointHolders));
    }

    public void clearCache() {
        bfsCache.invalidateAll();
        log.info("BFS cache invalidated");
    }

    private String buildCacheKey(String root, int maxDegree, Set<CounterPartyType> types, boolean includeJointHolders) {
        String typeSuffix = (types == null || types.isEmpty()) ? "ALL"
                : types.stream().map(Enum::name).sorted().collect(Collectors.joining(","));
        return root + "|" + maxDegree + "|" + typeSuffix + "|JH=" + includeJointHolders;
    }

    private BfsResult runDbBfs(String root, int maxDegree, Set<CounterPartyType> allowedTypes, boolean includeJointHolders) {
        log.debug("Running DB-backed BFS: root={}, maxDegree={}, types={}, jointHolders={}", root, maxDegree, allowedTypes, includeJointHolders);
        long start = System.currentTimeMillis();

        Map<String, Integer> nodeDegrees = new LinkedHashMap<>();
        Map<String, List<String>> childrenOf = new LinkedHashMap<>();
        Map<String, String> parentOf = new LinkedHashMap<>();
        Set<String> allVisited = new LinkedHashSet<>();

        Set<String> currentLevel = new LinkedHashSet<>();
        currentLevel.add(root);
        nodeDegrees.put(root, 0);
        allVisited.add(root);

        for (int degree = 0; degree < maxDegree && !currentLevel.isEmpty(); degree++) {
            Map<String, List<String>> neighbors = fetchNeighbors(currentLevel, allowedTypes, includeJointHolders);
            Set<String> nextLevel = new LinkedHashSet<>();

            for (String node : currentLevel) {
                List<String> nodeNeighbors = neighbors.getOrDefault(node, Collections.emptyList());
                for (String neighbor : nodeNeighbors) {
                    if (allVisited.add(neighbor)) {
                        nextLevel.add(neighbor);
                        nodeDegrees.put(neighbor, degree + 1);
                        parentOf.put(neighbor, node);
                        childrenOf.computeIfAbsent(node, k -> new ArrayList<>()).add(neighbor);
                    }
                }
            }

            currentLevel = nextLevel;
        }

        long elapsed = System.currentTimeMillis() - start;
        log.debug("DB-backed BFS complete: {} nodes discovered in {}ms", allVisited.size(), elapsed);

        // Count neighbors for boundary nodes (last BFS level)
        Map<String, Integer> boundaryNeighborCounts = Collections.emptyMap();
        if (!currentLevel.isEmpty()) {
            boundaryNeighborCounts = countNeighbors(currentLevel, allowedTypes, includeJointHolders);
        }

        return BfsResult.builder()
                .nodeDegrees(nodeDegrees)
                .childrenOf(childrenOf)
                .parentOf(parentOf)
                .allVisited(allVisited)
                .boundaryNeighborCounts(boundaryNeighborCounts)
                .build();
    }

    private Map<String, Integer> countNeighbors(Set<String> nodeIds, Set<CounterPartyType> allowedTypes, boolean includeJointHolders) {
        Map<String, Integer> counts = new HashMap<>();
        List<String> idList = new ArrayList<>(nodeIds);

        for (int i = 0; i < idList.size(); i += ORACLE_IN_LIMIT) {
            List<String> batch = idList.subList(i, Math.min(i + ORACLE_IN_LIMIT, idList.size()));
            countDirectRelationships(batch, allowedTypes, counts);
        }

        if (includeJointHolders) {
            for (int i = 0; i < idList.size(); i += ORACLE_IN_LIMIT) {
                List<String> batch = idList.subList(i, Math.min(i + ORACLE_IN_LIMIT, idList.size()));
                countJointHolders(batch, counts);
            }
        }

        return counts;
    }

    private void countDirectRelationships(List<String> batch, Set<CounterPartyType> allowedTypes,
                                           Map<String, Integer> counts) {
        if (allowedTypes != null && allowedTypes.isEmpty()) {
            return;
        }

        MapSqlParameterSource params = new MapSqlParameterSource("ids", batch);
        String typeFilter = "";
        if (allowedTypes != null && !allowedTypes.isEmpty()) {
            params.addValue("types", allowedTypes.stream().map(Enum::name).collect(Collectors.toList()));
            typeFilter = " AND RELATED_PARTY_TYPE IN (:types)";
        }

        // Forward count: customerNumber -> neighbors
        String forwardSql = "SELECT CUSTOMER_NUMBER, COUNT(*) FROM " + schemaPrefix
                + "MB_RELATED_PARTIES WHERE (STATUS IS NULL OR STATUS = 'ACTIVE') AND CUSTOMER_NUMBER IN (:ids)" + typeFilter
                + " GROUP BY CUSTOMER_NUMBER";
        namedTemplate.query(forwardSql, params, rs -> {
            counts.merge(rs.getString(1), rs.getInt(2), Integer::sum);
        });

        // Reverse count: relatedPartyNumber -> neighbors
        String reverseSql = "SELECT RELATED_PARTY_NUMBER, COUNT(*) FROM " + schemaPrefix
                + "MB_RELATED_PARTIES WHERE (STATUS IS NULL OR STATUS = 'ACTIVE') AND RELATED_PARTY_NUMBER IN (:ids)" + typeFilter
                + " GROUP BY RELATED_PARTY_NUMBER";
        namedTemplate.query(reverseSql, params, rs -> {
            counts.merge(rs.getString(1), rs.getInt(2), Integer::sum);
        });
    }

    private void countJointHolders(List<String> batch, Map<String, Integer> counts) {
        MapSqlParameterSource params = new MapSqlParameterSource("ids", batch);

        String sql = "SELECT car1.CUSTOMER_NUMBER, COUNT(DISTINCT car2.CUSTOMER_NUMBER) FROM "
                + schemaPrefix + "MB_CUSTOMER_ACCOUNT_RELATIONSHIP car1 JOIN "
                + schemaPrefix + "MB_CUSTOMER_ACCOUNT_RELATIONSHIP car2"
                + " ON car1.ACCOUNT_NUMBER = car2.ACCOUNT_NUMBER"
                + " JOIN " + schemaPrefix + "MB_ACCOUNT_MASTER am"
                + " ON am.ACCOUNT_NUMBER = car1.ACCOUNT_NUMBER"
                + " WHERE car1.CUSTOMER_NUMBER IN (:ids)"
                + " AND car1.JOIN_HOLDER_TYPE IS NOT NULL AND (car1.STATUS IS NULL OR car1.STATUS = 'ACTIVE')"
                + " AND car2.JOIN_HOLDER_TYPE IS NOT NULL AND (car2.STATUS IS NULL OR car2.STATUS = 'ACTIVE')"
                + " AND car2.CUSTOMER_NUMBER <> car1.CUSTOMER_NUMBER"
                + " AND am.ACCOUNT_STATUS NOT IN ('ACCSTATCLOSED', 'ACCTSTATCLOSED')"
                + " GROUP BY car1.CUSTOMER_NUMBER";

        namedTemplate.query(sql, params, rs -> {
            counts.merge(rs.getString(1), rs.getInt(2), Integer::sum);
        });
    }

    private Map<String, List<String>> fetchNeighbors(Set<String> nodeIds, Set<CounterPartyType> allowedTypes, boolean includeJointHolders) {
        Map<String, List<String>> adjacency = new HashMap<>();
        List<String> idList = new ArrayList<>(nodeIds);

        for (int i = 0; i < idList.size(); i += ORACLE_IN_LIMIT) {
            List<String> batch = idList.subList(i, Math.min(i + ORACLE_IN_LIMIT, idList.size()));
            fetchDirectRelationships(batch, allowedTypes, adjacency);
        }

        if (includeJointHolders) {
            fetchJointHolders(idList, adjacency);
        }

        return adjacency;
    }

    private void fetchDirectRelationships(List<String> batch, Set<CounterPartyType> allowedTypes,
                                           Map<String, List<String>> adjacency) {
        if (allowedTypes != null && allowedTypes.isEmpty()) {
            return;
        }

        MapSqlParameterSource params = new MapSqlParameterSource("ids", batch);
        String typeFilter = "";
        if (allowedTypes != null && !allowedTypes.isEmpty()) {
            params.addValue("types", allowedTypes.stream().map(Enum::name).collect(Collectors.toList()));
            typeFilter = " AND RELATED_PARTY_TYPE IN (:types)";
        }

        // Forward: customerNumber → relatedPartyNumber
        String forwardSql = "SELECT CUSTOMER_NUMBER, RELATED_PARTY_NUMBER FROM " + schemaPrefix
                + "MB_RELATED_PARTIES WHERE (STATUS IS NULL OR STATUS = 'ACTIVE') AND CUSTOMER_NUMBER IN (:ids)" + typeFilter;
        log.debug("Forward SQL for batch {}: {}", batch, forwardSql);
        namedTemplate.query(forwardSql, params, rs -> {
            adjacency.computeIfAbsent(rs.getString(1), k -> new ArrayList<>()).add(rs.getString(2));
        });

        // Reverse: relatedPartyNumber → customerNumber
        String reverseSql = "SELECT RELATED_PARTY_NUMBER, CUSTOMER_NUMBER FROM " + schemaPrefix
                + "MB_RELATED_PARTIES WHERE (STATUS IS NULL OR STATUS = 'ACTIVE') AND RELATED_PARTY_NUMBER IN (:ids)" + typeFilter;
        log.debug("Reverse SQL for batch {}: {}", batch, reverseSql);
        namedTemplate.query(reverseSql, params, rs -> {
            adjacency.computeIfAbsent(rs.getString(1), k -> new ArrayList<>()).add(rs.getString(2));
        });

        log.debug("Adjacency after direct queries for {}: {} entries", batch, adjacency.size());
    }

    private void fetchJointHolders(List<String> idList, Map<String, List<String>> adjacency) {
        for (int i = 0; i < idList.size(); i += ORACLE_IN_LIMIT) {
            List<String> batch = idList.subList(i, Math.min(i + ORACLE_IN_LIMIT, idList.size()));
            MapSqlParameterSource params = new MapSqlParameterSource("ids", batch);

            String sql = "SELECT car1.CUSTOMER_NUMBER, car2.CUSTOMER_NUMBER FROM "
                    + schemaPrefix + "MB_CUSTOMER_ACCOUNT_RELATIONSHIP car1 JOIN "
                    + schemaPrefix + "MB_CUSTOMER_ACCOUNT_RELATIONSHIP car2"
                    + " ON car1.ACCOUNT_NUMBER = car2.ACCOUNT_NUMBER"
                    + " JOIN " + schemaPrefix + "MB_ACCOUNT_MASTER am"
                    + " ON am.ACCOUNT_NUMBER = car1.ACCOUNT_NUMBER"
                    + " WHERE car1.CUSTOMER_NUMBER IN (:ids)"
                    + " AND car1.JOIN_HOLDER_TYPE IS NOT NULL AND (car1.STATUS IS NULL OR car1.STATUS = 'ACTIVE')"
                    + " AND car2.JOIN_HOLDER_TYPE IS NOT NULL AND (car2.STATUS IS NULL OR car2.STATUS = 'ACTIVE')"
                    + " AND car2.CUSTOMER_NUMBER <> car1.CUSTOMER_NUMBER"
                    + " AND am.ACCOUNT_STATUS NOT IN ('ACCSTATCLOSED', 'ACCTSTATCLOSED')";

            namedTemplate.query(sql, params, rs -> {
                adjacency.computeIfAbsent(rs.getString(1), k -> new ArrayList<>()).add(rs.getString(2));
            });
        }
    }
}
