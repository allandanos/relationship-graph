package com.example.relationshipgraph.model.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.Builder;
import lombok.Data;

import java.util.Map;

@Data
@Builder
@JsonInclude(JsonInclude.Include.NON_NULL)
public class LinkDTO {
    private String source;
    private String target;
    private String type;
    private Double strength;
    private String since;
    private Map<String, String> metadata;
}
