package com.example.relationshipgraph;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class RelationshipGraphApplication {

    public static void main(String[] args) {
        SpringApplication.run(RelationshipGraphApplication.class, args);
    }
}
