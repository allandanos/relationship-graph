package com.example.relationshipgraph.model.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Builder;
import lombok.Data;

import java.util.List;

@Data
@Builder
public class RelationshipTypesResponse {
    private List<CategoryDTO> categories;

    @Data
    @Builder
    public static class CategoryDTO {
        private String id;
        private String label;
        private List<TypeDTO> types;
    }

    @Data
    @Builder
    public static class TypeDTO {
        private String id;
        private String label;
        private ColorDTO colors;
        private TooltipDTO tooltip;
    }

    @Data
    @Builder
    public static class ColorDTO {
        private String light;
        private String dark;
    }

    @Data
    @Builder
    public static class TooltipDTO {
        @JsonProperty("default")
        private String defaultValue;
        private String commercialToRetail;
        private String retailToCommercial;
    }
}
