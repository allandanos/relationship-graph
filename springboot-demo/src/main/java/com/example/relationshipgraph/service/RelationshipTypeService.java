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
                .categories(Arrays.asList(
                        buildRelatedPartyCategory(),
                        buildJointHolderCategory(),
                        buildBusinessExternalCategory(),
                        buildBusinessInternalCategory()
                ))
                .build();
    }

    private CategoryDTO buildRelatedPartyCategory() {
        return CategoryDTO.builder()
                .id("related-party")
                .label("Related Parties")
                .types(Arrays.asList(
                        TypeDTO.builder()
                                .id("personal-relationship")
                                .label("Personal Relationship")
                                .colors(ColorDTO.builder().light("#059669").dark("#34d399").build())
                                .tooltip(TooltipDTO.builder().defaultValue("{label} with {neighbor}").build())
                                .build(),
                        TypeDTO.builder()
                                .id("authorized-representative")
                                .label("Authorized Representative")
                                .colors(ColorDTO.builder().light("#2563eb").dark("#60a5fa").build())
                                .tooltip(TooltipDTO.builder()
                                        .defaultValue("{label} of {neighbor}")
                                        .commercialToRetail("{neighbor} is {label}")
                                        .build())
                                .build(),
                        TypeDTO.builder()
                                .id("authorized-signatory")
                                .label("Authorized Signatory")
                                .colors(ColorDTO.builder().light("#ea580c").dark("#fb923c").build())
                                .tooltip(TooltipDTO.builder()
                                        .defaultValue("{label} of {neighbor}")
                                        .commercialToRetail("{neighbor} is {label}")
                                        .build())
                                .build(),
                        TypeDTO.builder()
                                .id("beneficial-owner")
                                .label("Beneficial Owner")
                                .colors(ColorDTO.builder().light("#7c3aed").dark("#a78bfa").build())
                                .tooltip(TooltipDTO.builder()
                                        .defaultValue("{label} of {neighbor}")
                                        .commercialToRetail("{neighbor} is {label}")
                                        .build())
                                .build()
                ))
                .build();
    }

    private CategoryDTO buildJointHolderCategory() {
        return CategoryDTO.builder()
                .id("joint-holder")
                .label("Joint Holders")
                .types(Arrays.asList(
                        TypeDTO.builder()
                                .id("joint-holder-or")
                                .label("Joint Holder (OR)")
                                .colors(ColorDTO.builder().light("#0891b2").dark("#22d3ee").build())
                                .tooltip(TooltipDTO.builder().defaultValue("{label} with {neighbor}").build())
                                .build(),
                        TypeDTO.builder()
                                .id("joint-holder-and")
                                .label("Joint Holder (AND)")
                                .colors(ColorDTO.builder().light("#0d9488").dark("#2dd4bf").build())
                                .tooltip(TooltipDTO.builder().defaultValue("{label} with {neighbor}").build())
                                .build()
                ))
                .build();
    }

    private CategoryDTO buildBusinessExternalCategory() {
        return CategoryDTO.builder()
                .id("business-external")
                .label("Business — External")
                .types(Arrays.asList(
                        TypeDTO.builder()
                                .id("business-client")
                                .label("Client / Customer")
                                .colors(ColorDTO.builder().light("#e11d48").dark("#fb7185").build())
                                .tooltip(TooltipDTO.builder().defaultValue("{label} of {neighbor}").build())
                                .build(),
                        TypeDTO.builder()
                                .id("business-vendor")
                                .label("Vendor / Supplier")
                                .colors(ColorDTO.builder().light("#dc2626").dark("#f87171").build())
                                .tooltip(TooltipDTO.builder().defaultValue("{label} of {neighbor}").build())
                                .build(),
                        TypeDTO.builder()
                                .id("business-partner")
                                .label("B2B Partner")
                                .colors(ColorDTO.builder().light("#be185d").dark("#f472b6").build())
                                .tooltip(TooltipDTO.builder().defaultValue("{label} with {neighbor}").build())
                                .build()
                ))
                .build();
    }

    private CategoryDTO buildBusinessInternalCategory() {
        return CategoryDTO.builder()
                .id("business-internal")
                .label("Business — Internal")
                .types(Arrays.asList(
                        TypeDTO.builder()
                                .id("business-employer")
                                .label("Employer / Employee")
                                .colors(ColorDTO.builder().light("#9333ea").dark("#c084fc").build())
                                .tooltip(TooltipDTO.builder()
                                        .defaultValue("{label} — {neighbor}")
                                        .commercialToRetail("*Employer* of {neighbor}")
                                        .retailToCommercial("*Employee* of {neighbor}")
                                        .build())
                                .build(),
                        TypeDTO.builder()
                                .id("business-colleague")
                                .label("Colleague / Peer")
                                .colors(ColorDTO.builder().light("#ca8a04").dark("#fbbf24").build())
                                .tooltip(TooltipDTO.builder().defaultValue("{label} with {neighbor}").build())
                                .build()
                ))
                .build();
    }
}
