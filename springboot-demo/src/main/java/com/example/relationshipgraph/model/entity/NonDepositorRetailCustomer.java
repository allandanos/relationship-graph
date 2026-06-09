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
    @Column(name = "CUSTOMER_NUMBER", length = 50, nullable = false)
    private String customerNumber;

    @Column(name = "BRANCH_CODE", length = 50)
    private String branchCode;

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

    @Column(name = "STATUS", length = 30)
    private String status;
}
