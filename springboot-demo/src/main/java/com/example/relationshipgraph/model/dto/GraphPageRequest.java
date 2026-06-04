package com.example.relationshipgraph.model.dto;

import lombok.Builder;
import lombok.Data;

import java.util.Set;

@Data
@Builder
public class GraphPageRequest {
    private String rootCustomer;
    private int maxDegree;
    private String focalCustomer;
    private int degree1Page;
    private int degree1PageSize;
    private int degree2PageSize;
    private Set<String> relationshipTypes;
    private Set<String> pinnedNodes;
}
