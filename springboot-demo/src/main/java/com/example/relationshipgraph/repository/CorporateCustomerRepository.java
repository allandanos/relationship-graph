package com.example.relationshipgraph.repository;

import com.example.relationshipgraph.model.entity.CorporateCustomer;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CorporateCustomerRepository extends JpaRepository<CorporateCustomer, String> {

    List<CorporateCustomer> findByCustomerNumberIn(List<String> customerNumbers);
}
