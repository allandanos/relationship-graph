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
@Table(name = "MB_CUSTOMER_NONDEPOSITOR_MASTER")
public class NonDepositorRetailCustomer extends BaseAuditEntity {

    @Id
    @Column(name = "CUSTOMER_NUMBER", nullable = false, length = 50)
    private String customerNumber;

    @Column(name = "BRANCH_CODE", length = 50)
    private String branchCode;

    // Personal Information
    @Column(name = "FIRST_NAME", length = 100)
    private String firstName;

    @Column(name = "MIDDLE_NAME", length = 100)
    private String middleName;

    @Column(name = "LAST_NAME", length = 100)
    private String lastName;

    @Column(name = "FIRST_NAME_VERIFIED", length = 10)
    private String firstNameVerified;

    @Column(name = "MIDDLE_NAME_VERIFIED", length = 10)
    private String middleNameVerified;

    @Column(name = "LAST_NAME_VERIFIED", length = 10)
    private String lastNameVerified;

    // Mother's Information
    @Column(name = "MOTHER_FIRST_NAME", length = 100)
    private String motherFirstName;

    @Column(name = "MOTHER_MIDDLE_NAME", length = 100)
    private String motherMiddleName;

    @Column(name = "MOTHER_LAST_NAME", length = 100)
    private String motherLastName;

    // Birth Information
    @Column(name = "BIRTH_DATE")
    private LocalDate birthDate;

    @Column(name = "BIRTH_DATE_VERIFIED", length = 10)
    private String birthDateVerified;

    @Column(name = "BIRTH_CITY", length = 100)
    private String birthCity;

    @Column(name = "BIRTH_CITY_VERIFIED", length = 10)
    private String birthCityVerified;

    @Column(name = "BIRTH_COUNTRY", length = 100)
    private String birthCountry;

    @Column(name = "BIRTH_PROVINCE", length = 50)
    private String birthProvince;

    @Column(name = "NATIONALITY", length = 100)
    private String nationality;

    @Column(name = "NATIONALITY_VERIFIED", length = 10)
    private String nationalityVerified;

    // Personal Details
    @Column(name = "SEX", length = 10)
    private String sex;

    @Column(name = "CIVIL_STATUS", length = 20)
    private String civilStatus;

    @Column(name = "RESIDENCY_STATUS", length = 50)
    private String residencyStatus;

    // Spouse Information
    @Column(name = "SPOUSE_FIRST_NAME", length = 50)
    private String spouseFirstName;

    @Column(name = "SPOUSE_MIDDLE_NAME", length = 50)
    private String spouseMiddleName;

    @Column(name = "SPOUSE_LAST_NAME", length = 50)
    private String spouseLastName;

    // Employment Information
    @Column(name = "JOB_TITLE", length = 50)
    private String jobTitle;

    @Column(name = "NAME_OF_EMPLOYER", length = 50)
    private String nameOfEmployer;

    // Contact Information
    @Column(name = "MOBILE_NUMBER", length = 50)
    private String mobileNumber;

    @Column(name = "MOBILE_NUMBER_VERIFIED", length = 10)
    private String mobileNumberVerified;

    // Address Information
    @Column(name = "ADDRESS_LINE_1", length = 100)
    private String addressLine1;

    @Column(name = "ADDRESS_LINE_1_VERIFIED", length = 10)
    private String addressLine1Verified;

    @Column(name = "ADDRESS_LINE_2", length = 100)
    private String addressLine2;

    @Column(name = "ADDRESS_LINE_2_VERIFIED", length = 10)
    private String addressLine2Verified;

    @Column(name = "COUNTRY", length = 100)
    private String country;

    @Column(name = "COUNTRY_VERIFIED", length = 10)
    private String countryVerified;

    @Column(name = "ZIP_CODE", length = 100)
    private String zipCode;

    // Identification
    @Column(name = "TIN_ID", length = 50)
    private String tinId;

    @Column(name = "CUSTOMER_NO_FIN", length = 50)
    private String customerNoFin;

    // Regulatory Information
    @Column(name = "PEP_LN_NEGATIVE_CHECK", length = 50)
    private String pepLnNegativeCheck;

    @Column(name = "PEP_NEGATIVE_CHECK_CODE", length = 50)
    private String pepNegativeCheckCode;

    // FATCA Information

    @Column(name = "FATCA_IS_US_PERSON", length = 1)
    private String fatcaIsUsPerson;

    @Column(name = "FATCA_IS_US_FUND_TRANSFER_INSTRUCTION", length = 1)
    private String fatcaIsUsFundTransferInstruction;

    @Column(name = "FATCA_CITY", length = 100)
    private String fatcaCity;

    @Column(name = "FATCA_PROVINCE", length = 100)
    private String fatcaProvince;

    @Column(name = "FATCA_COUNTRY", length = 100)
    private String fatcaCountry;

    @Column(name = "FATCA_ZIP", length = 20)
    private String fatcaZip;

    @Column(name = "FATCA_TIN", length = 20)
    private String fatcaTin;

    @Column(name = "FATCA_US_VISIT_IN_3YRS", length = 1)
    private String fatcaUSVisitIn3yrs;

    @Column(name = "FATCA_POWER_OF_ATTORNEY", length = 1)
    private String fatcaPowerOfAttorney;
    // Sales and Marketing Information

    // Source of Wealth
    @Column(name = "SOURCE_OF_WEALTH_SALARY", length = 1)
    private String sourceOfWealthSalary;

    @Column(name = "SOURCE_OF_WEALTH_ALLOWANCE", length = 1)
    private String sourceOfWealthAllowance;

    @Column(name = "SOURCE_OF_WEALTH_DONATION", length = 1)
    private String sourceOfWealthDonation;

    @Column(name = "SOURCE_OF_WEALTH_PENSION", length = 1)
    private String sourceOfWealthPension;

    @Column(name = "SOURCE_OF_WEALTH_SALESOFASSET", length = 1)
    private String sourceOfWealthSalesOfAsset;

    @Column(name = "SOURCE_OF_WEALTH_WINNINGS", length = 1)
    private String sourceOfWealthWinnings;

    @Column(name = "SOURCE_OF_WEALTH_INTEREST", length = 1)
    private String sourceOfWealthInterest;

    @Column(name = "SOURCE_OF_WEALTH_BUSINESS", length = 1)
    private String sourceOfWealthBusiness;

    @Column(name = "SOURCE_OF_WEALTH_REMITTANCE", length = 1)
    private String sourceOfWealthRemittance;

    @Column(name = "SOURCE_OF_WEALTH_OTHERS", length = 1)
    private String sourceOfWealthOthers;

    @Column(name = "SOURCE_OF_WEALTH_OTHERS_INDUSTRY", length = 30)
    private String sourceOfWealthOthersIndustry;

    // Additional Source of Wealth Industry Fields (from CSV)
    @Column(name = "SOURCE_OF_WEALTH_SALARY_INDUSTRY", length = 30)
    private String sourceOfWealthSalaryIndustry;

    @Column(name = "SOURCE_OF_WEALTH_ALLOWANCE_INDUSTRY", length = 30)
    private String sourceOfWealthAllowanceIndustry;

    @Column(name = "SOURCE_OF_WEALTH_DONATION_INDUSTRY", length = 30)
    private String sourceOfWealthDonationIndustry;

    @Column(name = "SOURCE_OF_WEALTH_PENSION_INDUSTRY", length = 30)
    private String sourceOfWealthPensionIndustry;

    @Column(name = "SOURCE_OF_WEALTH_SALESOFASSET_INDUSTRY", length = 30)
    private String sourceOfWealthSalesOfAssetIndustry;

    @Column(name = "SOURCE_OF_WEALTH_WINNINGS_INDUSTRY", length = 30)
    private String sourceOfWealthWinningsIndustry;

    @Column(name = "SOURCE_OF_WEALTH_INTEREST_INDUSTRY", length = 30)
    private String sourceOfWealthInterestIndustry;

    @Column(name = "SOURCE_OF_WEALTH_BUSINESS_INDUSTRY", length = 100)
    private String sourceOfWealthBusinessIndustry;

    @Column(name = "SOURCE_OF_WEALTH_REMITTANCE_INDUSTRY", length = 30)
    private String sourceOfWealthRemittanceIndustry;

    // Additional PEP Fields (from CSV)
    @Column(name = "PEP_IS_GOV_MEMBER_ASSOC", length = 10)
    private String pepIsGovMemberAssoc;

    @Column(name = "PEP_IS_PUBLIC_POSITION", length = 10)
    private String pepIsPublicPosition;

    @Column(name = "PEP_GOV_OFFICE", length = 50)
    private String pepGovOffice;

    @Column(name = "PEP_GOV_OFFICE_POSITION", length = 50)
    private String pepGovOfficePosition;

    @Column(name = "PEP_IS_FAMILY_PROMINENT_PUBLIC_POSITION", length = 10)
    private String pepIsFamilyProminentPublicPosition;

    @Column(name = "PEP_FAMILY_NAME", length = 50)
    private String pepFamilyName;

    @Column(name = "PEP_FAMILY_GOV_OFFICE", length = 50)
    private String pepFamilyGovOffice;

    @Column(name = "PEP_FAMILY_GOV_POSITION", length = 50)
    private String pepFamilyGovPosition;

    @Column(name = "PEP_IS_CLOSE_ASSOC_PROMINENT_POSITION", length = 10)
    private String pepIsCloseAssocProminentPosition;

    @Column(name = "PEP_ASSOC_NAME", length = 50)
    private String pepAssocName;

    @Column(name = "PEP_ASSOC_GOV_OFFICE", length = 50)
    private String pepAssocGovOffice;

    @Column(name = "PEP_ASSOC_GOV_POSITION", length = 50)
    private String pepAssocGovPosition;

    @Column(name = "PEP_IS_AFFILIATED_WITH_METROBANK", length = 10)
    private String pepIsAffiliatedWithMetrobank;

    @Column(name = "PEP_TYPEOF_RELATED_PARTY", length = 50)
    private String pepTypeOfRelatedParty;

    @Column(name = "PEP_LN_NEGATIVE_CHECK_DATE")
    private LocalDate pepLnNegativeCheckDate;

    @Column(name = "PEP_RISK_CLASS", length = 50)
    private String pepRiskClass;

    // Additional FATCA Fields (from CSV)
    @Column(name = "FATCA_US_INDICIA_CLASS", length = 50)
    private String fatcaUsIndiciaClass;

    @Column(name = "FATCA_ADDRESS_LINE1", length = 50)
    private String fatcaAddressLine1;

    @Column(name = "FATCA_ADDRESS_LINE2", length = 50)
    private String fatcaAddressLine2;

    @Column(name = "FATCA_BANK_NAME", length = 100)
    private String fatcaBankName;

    @Column(name = "DATE_OF_CONSENT")
    private LocalDate dateOfConsent;

    // Additional Contact Fields (from CSV)
    @Column(name = "EMAIL", length = 50)
    private String email;

    @Column(name = "EMAIL_VERIFIED", length = 1)
    private String emailVerified;

    @Column(name = "LANDLINE_FAX", length = 25)
    private String landlineFax;

    @Column(name = "OTP_CODE", length = 10)
    private String otpCode;

    @Column(name = "OTP_DEVICE", length = 30)
    private String otpDevice;

    @Lob
    @Column(name = "CUSTOMER_PHOTO")
    private String customerPhoto;

    @Lob
    @Column(name = "CUSTOMER_PHOTO_ORIGINAL")
    private String customerPhotoOriginal;

    // Additional Address Fields (from CSV)
    @Column(name = "CITY_TEXT", length = 30)
    private String cityText;

    @Column(name = "CITY_TEXT_VERIFIED", length = 1)
    private String cityTextVerified;

    @Column(name = "PROVINCE_DISTRICT_TEXT", length = 30)
    private String provinceDistrictText;

    @Column(name = "PROVINCE_DISTRICT_TEXT_VERIFIED", length = 1)
    private String provinceDistrictTextVerified;

    @Column(name = "ADDRESS_ID_FIN", length = 30)
    private String addressIdFin;

    // Additional Status and Date Fields (from CSV)
    @Column(name = "CUSTOMER_SIGNATURE_ID", length = 19)
    private String customerSignatureId;

    @Column(name = "SM_CUST_SOURCE", length = 50)
    private String smCustSource;

    @Column(name = "SM_CUST_SEGMENT", length = 50)
    private String smCustSegment;

    @Column(name = "SUB_SEGMENT", length = 50)
    private String subSegment;

    @Column(name = "CUSTOMER_PROFILE", length = 50)
    private String customerProfile;

    @Column(name = "MARKETING_PROFILE", length = 100)
    private String marketingProfile;

    @Column(name = "RELATIONSHIP_MANAGER")
    private String relationshipManager;

    @Column(name = "STATUS", length = 30)
    private String status;

    @Column(name = "LAST_UPDATE_DATE")
    private LocalDate lastUpdateDate;

    @Column(name = "NEXT_UPDATING_DATE")
    private LocalDate nextUpdatingDate;

    @Column(name = "CIUN_DATE")
    private LocalDate ciunDate;

    @Column(name = "CIUS_DATE")
    private LocalDate ciusDate;

    @Column(name = "NEW_SM_CUST_SEGMENT", length = 50)
    private String newSmCustomerSegment;

//    @Column(name = "PARTICULARS", length = 255)
//    private String particulars;

    // Relationship Flags (from CSV)
    @Column(name = "WITH_AUTHORIZED_REP", length = 1)
    private String withAuthorizedRep;

    @Column(name = "WITH_BENEFICIAL_OWNER", length = 1)
    private String withBeneficialOwner;

    @Column(name = "WITH_AUTHORIZED_ASIG", length = 1)
    private String withAuthorizedAsig;

    // Consent Information
    @Column(name = "METHOD_OF_CONSENT", length = 50)
    private String methodOfConsent;

    @Column(name = "HAS_CONSENT", length = 50)
    private String hasConsent;

    @Column(name = "VERSION_OF_CONSENT", length = 50)
    private String versionOfConsent;

    // Status Information
    @Column(name = "CUSTOMER_STATUS", length = 50)
    private String customerStatus;

    @Column(name = "CIUN_BRANCH", length = 110)
    private String ciunBranch;

}
