package com.example.relationshipgraph.service;

import com.example.relationshipgraph.model.dto.RelationshipTypesResponse;
import com.example.relationshipgraph.model.dto.RelationshipTypesResponse.*;
import org.springframework.stereotype.Service;

import java.util.Arrays;
import java.util.List;

@Service
public class RelationshipTypeService {

    public RelationshipTypesResponse getRelationshipTypes() {
        return RelationshipTypesResponse.builder()
                .types(allTypes())
                .build();
    }

    private List<TypeDTO> allTypes() {
        return Arrays.asList(
                TypeDTO.builder()
                        .id("CPT_BENOWNER")
                        .label("Beneficial Owner")
                        .colors(ColorDTO.builder().light("#7c3aed").dark("#a78bfa").build())
                        .tooltip(TooltipDTO.builder()
                                .defaultValue("{label} of {neighbor}")
                                .commercialToRetail("{neighbor} is {label}")
                                .build())
                        .build(),
                TypeDTO.builder()
                        .id("CPT_AUTHREP")
                        .label("Authorized Representative")
                        .colors(ColorDTO.builder().light("#2563eb").dark("#60a5fa").build())
                        .tooltip(TooltipDTO.builder()
                                .defaultValue("{label} of {neighbor}")
                                .commercialToRetail("{neighbor} is {label}")
                                .build())
                        .build(),
                TypeDTO.builder()
                        .id("CPT_AUTHSIG")
                        .label("Authorized Signatory")
                        .colors(ColorDTO.builder().light("#ea580c").dark("#fb923c").build())
                        .tooltip(TooltipDTO.builder()
                                .defaultValue("{label} of {neighbor}")
                                .commercialToRetail("{neighbor} is {label}")
                                .build())
                        .build(),
                TypeDTO.builder()
                        .id("CPT_PERSREL")
                        .label("Personal Relationship")
                        .colors(ColorDTO.builder().light("#059669").dark("#34d399").build())
                        .tooltip(TooltipDTO.builder().defaultValue("{label} of {neighbor}").build())
                        .build(),
                TypeDTO.builder()
                        .id("CPT_BIZREL")
                        .label("Business Relationship")
                        .colors(ColorDTO.builder().light("#e11d48").dark("#fb7185").build())
                        .tooltip(TooltipDTO.builder().defaultValue("{label} of {neighbor}").build())
                        .build(),
                TypeDTO.builder()
                        .id("JOINT_HOLDER")
                        .label("Joint Holder (AND/OR)")
                        .colors(ColorDTO.builder().light("#475569").dark("#94a3b8").build())
                        .tooltip(TooltipDTO.builder().defaultValue("{label} with {neighbor}").build())
                        .build()
        );
    }
}
