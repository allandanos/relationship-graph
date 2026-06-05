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

import java.util.concurrent.TimeUnit;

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
            @RequestParam(defaultValue = "5") int maxDegree) {

        GraphPageRequest request = GraphPageRequest.builder()
                .rootCustomer(rootCustomer)
                .maxDegree(maxDegree)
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
}
