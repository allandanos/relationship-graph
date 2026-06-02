package com.example.relationshipgraph.repository;

import com.example.relationshipgraph.model.entity.RetailCustomer;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface RetailCustomerRepository extends JpaRepository<RetailCustomer, String> {

    List<RetailCustomer> findByCustomerNumberIn(List<String> customerNumbers);
}
