package com.example.relationshipgraph.model.entity;

import com.example.relationshipgraph.model.enums.CounterPartyType;
import com.example.relationshipgraph.model.enums.CustomerType;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.NoArgsConstructor;
import lombok.AllArgsConstructor;
import lombok.Builder;

import javax.persistence.*;
import java.math.BigDecimal;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@EqualsAndHashCode(callSuper = false)
@Entity
@Table(name = "MB_RELATED_PARTIES")
@IdClass(RelatedPartyId.class)
public class RelatedParty extends BaseAuditEntity {

    @Id
    @Column(name = "CUSTOMER_NUMBER", length = 50, nullable = false)
    private String customerNumber;

    @Id
    @Column(name = "RELATED_PARTY_NUMBER", length = 50, nullable = false)
    private String relatedPartyNumber;

    @Id
    @Column(name = "RELATED_PARTY_TYPE", length = 20, nullable = false)
    @Enumerated(EnumType.STRING)
    private CounterPartyType relatedPartyType;

    @Column(name = "RELATED_PARTY_CUSTOMER_TYPE", length = 30)
    @Enumerated(EnumType.STRING)
    private CustomerType relatedPartyCustomerType;

    @Column(name = "RELATIONSHIP_TYPE", length = 40)
    private String relationshipType;

    @Column(name = "BENOWNER_TYPE", length = 10)
    private String benownerType;

    @Column(name = "SOURCE_INFO", length = 10)
    private String sourceInfo;

    @Column(name = "BENOWNER_OWNERSHIP", precision = 5, scale = 2)
    private BigDecimal benownerOwnership;

    @Column(name = "BENOWNER_VOTING_RIGHTS", length = 10)
    private String benownerVotingRights;

    @Column(name = "BENOWNER_CATEGORY", length = 10)
    private String benownerCategory;

    @Column(name = "BENOWNER_ASSOCIATION", length = 120)
    private String benownerAssociation;

    @Column(name = "IS_ACCOUNT_HOLDER", length = 10)
    private String isAccountHolder;

    @Column(name = "STATUS", length = 10)
    private String status;
}
