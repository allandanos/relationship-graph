package com.example.relationshipgraph.model.entity;

import com.example.relationshipgraph.model.converter.CustomerTypeConverter;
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
    @Column(name = "CUSTOMER_NUMBER", nullable = false, length = 19)
    private String customerNumber;

    @Id
    @Column(name = "RELATED_PARTY_NUMBER", nullable = false, length = 19)
    private String relatedPartyNumber;

    @Id
    @Column(name = "RELATED_PARTY_TYPE", nullable = false, length = 20)
    @Enumerated(EnumType.STRING)
    private CounterPartyType relatedPartyType;

    @Column(name = "RELATED_PARTY_CUSTOMER_TYPE", length = 30)
    @Convert(converter = CustomerTypeConverter.class)
    private CustomerType relatedPartyCustomerType;

    // Personal Information for Individual Related Parties
    @Column(name = "FIRST_NAME", length = 30)
    private String firstName;

    @Column(name = "MIDDLE_NAME", length = 30)
    private String middleName;

    @Column(name = "LAST_NAME", length = 30)
    private String lastName;

    @Column(name = "COMMERCIAL_NAME", length = 120)
    private String commercialName;

    @Column(name = "BIRTH_DATE")
    private LocalDate birthDate;

    @Column(name = "SEX", length = 6)
    private String sex;

    @Column(name = "NATIONALITY", length = 20)
    private String nationality;

    @Column(name = "RESIDENCY_STATUS", length = 20)
    private String residencyStatus;

    @Column(name = "BIRTH_CITY", length = 30)
    private String birthCity;

    @Column(name = "BIRTH_COUNTRY", length = 30)
    private String birthCountry;

    // Mother's Information
    @Column(name = "MOTHER_FIRST_NAME", length = 30)
    private String motherFirstName;

    @Column(name = "MOTHER_LAST_NAME", length = 30)
    private String motherLastName;

    @Column(name = "MOTHER_MIDDLE_NAME", length = 30)
    private String motherMiddleName;

    // Identification
    @Column(name = "TIN_ID", length = 20)
    private String tinId;

    @Column(name = "PASSPORT_NUMBER", length = 30)
    private String passportNumber;

    @Column(name = "PASSPORT_COUNTRY", length = 30)
    private String passportCountry;

    // Personal Status
    @Column(name = "CIVIL_STATUS", length = 30)
    private String civilStatus;

    @Column(name = "SPOUSE_NAME", length = 30)
    private String spouseName;

    @Column(name = "SPOUSE_FIRST_NAME", length = 30)
    private String spouseFirstName;

    @Column(name = "SPOUSE_MIDDLE_NAME", length = 30)
    private String spouseMiddleName;

    @Column(name = "SPOUSE_LAST_NAME", length = 30)
    private String spouseLastName;

    @Column(name = "JOB_TITLE", length = 30)
    private String jobTitle;

    // Address Information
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

    // Contact Information
    @Column(name = "EMAIL", length = 50)
    private String email;

    @Column(name = "CONTACT_NUMBER", length = 25)
    private String contactNumber;

    @Column(name = "LANDLINE_FAX", length = 25)
    private String landlineFax;

    // Document Information
    @Column(name = "DOCUMENT_ID", length = 19)
    private String documentId;

    @Column(name = "DOCUMENT_REQUIRED", length = 20)
    private String documentRequired;

    @Column(name = "DOCUMENT_NAME", length = 50)
    private String documentName;

    @Column(name = "DOCUMENT_CREATED_DATE")
    private LocalDate documentCreatedDate;

    @Lob
    @Column(name = "DOCUMENT_ATTACHMENT")
    private String documentAttachment;

    @Column(name = "ATTACHMENT_FILENAME", length = 200)
    private String attachmentFilename;

    // Source of Wealth Information
    @Column(name = "SOURCE_OF_WEALTH_SALARY", length = 1)
    private String sourceOfWealthSalary;

    @Column(name = "SOURCE_OF_WEALTH_SALARY_INDUSTRY", length = 30)
    private String sourceOfWealthSalaryIndustry;

    @Column(name = "SOURCE_OF_WEALTH_ALLOWANCE", length = 1)
    private String sourceOfWealthAllowance;

    @Column(name = "SOURCE_OF_WEALTH_ALLOWANCE_INDUSTRY", length = 30)
    private String sourceOfWealthAllowanceIndustry;

    @Column(name = "SOURCE_OF_WEALTH_DONATION", length = 1)
    private String sourceOfWealthDonation;

    @Column(name = "SOURCE_OF_WEALTH_DONATION_INDUSTRY", length = 30)
    private String sourceOfWealthDonationIndustry;

    @Column(name = "SOURCE_OF_WEALTH_PENSION", length = 1)
    private String sourceOfWealthPension;

    @Column(name = "SOURCE_OF_WEALTH_PENSION_INDUSTRY", length = 30)
    private String sourceOfWealthPensionIndustry;

    @Column(name = "SOURCE_OF_WEALTH_SALESOFASSET", length = 1)
    private String sourceOfWealthSalesOfAsset;

    @Column(name = "SOURCE_OF_WEALTH_SALESOFASSET_INDUSTRY", length = 30)
    private String sourceOfWealthSalesOfAssetIndustry;

    @Column(name = "SOURCE_OF_WEALTH_WINNINGS", length = 1)
    private String sourceOfWealthWinnings;

    @Column(name = "SOURCE_OF_WEALTH_WINNINGS_INDUSTRY", length = 30)
    private String sourceOfWealthWinningsIndustry;

    @Column(name = "SOURCE_OF_WEALTH_INTEREST", length = 1)
    private String sourceOfWealthInterest;

    @Column(name = "SOURCE_OF_WEALTH_INTEREST_INDUSTRY", length = 30)
    private String sourceOfWealthInterestIndustry;

    @Column(name = "SOURCE_OF_WEALTH_BUSINESS", length = 1)
    private String sourceOfWealthBusiness;

    @Column(name = "SOURCE_OF_WEALTH_BUSINESS_INDUSTRY", length = 100)
    private String sourceOfWealthBusinessIndustry;

    @Column(name = "SOURCE_OF_WEALTH_REMITTANCE", length = 1)
    private String sourceOfWealthRemittance;

    @Column(name = "SOURCE_OF_WEALTH_REMITTANCE_INDUSTRY", length = 30)
    private String sourceOfWealthRemittanceIndustry;

    @Column(name = "SOURCE_OF_WEALTH_OTHERS", length = 1)
    private String sourceOfWealthOthers;

    @Column(name = "SOURCE_OF_WEALTH_OTHERS_INDUSTRY", length = 30)
    private String sourceOfWealthOthersIndustry;

    // Additional fields from CSV
    @Column(name = "RELATIONSHIP_TYPE", length = 40)
    private String relationshipType;

    @Column(name = "PERSONAL_REL_CUSTOMER_NUMBER", length = 19)
    private String personalRelCustomerNumber;

    @Column(name = "CUSTOMER_STATUS", length = 50)
    private String customerStatus;

    @Column(name = "GIS_YEAR", length = 4)
    private String gisYear;

    @Column(name = "COMMERCIAL_TIN", length = 20)
    private String commercialTin;

    @Column(name = "COMMERCIAL_REGISTERED_DATE")
    private LocalDate commercialRegisteredDate;

    @Column(name = "COMMERCIAL_COUNTRY", length = 30)
    private String commercialCountry;

    @Column(name = "SEC_REGISTRATION_NUMBER", length = 20)
    private String secRegistrationNumber;

    // Beneficial Owner Information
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

    // Account Holder Flag
    @Column(name = "IS_ACCOUNT_HOLDER", length = 10)
    private String isAccountHolder;

    @Column(name = "STATUS", length = 10)
    private String status;

    public CustomerType resolveCustomerType() {
        if (relatedPartyCustomerType != null) {
            return relatedPartyCustomerType;
        }
        if (firstName != null && !firstName.isEmpty()) {
            return CustomerType.CB_RET;
        }
        if (commercialName != null && !commercialName.isEmpty()) {
            return CustomerType.CB_CORP;
        }
        return null;
    }

}
