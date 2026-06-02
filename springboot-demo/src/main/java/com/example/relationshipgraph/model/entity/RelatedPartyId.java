package com.example.relationshipgraph.model.entity;

import com.example.relationshipgraph.model.enums.CounterPartyType;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.AllArgsConstructor;

import java.io.Serializable;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class RelatedPartyId implements Serializable {

    private String customerNumber;
    private String relatedPartyNumber;
    private CounterPartyType relatedPartyType;
}
