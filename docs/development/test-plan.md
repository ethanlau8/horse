# Testing and acceptance plan

> Derived from the approved Application Design v1.1; see [authority guide](../README.md). Gameplay v0.3 remains authoritative for game rules. Approved audit resolutions govern application-level interpretation.

## 7. Testing and acceptance

### 7.1 Strategy

Vitest domain tests for operations, integration for interactions, invariants and generated/exhaustive histories, historical fixture comparisons separate from modern replays, deterministic selection inputs, persistence/migration tests, Playwright full flows, and physical gameplay usability. Execute tests throughout development. The independent Python validation script is not the production engine. Historical 54 ceilings were reproduced by historical cumulative base + bonus + recorded awards; three historical nine-round matches have reset semantics different from modern rules, incomplete selections and switch ownership uncertainty; preserve the 2025 Round 4 Blue 990 anomaly rather than invent data. The 252 terminal scoring histories by length 5–9 are 2,10,30,70,140. Historical winner colors are not guaranteed stable players after switching. Neither historical checks nor scenario descriptions constitute executed tests of the future engine.

### 7.2 Invariants and technical cases

- Exactly two players and armies, one-to-one assignments; score follows player, applied assets follow color; battle results use battle-time ownership.
- Initialize each playable round and base allocation once; one decisive result at most per round; fifth loss terminates without new obligations. Restarts do not score, allocate, draw or expire effects.
- No spendable conversion of specific free awards; pending vs retained exemptions never double count; paid capacity distinct from placement permission.
- Each committed draw consumes at most one applicable slice; disabled/temporary/contextual exclusion honored; prior committed draws preserved on nested interruption; no RNG on replay/recovery.
- Transaction failure leaves no partial committed state, duplicate command cannot score/reward twice, competing writers rejected, persisted candidate survives interruption, stale reports distinguished.
- Export/import yields equivalent effective state and candidate; reject invalid/newer schemas or duplicate overwrite without explicit resolution. Preserve historical values across catalogue updates; prospective settings preserve prior commitments. Read-only navigation cannot change history. Explicit correction does not manufacture outcomes or physically reverse play.

### 7.3 Acceptance coverage and implementation mapping

Appendix C adds audit acceptance checks to the original core acceptance scenarios; these are targeted application and native-use checks, not replacements for the core tests. Assign B05 to foundation/wheel primitives, B02/B03 to king/reconstruction acceptance, B04 to reference-data release, B06 to each settings effective boundary, B01 to correction design and completion, and B07 to physical-action recovery. Carry each check forward into release regression as appropriate.

The exact numbered core scenarios are copied in Appendix B. Initial milestone mapping from Review F: M2 V01/V03–V07/V09–V10/V17–V21; M3 V31/V35–V36; M4 V08/V11–V16/V30/V32; M5 V02/V22–V29/V33; M6 V34; M7 all. Some early assignments require integration in later stages: V04–V07 comeback behavior M4, V21 paired king and personal pools M5, and V33 deferred termination M5. Treat these as staged test dependencies rather than asserting they are complete earlier. The five additional core §16 checks (temporary exclusions, independent tank composition, same-type leader with reconstruction, boundary rotation, material corrections) are required explicitly; full acceptance M7. Map each test to its exact requirement in repository traceability.

### 7.4 Definition of done

Each package: identify applicable requirements and dependencies; reuse appropriate shared functionality; pass TypeScript/lint and relevant automated and regression tests; cover error and interruption paths; avoid unauthorized rules changes; update relevant documentation and traceability; review PR. For release, perform local physical match evaluations at M3 (ordinary usability), M5 (complex rewards, switching, kings, sequential), M7 (complete experience, recovery, compact presentation). Measure between-battle admin time relative to manual play; zero required actual-value entries and manual arithmetic; minimize redundant navigation and confusion; zero incorrect scores/economics or unresolved interruption state. Review usability of animations and large pools; physical TABS behavior not simulated and native physics QA is not an engine prerequisite.
