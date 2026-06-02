package com.example.relationshipgraph.repository;

import com.example.relationshipgraph.model.entity.AccountMaster;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AccountMasterRepository extends JpaRepository<AccountMaster, String> {
}
