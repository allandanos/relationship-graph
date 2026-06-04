package com.example.relationshipgraph.service;

import com.example.relationshipgraph.model.dto.BfsResult;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Slf4j
@Service
@RequiredArgsConstructor
public class BfsService {

    private final JdbcTemplate jdbcTemplate;

    private static final String BFS_SQL =
            "WITH edges AS ("
                    + "SELECT CUSTOMER_NUMBER AS from_id, RELATED_PARTY_NUMBER AS to_id FROM MB_RELATED_PARTIES "
                    + "UNION ALL "
                    + "SELECT RELATED_PARTY_NUMBER AS from_id, CUSTOMER_NUMBER AS to_id FROM MB_RELATED_PARTIES"
                    + "), "
                    + "bfs (node_id, degree, parent_id) AS ("
                    + "SELECT ? AS node_id, 0 AS degree, CAST(NULL AS VARCHAR2(50)) AS parent_id FROM DUAL "
                    + "UNION ALL "
                    + "SELECT e.to_id, b.degree + 1, b.node_id "
                    + "FROM bfs b "
                    + "JOIN edges e ON e.from_id = b.node_id "
                    + "WHERE b.degree < ? "
                    + ") "
                    + "CYCLE node_id SET is_cycle TO 'Y' DEFAULT 'N' "
                    + "SELECT node_id, degree, parent_id FROM ("
                    + "SELECT node_id, degree, parent_id, "
                    + "ROW_NUMBER() OVER (PARTITION BY node_id ORDER BY degree, parent_id) AS rn "
                    + "FROM bfs WHERE is_cycle = 'N'"
                    + ") WHERE rn = 1";

    @Cacheable(value = "graphBfs", key = "{#rootCustomer, #maxDegree}")
    @Transactional(readOnly = true)
    public BfsResult computeBfs(String rootCustomer, int maxDegree) {
        log.debug("Computing BFS via recursive CTE for root={}, maxDegree={}", rootCustomer, maxDegree);
        long start = System.currentTimeMillis();

        Map<String, Integer> nodeDegrees = new LinkedHashMap<>();
        Map<String, List<String>> childrenOf = new LinkedHashMap<>();
        Map<String, String> parentOf = new LinkedHashMap<>();
        Set<String> allVisited = new LinkedHashSet<>();

        nodeDegrees.put(rootCustomer, 0);
        allVisited.add(rootCustomer);

        jdbcTemplate.query(BFS_SQL,
                ps -> {
                    ps.setString(1, rootCustomer);
                    ps.setInt(2, maxDegree);
                },
                rs -> {
                    String nodeId = rs.getString("node_id");
                    int degree = rs.getInt("degree");
                    String parentId = rs.getString("parent_id");

                    if (!allVisited.add(nodeId)) {
                        return;
                    }

                    nodeDegrees.put(nodeId, degree);

                    if (parentId != null) {
                        parentOf.put(nodeId, parentId);
                        childrenOf.computeIfAbsent(parentId, k -> new ArrayList<>()).add(nodeId);
                    }
                });

        long elapsed = System.currentTimeMillis() - start;
        log.debug("BFS CTE complete: {} nodes discovered in {}ms", allVisited.size(), elapsed);

        return BfsResult.builder()
                .nodeDegrees(nodeDegrees)
                .childrenOf(childrenOf)
                .parentOf(parentOf)
                .allVisited(allVisited)
                .build();
    }
}
