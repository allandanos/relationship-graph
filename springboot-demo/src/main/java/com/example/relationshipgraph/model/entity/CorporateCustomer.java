package com.example.relationshipgraph.model.entity;

import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.NoArgsConstructor;
import lombok.AllArgsConstructor;
import lombok.Builder;

import javax.persistence.*;
import java.time.LocalDate;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@EqualsAndHashCode(callSuper = false)
@Entity
@Table(name = "MB_COMMERCIAL_MASTER")
public class CorporateCustomer extends BaseAuditEntity {

    @Id
    @Column(name = "CUSTOMER_NUMBER", length = 50, nullable = false)
    private String customerNumber;

    @Column(name = "BRANCH_CODE", length = 50)
    private String branchCode;

    @Column(name = "COMMERCIAL_NAME", length = 120)
    private String commercialName;

    @Column(name = "TIN", length = 50)
    private String tin;

    @Column(name = "REGISTERED_DATE")
    private LocalDate registeredDate;

    @Column(name = "COUNTRY_REGISTERED", length = 50)
    private String countryRegistered;

    @Column(name = "SEC_REGISTRATION", length = 50)
    private String secRegistration;

    @Column(name = "NATURE_BUSINESS", length = 50)
    private String natureBusiness;

    @Column(name = "BUSINESS_SIZE", length = 50)
    private String businessSize;

    @Column(name = "CUSTOMER_STATUS", length = 50)
    private String customerStatus;

    @Column(name = "WITH_BENEFICIAL_OWNER", length = 1)
    private String withBeneficialOwner;

    @Column(name = "WITH_AUTHORIZED_REP", length = 1)
    private String withAuthorizedRep;

    @Column(name = "WITH_AUTHORIZED_ASIG", length = 1)
    private String withAuthorizedAsig;
}
