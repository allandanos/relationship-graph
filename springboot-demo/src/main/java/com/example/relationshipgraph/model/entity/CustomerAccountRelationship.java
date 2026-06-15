package com.example.relationshipgraph.model.entity;

import com.example.relationshipgraph.model.converter.CustomerTypeConverter;
import com.example.relationshipgraph.model.enums.CustomerType;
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
@Table(name = "MB_CUSTOMER_ACCOUNT_RELATIONSHIP")
@IdClass(CustomerAccountRelationshipId.class)
public class CustomerAccountRelationship extends BaseAuditEntity {

    @Id
    @Column(name = "CUSTOMER_NUMBER", length = 50, nullable = false)
    private String customerNumber;

    @Id
    @Column(name = "ACCOUNT_NUMBER", length = 50, nullable = false)
    private String accountNumber;

    @Column(name = "CUSTOMER_TYPE", length = 50)
    @Convert(converter = CustomerTypeConverter.class)
    private CustomerType customerType;

    @Column(name = "JOIN_HOLDER_TYPE", length = 30)
    private String joinHolderType;

    @Column(name = "STATUS", length = 20)
    private String status;
}
