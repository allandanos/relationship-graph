package com.example.relationshipgraph.model.dto;

import lombok.Builder;
import lombok.Data;

import java.util.Map;

@Data
@Builder
public class MetaDTO {
    private int totalNodes;
    private int totalLinks;
    private int maxDepth;
    private Map<String, Integer> degreeDistribution;
    private int totalReachable;
}
