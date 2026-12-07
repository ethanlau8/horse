# Application decision register

## Appendix A — Application decision register (70 approved IDs)

All entries below are approved by the user in Reviews A–F (December 5, 2026). Their original consolidated wording is preserved; Appendix C supplies the later application-level audit clarifications. Audit B01–B07 are not the Review B entries below. Original verbatim wording is available for B–F and the four revised A propositions; the other seven A entries are recovered substantive paraphrases, marked †. The core gameplay's similarly named groups are not these review decisions.

| ID | Approved proposition / consolidated wording |
|---|---|
| P01† | Central game master: administers the match rather than providing disconnected tools. |
| P02 | Local shared-instance administration is the primary mode, with future remote participation supported architecturally. |
| P03 | GitHub-hosted, local-first application with no separately managed backend for the initial release. |
| P04 | Hybrid dashboard and contextual workflows, with multiple presentation modes where useful. |
| P05† | Contextual progression: next action derives from committed gameplay. |
| P06† | Minimum administration: no mandatory inventory or actual-value entry. |
| P07† | Complete baseline coverage: v1 supports all defined and enabled v0.3 mechanics. |
| P08† | Continuity: autosave, multiple saved matches, JSON import and export. |
| P09† | Explicit interventions: rerolls, overrides and historical corrections are distinct recorded workflows. |
| P10† | Separation of concerns: gameplay logic independent of UI and storage. |
| P11 | A TABS-inspired visual design system that makes HORSE feel like a natural companion to the game. |
| B01 | Game-style main menu. |
| B02 | Dedicated active-match environment. |
| B03 | Minimal setup with advanced configuration and reusable presets. |
| B04 | Persistent match status and contextual gameplay area. |
| B05 | Adaptive full-screen round progression. |
| B06 | Separate application, ruleset, and match settings. |
| B07 | Standard, compact, and scoreboard display modes. |
| B08 | Independent navigation and gameplay state. |
| C01 | Minimal match setup: automatically derive setup prerequisites; support advanced configuration. |
| C02 | Adaptive round progression: automatically execute administrative calculations and skip irrelevant screens. |
| C03 | Unified wheel interaction: shared spin, reveal, confirm, reroll, and contextual management workflow. |
| C04 | Nested selections: resolve selection obligations continuously, preserving previously committed draws. |
| C05 | Consolidated round briefing: present actual gameplay consequences and emphasize newly applicable conditions. |
| C06 | Persistent placement reference: show restrictions, allowances, and mandatory awards; aggregate reporting remains optional. |
| C07 | Shared special-event interactions: request player input only where choices or physical actions are required. |
| C08 | Battle and result reporting: report winning army color, confirm results, and support unscored restarts. |
| C09 | Round transition and conclusion: present next-round consequences, final results, export, and clean rematches. |
| C10 | Shared sequencing policies: both approved round sequences reuse the same underlying workflows. |
| C11 | Contextual exception handling: resume interrupted actions and distinguish warnings from blocking obligations. |
| C12 | Minimum interaction principle: no separate user confirmation for automatic calculations or derived state. |
| D01 | Functional system boundaries: organize around shared logical systems coordinated by match progression. |
| D02 | Common selection system: reuse eligibility, weighting, removal, restoration, and commitment behavior across all wheels. |
| D03 | Independent obligations: separate the purpose and distribution of a draw from the wheel itself. |
| D04 | Shared economy: derive purchasing capacity and exemptions from authoritative economic facts. |
| D05 | Compositional recruitment: combine faction permissions, additive permissions, and unit predicates. |
| D06 | Shared award lifecycle: represent specific free-unit entitlements, including designation and retention. |
| D07 | Independent army relationships: separate ownership, placement authority, priority, and deployment permissions. |
| D08 | Reusable effect operations: compose outcomes from a limited vocabulary of shared operations without a generic scripting engine. |
| D09 | Effect lifecycle and dependencies: separate selection, application, physical execution, duration, and conflict resolution. |
| D10 | Progression coordinator: derive and coordinate the next legal administrative action. |
| D11 | Layered configuration: maintain configuration scopes and lifetimes; pool ownership is setup-only initially. |
| D12 | History-backed derivation: preserve authoritative facts and derive scores, economic totals, conditions, and obligations. |
| E01 | Technology stack: React, TypeScript, Vite, IndexedDB, Vitest, Playwright, and GitHub Pages. |
| E02 | Modular architecture: separate presentation, application, domain, and infrastructure responsibilities. |
| E03 | Domain model: typed domain records with stable identities and independent ownership relationships. |
| E04 | History-backed state: lightweight event sourcing with reconstructable state and explicit corrections. |
| E05 | Commands and events: validated commands, atomic event batches, queries, and revision-based duplicate protection. |
| E06 | Progression architecture: finite lifecycle states combined with contextual obligation resolution. |
| E07 | Selection implementation: integer weights, injected randomness, persisted provisional candidates, and independent animation. |
| E08 | Versioned configuration: data-driven outcome parameters, typed handlers, and independent ruleset and catalogue versions. |
| E09 | Local persistence: transactional IndexedDB storage and automatic recovery. |
| E10 | Match portability: self-contained, versioned JSON exports with validated imports. |
| E11 | Presentation architecture: shared TABS-inspired design system, components, and derived view models. |
| E12 | Multiple display contexts: single authoritative writer, synchronized browser displays, and future overlay compatibility. |
| E13 | Multiplayer extensibility: prepare for host-authoritative peer-to-peer synchronization without implementing networking initially. |
| E14 | Testing architecture: domain-first testing, gameplay invariants, historical fixtures, and browser acceptance tests. |
| E15 | Repository and deployment: single GitHub repository, automated validation, and static GitHub Pages deployment. |
| F01 | Development methodology: specification-driven, tested, incremental vertical development. |
| F02 | Documentation authority: consolidate approved gameplay, product, architecture, and implementation specifications in GitHub. |
| F03 | Milestone structure: use M0–M7, with the first playable milestone at M3. |
| F04 | Work packages: develop coherent packages with explicit dependencies and completion criteria. |
| F05 | Dependency management: stabilize shared contracts before dependent or parallel implementation. |
| F06 | Testing and acceptance: maintain requirements traceability and test every implemented gameplay system. |
| F07 | GitHub workflow: stable main branch, focused pull requests, CI, and incremental issue management. |
| F08 | AI development governance: shared repository instructions, agent autonomy within scope, and independent review. |
| F09 | Independent design audit: audit consolidated documentation before authorizing production implementation. |
| F10 | Gameplay evaluation: conduct practical playtests at ordinary, advanced, and release milestones. |
| F11 | Scope management: defer networking, native overlays, and undefined gameplay features. |
| F12 | Risk management: track unresolved matters and resolve them before the affected development stage. |

## Appendix C — Approved audit resolutions and revision register (v1.1)

**Authority:** TABS HORSE — Audit Resolution Handoff, approved after independent review. The seven directions below are preserved verbatim apart from namespacing their IDs. They clarify application design rather than add or amend gameplay rules; the core remains v0.3. Earlier, more detailed audit proposals were not approved independently.

| Audit ID | Approved direction | Verify when |
|---|---|---|
| AUD-B01 | Keep result correction simple. Record the amendment, recalculate scores and entitlements, and flag later rewards or effects that actually change. When players already acted, the host resolves the flagged entries and confirms the current TABS state before resuming. Keep the original record and correction visible. Omit a general past-battle reconstruction workflow. | Design the simple correction contract before implementing corrections. Test a quick score-only fix and a later reward already used in TABS. |
| AUD-B02 | Keep combined king and reconstruction behavior as a gameplay acceptance case. If Dupe uses the only surviving king and that army also resets, show the correct paired requirement and count the retained exemption once. The host handles the rebuild in TABS. | Test when king and reset interactions are available. |
| AUD-B03 | Verify native target setup, replacement, and restart on the supported build. If native setup fails and the players use a Core v0.3 host resolution, record the chosen victory condition and reported result. Defer detailed adjudication workflow until a playtest establishes a need. | King Mode acceptance. The documentation review did not verify paired targets in the installed build. |
| AUD-B04 | Keep reference prices accurate where they influence free-unit exemptions or displayed restrictions. Verify relevant data for release and allow a specific match correction when a discrepancy matters. Keep routine play free of paid-unit inventory entry and a catalogue editor. | Verify reference data at release and exercise one price discrepancy that changes the displayed ceiling. |
| AUD-B05 | Preserve a revealed spin across refresh. Confirming it twice must consume the slice and apply the reward once. | Foundation and wheel primitives. Test reload of a revealed candidate and a repeat confirmation. |
| AUD-B06 | Apply sequence and allocation changes from the next round, wheel changes to future draws, and preserve the recorded terms of already-active effects. Document these boundaries as the features are built. | Test each prospective setting at its effective boundary. |
| AUD-B07 | Resume the outstanding instruction and let the host confirm it if already performed. When the TABS board disagrees with the record, use the normal correction path. Use ordinary acknowledgements for placement, deletion, and rotation. | Test an interruption after a physical action and before confirmation. |

| Audit ID | Affected original application decisions | Revised locations and acceptance placement |
|---|---|---|
| AUD-B01 | P09, C11, D12, E04, F06 | §§3.7, 5.3, 7.3; M6.5: quick score-only correction and a correction affecting a reward already used in TABS; design contract first |
| AUD-B02 | D04, D06, D08, D09, E14 | §4.5; M5.7: surviving king + Dupe + reconstruction, one matching target per army, surviving exemption counted once; no board simulation |
| AUD-B03 | C05, C08, C11, D09, F10 | §3.6; M5.4: native target setup, replacement and restart; record core-permitted host resolution if needed |
| AUD-B04 | P06, D04, D05, E08, F06 | §§4.4, 5.6; M7.1: verify relevant prices and exercise a match-specific price discrepancy affecting ceiling |
| AUD-B05 | C03, D02, E05, E07, E09 | §§3.3, 5.5, 5.7; M1–M2: refresh revealed candidate; duplicate confirmation under same or new command ID yields one slice consumption and one reward |
| AUD-B06 | B06, C10, D09, D11, E08 | §§2.4, 4.8; M6.1 and earlier settings work: sequence/allocation next playable round, wheel edits future draws, already-active terms unchanged |
| AUD-B07 | C06, C07, C11, C12, E09 | §§3.4, 3.7, 5.7; M3–M6: recover after physical action before acknowledgment; ordinary host acknowledgment or normal correction if board disagrees |

### Nonblocking audit guidance

- Keep the complete approved v1 scope. First playable M3 demonstrates reduced spreadsheet administration; do not require advanced or unusual scenarios before ordinary playtesting.
- Keep Banner Bearer's provisional classification, ordinary Legacy recruitment restrictions, and test that Flag Bearer ×3 awards the distinct Flag Bearer only.
- Revisit optional engineering improvements only when playtesting or measurements justify them; no speculative correction engine or native integration.
- Native paired-target behavior remains unverified; actual playtesting, reference-price verification, and implementation acceptance are not performed by this revision.
- The original standalone gameplay decision log and seven verbatim Review A propositions remain unavailable. Core §15.2 and the marked paraphrases remain the traceability fallback. No source links to private Drive files are included.

### Revision disposition

The approved audit handoff replaces the blanket M0 hold. Implementation authorization is separate. Finish modular repository documentation and agent instructions, then seek explicit authorization before M1. The v1.0 master is preserved as historical baseline; this v1.1 is the reconciled master until modular repository documentation takes authority. No changes to Core Game Design v0.3, the catalogue, validation fixtures, or GitHub have been made by this revision.
