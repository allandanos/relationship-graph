package com.example.relationshipgraph.service;

import com.example.relationshipgraph.model.dto.*;
import com.example.relationshipgraph.model.entity.*;
import com.example.relationshipgraph.model.enums.CounterPartyType;
import com.example.relationshipgraph.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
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
    private static final int MAX_VISIBLE_NODES = 200;

    private final BfsService bfsService;
    private final RelatedPartyRepository relatedPartyRepository;
    private final CustomerAccountRelationshipRepository customerAccountRelationshipRepository;
    private final RetailCustomerRepository retailCustomerRepository;
    private final CorporateCustomerRepository corporateCustomerRepository;
    private final NonDepositorRetailRepository nonDepositorRetailRepository;
    private final NonDepositorCorporateRepository nonDepositorCorporateRepository;

    // ── Paginated graph building ──

    @Transactional(readOnly = true)
    public GraphResponse buildGraph(GraphPageRequest request) {
        String rootCustomer = request.getRootCustomer();
        String focalCustomer = request.getFocalCustomer() != null
                ? request.getFocalCustomer() : rootCustomer;
        int maxDegree = request.getMaxDegree();

        log.debug("Building paginated graph: root={}, focal={}, maxDegree={}, page={}",
                rootCustomer, focalCustomer, maxDegree, request.getDegree1Page());
        long start = System.currentTimeMillis();

        // Phase 1: BFS from root (for degree-from-root display + totalReachable)
        BfsResult rootBfs = bfsService.computeBfs(rootCustomer, maxDegree);

        // Phase 1b: BFS from focal for pagination tree (reuses cache when focal == root)
        BfsResult focalBfs = focalCustomer.equals(rootCustomer)
                ? rootBfs
                : bfsService.computeBfs(focalCustomer, maxDegree);

        Map<String, Integer> focalDegrees = focalBfs.getNodeDegrees();
        Map<String, List<String>> focalChildrenOf = focalBfs.getChildrenOf();

        // If focal is not in its own BFS tree (shouldn't happen), return empty
        if (!focalDegrees.containsKey(focalCustomer)) {
            return buildEmptyResponse(rootCustomer, focalCustomer, maxDegree);
        }

        Set<String> pinnedNodes = request.getPinnedNodes() != null
                ? request.getPinnedNodes() : Collections.emptySet();

        // Phase 1.5: Compute visible set with pagination from focal
        Set<String> visibleNodeIds = computeVisibleSet(
                focalCustomer, focalDegrees, focalChildrenOf,
                request.getDegree1Page(), request.getDegree1PageSize(),
                request.getDegree2PageSize(), maxDegree, pinnedNodes
        );

        // Ensure path from root to focal is always visible (trace BFS tree)
        List<String> focalPath = new ArrayList<>();
        focalPath.add(rootCustomer);
        if (!focalCustomer.equals(rootCustomer)) {
            Map<String, String> rootParentOf = rootBfs.getParentOf();
            LinkedList<String> pathFromFocal = new LinkedList<>();
            String current = focalCustomer;
            while (current != null && !current.equals(rootCustomer)) {
                pathFromFocal.addFirst(current);
                String parent = rootParentOf.get(current);
                if (parent != null) {
                    visibleNodeIds.add(parent);
                    current = parent;
                } else {
                    break;
                }
            }
            focalPath.addAll(pathFromFocal);
        }

        // Pagination metadata (from focal BFS tree)
        List<String> degree1Children = focalChildrenOf.getOrDefault(focalCustomer, Collections.emptyList());
        int degree1Total = degree1Children.size();
        int degree1TotalPages = Math.max(1, (int) Math.ceil((double) degree1Total / request.getDegree1PageSize()));
        int clampedPage = Math.max(0, Math.min(request.getDegree1Page(), degree1TotalPages - 1));

        // Degree from root for display (preserves true degree when navigating)
        Map<String, Integer> rootDegrees = rootBfs.getNodeDegrees();
        int focalDegFromRoot = rootDegrees.getOrDefault(focalCustomer, 0);
        Map<String, Integer> degreeFromRoot = new LinkedHashMap<>();
        for (String nodeId : visibleNodeIds) {
            Integer rootDeg = rootDegrees.get(nodeId);
            if (rootDeg != null) {
                degreeFromRoot.put(nodeId, rootDeg);
            } else {
                // Node discovered by focal BFS but not root BFS: approximate
                int degFromFocal = focalDegrees.getOrDefault(nodeId, 0);
                degreeFromRoot.put(nodeId, focalDegFromRoot + degFromFocal);
            }
        }

        // Phase 2: Resolve full data only for visible nodes
        List<String> visibleList = new ArrayList<>(visibleNodeIds);
        List<NodeDTO> nodes = buildNodesWithDegree(visibleList, degreeFromRoot);

        // Build links between visible nodes
        Set<String> allowedLinkTypes = request.getRelationshipTypes();
        List<LinkDTO> links = buildLinksForVisibleNodes(visibleNodeIds, allowedLinkTypes);

        // Meta: degree distribution from root BFS
        Map<String, Integer> degreeDistribution = new LinkedHashMap<>();
        for (int d = 1; d <= maxDegree; d++) {
            int count = 0;
            for (Integer deg : rootDegrees.values()) {
                if (deg == d) count++;
            }
            if (count > 0) degreeDistribution.put(String.valueOf(d), count);
        }

        MetaDTO meta = MetaDTO.builder()
                .totalNodes(nodes.size())
                .totalLinks(links.size())
                .maxDepth(maxDegree)
                .degreeDistribution(degreeDistribution)
                .totalReachable(rootBfs.getAllVisited().size())
                .degree1Total(degree1Total)
                .degree1TotalPages(degree1TotalPages)
                .degree1CurrentPage(clampedPage)
                .focalCustomer(focalCustomer)
                .focalPath(focalPath)
                .build();

        long totalTime = System.currentTimeMillis() - start;
        log.debug("Paginated graph built: {} nodes, {} links in {}ms", nodes.size(), links.size(), totalTime);

        return GraphResponse.builder()
                .version("1.0")
                .generatedAt(LocalDateTime.now().format(DateTimeFormatter.ISO_DATE_TIME))
                .rootCustomer(rootCustomer)
                .nodes(nodes)
                .links(links)
                .meta(meta)
                .build();
    }

    // ── Legacy non-paginated endpoint (backward compat) ──

    @Transactional(readOnly = true)
    public GraphResponse buildGraph(String rootCustomer, int maxDegree) {
        GraphPageRequest request = GraphPageRequest.builder()
                .rootCustomer(rootCustomer)
                .maxDegree(maxDegree)
                .focalCustomer(rootCustomer)
                .degree1Page(0)
                .degree1PageSize(Integer.MAX_VALUE)
                .degree2PageSize(Integer.MAX_VALUE)
                .pinnedNodes(Collections.emptySet())
                .build();
        return buildGraph(request);
    }

    // ── Visible set computation (mirrors frontend filterPaginated logic) ──

    private Set<String> computeVisibleSet(
            String focalId,
            Map<String, Integer> nodeDegrees,
            Map<String, List<String>> childrenOf,
            int degree1Page,
            int degree1PageSize,
            int degree2PageSize,
            int maxDegree,
            Set<String> pinnedNodes) {

        Set<String> visible = new LinkedHashSet<>();

        // Pinned nodes always included (even if outside focal BFS tree)
        for (String id : pinnedNodes) {
            visible.add(id);
        }

        // Focal node
        visible.add(focalId);

        // Degree-1: paginated
        List<String> degree1Children = childrenOf.getOrDefault(focalId, Collections.emptyList());
        int totalD1 = degree1Children.size();
        int totalPages = Math.max(1, (int) Math.ceil((double) totalD1 / degree1PageSize));
        int page = Math.max(0, Math.min(degree1Page, totalPages - 1));
        int startIdx = page * degree1PageSize;
        int endIdx = Math.min(startIdx + degree1PageSize, totalD1);

        for (int i = startIdx; i < endIdx; i++) {
            visible.add(degree1Children.get(i));
        }

        // Degree-2+: per visible parent, include up to degree2PageSize children (capped)
        int budgetRemaining = MAX_VISIBLE_NODES - visible.size();
        for (int d = 2; d <= maxDegree && budgetRemaining > 0; d++) {
            final int prevDegree = d - 1;
            List<String> parents = nodeDegrees.entrySet().stream()
                    .filter(e -> e.getValue() == prevDegree && visible.contains(e.getKey()))
                    .map(Map.Entry::getKey)
                    .collect(Collectors.toList());

            for (String parentId : parents) {
                if (budgetRemaining <= 0) break;
                List<String> children = childrenOf.getOrDefault(parentId, Collections.emptyList());
                for (int i = 0; i < Math.min(children.size(), degree2PageSize) && budgetRemaining > 0; i++) {
                    String childId = children.get(i);
                    if (visible.add(childId)) {
                        budgetRemaining--;
                    }
                }
            }
        }

        return visible;
    }

    private Map<String, Integer> computeDegreeFromFocal(String focalId, Map<String, Integer> nodeDegrees) {
        int focalDegFromRoot = nodeDegrees.getOrDefault(focalId, 0);
        Map<String, Integer> result = new LinkedHashMap<>();
        for (Map.Entry<String, Integer> entry : nodeDegrees.entrySet()) {
            result.put(entry.getKey(), Math.abs(entry.getValue() - focalDegFromRoot));
        }
        return result;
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

        List<NodeDTO> nodes = new ArrayList<>(idList.size());
        for (String id : idList) {
            NodeDTO node = resolveNode(id, retailMap, corporateMap, nonDepRetailMap, nonDepCorpMap);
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
        if (linkTypes.contains("personal-relationship")) result.add(CounterPartyType.CPT_PERSREL);
        if (linkTypes.contains("authorized-representative")) result.add(CounterPartyType.CPT_AUTHREP);
        if (linkTypes.contains("authorized-signatory")) {
            result.add(CounterPartyType.CPT_AUTHSIG);
            result.add(CounterPartyType.CPT_DIRECTOR);
            result.add(CounterPartyType.CPT_OFFICER);
        }
        if (linkTypes.contains("beneficial-owner")) result.add(CounterPartyType.CPT_BENOWNER);
        // Any PERSREL subtype maps back to CPT_PERSREL
        Set<String> persrelSubtypes = Set.of(
                "RT-PER", "RT-BUSASSOC", "RT-ATTORNEY", "RT-CHILD",
                "RT-GUARDIAN", "RT-PARENT", "RT-PARTNER", "RT-RELATIVE",
                "RT-SPOUSE", "RT-WARD");
        for (String subtype : persrelSubtypes) {
            if (linkTypes.contains(subtype)) result.add(CounterPartyType.CPT_PERSREL);
        }
        // BIZREL and its subtypes map back to CPT_BIZREL
        if (linkTypes.contains("business-relationship")
                || linkTypes.contains("business-client") || linkTypes.contains("business-vendor")
                || linkTypes.contains("business-partner") || linkTypes.contains("business-employer")
                || linkTypes.contains("business-colleague")) {
            result.add(CounterPartyType.CPT_BIZREL);
        }
        Set<String> bizrelSubtypes = Set.of("BRT_JV", "BRT_S", "BRT_C");
        for (String subtype : bizrelSubtypes) {
            if (linkTypes.contains(subtype)) result.add(CounterPartyType.CPT_BIZREL);
        }
        return result;
    }

    private boolean isJointHolderType(String linkType, Set<String> allowedTypes) {
        if (allowedTypes == null) return true;
        return allowedTypes.contains(linkType);
    }

    private GraphResponse buildEmptyResponse(String rootCustomer, String focalCustomer, int maxDegree) {
        return GraphResponse.builder()
                .version("1.0")
                .generatedAt(LocalDateTime.now().format(DateTimeFormatter.ISO_DATE_TIME))
                .rootCustomer(rootCustomer)
                .nodes(Collections.emptyList())
                .links(Collections.emptyList())
                .meta(MetaDTO.builder()
                        .totalNodes(0)
                        .totalLinks(0)
                        .maxDepth(maxDegree)
                        .degreeDistribution(Collections.emptyMap())
                        .totalReachable(0)
                        .degree1Total(0)
                        .degree1TotalPages(0)
                        .degree1CurrentPage(0)
                        .focalCustomer(focalCustomer)
                        .build())
                .build();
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
                || allowedLinkTypes.contains("joint-holder-or");
        boolean includeJointAnd = allowedLinkTypes == null || allowedLinkTypes.isEmpty()
                || allowedLinkTypes.contains("joint-holder-and");

        if (includeJointOr || includeJointAnd) {
            Map<String, List<CustomerAccountRelationship>> byAccount = jointRels.stream()
                    .collect(Collectors.groupingBy(CustomerAccountRelationship::getAccountNumber));

            for (Map.Entry<String, List<CustomerAccountRelationship>> entry : byAccount.entrySet()) {
                List<CustomerAccountRelationship> holders = entry.getValue();
                if (holders.size() < 2) continue;

                String jointType = holders.get(0).getJoinHolderType();
                String linkType = "OR".equalsIgnoreCase(jointType) ? "joint-holder-or" : "joint-holder-and";

                if ("joint-holder-or".equals(linkType) && !includeJointOr) continue;
                if ("joint-holder-and".equals(linkType) && !includeJointAnd) continue;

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
                return "business-relationship";
            default:
                return "personal-relationship";
        }
    }

    private String mapToFilterType(String linkType) {
        switch (linkType) {
            case "beneficial-owner":
                return "CPT_BENOWNER";
            case "authorized-representative":
                return "CPT_AUTHREP";
            case "authorized-signatory":
                return "CPT_AUTHSIG";
            case "personal-relationship":
                return "CPT_PERSREL";
            case "business-relationship":
                return "CPT_BIZREL";
            case "joint-holder-or":
            case "joint-holder-and":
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
