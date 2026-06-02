package com.example.relationshipgraph.model.entity;

import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.AllArgsConstructor;

import java.io.Serializable;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class CustomerAccountRelationshipId implements Serializable {

    private String customerNumber;
    private String accountNumber;
}
