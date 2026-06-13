package com.example.relationshipgraph.model.dto;

import lombok.Builder;
import lombok.Data;

import java.util.List;
import java.util.Map;
import java.util.Set;

@Data
@Builder
public class BfsResult {
    private Map<String, Integer> nodeDegrees;
    private Map<String, List<String>> childrenOf;
    private Map<String, String> parentOf;
    private Set<String> allVisited;
    private Map<String, Integer> boundaryNeighborCounts;
}
