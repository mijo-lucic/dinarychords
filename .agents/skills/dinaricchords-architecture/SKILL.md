---
name: dinaricchords-architecture
description: Design or review a material DinaricChords architecture decision, roadmap change, or system boundary. Use for ADRs, cross-platform tradeoffs, and changes to public contracts or deployment topology.
---

# Decide and record architecture changes

1. Identify the decision, the user outcome, and the constraints that would rule out an option. Inspect the affected code, manifests, and relevant accepted ADRs. If the architecture plan is present one directory above the repository, use §16 for ADR status, §20 for roadmap sequencing, and §22 for open decisions.
2. Distinguish the current behavior, accepted decisions, proposals, and unknowns. As of v0.3, ADR-001 and ADR-002 are accepted. ADR-007 needs an SEO proof of concept. ADR-003–006 and ADR-008–011 are proposed. The current static Expo demo establishes a working example for the checked-in route.
3. Compare viable options against the actual decision drivers. Include the effect on existing clients, compatibility with the current code, recurring operational cost, and reversibility where they matter. Choose the smallest change that satisfies the requirement. A service split, new search cluster, or separate web app needs evidence that the baseline cannot meet the requirement.
4. When evidence is missing, define the smallest experiment and an observable acceptance criterion. For web rendering, derive evidence from public catalog URLs and a newly published song. For infrastructure or database changes, identify what must be demonstrated in staging and how recovery would work.
5. Record material decisions in `docs/adr/` using the repository's format if one exists. Otherwise use the next unused ADR ID and capture context, status, options, decision or recommendation, consequences, and verification or adoption criteria. Keep the status proposed until acceptance is recorded. Link affected contracts, runbooks, or ADRs when the decision changes them.

Deliver the recommended option, its rationale, the evidence used, and any unresolved adoption check. For a review, identify the exact inconsistency between an implementation and its governing decision.
