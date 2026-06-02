package com.example.relationshipgraph.model.entity;

import com.example.relationshipgraph.model.enums.AccountStatus;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.NoArgsConstructor;
import lombok.AllArgsConstructor;
import lombok.Builder;

import javax.persistence.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@EqualsAndHashCode(callSuper = false)
@Entity
@Table(name = "MB_ACCOUNT_MASTER")
public class AccountMaster extends BaseAuditEntity {

    @Id
    @Column(name = "ACCOUNT_NUMBER", length = 50, nullable = false)
    private String accountNumber;

    @Column(name = "ACCOUNT_STATUS", length = 50)
    @Enumerated(EnumType.STRING)
    private AccountStatus accountStatus;

    @Column(name = "ACCOUNT_NAME", length = 500)
    private String accountName;

    @Column(name = "PRODUCT_TYPE", length = 100)
    private String productType;

    @Column(name = "CURRENCY_CODE", length = 10)
    private String currencyCode;

    @Column(name = "IS_JOINT_ACCNT_HOLDER", length = 1)
    private String isJointAccntHolder;

    @Column(name = "JOINT_TYPE", length = 100)
    private String jointType;

    @Column(name = "WITH_BENEFICIAL_OWNER", length = 1)
    private String withBeneficialOwner;

    @Column(name = "BENE_OWNER1_RELATED_PARTY_NUMBER", length = 20)
    private String beneOwner1RelatedPartyNumber;

    @Column(name = "BENE_OWNER2_RELATED_PARTY_NUMBER", length = 20)
    private String beneOwner2RelatedPartyNumber;

    @Column(name = "BENE_OWNER3_RELATED_PARTY_NUMBER", length = 20)
    private String beneOwner3RelatedPartyNumber;

    @Column(name = "BENE_OWNER4_RELATED_PARTY_NUMBER", length = 20)
    private String beneOwner4RelatedPartyNumber;

    @Column(name = "BENE_OWNER5_RELATED_PARTY_NUMBER", length = 20)
    private String beneOwner5RelatedPartyNumber;

    @Column(name = "WITH_AUTHORIZED_REP", length = 1)
    private String withAuthorizedRep;

    @Column(name = "AUTH_REP1_RELATED_PARTY_NUMBER", length = 20)
    private String authRep1RelatedPartyNumber;

    @Column(name = "AUTH_REP2_RELATED_PARTY_NUMBER", length = 20)
    private String authRep2RelatedPartyNumber;

    @Column(name = "AUTH_REP3_RELATED_PARTY_NUMBER", length = 20)
    private String authRep3RelatedPartyNumber;

    @Column(name = "WITH_AUTHORIZED_SIG", length = 1)
    private String withAuthorizedSig;

    @Column(name = "AUTH_SIG1_RELATED_PARTY_NUMBER", length = 20)
    private String authSig1RelatedPartyNumber;

    @Column(name = "AUTH_SIG2_RELATED_PARTY_NUMBER", length = 20)
    private String authSig2RelatedPartyNumber;

    @Column(name = "BRANCH_CODE", length = 20)
    private String branchCode;
}
