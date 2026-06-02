package com.example.relationshipgraph.service;

import com.example.relationshipgraph.model.dto.*;
import com.example.relationshipgraph.model.entity.*;
import com.example.relationshipgraph.model.enums.CounterPartyType;
import com.example.relationshipgraph.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class GraphService {

    private static final int ORACLE_IN_LIMIT = 999;

    private final RelatedPartyRepository relatedPartyRepository;
    private final CustomerAccountRelationshipRepository customerAccountRelationshipRepository;
    private final RetailCustomerRepository retailCustomerRepository;
    private final CorporateCustomerRepository corporateCustomerRepository;
    private final NonDepositorRetailRepository nonDepositorRetailRepository;
    private final NonDepositorCorporateRepository nonDepositorCorporateRepository;

    @Cacheable(value = "graph", key = "{#rootCustomer, #maxDegree}")
    @Transactional(readOnly = true)
    public GraphResponse buildGraph(String rootCustomer, int maxDegree) {
        log.debug("Building graph for root={}, maxDegree={}", rootCustomer, maxDegree);
        long start = System.currentTimeMillis();

        // ── Phase 1: BFS traversal with lightweight ID-only queries ──
        Map<String, Integer> nodeDegrees = new LinkedHashMap<>();
        Set<String> visited = new LinkedHashSet<>();
        visited.add(rootCustomer);
        nodeDegrees.put(rootCustomer, 0);

        Set<String> frontier = new LinkedHashSet<>();
        frontier.add(rootCustomer);

        for (int degree = 1; degree <= maxDegree && !frontier.isEmpty(); degree++) {
            List<String> frontierList = new ArrayList<>(frontier);
            int finalDegree = degree;

            // Forward: customerNumber → relatedPartyNumber (uses PK index)
            List<Object[]> fwdPairs = findInChunks(frontierList,
                    relatedPartyRepository::findIdPairsByCustomerNumberIn);
            // Reverse: relatedPartyNumber → customerNumber (uses new idx_rp_related_party_num)
            List<Object[]> revPairs = findInChunks(frontierList,
                    relatedPartyRepository::findIdPairsByRelatedPartyNumberIn);

            Set<String> nextFrontier = new LinkedHashSet<>();
            for (Object[] pair : fwdPairs) {
                if (visited.add((String) pair[1])) {
                    nodeDegrees.put((String) pair[1], finalDegree);
                    nextFrontier.add((String) pair[1]);
                }
            }
            for (Object[] pair : revPairs) {
                if (visited.add((String) pair[0])) {
                    nodeDegrees.put((String) pair[0], finalDegree);
                    nextFrontier.add((String) pair[0]);
                }
            }
            frontier = nextFrontier;
        }

        long bfsTime = System.currentTimeMillis() - start;
        log.debug("BFS: {} nodes discovered in {}ms", visited.size(), bfsTime);

        List<String> visitedList = new ArrayList<>(visited);

        // ── Phase 2: Fetch full data only for visited nodes ──

        // Relationships between visited nodes (full entities for link building)
        List<RelatedParty> allRelationships = findInChunks(visitedList,
                relatedPartyRepository::findByCustomerNumberIn)
                .stream()
                .filter(rp -> visited.contains(rp.getRelatedPartyNumber()))
                .collect(Collectors.toList());

        // Joint holders (2 batched queries instead of N+1)
        List<CustomerAccountRelationship> allCarRels = findInChunks(visitedList,
                customerAccountRelationshipRepository::findByCustomerNumberIn);

        Set<String> jointAccountNumbers = allCarRels.stream()
                .filter(car -> car.getJoinHolderType() != null && !car.getJoinHolderType().isEmpty())
                .map(CustomerAccountRelationship::getAccountNumber)
                .collect(Collectors.toSet());

        List<CustomerAccountRelationship> jointHolderRels = jointAccountNumbers.isEmpty()
                ? Collections.emptyList()
                : findInChunks(new ArrayList<>(jointAccountNumbers),
                        customerAccountRelationshipRepository::findByAccountNumberIn);

        // Node details (4 chunked queries)
        List<NodeDTO> nodes = buildNodes(visitedList);

        // Build links
        List<LinkDTO> links = buildLinks(allRelationships, jointHolderRels, visited);

        // Compute meta
        Map<String, Integer> degreeDistribution = new LinkedHashMap<>();
        for (int d = 1; d <= maxDegree; d++) {
            int count = 0;
            for (Integer deg : nodeDegrees.values()) {
                if (deg == d) count++;
            }
            if (count > 0) {
                degreeDistribution.put(String.valueOf(d), count);
            }
        }

        MetaDTO meta = MetaDTO.builder()
                .totalNodes(nodes.size())
                .totalLinks(links.size())
                .maxDepth(maxDegree)
                .degreeDistribution(degreeDistribution)
                .build();

        long totalTime = System.currentTimeMillis() - start;
        log.debug("Graph built: {} nodes, {} links in {}ms (BFS={}ms, fetch={}ms)",
                nodes.size(), links.size(), totalTime, bfsTime, totalTime - bfsTime);

        return GraphResponse.builder()
                .version("1.0")
                .generatedAt(LocalDateTime.now().format(DateTimeFormatter.ISO_DATE_TIME))
                .rootCustomer(rootCustomer)
                .nodes(nodes)
                .links(links)
                .meta(meta)
                .build();
    }

    /**
     * Splits IDs into chunks of <=999 to avoid Oracle ORA-01795.
     */
    private <T> List<T> findInChunks(List<String> ids, Function<List<String>, List<T>> finder) {
        if (ids.isEmpty()) {
            return Collections.emptyList();
        }
        if (ids.size() <= ORACLE_IN_LIMIT) {
            return finder.apply(ids);
        }
        List<T> result = new ArrayList<>(ids.size());
        for (int i = 0; i < ids.size(); i += ORACLE_IN_LIMIT) {
            int end = Math.min(i + ORACLE_IN_LIMIT, ids.size());
            result.addAll(finder.apply(ids.subList(i, end)));
        }
        return result;
    }

    private List<NodeDTO> buildNodes(List<String> idList) {
        Map<String, RetailCustomer> retailMap = findInChunks(idList,
                retailCustomerRepository::findByCustomerNumberIn)
                .stream().collect(Collectors.toMap(RetailCustomer::getCustomerNumber, r -> r));

        Map<String, CorporateCustomer> corporateMap = findInChunks(idList,
                corporateCustomerRepository::findByCustomerNumberIn)
                .stream().collect(Collectors.toMap(CorporateCustomer::getCustomerNumber, c -> c));

        Map<String, NonDepositorRetailCustomer> nonDepRetailMap = findInChunks(idList,
                nonDepositorRetailRepository::findByCustomerNumberIn)
                .stream().collect(Collectors.toMap(NonDepositorRetailCustomer::getCustomerNumber, r -> r));

        Map<String, NonDepositorCorporateCustomer> nonDepCorpMap = findInChunks(idList,
                nonDepositorCorporateRepository::findByCustomerNumberIn)
                .stream().collect(Collectors.toMap(NonDepositorCorporateCustomer::getCustomerNumber, c -> c));

        List<NodeDTO> nodes = new ArrayList<>(idList.size());
        for (String id : idList) {
            nodes.add(resolveNode(id, retailMap, corporateMap, nonDepRetailMap, nonDepCorpMap));
        }
        return nodes;
    }

    private NodeDTO resolveNode(String id,
                                Map<String, RetailCustomer> retailMap,
                                Map<String, CorporateCustomer> corporateMap,
                                Map<String, NonDepositorRetailCustomer> nonDepRetailMap,
                                Map<String, NonDepositorCorporateCustomer> nonDepCorpMap) {
        RetailCustomer retail = retailMap.get(id);
        if (retail != null) {
            String location = joinNonEmpty(retail.getCityText(), retail.getCountry());
            return NodeDTO.builder()
                    .id(id)
                    .name(joinNonEmpty(retail.getFirstName(), retail.getLastName()))
                    .email(retail.getEmail())
                    .avatar(null)
                    .type("retail")
                    .tags(buildTags(retail))
                    .metadata(buildMetadata(
                            retail.getNameOfEmployer(),
                            retail.getJobTitle(),
                            location,
                            retail.getCreatedDate()))
                    .build();
        }

        CorporateCustomer corp = corporateMap.get(id);
        if (corp != null) {
            return NodeDTO.builder()
                    .id(id)
                    .name(corp.getCommercialName())
                    .email(null)
                    .avatar(null)
                    .type("commercial")
                    .tags(Collections.singletonList("enterprise"))
                    .metadata(buildMetadata(
                            corp.getCommercialName(),
                            null,
                            corp.getCountryRegistered(),
                            corp.getCreatedDate()))
                    .build();
        }

        NonDepositorRetailCustomer ndRetail = nonDepRetailMap.get(id);
        if (ndRetail != null) {
            String location = joinNonEmpty(ndRetail.getCityText(), ndRetail.getCountry());
            return NodeDTO.builder()
                    .id(id)
                    .name(joinNonEmpty(ndRetail.getFirstName(), ndRetail.getLastName()))
                    .email(ndRetail.getEmail())
                    .avatar(null)
                    .type("retail")
                    .tags(Collections.<String>emptyList())
                    .metadata(buildMetadata(
                            null,
                            ndRetail.getJobTitle(),
                            location,
                            ndRetail.getCreatedDate()))
                    .build();
        }

        NonDepositorCorporateCustomer ndCorp = nonDepCorpMap.get(id);
        if (ndCorp != null) {
            return NodeDTO.builder()
                    .id(id)
                    .name(ndCorp.getCommercialName())
                    .email(null)
                    .avatar(null)
                    .type("commercial")
                    .tags(Collections.<String>emptyList())
                    .metadata(buildMetadata(
                            ndCorp.getCommercialName(),
                            null,
                            ndCorp.getCountryRegistered(),
                            ndCorp.getCreatedDate()))
                    .build();
        }

        return NodeDTO.builder()
                .id(id)
                .name(id)
                .type("retail")
                .tags(Collections.<String>emptyList())
                .metadata(buildMetadata(null, null, null, null))
                .build();
    }

    private List<String> buildTags(RetailCustomer retail) {
        List<String> tags = new ArrayList<>();
        if ("Y".equals(retail.getWithBeneficialOwner())) tags.add("has-bo");
        if ("Y".equals(retail.getWithAuthorizedRep())) tags.add("has-auth-rep");
        if (retail.getCustomerStatus() != null && !retail.getCustomerStatus().isEmpty()) {
            tags.add(retail.getCustomerStatus().toLowerCase());
        }
        return tags;
    }

    private Map<String, String> buildMetadata(String company, String title, String location, LocalDateTime joinedAt) {
        Map<String, String> meta = new LinkedHashMap<>();
        meta.put("company", company != null ? company : "");
        meta.put("title", title != null ? title : "");
        meta.put("location", location != null ? location : "");
        meta.put("joinedAt", joinedAt != null ? joinedAt.format(DateTimeFormatter.ISO_DATE_TIME) : "");
        return meta;
    }

    private List<LinkDTO> buildLinks(List<RelatedParty> relationships,
                                     List<CustomerAccountRelationship> jointRels,
                                     Set<String> visitedNodes) {
        List<LinkDTO> links = new ArrayList<>();
        Set<String> seenLinks = new HashSet<>();

        for (RelatedParty rp : relationships) {
            String source = rp.getCustomerNumber();
            String target = rp.getRelatedPartyNumber();
            if (!visitedNodes.contains(source) || !visitedNodes.contains(target)) continue;

            String linkType = mapCounterPartyTypeToLinkType(rp.getRelatedPartyType(), rp.getRelationshipType());
            String pairKey = source.compareTo(target) < 0 ? source + "::" + target : target + "::" + source;
            String dedupKey = pairKey + "::" + linkType;
            if (seenLinks.contains(dedupKey)) continue;
            seenLinks.add(dedupKey);

            links.add(LinkDTO.builder()
                    .source(source)
                    .target(target)
                    .type(linkType)
                    .strength(computeStrength(rp))
                    .since(rp.getCreatedDate() != null
                            ? rp.getCreatedDate().format(DateTimeFormatter.ISO_DATE)
                            : null)
                    .metadata(Collections.<String, String>emptyMap())
                    .build());
        }

        // Joint holder links
        Map<String, List<CustomerAccountRelationship>> byAccount = jointRels.stream()
                .collect(Collectors.groupingBy(CustomerAccountRelationship::getAccountNumber));

        for (Map.Entry<String, List<CustomerAccountRelationship>> entry : byAccount.entrySet()) {
            List<CustomerAccountRelationship> holders = entry.getValue();
            if (holders.size() < 2) continue;

            String jointType = holders.get(0).getJoinHolderType();
            String linkType = "OR".equalsIgnoreCase(jointType) ? "joint-holder-or" : "joint-holder-and";

            for (int i = 0; i < holders.size(); i++) {
                for (int j = i + 1; j < holders.size(); j++) {
                    String a = holders.get(i).getCustomerNumber();
                    String b = holders.get(j).getCustomerNumber();
                    if (!visitedNodes.contains(a) || !visitedNodes.contains(b)) continue;

                    String pairKey = a.compareTo(b) < 0 ? a + "::" + b : b + "::" + a;
                    String dedupKey = pairKey + "::" + linkType;
                    if (seenLinks.contains(dedupKey)) continue;
                    seenLinks.add(dedupKey);

                    Map<String, String> meta = new LinkedHashMap<>();
                    meta.put("accountRef", entry.getKey());

                    links.add(LinkDTO.builder()
                            .source(a)
                            .target(b)
                            .type(linkType)
                            .strength(0.7)
                            .since(holders.get(i).getCreatedDate() != null
                                    ? holders.get(i).getCreatedDate().format(DateTimeFormatter.ISO_DATE)
                                    : null)
                            .metadata(meta)
                            .build());
                }
            }
        }

        return links;
    }

    private String mapCounterPartyTypeToLinkType(CounterPartyType type, String relationshipType) {
        switch (type) {
            case CPT_PERSREL:
                return "personal-relationship";
            case CPT_BENOWNER:
                return "beneficial-owner";
            case CPT_AUTHREP:
                return "authorized-representative";
            case CPT_AUTHSIG:
            case CPT_DIRECTOR:
            case CPT_OFFICER:
                return "authorized-signatory";
            case CPT_BIZREL:
                if (relationshipType != null && !relationshipType.isEmpty()) {
                    return relationshipType;
                }
                return "business-client";
            default:
                return "personal-relationship";
        }
    }

    private double computeStrength(RelatedParty rp) {
        if (rp.getRelatedPartyType() == CounterPartyType.CPT_BENOWNER && rp.getBenownerOwnership() != null) {
            return rp.getBenownerOwnership().doubleValue() / 100.0;
        }
        // Deterministic strength based on source+target hash (cache-friendly)
        int hash = (rp.getCustomerNumber() + rp.getRelatedPartyNumber()).hashCode();
        return 0.5 + (Math.abs(hash) % 40) / 100.0;
    }

    private String joinNonEmpty(String... parts) {
        StringBuilder sb = new StringBuilder();
        for (String part : parts) {
            if (part != null && !part.isEmpty()) {
                if (sb.length() > 0) sb.append(" ");
                sb.append(part);
            }
        }
        return sb.toString();
    }
}
