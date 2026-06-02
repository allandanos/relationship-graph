package com.example.relationshipgraph.repository;

import com.example.relationshipgraph.model.entity.RelatedParty;
import com.example.relationshipgraph.model.entity.RelatedPartyId;
import com.example.relationshipgraph.model.enums.CounterPartyType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface RelatedPartyRepository extends JpaRepository<RelatedParty, RelatedPartyId> {

    List<RelatedParty> findByCustomerNumberIn(List<String> customerNumbers);

    List<RelatedParty> findByRelatedPartyNumberIn(List<String> relatedPartyNumbers);

    @Query("SELECT DISTINCT rp.relatedPartyNumber FROM RelatedParty rp WHERE rp.customerNumber = :customerNumber")
    List<String> findRelatedPartyNumbers(@Param("customerNumber") String customerNumber);

    @Query("SELECT rp FROM RelatedParty rp WHERE rp.relatedPartyType = :type")
    List<RelatedParty> findByRelatedPartyType(@Param("type") CounterPartyType type);

    // Lightweight projection queries for BFS traversal (ID pairs only)
    @Query("SELECT rp.customerNumber, rp.relatedPartyNumber FROM RelatedParty rp WHERE rp.customerNumber IN :ids")
    List<Object[]> findIdPairsByCustomerNumberIn(@Param("ids") List<String> ids);

    @Query("SELECT rp.customerNumber, rp.relatedPartyNumber FROM RelatedParty rp WHERE rp.relatedPartyNumber IN :ids")
    List<Object[]> findIdPairsByRelatedPartyNumberIn(@Param("ids") List<String> ids);
}
