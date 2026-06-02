package com.example.relationshipgraph.repository;

import com.example.relationshipgraph.model.entity.NonDepositorRetailCustomer;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface NonDepositorRetailRepository extends JpaRepository<NonDepositorRetailCustomer, String> {

    List<NonDepositorRetailCustomer> findByCustomerNumberIn(List<String> customerNumbers);
}
