package com.example.relationshipgraph.service;

import com.example.relationshipgraph.model.dto.*;
import com.example.relationshipgraph.model.entity.*;
import com.example.relationshipgraph.model.enums.CounterPartyType;
import com.example.relationshipgraph.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.CacheManager;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import org.springframework.cache.CacheManager;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.concurrent.CompletableFuture;
import java.util.function.Function;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class GraphService {

    private static final int ORACLE_IN_LIMIT = 999;

    private final BfsService bfsService;
    private final RelatedPartyRepository relatedPartyRepository;
    private final CustomerAccountRelationshipRepository customerAccountRelationshipRepository;
    private final RetailCustomerRepository retailCustomerRepository;
    private final CorporateCustomerRepository corporateCustomerRepository;
    private final NonDepositorRetailRepository nonDepositorRetailRepository;
    private final NonDepositorCorporateRepository nonDepositorCorporateRepository;
    private final CacheManager cacheManager;

    @CacheEvict(value = "graph", allEntries = true)
    public void evictGraphCache() {
        bfsService.refresh();
        log.info("Graph cache evicted (Spring + BFS adjacency)");
    }

    // ── Eager-load graph building ──

    @Cacheable(value = "graph", key = "#request.rootCustomer + '|' + #request.maxDegree")
    @Transactional(readOnly = true)
    public GraphResponse buildGraph(GraphPageRequest request) {
        String rootCustomer = request.getRootCustomer();
        int maxDegree = request.getMaxDegree();

        log.debug("Building graph: root={}, maxDegree={}", rootCustomer, maxDegree);
        long start = System.currentTimeMillis();

        // Full BFS from root up to maxDegree
        BfsResult bfs = bfsService.computeBfs(rootCustomer, maxDegree);
        Map<String, Integer> degrees = bfs.getNodeDegrees();
        Set<String> visibleNodeIds = bfs.getAllVisited();

        // Resolve node data with degree-from-root
        List<String> visibleList = new ArrayList<>(visibleNodeIds);
        List<NodeDTO> nodes = buildNodesWithDegree(visibleList, degrees);

        // Build all links between visible nodes
        List<LinkDTO> links = buildLinksForVisibleNodes(visibleNodeIds, null);

        // Degree distribution
        Map<String, Integer> degreeDistribution = new LinkedHashMap<>();
        for (int d = 1; d <= maxDegree; d++) {
            int count = 0;
            for (Integer deg : degrees.values()) {
                if (deg == d) count++;
            }
            if (count > 0) degreeDistribution.put(String.valueOf(d), count);
        }

        MetaDTO meta = MetaDTO.builder()
                .totalNodes(nodes.size())
                .totalLinks(links.size())
                .maxDepth(maxDegree)
                .degreeDistribution(degreeDistribution)
                .totalReachable(visibleNodeIds.size())
                .build();

        long totalTime = System.currentTimeMillis() - start;
        log.debug("Graph built: {} nodes, {} links in {}ms", nodes.size(), links.size(), totalTime);

        return GraphResponse.builder()
                .version("1.0")
                .generatedAt(LocalDateTime.now().format(DateTimeFormatter.ISO_DATE_TIME))
                .rootCustomer(rootCustomer)
                .nodes(nodes)
                .links(links)
                .meta(meta)
                .build();
    }

    // ── SSE streaming ──

    @Transactional(readOnly = true)
    public void streamGraph(SseEmitter emitter, String rootCustomer, int maxDegree) {
        CompletableFuture.runAsync(() -> {
            try {
                doStreamGraph(emitter, rootCustomer, maxDegree);
            } catch (Exception e) {
                log.error("SSE stream failed", e);
                emitter.completeWithError(e);
            }
        });

        emitter.onCompletion(() -> log.debug("SSE stream completed: root={}", rootCustomer));
        emitter.onTimeout(() -> log.warn("SSE stream timed out: root={}", rootCustomer));
        emitter.onError(e -> log.error("SSE stream error: root={}", rootCustomer, e));
    }

    private void doStreamGraph(SseEmitter emitter, String rootCustomer, int maxDegree) throws Exception {
        log.debug("Streaming graph: root={}, maxDegree={}", rootCustomer, maxDegree);
        long start = System.currentTimeMillis();

        // 1. BFS (fast — uses cached adjacency list)
        BfsResult bfs = bfsService.computeBfs(rootCustomer, maxDegree);
        Map<String, Integer> degrees = bfs.getNodeDegrees();
        Set<String> allVisited = bfs.getAllVisited();

        // 2. Group node IDs by degree
        Map<Integer, List<String>> byDegree = new LinkedHashMap<>();
        for (Map.Entry<String, Integer> entry : degrees.entrySet()) {
            byDegree.computeIfAbsent(entry.getValue(), k -> new ArrayList<>()).add(entry.getKey());
        }

        // 3. Compute degree distribution
        Map<String, Integer> degreeDistribution = new LinkedHashMap<>();
        for (int d = 1; d <= maxDegree; d++) {
            List<String> atDegree = byDegree.getOrDefault(d, Collections.emptyList());
            if (!atDegree.isEmpty()) degreeDistribution.put(String.valueOf(d), atDegree.size());
        }

        // 4. Send meta event IMMEDIATELY after BFS — frontend shows streaming indicator
        Map<String, Object> meta = new LinkedHashMap<>();
        meta.put("totalNodes", allVisited.size());
        meta.put("totalLinks", 0); // updated in complete event
        meta.put("maxDepth", maxDegree);
        meta.put("degreeDistribution", degreeDistribution);
        meta.put("totalReachable", allVisited.size());
        meta.put("rootCustomer", rootCustomer);

        emitter.send(SseEmitter.event()
                .name("meta")
                .data(meta, MediaType.APPLICATION_JSON));

        // 5. Build all links (single DB query pass for all visible nodes)
        List<LinkDTO> allLinks = buildLinksForVisibleNodes(allVisited, null);

        // 6. Stream nodes and links degree-by-degree
        for (int d = 0; d <= maxDegree; d++) {
            List<String> idsAtDegree = byDegree.getOrDefault(d, Collections.emptyList());
            if (idsAtDegree.isEmpty()) continue;

            // Resolve node data for this degree (slow DB queries)
            List<NodeDTO> nodes = buildNodesWithDegree(idsAtDegree, degrees);

            // Send nodes event
            Map<String, Object> nodesPayload = new LinkedHashMap<>();
            nodesPayload.put("degree", d);
            nodesPayload.put("nodes", nodes);

            emitter.send(SseEmitter.event()
                    .name("nodes")
                    .data(nodesPayload, MediaType.APPLICATION_JSON));

            // Send links where at least one endpoint is at this degree
            // and the other endpoint is at <= this degree (avoid duplicates)
            Set<String> upToThisDegree = new HashSet<>();
            for (int pd = 0; pd <= d; pd++) {
                upToThisDegree.addAll(byDegree.getOrDefault(pd, Collections.emptyList()));
            }

            List<LinkDTO> linksAtDegree = new ArrayList<>();
            Set<String> seenLinks = new HashSet<>();
            for (LinkDTO link : allLinks) {
                String src = link.getSource();
                String tgt = link.getTarget();
                String pairKey = src.compareTo(tgt) < 0 ? src + "::" + tgt : tgt + "::" + src;
                if (seenLinks.contains(pairKey)) continue;

                boolean srcAtThisDegree = idsAtDegree.contains(src);
                boolean tgtAtThisDegree = idsAtDegree.contains(tgt);
                if ((srcAtThisDegree || tgtAtThisDegree)
                        && upToThisDegree.contains(src) && upToThisDegree.contains(tgt)) {
                    linksAtDegree.add(link);
                    seenLinks.add(pairKey);
                }
            }

            if (!linksAtDegree.isEmpty()) {
                Map<String, Object> linksPayload = new LinkedHashMap<>();
                linksPayload.put("links", linksAtDegree);

                emitter.send(SseEmitter.event()
                        .name("links")
                        .data(linksPayload, MediaType.APPLICATION_JSON));
            }
        }

        // 7. Send complete with final link count
        Map<String, Object> completePayload = new LinkedHashMap<>();
        completePayload.put("totalNodes", allVisited.size());
        completePayload.put("totalLinks", allLinks.size());

        emitter.send(SseEmitter.event()
                .name("complete")
                .data(completePayload, MediaType.APPLICATION_JSON));

        long totalTime = System.currentTimeMillis() - start;
        log.debug("SSE stream complete: {} nodes, {} links in {}ms", allVisited.size(), allLinks.size(), totalTime);

        emitter.complete();
    }

    // ── Build nodes with degree-from-focal ──

    private List<NodeDTO> buildNodesWithDegree(List<String> idList, Map<String, Integer> degreeFromFocal) {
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

        // Collect IDs unresolved by the 4 customer tables
        Set<String> resolvedIds = new HashSet<>();
        resolvedIds.addAll(retailMap.keySet());
        resolvedIds.addAll(corporateMap.keySet());
        resolvedIds.addAll(nonDepRetailMap.keySet());
        resolvedIds.addAll(nonDepCorpMap.keySet());

        Map<String, RelatedParty> unstructuredMap = Collections.emptyMap();
        List<String> unresolvedIds = idList.stream()
                .filter(id -> !resolvedIds.contains(id))
                .collect(Collectors.toList());
        if (!unresolvedIds.isEmpty()) {
            unstructuredMap = findInChunks(unresolvedIds,
                    relatedPartyRepository::findByRelatedPartyNumberIn)
                    .stream()
                    .filter(rp -> rp.getFirstName() != null || rp.getCommercialName() != null)
                    .collect(Collectors.toMap(RelatedParty::getRelatedPartyNumber, rp -> rp, (a, b) -> a));
        }

        List<NodeDTO> nodes = new ArrayList<>(idList.size());
        for (String id : idList) {
            NodeDTO node = resolveNode(id, retailMap, corporateMap, nonDepRetailMap, nonDepCorpMap, unstructuredMap);
            node.setDegree(degreeFromFocal.getOrDefault(id, -1));
            nodes.add(node);
        }
        return nodes;
    }

    // ── Build links for visible nodes only (with type filtering) ──

    private List<LinkDTO> buildLinksForVisibleNodes(Set<String> visibleNodeIds, Set<String> allowedLinkTypes) {
        List<String> visibleList = new ArrayList<>(visibleNodeIds);

        // Fetch relationships between visible nodes
        List<RelatedParty> allRelationships = findInChunks(visibleList,
                relatedPartyRepository::findByCustomerNumberIn)
                .stream()
                .filter(rp -> visibleNodeIds.contains(rp.getRelatedPartyNumber()))
                .collect(Collectors.toList());

        // Joint holders
        List<CustomerAccountRelationship> allCarRels = findInChunks(visibleList,
                customerAccountRelationshipRepository::findByCustomerNumberIn);

        Set<String> jointAccountNumbers = allCarRels.stream()
                .filter(car -> car.getJoinHolderType() != null && !car.getJoinHolderType().isEmpty())
                .map(CustomerAccountRelationship::getAccountNumber)
                .collect(Collectors.toSet());

        List<CustomerAccountRelationship> jointHolderRels = jointAccountNumbers.isEmpty()
                ? Collections.emptyList()
                : findInChunks(new ArrayList<>(jointAccountNumbers),
                        customerAccountRelationshipRepository::findByAccountNumberIn);

        // Build links with type filtering
        return buildLinks(allRelationships, jointHolderRels, visibleNodeIds, allowedLinkTypes);
    }

    // ── Link type filtering helpers ──

    private Set<CounterPartyType> mapLinkTypesToCounterPartyTypes(Set<String> linkTypes) {
        if (linkTypes == null || linkTypes.isEmpty()) return null;
        Set<CounterPartyType> result = new HashSet<>();
        if (linkTypes.contains("CPT_PERSREL")) result.add(CounterPartyType.CPT_PERSREL);
        if (linkTypes.contains("CPT_AUTHREP")) result.add(CounterPartyType.CPT_AUTHREP);
        if (linkTypes.contains("CPT_AUTHSIG")) {
            result.add(CounterPartyType.CPT_AUTHSIG);
            result.add(CounterPartyType.CPT_DIRECTOR);
            result.add(CounterPartyType.CPT_OFFICER);
        }
        if (linkTypes.contains("CPT_BENOWNER")) result.add(CounterPartyType.CPT_BENOWNER);
        // Any PERSREL subtype maps back to CPT_PERSREL
        Set<String> persrelSubtypes = new HashSet<>(Arrays.asList(
                "RT-PER", "RT-BUSASSOC", "RT-ATTORNEY", "RT-CHILD",
                "RT-GUARDIAN", "RT-PARENT", "RT-PARTNER", "RT-RELATIVE",
                "RT-SPOUSE", "RT-WARD"));
        for (String subtype : persrelSubtypes) {
            if (linkTypes.contains(subtype)) result.add(CounterPartyType.CPT_PERSREL);
        }
        // BIZREL and its subtypes map back to CPT_BIZREL
        if (linkTypes.contains("CPT_BIZREL")
                || linkTypes.contains("BRT_C") || linkTypes.contains("BRT_S")
                || linkTypes.contains("BRT_JV") || linkTypes.contains("CPT_BIZREL")
                || linkTypes.contains("CPT_BIZREL")) {
            result.add(CounterPartyType.CPT_BIZREL);
        }
        Set<String> bizrelSubtypes = new HashSet<>(Arrays.asList("BRT_JV", "BRT_S", "BRT_C"));
        for (String subtype : bizrelSubtypes) {
            if (linkTypes.contains(subtype)) result.add(CounterPartyType.CPT_BIZREL);
        }
        return result;
    }

    // ── Chunked query helper ──

    private <T> List<T> findInChunks(List<String> ids, Function<List<String>, List<T>> finder) {
        if (ids.isEmpty()) return Collections.emptyList();
        if (ids.size() <= ORACLE_IN_LIMIT) return finder.apply(ids);
        List<T> result = new ArrayList<>(ids.size());
        for (int i = 0; i < ids.size(); i += ORACLE_IN_LIMIT) {
            int end = Math.min(i + ORACLE_IN_LIMIT, ids.size());
            result.addAll(finder.apply(ids.subList(i, end)));
        }
        return result;
    }

    // ── Node resolution ──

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

        Set<String> resolvedIds = new HashSet<>();
        resolvedIds.addAll(retailMap.keySet());
        resolvedIds.addAll(corporateMap.keySet());
        resolvedIds.addAll(nonDepRetailMap.keySet());
        resolvedIds.addAll(nonDepCorpMap.keySet());

        Map<String, RelatedParty> unstructuredMap = Collections.emptyMap();
        List<String> unresolvedIds = idList.stream()
                .filter(id -> !resolvedIds.contains(id))
                .collect(Collectors.toList());
        if (!unresolvedIds.isEmpty()) {
            unstructuredMap = findInChunks(unresolvedIds,
                    relatedPartyRepository::findByRelatedPartyNumberIn)
                    .stream()
                    .filter(rp -> rp.getFirstName() != null || rp.getCommercialName() != null)
                    .collect(Collectors.toMap(RelatedParty::getRelatedPartyNumber, rp -> rp, (a, b) -> a));
        }

        List<NodeDTO> nodes = new ArrayList<>(idList.size());
        for (String id : idList) {
            nodes.add(resolveNode(id, retailMap, corporateMap, nonDepRetailMap, nonDepCorpMap, unstructuredMap));
        }
        return nodes;
    }

    private NodeDTO resolveNode(String id,
                                Map<String, RetailCustomer> retailMap,
                                Map<String, CorporateCustomer> corporateMap,
                                Map<String, NonDepositorRetailCustomer> nonDepRetailMap,
                                Map<String, NonDepositorCorporateCustomer> nonDepCorpMap,
                                Map<String, RelatedParty> unstructuredMap) {
        RetailCustomer retail = retailMap.get(id);
        if (retail != null) {
            return NodeDTO.builder()
                    .id(id)
                    .name(joinNonEmpty(retail.getFirstName(), retail.getLastName()))
                    .email(retail.getEmail())
                    .avatar(null)
                    .type("retail")
                    .tags(buildTags(retail))
                    .metadata(buildRetailMetadata(
                            retail.getMobileNumber(), retail.getTinId(),
                            retail.getBirthDate(), retail.getNationality(),
                            retail.getSex(), retail.getCivilStatus(),
                            retail.getJobTitle(), retail.getNameOfEmployer(),
                            retail.getAddressLine1(), retail.getAddressLine2(),
                            retail.getCityText(), retail.getProvinceDistrictText(),
                            retail.getZipCode(), retail.getCountry(),
                            retail.getCustomerStatus(), retail.getCreatedDate()))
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
                    .tags(buildCommercialTags(corp.getCustomerStatus()))
                    .metadata(buildCommercialMetadata(
                            corp.getTin(), corp.getRegisteredDate(),
                            corp.getCountryRegistered(), corp.getSecRegistration(),
                            corp.getNatureBusiness(), corp.getBusinessSize(),
                            corp.getCustomerStatus(), corp.getCreatedDate()))
                    .build();
        }

        NonDepositorRetailCustomer ndRetail = nonDepRetailMap.get(id);
        if (ndRetail != null) {
            return NodeDTO.builder()
                    .id(id)
                    .name(joinNonEmpty(ndRetail.getFirstName(), ndRetail.getLastName()))
                    .email(ndRetail.getEmail())
                    .avatar(null)
                    .type("retail")
                    .tags(Collections.<String>emptyList())
                    .metadata(buildRetailMetadata(
                            ndRetail.getMobileNumber(), ndRetail.getTinId(),
                            ndRetail.getBirthDate(), ndRetail.getNationality(),
                            ndRetail.getSex(), ndRetail.getCivilStatus(),
                            ndRetail.getJobTitle(), null,
                            ndRetail.getAddressLine1(), ndRetail.getAddressLine2(),
                            ndRetail.getCityText(), ndRetail.getProvinceDistrictText(),
                            ndRetail.getZipCode(), ndRetail.getCountry(),
                            null, ndRetail.getCreatedDate()))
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
                    .metadata(buildCommercialMetadata(
                            ndCorp.getTin(), ndCorp.getRegisteredDate(),
                            ndCorp.getCountryRegistered(), ndCorp.getSecRegistration(),
                            ndCorp.getNatureBusiness(), null,
                            null, ndCorp.getCreatedDate()))
                    .build();
        }

        // Fallback: unstructured party data stored in MB_RELATED_PARTIES
        RelatedParty unstructured = unstructuredMap.get(id);
        if (unstructured != null) {
            if (unstructured.getCommercialName() != null && !unstructured.getCommercialName().isEmpty()) {
                return NodeDTO.builder()
                        .id(id)
                        .name(unstructured.getCommercialName())
                        .email(null)
                        .avatar(null)
                        .type("commercial")
                        .tags(Collections.<String>emptyList())
                        .metadata(buildCommercialMetadata(
                                unstructured.getRpTin(), unstructured.getRegisteredDate(),
                                unstructured.getCountryRegistered(), unstructured.getSecRegistration(),
                                unstructured.getNatureBusiness(), null,
                                null, unstructured.getCreatedDate()))
                        .build();
            }
            return NodeDTO.builder()
                    .id(id)
                    .name(joinNonEmpty(unstructured.getFirstName(), unstructured.getLastName()))
                    .email(unstructured.getEmail())
                    .avatar(null)
                    .type("retail")
                    .tags(Collections.<String>emptyList())
                    .metadata(buildRetailMetadata(
                            unstructured.getMobileNumber(), unstructured.getTinId(),
                            unstructured.getBirthDate(), unstructured.getNationality(),
                            unstructured.getSex(), unstructured.getCivilStatus(),
                            unstructured.getJobTitle(), null,
                            unstructured.getAddressLine1(), unstructured.getAddressLine2(),
                            unstructured.getCityText(), unstructured.getProvinceDistrictText(),
                            unstructured.getZipCode(), unstructured.getCountry(),
                            null, unstructured.getCreatedDate()))
                    .build();
        }

        return NodeDTO.builder()
                .id(id)
                .name(id)
                .type("retail")
                .tags(Collections.<String>emptyList())
                .metadata(Collections.<String, String>emptyMap())
                .build();
    }

    private List<String> buildTags(RetailCustomer retail) {
        List<String> tags = new ArrayList<>();
        if ("Y".equals(retail.getWithBeneficialOwner())) tags.add("has-bo");
        if ("Y".equals(retail.getWithAuthorizedRep())) tags.add("has-auth-rep");
        if ("Y".equals(retail.getWithAuthorizedAsig())) tags.add("has-auth-sig");
        if (retail.getCustomerStatus() != null && !retail.getCustomerStatus().isEmpty()) {
            tags.add(retail.getCustomerStatus().toLowerCase());
        }
        return tags;
    }

    private List<String> buildCommercialTags(String customerStatus) {
        List<String> tags = new ArrayList<>();
        tags.add("enterprise");
        if (customerStatus != null && !customerStatus.isEmpty()) {
            tags.add(customerStatus.toLowerCase());
        }
        return tags;
    }

    private Map<String, String> buildRetailMetadata(
            String mobileNumber, String tinId,
            java.time.LocalDate birthDate, String nationality,
            String sex, String civilStatus,
            String jobTitle, String employer,
            String address1, String address2,
            String city, String province, String zip, String country,
            String customerStatus, LocalDateTime joinedAt) {
        Map<String, String> meta = new LinkedHashMap<>();
        putIfPresent(meta, "mobileNumber", mobileNumber);
        putIfPresent(meta, "tinId", tinId);
        if (birthDate != null) meta.put("birthDate", birthDate.format(DateTimeFormatter.ISO_DATE));
        putIfPresent(meta, "nationality", nationality);
        putIfPresent(meta, "sex", sex);
        putIfPresent(meta, "civilStatus", civilStatus);
        putIfPresent(meta, "jobTitle", jobTitle);
        putIfPresent(meta, "employer", employer);
        String address = buildAddress(address1, address2, city, province, zip, country);
        putIfPresent(meta, "address", address);
        putIfPresent(meta, "customerStatus", customerStatus);
        if (joinedAt != null) meta.put("joinedAt", joinedAt.format(DateTimeFormatter.ISO_DATE));
        return meta;
    }

    private Map<String, String> buildCommercialMetadata(
            String tin, java.time.LocalDate registeredDate,
            String countryRegistered, String secRegistration,
            String natureBusiness, String businessSize,
            String customerStatus, LocalDateTime joinedAt) {
        Map<String, String> meta = new LinkedHashMap<>();
        putIfPresent(meta, "tin", tin);
        if (registeredDate != null) meta.put("registeredDate", registeredDate.format(DateTimeFormatter.ISO_DATE));
        putIfPresent(meta, "countryRegistered", countryRegistered);
        putIfPresent(meta, "secRegistration", secRegistration);
        putIfPresent(meta, "natureBusiness", natureBusiness);
        putIfPresent(meta, "businessSize", businessSize);
        putIfPresent(meta, "customerStatus", customerStatus);
        if (joinedAt != null) meta.put("joinedAt", joinedAt.format(DateTimeFormatter.ISO_DATE));
        return meta;
    }

    private void putIfPresent(Map<String, String> map, String key, String value) {
        if (value != null && !value.isEmpty()) {
            map.put(key, value);
        }
    }

    private String buildAddress(String line1, String line2, String city, String province, String zip, String country) {
        StringBuilder sb = new StringBuilder();
        if (line1 != null && !line1.isEmpty()) sb.append(line1);
        if (line2 != null && !line2.isEmpty()) {
            if (sb.length() > 0) sb.append(", ");
            sb.append(line2);
        }
        String cityProvince = joinNonEmpty(city, province);
        if (!cityProvince.isEmpty()) {
            if (sb.length() > 0) sb.append(", ");
            sb.append(cityProvince);
        }
        if (zip != null && !zip.isEmpty()) {
            if (sb.length() > 0) sb.append(" ");
            sb.append(zip);
        }
        if (country != null && !country.isEmpty()) {
            if (sb.length() > 0) sb.append(", ");
            sb.append(country);
        }
        return sb.toString();
    }

    // ── Link building ──

    private List<LinkDTO> buildLinks(List<RelatedParty> relationships,
                                     List<CustomerAccountRelationship> jointRels,
                                     Set<String> visitedNodes) {
        return buildLinks(relationships, jointRels, visitedNodes, null);
    }

    private List<LinkDTO> buildLinks(List<RelatedParty> relationships,
                                     List<CustomerAccountRelationship> jointRels,
                                     Set<String> visitedNodes,
                                     Set<String> allowedLinkTypes) {
        List<LinkDTO> links = new ArrayList<>();
        Set<String> seenLinks = new HashSet<>();

        for (RelatedParty rp : relationships) {
            String source = rp.getCustomerNumber();
            String target = rp.getRelatedPartyNumber();
            if (!visitedNodes.contains(source) || !visitedNodes.contains(target)) continue;

            String linkType = mapCounterPartyTypeToLinkType(rp.getRelatedPartyType(), rp.getRelationshipType());

            // Filter by allowed types if specified (map link type to high-level filter type)
            if (allowedLinkTypes != null && !allowedLinkTypes.isEmpty()
                    && !allowedLinkTypes.contains(mapToFilterType(linkType))) {
                continue;
            }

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
        boolean includeJointOr = allowedLinkTypes == null || allowedLinkTypes.isEmpty()
                || allowedLinkTypes.contains("JOINT_HOLDER_OR");
        boolean includeJointAnd = allowedLinkTypes == null || allowedLinkTypes.isEmpty()
                || allowedLinkTypes.contains("JOINT_HOLDER_AND");

        if (includeJointOr || includeJointAnd) {
            Map<String, List<CustomerAccountRelationship>> byAccount = jointRels.stream()
                    .collect(Collectors.groupingBy(CustomerAccountRelationship::getAccountNumber));

            for (Map.Entry<String, List<CustomerAccountRelationship>> entry : byAccount.entrySet()) {
                List<CustomerAccountRelationship> holders = entry.getValue();
                if (holders.size() < 2) continue;

                String jointType = holders.get(0).getJoinHolderType();
                String linkType = "OR".equalsIgnoreCase(jointType) ? "JOINT_HOLDER_OR" : "JOINT_HOLDER_AND";

                if ("JOINT_HOLDER_OR".equals(linkType) && !includeJointOr) continue;
                if ("JOINT_HOLDER_AND".equals(linkType) && !includeJointAnd) continue;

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
        }

        return links;
    }

    private String mapCounterPartyTypeToLinkType(CounterPartyType type, String relationshipType) {
        // Prefer the specific subtype when available
        if (relationshipType != null && !relationshipType.isEmpty()) {
            return relationshipType;
        }
        switch (type) {
            case CPT_PERSREL:
                return "CPT_PERSREL";
            case CPT_BENOWNER:
                return "CPT_BENOWNER";
            case CPT_AUTHREP:
                return "CPT_AUTHREP";
            case CPT_AUTHSIG:
            case CPT_DIRECTOR:
            case CPT_OFFICER:
                return "CPT_AUTHSIG";
            case CPT_BIZREL:
                return "CPT_BIZREL";
            default:
                return "CPT_PERSREL";
        }
    }

    private String mapToFilterType(String linkType) {
        switch (linkType) {
            case "CPT_BENOWNER":
                return "CPT_BENOWNER";
            case "CPT_AUTHREP":
                return "CPT_AUTHREP";
            case "CPT_AUTHSIG":
                return "CPT_AUTHSIG";
            case "CPT_PERSREL":
                return "CPT_PERSREL";
            case "CPT_BIZREL":
                return "CPT_BIZREL";
            case "JOINT_HOLDER_OR":
            case "JOINT_HOLDER_AND":
                return "JOINT_HOLDER";
            default:
                if (linkType.startsWith("RT-")) return "CPT_PERSREL";
                if (linkType.startsWith("BRT_")) return "CPT_BIZREL";
                return linkType;
        }
    }

    private double computeStrength(RelatedParty rp) {
        if (rp.getRelatedPartyType() == CounterPartyType.CPT_BENOWNER && rp.getBenownerOwnership() != null) {
            return rp.getBenownerOwnership().doubleValue() / 100.0;
        }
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
