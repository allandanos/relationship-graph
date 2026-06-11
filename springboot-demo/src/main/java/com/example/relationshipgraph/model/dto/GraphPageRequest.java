package com.example.relationshipgraph.model.dto;

import lombok.Builder;
import lombok.Data;

import java.util.Set;

@Data
@Builder
public class GraphPageRequest {
    private String rootCustomer;
    private int maxDegree;
    private Set<String> linkTypes;
}
