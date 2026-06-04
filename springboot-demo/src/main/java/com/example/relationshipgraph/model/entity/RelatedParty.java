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
import java.time.LocalDate;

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

    // Retail party details (populated when related_party_customer_type is null)
    @Column(name = "FIRST_NAME", length = 100)
    private String firstName;

    @Column(name = "MIDDLE_NAME", length = 100)
    private String middleName;

    @Column(name = "LAST_NAME", length = 100)
    private String lastName;

    @Column(name = "EMAIL", length = 50)
    private String email;

    @Column(name = "MOBILE_NUMBER", length = 50)
    private String mobileNumber;

    @Column(name = "TIN_ID", length = 50)
    private String tinId;

    @Column(name = "BIRTH_DATE")
    private LocalDate birthDate;

    @Column(name = "NATIONALITY", length = 100)
    private String nationality;

    @Column(name = "SEX", length = 10)
    private String sex;

    @Column(name = "CIVIL_STATUS", length = 20)
    private String civilStatus;

    @Column(name = "JOB_TITLE", length = 50)
    private String jobTitle;

    // Commercial party details (populated when related_party_customer_type is null)
    @Column(name = "COMMERCIAL_NAME", length = 120)
    private String commercialName;

    @Column(name = "RP_TIN", length = 50)
    private String rpTin;

    @Column(name = "REGISTERED_DATE")
    private LocalDate registeredDate;

    @Column(name = "COUNTRY_REGISTERED", length = 50)
    private String countryRegistered;

    @Column(name = "SEC_REGISTRATION", length = 50)
    private String secRegistration;

    @Column(name = "NATURE_BUSINESS", length = 50)
    private String natureBusiness;

    // Common address fields
    @Column(name = "ADDRESS_LINE_1", length = 100)
    private String addressLine1;

    @Column(name = "ADDRESS_LINE_2", length = 100)
    private String addressLine2;

    @Column(name = "CITY_TEXT", length = 30)
    private String cityText;

    @Column(name = "PROVINCE_DISTRICT_TEXT", length = 30)
    private String provinceDistrictText;

    @Column(name = "ZIP_CODE", length = 10)
    private String zipCode;

    @Column(name = "COUNTRY", length = 30)
    private String country;
}
