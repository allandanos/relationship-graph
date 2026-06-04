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
                        CategoryDTO.builder()
                                .id("relationships")
                                .label("Relationships")
                                .types(allTypes())
                                .build()
                ))
                .build();
    }

    private List<TypeDTO> allTypes() {
        return Arrays.asList(
                // ── Counter-party types (no subtypes) ──
                TypeDTO.builder()
                        .id("beneficial-owner")
                        .label("Beneficial Owner")
                        .colors(ColorDTO.builder().light("#7c3aed").dark("#a78bfa").build())
                        .tooltip(TooltipDTO.builder()
                                .defaultValue("{label} of {neighbor}")
                                .commercialToRetail("{neighbor} is {label}")
                                .build())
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

                // ── Personal relationship subtypes ──
                TypeDTO.builder()
                        .id("RT-SPOUSE")
                        .label("Spouse")
                        .colors(ColorDTO.builder().light("#059669").dark("#34d399").build())
                        .tooltip(TooltipDTO.builder().defaultValue("{label} of {neighbor}").build())
                        .build(),
                TypeDTO.builder()
                        .id("RT-RELATIVE")
                        .label("Relative")
                        .colors(ColorDTO.builder().light("#0d9488").dark("#2dd4bf").build())
                        .tooltip(TooltipDTO.builder().defaultValue("{label} of {neighbor}").build())
                        .build(),
                TypeDTO.builder()
                        .id("RT-CHILD")
                        .label("Child")
                        .colors(ColorDTO.builder().light("#0891b2").dark("#22d3ee").build())
                        .tooltip(TooltipDTO.builder().defaultValue("{label} of {neighbor}").build())
                        .build(),
                TypeDTO.builder()
                        .id("RT-PARENT")
                        .label("Parent")
                        .colors(ColorDTO.builder().light("#0284c7").dark("#38bdf8").build())
                        .tooltip(TooltipDTO.builder().defaultValue("{label} of {neighbor}").build())
                        .build(),
                TypeDTO.builder()
                        .id("RT-GUARDIAN")
                        .label("Guardian")
                        .colors(ColorDTO.builder().light("#4f46e5").dark("#818cf8").build())
                        .tooltip(TooltipDTO.builder().defaultValue("{label} of {neighbor}").build())
                        .build(),
                TypeDTO.builder()
                        .id("RT-WARD")
                        .label("Ward")
                        .colors(ColorDTO.builder().light("#7c3aed").dark("#a78bfa").build())
                        .tooltip(TooltipDTO.builder().defaultValue("{label} of {neighbor}").build())
                        .build(),
                TypeDTO.builder()
                        .id("RT-PARTNER")
                        .label("Common Law Partner")
                        .colors(ColorDTO.builder().light("#be185d").dark("#f472b6").build())
                        .tooltip(TooltipDTO.builder().defaultValue("{label} of {neighbor}").build())
                        .build(),
                TypeDTO.builder()
                        .id("RT-BUSASSOC")
                        .label("Business Associate")
                        .colors(ColorDTO.builder().light("#dc2626").dark("#f87171").build())
                        .tooltip(TooltipDTO.builder().defaultValue("{label} of {neighbor}").build())
                        .build(),
                TypeDTO.builder()
                        .id("RT-ATTORNEY")
                        .label("Attorney in-Fact")
                        .colors(ColorDTO.builder().light("#ca8a04").dark("#fbbf24").build())
                        .tooltip(TooltipDTO.builder().defaultValue("{label} of {neighbor}").build())
                        .build(),
                TypeDTO.builder()
                        .id("RT-PER")
                        .label("PERA")
                        .colors(ColorDTO.builder().light("#65a30d").dark("#a3e635").build())
                        .tooltip(TooltipDTO.builder().defaultValue("{label} of {neighbor}").build())
                        .build(),

                // ── Business relationship subtypes ──
                TypeDTO.builder()
                        .id("BRT_C")
                        .label("Customer")
                        .colors(ColorDTO.builder().light("#e11d48").dark("#fb7185").build())
                        .tooltip(TooltipDTO.builder().defaultValue("{label} of {neighbor}").build())
                        .build(),
                TypeDTO.builder()
                        .id("BRT_S")
                        .label("Supplier")
                        .colors(ColorDTO.builder().light("#9333ea").dark("#c084fc").build())
                        .tooltip(TooltipDTO.builder().defaultValue("{label} of {neighbor}").build())
                        .build(),
                TypeDTO.builder()
                        .id("BRT_JV")
                        .label("Joint Venture")
                        .colors(ColorDTO.builder().light("#b45309").dark("#f59e0b").build())
                        .tooltip(TooltipDTO.builder().defaultValue("{label} with {neighbor}").build())
                        .build(),

                // ── Joint holder types (from account relationships) ──
                TypeDTO.builder()
                        .id("joint-holder-or")
                        .label("Joint Holder (OR)")
                        .colors(ColorDTO.builder().light("#475569").dark("#94a3b8").build())
                        .tooltip(TooltipDTO.builder().defaultValue("{label} with {neighbor}").build())
                        .build(),
                TypeDTO.builder()
                        .id("joint-holder-and")
                        .label("Joint Holder (AND)")
                        .colors(ColorDTO.builder().light("#334155").dark("#64748b").build())
                        .tooltip(TooltipDTO.builder().defaultValue("{label} with {neighbor}").build())
                        .build()
        );
    }
}
