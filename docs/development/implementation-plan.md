# Implementation plan

> Derived from the approved Application Design v1.1; see [authority guide](../README.md). Gameplay v0.3 remains authoritative for game rules. Approved audit resolutions govern application-level interpretation.

## 6. Implementation roadmap (Review F)

Specification-driven, test-driven domain development and incremental vertical delivery. For each package: identify authority, inspect shared dependencies, define acceptance, implement with reuse, validate and regress, review, integrate and update documentation. Establish contracts before concurrent work; do not assign overlapping foundational design to multiple agents. Avoid building entire engine without interface feedback or temporary UI logic that must be rewritten. The following milestone identifiers and package scopes are retained from the approved review. They are implementation targets, not evidence of completed work.

### M0 — Documentation and design audit

| ID | Deliverable |
|---|---|
| M0.1 | Consolidate gameplay source, catalogue and independent validation evidence |
| M0.2 | Consolidate Reviews A–C product documentation |
| M0.3 | Consolidate D–E shared systems and architecture |
| M0.4 | Development and testing plans |
| M0.5 | Repository AGENTS and governance |
| M0.6 | Independent cross-document design audit — completed separately; approved revised findings supplied in handoff |
| M0.7 | Reconcile owner-approved audit directions (Appendix C); initialize documentation and record deferred acceptance gates |

Exit: independent agent understands authoritative requirements without chat history; publication policy and outstanding risks resolved or explicitly scoped. The approved handoff supersedes the audit’s blanket M0 hold; feature-specific acceptance requirements remain due at their identified milestones. Explicit authorization is still required before M1. Documentation only, no production code. Revised execution order: consolidated master → independent audit → reconcile → modular GitHub documentation/agent instructions → implementation authorization. Audit may receive master and original sources as files before repo publication; once modular docs are authoritative, archive master instead of independently maintaining duplicates.

### M1 — Application and domain foundation

| ID | Deliverable |
|---|---|
| M1.1 | React/TS/Vite/npm project initialization |
| M1.2 | Lint, formatting, test and CI setup |
| M1.3 | Stable domain identities |
| M1.4 | Typed command validation infrastructure |
| M1.5 | Ordered events and deterministic reducers |
| M1.6 | Application controller and state publication |
| M1.7 | Transactional save/load |
| M1.8 | Initial shared tokens, layouts and controls |

Exit: create, save, reload and display basic match; duplicate/invalid actions cannot corrupt committed state.

### M2 — Shared gameplay primitives

| ID | Deliverable |
|---|---|
| M2.1 | Lifecycle, allocations, score and termination |
| M2.2 | Economic engine and derived ceilings |
| M2.3 | Validated reference catalogue/factions |
| M2.4 | Weighted selection and injected RNG |
| M2.5 | Removal, restoration, contextual exclusions |
| M2.6 | Persisted candidates, commitment and rerolls |
| M2.7 | Shared obligation relationships and lifecycle |
| M2.8 | Compositional recruitment engine |
| M2.9 | Award assignment/deployment/exemptions |
| M2.10 | Placement priority, authority and locks |

Exit: shared systems verified through domain and integration tests without production UI. Some full cross-system scenarios mature in M4–M5.

### M3 — First playable development build

| ID | Deliverable |
|---|---|
| M3.1 | Main menu and create/resume setup |
| M3.2 | Manual, coin and dice opening initiative |
| M3.3 | Active match score, round and army panels |
| M3.4 | Warriors/Units wheel interface |
| M3.5 | Placement, restrictions, awards and optional reporting |
| M3.6 | Battle readiness, result reporting and restarts |
| M3.7 | Round transitions, allocations and ordinary loss awards |
| M3.8 | Match conclusion and clean rematch |
| M3.9 | GitHub Pages development build |
| M3.10 | Restricted-ruleset physical TABS playtests |

Exit: two players complete a five-to-nine-scored-round ordinary match with less administration than the spreadsheet: saved spins, reported winners, calculated ceilings and benefits, and clear next actions. Accurate scores, allowances, rewards, persistence and termination; no mandatory actual-value input. Disable unimplemented comeback/Wacky and other mechanics under explicitly labeled development ruleset. Not full v0.3/v1.0.

### M4 — Comeback and special events

| ID | Deliverable |
|---|---|
| M4.1 | Non-overlapping comeback qualification |
| M4.2 | Three permanent bonus values |
| M4.3 | Five Random Units nested draws + ordinary sixth |
| M4.4 | Reset — Pick Two reconstruction and retention |
| M4.5 | Enemy deletion targeting/timing/economic reconciliation |
| M4.6 | Switch Armies |
| M4.7 | Placement delegation |
| M4.8 | Secret Always Available |
| M4.9 | Bilateral Flag Bearers (verify exact Flag Bearer identity, not Banner Bearer) and independent tank choices |
| M4.10 | Physics duration, refresh, coexistence and conflict |
| M4.11 | Manual Randomise the Line instruction |
| M4.12 | Losers/Wacky/follow-up recruitment workflow |

Exit: enabled non-leader mechanics under standard sequence pass individual/combined tests. Special Faction stays disabled; unsupported platform effects disabled. Leader outcomes remain unavailable until M5.

### M5 — Advanced gameplay interactions

| ID | Deliverable |
|---|---|
| M5.1 | Designated leader/award lifecycle |
| M5.2 | Starting paired random/manual selection |
| M5.3 | Preliminary unscored duel |
| M5.4 | King Mode and readiness; verify native target setup, replacement, and restart on supported TABS build; record core-permitted host resolutions when needed |
| M5.5 | Randomise the Leader replacement |
| M5.6 | Dupe Both Kings activation |
| M5.7 | Leader protections, reconstruction, switch/deletion interactions; combined Dupe + surviving-king reset acceptance with single exemption |
| M5.8 | Historical sequential placement policy |
| M5.9 | Restricted supplemental placement |
| M5.10 | Next-playable-round deferred effects |
| M5.11 | Combined gameplay acceptance scenarios |

Exit: complete supported v0.3 gameplay under both approved sequences; physical complex playtest.

### M6 — Management and resilience

| ID | Deliverable |
|---|---|
| M6.1 | Settings and prospective ruleset revisions; verify next-round sequence/allocation, future-draw wheel changes, and unchanged active-effect terms |
| M6.2 | Reusable presets |
| M6.3 | Advanced wheel management/overrides |
| M6.4 | Human-readable history and calculations |
| M6.5 | Simple explicit result amendment and material downstream reconciliation (contract defined before implementation; quick score-only and already-used-reward tests) |
| M6.6 | Self-contained JSON export |
| M6.7 | Validated compatible JSON import |
| M6.8 | Saved match resume/copy/replace/delete |
| M6.9 | Exclusive editing/synchronized same-browser displays |
| M6.10 | Recovery hardening and storage failures, including physical action performed before acknowledgment |

Exit: interruption, review, correction, export, import and resume preserve authoritative administrative history. Foundational persistence begins M1; M6 hardens it rather than adding it for first time.

### M7 — Release acceptance

| ID | Deliverable |
|---|---|
| M7.1 | Verify relevant catalogue prices/classifications and exercise a specific match price correction affecting a ceiling; no catalogue editor |
| M7.2 | Visual design refinement |
| M7.3 | Wheel animation and large-pool readability |
| M7.4 | Compact/scoreboard layouts |
| M7.5 | Accessibility and responsiveness |
| M7.6 | Complete automated gameplay/regression suite |
| M7.7 | Physical local gameplay evaluations |
| M7.8 | Existing browser-overlay investigation |
| M7.9 | Instructions, limitations and recovery documentation |
| M7.10 | Production GitHub Pages deployment |

Exit: all defined enabled mechanics supported, acceptance suite passes, local physical playtests satisfactory, no known critical gameplay or data-loss defects. Network multiplayer and dedicated native overlay are nonblocking future enhancements.

### 6.1 Dependencies and releases

Primary chain M0 → M1 → M2 (wheel/obligations, economy/awards, lifecycle/armies with stable interfaces) → M3 → M4 → M5 → M6 → M7. UI, test fixtures and documentation may proceed in parallel where contracts stable. Catalogue/economics after domain model; wheel renderer after shared selection contract; menu and persistence adapter after application contract; scoreboard and history after derived view contracts; physics and persistent permissions after effect lifecycle. King replacement depends on award identity, exemption reconciliation, ownership and locks. Correction contracts and persistence integrity are designed earlier than full UI. Do not create issues for every function or commit unimplemented outcomes as enabled. Optional release markers: v0.1 foundation, v0.2 primitives, v0.3 first playable, v0.4 events, v0.5 advanced, v0.6 resilience, v1.0.0-rc.1, v1.0.0. These are suggestions, independent from gameplay version. No dates or measured effort estimates approved; earlier illustrative percentages are not commitments.

## 9. Risks, caveats and resolution register

| ID | Item | Treatment / gate |
|---|---|---|
| R1 | Publication policy | Approved; actual sanitization and private-reference scan required before commit |
| R2 | Missing standalone gameplay decision log | Recover exact original or clearly label reconstructed secondary register; core §15.2 provides source-group traceability |
| R3 | Review A verbatim wording incomplete | Substance reconstructed, four revised entries verbatim; confirm against full original if obtainable, otherwise retain marked paraphrases |
| R4 | Banner Bearer classification | Retain provisional catalogue classification; no general recruitment exception; retain Legacy restrictions and verify fixed Flag Bearer identity; M2–M4 |
| R5 | Unit roster/price/classification provisional | Verify relevant exemption/restriction prices before release and support specific match correction; TABS displayed prices authoritative; M2–M7 |
| R6 | Historical correction projection | Define simple result amendment and material downstream flag/reconciliation contract before corrections are implemented; M6 completion. No past-battle reconstruction or unapproved default resolution. |
| R7 | Unsupported platform physics | Disable unavailable effects; no physical simulation; nonstacking variation undefined and disabled; M4 |
| R8 | Large Units wheel presentation | Prototype readability and performance; M3–M7 |
| R9 | Storage failure/eviction | Transactional commits, export and recovery; M1–M6 |
| R10 | Concurrent editing | Exclusive writer/revision/transaction and recovery; M1–M6 |
| R11 | Overlay/browser storage compatibility | Investigate actual platform; not release blocker |
| R12 | Native remote TABS mechanics/WebRTC | Compatibility, signaling/relay and trust model untested; post-release |
| R13 | Provisional candidate vs edits | D02 frozen candidate; explicit discard before changed distribution; audit consistency with core §4 |
| R14 | Mid-match pool ownership | D11 setup-only due unresolved migration semantics |
| R15 | Exact package versions, schemas and folder granularity | Reversible M1+ engineering decisions; no speculative libraries or empty modules |
| R16 | Native King Mode target setup | Paired target behavior on installed build unverified; test setup, replacement, restart at M5; record core-permitted host resolution if necessary |
| R17 | Physical action interrupted before acknowledgment | Resume outstanding instruction, allow host acknowledgment if already performed, reconcile discrepancies through normal correction; M3–M6 |

The approved review prototypes sometimes used hypothetical scores, prices, outcome lists, and simplified eligibility. They are not production rules. Audit the exact core and catalogue instead. Example correction: default opening initiative is manual even though a setup prototype showed coin flip. The consolidated source does not assert the core catalogue is current or that all effects are supported by native TABS. No work package, physical playtest, deployment, or GitHub commit has been executed as part of this document.
