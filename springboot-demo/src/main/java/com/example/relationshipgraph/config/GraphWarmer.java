package com.example.relationshipgraph.config;

import com.example.relationshipgraph.service.BfsService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
public class GraphWarmer implements CommandLineRunner {

    private final BfsService bfsService;

    @Override
    public void run(String... args) {
        log.info("Scheduling background graph warmup...");
        java.util.concurrent.CompletableFuture.runAsync(() -> {
            try {
                bfsService.warmup();
            } catch (Exception e) {
                log.warn("Graph warmup failed (will retry on first request): {}", e.getMessage());
            }
        });
    }

    @Scheduled(fixedDelayString = "${graph.cache.refresh-interval:600000}")
    public void scheduledRefresh() {
        log.info("Scheduled graph cache refresh");
        bfsService.refresh();
    }
}
