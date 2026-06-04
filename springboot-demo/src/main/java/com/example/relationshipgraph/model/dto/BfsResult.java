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
    @Builder.Default
    private int degree1Total = 0;
    @Builder.Default
    private int degree1TotalPages = 0;
}
