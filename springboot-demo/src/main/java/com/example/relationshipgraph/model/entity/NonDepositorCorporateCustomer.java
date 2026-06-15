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
@Table(name = "MB_COMMERCIAL_NONDEPOSITOR_MASTER")
public class NonDepositorCorporateCustomer extends BaseAuditEntity {

    @Id
    @Column(name = "CUSTOMER_NUMBER", nullable = false, length = 50)
    private String customerNumber;

    @Column(name = "BRANCH_CODE", length = 50)
    private String branchCode;

    @Column(name = "COMMERCIAL_NAME", length = 120)
    private String commercialName;

    @Column(name = "CORPORATE_NAME_VERIFIED", length = 50)
    private String corporateNameVerified;

    @Column(name = "TIN", length = 50)
    private String tin;

    @Column(name = "TIN_VERIFIED", length = 50)
    private String tinVerified;

    @Column(name = "REGISTERED_DATE")
    private LocalDate registeredDate;

    @Column(name = "REGISTERED_DATE_VERIFIED", length = 50)
    private String registeredDateVerified;

    @Column(name = "COUNTRY_REGISTERED", length = 50)
    private String countryRegistered;

    @Column(name = "CUSTOMER_NO_FIN", length = 50)
    private String customerNoFin;

    @Column(name = "SEC_REGISTRATION", length = 50)
    private String secRegistration;

    @Column(name = "SEC_REGISTRATION_VERIFY", length = 50)
    private String secRegistrationVerify;

    // Source of Wealth fields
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

    // Business Information
    @Column(name = "NATURE_BUSINESS", length = 50)
    private String natureBusiness;

    @Column(name = "BUSINESS_SIZE", length = 50)
    private String businessSize;

    // Risk Information
    @Column(name = "PEP_RISK_CLASS", length = 50)
    private String pepRiskClass;

    @Column(name = "L1_RISK_INDUSTRY_CLASSIFICATION", length = 50)
    private String l1RiskIndustryClassification;

    @Column(name = "L2_RISK_INDUSTRY_CLASSIFICATION", length = 50)
    private String l2RiskIndustryClassification;

    @Column(name = "L3_RISK_INDUSTRY_CLASSIFICATION", length = 50)
    private String l3RiskIndustryClassification;

    @Column(name = "PSIC_CLASS", length = 50)
    private String psicClass;

    @Column(name = "GENERAL_CLASSIFICATION", length = 50)
    private String generalClassification;

    // FATCA Information
    @Column(name = "FATCA_IS_US_FUND_TRANSFER_INSTRUCTION", length = 1)
    private String fatcaIsUsFundTransferInstruction;

    @Column(name = "GLOBAL_INTERMEDIARY_ID", length = 50)
    private String globalIntermediaryId;

    @Column(name = "FINANCIAL_FOREIGN_ENTITY", length = 1)
    private String financialForeignEntity;

    @Column(name = "PASSIVE_ACTIVE_NFFE", length = 1)
    private String passiveActiveNffe;

    @Column(name = "PARTICIPATING_FFE", length = 1)
    private String participatingFfe;

    // PEP Information
    @Column(name = "PEP_LN_NEGATIVE_CHECK", length = 50)
    private String pepLnNegativeCheck;

    @Column(name = "PEP_LN_NEGATIVE_CHECK_DATE")
    private LocalDate pepLnNegativeCheckDate;

    @Column(name = "PEP_NEGATIVE_CHECK_CODE", length = 50)
    private String pepNegativeCheckCode;

    @Column(name = "PEP_IS_GOV_MEMBER_ASSOC", length = 1)
    private String pepIsGovMemberAssoc;

    @Column(name = "PEP_IS_PUBLIC_POSITION", length = 1)
    private String pepIsPublicPosition;

    @Column(name = "PEP_PUBLIC_NAME", length = 50)
    private String pepPublicName;

    @Column(name = "PEP_PUBLIC_POSITION", length = 50)
    private String pepPublicPosition;

    @Column(name = "PEP_IS_FAMILY_PROMINENT_PUBLIC_POSITION", length = 1)
    private String pepIsFamilyProminentPublicPosition;

    @Column(name = "PEP_FAMILY_PROMINENT_PUBLIC_NAME", length = 50)
    private String pepFamilyProminentPublicName;

    @Column(name = "PEP_FAMILY_PROMINENT_PUBLIC_POSITION", length = 50)
    private String pepFamilyProminentPublicPosition;

    @Column(name = "PEP_IS_JOINT_BENE_OWNERSHIP", length = 1)
    private String pepIsJointBeneOwnership;

    @Column(name = "PEP_JOINT_BENE_OWNERSHIP_NAME", length = 50)
    private String pepJointBeneOwnershipName;

    @Column(name = "PEP_JOINT_BENE_OWNERSHIP_POSITION", length = 50)
    private String pepJointBeneOwnershipPosition;

    @Column(name = "PEP_IS_US_OWN", length = 1)
    private String pepIsUsOwn;

    @Column(name = "PEP_IS_AFFILIATED_WITH_METROBANK", length = 1)
    private String pepIsAffiliatedWithMetroBank;

    @Column(name = "PEP_TYPEOF_RELATED_PARTY", length = 50)
    private String pepTypeOfRelatedParty;

    // Sales and Marketing Information
    @Column(name = "SM_CUST_SOURCE", length = 100)
    private String smCustSource;

    @Column(name = "SM_CUST_SEGMENT", length = 100)
    private String smCustSegment;

    @Column(name = "CUSTOMER_SUB_SEGMENT", length = 100)
    private String customerSubSegment;

    @Column(name = "CUSTOMER_PROFILE", length = 100)
    private String customerProfile;

    @Column(name = "APA_GROUP", length = 100)
    private String apaGroup;

    @Column(name = "MARKETING_PROFILE", length = 100)
    private String marketingProfile;

    @Column(name = "CUSTOMER_CATEGORY", length = 50)
    private String customerCategory;

    // Relationship Flags
    @Column(name = "WITH_AUTHORIZED_ASIG", length = 1)
    private String withAuthorizedAsig;

    @Column(name = "WITH_AUTHORIZED_REP", length = 1)
    private String withAuthorizedRep;

    @Column(name = "WITH_BENEFICIAL_OWNER", length = 1)
    private String withBeneficialOwner;

    // Consent Information
    @Column(name = "DATE_OF_CONSENT")
    private LocalDate dateOfConsent;

    @Column(name = "METHOD_OF_CONSENT", length = 50)
    private String methodOfConsent;

    @Column(name = "HAS_CONSENT", length = 50)
    private String hasConsent;

    @Column(name = "VERSION_OF_CONSENT", length = 50)
    private String versionOfConsent;

    // Status Information
    @Column(name = "CUSTOMER_STATUS", length = 50)
    private String customerStatus;

    // CIUN Information
    @Column(name = "CIUN_STATUS", length = 50)
    private String ciunStatus;

    @Column(name = "CIUN_LAST_UPDATE_DATE")
    private LocalDate ciunLastUpdateDate;

    @Column(name = "CIUN_NEXT_UPDATING_DATE")
    private LocalDate ciunNextUpdatingDate;

    @Column(name = "CIUN_DATE")
    private LocalDate ciunDate;

    @Column(name = "CIUN_BRANCH", length = 100)
    private String ciunBranch;

    //Comment out if running in Dev1
    @Column(name = "PARTICULARS", length = 255)
    private String particulars;

    // Custom setter for backward compatibility with PL/SQL conversion
    public void setCorporateName(String corporateName) {
        this.commercialName = corporateName;
    }

}
