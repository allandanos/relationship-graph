package com.example.relationshipgraph.model.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.Builder;
import lombok.Data;

import java.util.List;
import java.util.Map;

@Data
@Builder
@JsonInclude(JsonInclude.Include.NON_NULL)
public class NodeDTO {
    private String id;
    private String name;
    private String email;
    private String avatar;
    private String type;
    private List<String> tags;
    private Map<String, String> metadata;
    private Integer degree;
    private Integer neighborCount;
}
