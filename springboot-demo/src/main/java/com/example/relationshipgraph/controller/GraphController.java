package com.example.relationshipgraph.controller;

import com.example.relationshipgraph.model.dto.GraphPageRequest;
import com.example.relationshipgraph.model.dto.GraphResponse;
import com.example.relationshipgraph.model.dto.RelationshipTypesResponse;
import com.example.relationshipgraph.service.BfsService;
import com.example.relationshipgraph.service.GraphService;
import com.example.relationshipgraph.service.RelationshipTypeService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Collections;
import java.util.Set;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class GraphController {

    private final GraphService graphService;
    private final BfsService bfsService;
    private final RelationshipTypeService relationshipTypeService;

    @GetMapping("/graph")
    public ResponseEntity<GraphResponse> getGraph(
            @RequestParam String rootCustomer,
            @RequestParam(defaultValue = "5") int maxDegree,
            @RequestParam(required = false) String focalCustomer,
            @RequestParam(defaultValue = "0") int degree1Page,
            @RequestParam(defaultValue = "10") int degree1PageSize,
            @RequestParam(defaultValue = "3") int degree2PageSize,
            @RequestParam(required = false) String relationshipTypes,
            @RequestParam(required = false) String pinnedNodes) {

        Set<String> relTypes = parseCommaSet(relationshipTypes);
        Set<String> pinned = parseCommaSet(pinnedNodes);

        GraphPageRequest request = GraphPageRequest.builder()
                .rootCustomer(rootCustomer)
                .maxDegree(maxDegree)
                .focalCustomer(focalCustomer != null ? focalCustomer : rootCustomer)
                .degree1Page(degree1Page)
                .degree1PageSize(degree1PageSize)
                .degree2PageSize(degree2PageSize)
                .relationshipTypes(relTypes.isEmpty() ? null : relTypes)
                .pinnedNodes(pinned)
                .build();

        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(5, TimeUnit.MINUTES).cachePublic())
                .body(graphService.buildGraph(request));
    }

    @GetMapping("/relationship-types")
    public ResponseEntity<RelationshipTypesResponse> getRelationshipTypes() {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(1, TimeUnit.HOURS).cachePublic())
                .body(relationshipTypeService.getRelationshipTypes());
    }

    @PostMapping("/graph/cache/refresh")
    public ResponseEntity<String> refreshCache() {
        bfsService.refresh();
        return ResponseEntity.ok("Cache invalidated, will reload on next request");
    }

    private Set<String> parseCommaSet(String value) {
        if (value == null || value.isBlank()) return Collections.emptySet();
        return Set.of(value.split(",")).stream()
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .collect(Collectors.toSet());
    }
}
