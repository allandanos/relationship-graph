package com.example.relationshipgraph.repository;

import com.example.relationshipgraph.model.entity.CustomerAccountRelationship;
import com.example.relationshipgraph.model.entity.CustomerAccountRelationshipId;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface CustomerAccountRelationshipRepository extends JpaRepository<CustomerAccountRelationship, CustomerAccountRelationshipId> {

    @Query("SELECT car FROM CustomerAccountRelationship car WHERE car.accountNumber IN " +
           "(SELECT car2.accountNumber FROM CustomerAccountRelationship car2 WHERE car2.customerNumber = :customerNumber)")
    List<CustomerAccountRelationship> findCoHolders(@Param("customerNumber") String customerNumber);

    List<CustomerAccountRelationship> findByAccountNumberIn(List<String> accountNumbers);

    List<CustomerAccountRelationship> findByCustomerNumberIn(List<String> customerNumbers);
}
