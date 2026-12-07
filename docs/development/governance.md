# Development governance

> Derived from the approved Application Design v1.1; see [authority guide](../README.md). Gameplay v0.3 remains authoritative for game rules. Approved audit resolutions govern application-level interpretation.

## 8. Development governance and publication

GitHub as persistent authority. `main` stable and reviewed; focused `feat/*`, `fix/*`, `docs/*`, `refactor/*`, `chore/*` branches; no permanent develop branch initially. PR checks and independent reviewer before merge; deploy approved main. Issue per coherent package with objective, spec refs, dependencies, acceptance criteria and explicit exclusions; create incrementally. Use repository-level AGENTS.md guidance: inspect authority and existing logic; do not invent gameplay; preserve shared operation boundaries and derived state; introduce dependencies only with reason; test and update docs; report limitations, assumptions, failures, and unresolved ambiguities; stay within scope. Agents can decide ordinary reversible implementation details, correct clear defects, and propose improvements; material gameplay ambiguity needs owner resolution. Separate planning, implementation and independent review responsibilities; tools/models are interchangeable. Reviewer reads specification and actual diff, not only implementer's summary.

### 8.1 Modular documentation after audit

- Root: README (overview, run/build/deploy instructions), AGENTS.md, decision register/authority guide.
- `docs/gameplay/`: core-game-design-v0.3.md, decision-log.md (original or clearly marked reconstructed), validation.md.
- `docs/product/`: requirements.md, information-architecture.md, gameplay-workflows.md, visual-design.md.
- `docs/architecture/`: shared-systems.md, system-design.md, domain-model.md, persistence.md, decisions/ for consequential architecture records.
- `docs/development/`: implementation-plan.md, test-plan.md, requirements-traceability.md.
- `data/`: unit-catalogue.json; `validation/`: historical CSV and Python script. Other implementation folders only after authorization.

The master is the archived baseline once modular docs become authority; do not maintain two independently editable specs. Application review IDs, gameplay decision namespace and GAME-V01–V36 must remain traceable. In case of contradiction, gameplay authority precedes application design, which precedes execution guidance. Product/architecture requirements cannot be silently overridden by implementation plan.

### 8.2 Approved public-repository policy

Include gameplay, catalogue, design and implementation docs and anonymized historical data/script. Strip private Google Drive URLs from published core/catalogue/validation materials and any incidental personal information; preserve source filenames and decision IDs; keep original unmodified source materials privately in Drive. Before commit, review all text/data, including embedded source URLs and fixture identifiers, and verify sanitized fixtures remain consistent. Preserve exact numeric evidence and match distinctions; no anonymization should invent or change gameplay facts. Do not publish raw private URLs or unnecessary names. No GitHub write or code authorization is implied by this consolidation.

### 8.3 Independent audit and remaining authorization gate

Fresh agent with master, core v0.3, catalogue, validation record and fixtures; if original decision log remains missing, explicitly scope provenance limitation. Check gameplay fidelity, every enabled outcome/workflow, interaction efficiency, authoritative vs derived state, justified abstractions, sequencing and effect dependencies, correction semantics, recovery, testability, and implementation readiness. Findings: blocking (resolve before affected implementation), nonblocking (record milestone), improvement (evaluate scope). Independently reconcile exact core definitions versus application examples and verify test mappings. Do not reopen settled decisions unnecessarily. The independent review has occurred, and the owner-approved resolution handoff supersedes the audit’s blanket M0 hold. Retain the findings as targeted acceptance checks (Appendix C), not as a request to repeat the whole independent audit. Obtain explicit M1 authorization after the remaining M0 documentation deliverables and reconciliation.
