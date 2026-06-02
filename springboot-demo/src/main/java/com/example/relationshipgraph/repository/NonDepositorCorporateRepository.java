package com.example.relationshipgraph.repository;

import com.example.relationshipgraph.model.entity.NonDepositorCorporateCustomer;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface NonDepositorCorporateRepository extends JpaRepository<NonDepositorCorporateCustomer, String> {

    List<NonDepositorCorporateCustomer> findByCustomerNumberIn(List<String> customerNumbers);
}
