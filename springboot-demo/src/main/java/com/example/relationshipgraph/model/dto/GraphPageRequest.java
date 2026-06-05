package com.example.relationshipgraph.model.dto;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class GraphPageRequest {
    private String rootCustomer;
    private int maxDegree;
}
