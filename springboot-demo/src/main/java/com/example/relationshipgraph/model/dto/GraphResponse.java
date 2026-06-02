package com.example.relationshipgraph.model.dto;

import lombok.Builder;
import lombok.Data;

import java.util.List;

@Data
@Builder
public class GraphResponse {
    private String version;
    private String generatedAt;
    private String rootCustomer;
    private List<NodeDTO> nodes;
    private List<LinkDTO> links;
    private MetaDTO meta;
}
