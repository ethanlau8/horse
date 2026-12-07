# TABS HORSE — Application Design Specification

**Version:** 1.1 — audit-reconciled application design baseline  
**Date:** December 6, 2026  
**Status:** Reviews A–F and seven revised audit resolutions approved; independent audit completed and recommendations reconciled through the approved handoff. M0 blanket hold superseded; documentation initialization and explicit implementation authorization remain separate. Production implementation not authorized.  
**Target repository:** `ethanlau8/horse` (public)  
**Gameplay authority:** `TABS_HORSE_Core_Game_Design_v0.3.md` (December 4, 2026)

## 0. Reading guide and authority

This document defines the companion application, not new game rules. It consolidates the approved product, interaction, system, technical, and implementation reviews. Use the core gameplay specification to resolve game mechanics; this document governs application behavior and design. The two are complementary. The owner-approved Audit Resolution Handoff governs the application-level interpretation of audit B01–B07; it does not amend the core rules. Distinguish `AUD-B01`–`AUD-B07` from the identically numbered Review B information architecture decisions (`APP-B01`–`APP-B07`). Appendix C records these audit amendments and their acceptance checks. Contradictions must be documented and resolved explicitly rather than silently fixed by implementers. The original gameplay decision register, whose identifiers overlap some application review identifiers, is a separate namespace: prefix application identifiers with `APP-` and core acceptance identifiers with `GAME-` when recording traceability.

### Sources and confidence

| Source | Role | Status in this consolidation |
|---|---|---|
| Core Game Design v0.3 | Authoritative modern gameplay | Exact attached Markdown inspected, including defaults, systems, outcomes, progression, acceptance and provenance |
| Unit Catalogue v0.3-working | Working reference data | Exact attached JSON accessible; metadata and structure inspected; prices and house classifications remain provisional |
| Gameplay Validation | Independent historical and design evidence | Exact attached Markdown inspected |
| historical_reconciliation.csv | Recorded historical arithmetic fixtures | Exact library data inspected (54 army-round rows) |
| tabs_horse_validation.py | Independent reference calculations | Exact library script inspected; not rerun in this consolidation |
| Original standalone Gameplay Decision Log | Original approval provenance | Not located; use core §15.2 as explicit secondary traceability, not as a claim that original log was recovered |
| Application Review A | Product foundations | Eleven approved propositions recovered in substance from earlier context; P02/P03/P04/P11 revisions recovered verbatim. Other original wording is unavailable and is expressly paraphrased |
| Application Reviews B–F | Detailed product, systems, architecture, and development decisions | Full review text and approval replies available in original design conversation |
| Audit Resolution Handoff, December 6, 2026 | Owner-approved revised audit recommendations | Exact attached Markdown inspected; seven resolutions and nonblocking guidance applied. Underlying independent audit report not reread for this revision; the approved handoff, rather than earlier audit proposals, is controlling |

All 70 application decision IDs are retained below. The register is a consolidation of approved substance, not a verbatim transcript. Examples and UI prototypes from the discussion are illustrative and are not authoritative rules. The exact gameplay acceptance scenarios are retained in Appendix B. This revision reconciles an independent audit through the approved resolution handoff; it is not a new independent audit, full modern replay, implementation, or physical playtest.

## 1. Product foundations (Review A)

### 1.1 Purpose, actors, and responsibility boundary

HORSE is a game master, points counter, and administrative companion for two players playing Totally Accurate Battle Simulator (TABS). It guides setup, selections, effects, deployment, battle reporting, and completion. It does not simulate combat, inspect the TABS battlefield, place units, enforce physical placement, infer combat outcomes, or require the game to expose APIs. The host may be one of the players. An observer can use the read-only display. No accounts or access-control system are needed for the initial local mode. Both competitors have stable identities distinct from their armies. Trust-based confirmations establish that players have executed physical requirements, not that the software independently verified them. The primary purpose is to replace spreadsheet and wheel bookkeeping: save selections, record reported winners, calculate ceilings and benefits, and show the next action. Players deploy units, compare the native in-game total with the displayed ceiling, configure native settings and victory targets, and report outcomes. TABS executes combat and adjudicates native victory. Do not build a battlefield validator, physical-action reconstruction system, or per-unit paid inventory.

Primary operation is a single shared browser instance beside a local TABS sandbox, on the same computer, second display, or separate device used as the sole administrator. The app must not depend on an overlay, native TABS multiplayer, or remote networking. Standard desktop/tablet layouts are primary; responsiveness supports smaller screens. TABS-like visual identity is a product requirement. Where existing browser overlay software works, use the same app; dedicated overlay packaging is deferred. Remote shared-control TABS gameplay can be investigated without changing the companion; compatibility of native online TABS with persistent deployments and all HORSE mechanics is not established.

GitHub Pages is the intended host; no separately managed backend, Supabase, authentication, cloud database, API credentials, or production server for v1. Local persistence, multiple saved matches, and portable JSON support continuity. Future host-authoritative peer-to-peer participation should be possible without reimplementing gameplay; no networking dependency for launch. Manual signaling may avoid an operated signaling service; some networks still need TURN relays. Do not promise backend-free connectivity or game-state synchronization.

### 1.2 Release scope

v1 must support all defined and enabled gameplay v0.3 mechanics, including the alternate sequential ordering policy, ordinary and comeback rewards, special operations, kings, settings, corrections, and recovery. Early development builds may deliberately restrict mechanics, but must label the restricted ruleset and make unimplemented entries unavailable. No fictitious implementation placeholders in playable pools. Full inventories, a catalogue editor, battlefield coordinates, native TABS integration, actual payments, spectators' predictions/wagering, tournaments, advanced analytics, cloud sync, and custom-unit editing are outside initial scope. Special Faction and non-stacking physics remain disabled until defined. Rambo is excluded. Dollar-denominated weight adjustments are gameplay weights only, not real payments.

### 1.3 Product principles

Favor persistent information plus focused contextual actions over a collection of disconnected tools. Derive next actions from committed gameplay and reduce manual interaction. Actual army value and paid inventory are not mandatory. Explicit rerolls, overrides, and corrections must be identifiable workflows. The gameplay engine is independent of the interface and persistence. One implementation supports multiple presentations, not independent applications.

## 2. Information architecture and visual direction (Review B)

| Area | Responsibilities and navigation |
|---|---|
| Main menu | Continue unfinished match (prominent when available), New Match, Saved Matches, Import Match, Settings, How to Play |
| Match setup | Player names, initial army assignments, battlefield; standard ruleset/preset; opening and advanced settings |
| Active match | Persistent round, ownership, HORSE letters, ceilings; contextual current gameplay action; access to supporting tools without mutating state |
| Management | Wheel management, match-specific settings, prospective changes and overrides; distinguish read-only review from mutation |
| Reference | Search/filter unit catalogue, rules, definitions, historical rounds and calculations |
| Match conclusion | Final winner/score, history, export, clean rematch, return to menu |

Use a game-style main menu and a dedicated active-match environment; players never need to return to main menu between rounds. Default configuration makes normal matches startable with names/map and opening decision, with advanced options optional. Presets are reusable starting configuration snapshots, not live shared settings that retroactively affect existing matches. Setup can derive prerequisites automatically.

### 2.1 Active-match layout

Three principal regions: persistent match status; dynamically selected gameplay workflow; secondary navigation for wheels, history, catalogue, and settings. In standard mode show both players/armies, scores and value ceilings. Always distinguish player identity from colored army identity. Player/army labels should not rely solely on color. Full-screen stepper guides selections, choices, preparation, placement, and results, skipping irrelevant phases. Read-only navigation cannot advance play, reset a pending result, generate rewards, or alter any draw. Returning restores the same outstanding action.

### 2.2 Display modes

| Mode | Behavior |
|---|---|
| Standard | Complete administration, status and navigation |
| Compact | Lower information density for small windows or overlays; prioritized current instructions and key scores/ceilings |
| Scoreboard | Read-only match status, shared derived data |

Responsive mobile presentation is part of the same application. Multiple same-browser windows can share state; opening an app on another device does not imply synchronized state. Only the authoritative editor can commit gameplay.

### 2.3 Visual design

TABS-inspired rather than conventional business dashboard: red and blue army accents, navy/base panels, muted faction colors, flat/translucent surfaces, minimal borders, restrained uppercase headings, whitespace and simple rectangular controls, white silhouettes or original faction-inspired icons. Optional original low-poly inspired scenery, short purpose-driven wheel animations and optional sound. Use original or appropriately licensed assets; do not redistribute proprietary game artwork without permission. Establish design tokens for color, typography, spacing, motion, and contrast; palette examples from review (not final values): red `#bb4848`, blue `#456eb5`, base `#192438`, panel `#293951`, foreground `#ffffff`. Refine against actual game UI. Support keyboard and touch navigation, reduced motion, legible contrast, and display density. Do not use animation as gameplay authority.

### 2.4 Settings hierarchy

Application preferences (audio, animation, accessibility, display) apply immediately and are independent of gameplay history. Presets define match starting settings. Active-match changes have explicit scope and prospective application: sequencing and base allocations start with the next playable round; wheel edits affect future draws; recorded terms of already-active effects remain unchanged. Committed history is not edited via ordinary settings. Entry weight, restore, availability, and manual overrides are contextually accessible from wheel workflows. Setup-only choices cannot be changed after setup without an approved correction policy.

## 3. Gameplay workflows (Review C)

### 3.1 Setup

Default source of rules: core §3. Initial names, army assignments, and battlefield are chosen; no mandatory map wheel. Default 2,500 PTS per army per initialized round, opening initiative **manual choice** (not coin flip), all spins before placement, ordinary defeat-the-opponent victory, no starting leaders. Support coin flip, dice, or preliminary unscored duel; optional starting leader selection (shared Units by default, Leaders or manual alternative); Protect the King requires valid identical designated targets. If both duel and King Mode require leaders, resolve the prerequisite once, not twice. Start the first playable round only after applicable setup obligations. Reuse standard ruleset and advanced options; reject invalid combinations instead of silently changing the rules.

### 3.2 Default round cycle

1. Initialize the new playable round once; apply due deferred effects and derive round context in the order established by core §10. Allocate base points once to each army. Derive first/second player from opening initiative or previous result; previous loser places last.
2. Resolve first player's Warriors draw including nested Wacky and follow-up recruitment if applicable. Resolve second player's Losers obligation if qualified, Warriors unless superseded, then ordinary loss Units reward if prior loser. In Round 1 there are no loss-related obligations. Related choices and nested draws are contextual, not separate tooling pages.
3. Resolve due ownership exchanges before applying personal benefits; reconcile previous assets and designations; assign current bonuses and awards, final permissions, and effects. Present concise round briefing explaining resulting rules and changes, not only raw wheel labels.
4. First placement: display player/army, owner versus operator, paid allowance, final ceiling, permitted purchases, mandatory specific awards, old-asset locking, and reconstruction instructions if applicable. Optional aggregate reporting. One collective confirmation locks the relevant deployment.
5. Resolve enemy deletion after all applicable target placements, including required supplements, before beneficiary places. No ordinary reopening. Second placement follows same shared workflow.
6. Present battle-ready instructions and applicable victory/modifier conditions, confirm physical readiness collectively, then conduct the battle in TABS. Report winning army color and resolve winner/loser using battle-time ownership. An inconclusive battle starts another attempt in the same round with no allocations, new draws, score, or duration consumption.
7. Confirm decisive result once; derive scores and streaks, expire applicable modifiers, terminate immediately at fifth loss or show next-round preview. Enter the next playable round explicitly and initialize it once. No next-round entitlements are applied after termination.

Automatic calculations, allocations, effect expiry, and derived state changes need no separate user clicks. The ordering here is an application walkthrough; core §§10–11 govern exact dependencies.

### 3.3 Selection workflow

Display which wheel, beneficiary and purpose, valid entries, weights and relative probabilities. Spin selects a candidate independently of animation; persist the candidate before reveal. Present result and effect explanation. Accept, reroll within the same pool, or temporarily exclude and reroll; require explicit confirmation for candidate rejection/commit and do not permanently consume rejected outcomes. Provide contextual weight adjustment (bribery), manual selection, restoration and availability controls without requiring a navigation detour. Freeze the provisional pool/weights; editing them requires explicit discard and a new draw. Use the same workflow for all five wheels.

Nested obligations appear continuously with context (e.g. Losers → Five Random Units → five specific Units draws, then ordinary loss draw independently). Progress counts are dynamic, because a committed result may add obligations. If a draw fails after earlier commitments, preserve those and address the outstanding selection only. No implicit resampling on refresh, animation replay, or revisiting history. Restoring a revealed candidate must show the same result; repeated confirmation of the same candidate cannot consume another slice or duplicate its reward, even if submitted with a new command identifier. Provide explicit host resolution if no valid result is possible.

### 3.4 Briefing and physical execution

Round briefing consolidates global conditions, switched ownership, active effects, recruitment, required reinforcements, and placement order. Highlight new changes while maintaining access to persistent effects. Defer physical action acknowledgement until the action is applicable; do not ask separate confirmations for every unit or rule. Placement display is a reference while players use TABS. Report actual total optionally; mark stale or unknown values rather than assuming previous totals after deletion or further deployment. Reported values can be reconciled or removed; they are never proof of compliance. Zero eligible purchases is legitimate.

Special events use shared interaction patterns: automatic bonus/ownership changes; additional random draws; faction/composition choices; physical boundary/reconstruction instructions; tactical deletion; battle conditions; and exception reconciliation. Army switch displays new player/color relationships and unchanged player scores. Deletion prompts only for relevant exemption/designation identity, not all purchased units. Distinguish ordinary purchased unit, free award, and legally removable designated leader. An active required king is not selectable for deletion. Reconstruction tells the operator which prior assets clear, which designated unit survives, and which current awards must be deployed. Use ordinary acknowledgements for placement, deletion, and rotation. If interrupted after a physical action but before acknowledgment, resume the outstanding instruction and let the host acknowledge it if already performed; do not require repeating it. If the board and administrative record disagree, use the normal correction path.

### 3.5 Alternate sequencing

First player completes Warriors, applicable effects, and placement before second player's selections. Second player's Losers/Warriors/Units obligations use same handlers. Late personal bonuses, reconstruction and awards apply now. Physics, King Mode and required bilateral additions/replacements apply before current battle; first army may receive only restricted supplemental placement, followed by applicable deletion. Late ownership switch, delegation, line rotation, and Secret permission defer until next playable round. No reopening of ordinary locked placement. Display deferred effect immediately as scheduled, not active. Exact timing follows core §10.5. No pending effect executes after match end.

### 3.6 Results, conclusion, and interruptions

Color-based result buttons display current battle-time player; confirm before scoring. One decision commits winner, score and consequences atomically. Show next-round entitlements as preview until initialized. Completed match shows final HORSE letters, winner, rounds, history, export, and rematch. Rematch copies participants and initial chosen ruleset configuration but not consumed slices, modified in-match weights, assets, scores, bonuses, or conditions. New identity.

Interruptions: reload exact candidate, resume partially fulfilled obligations, resolve exhausted wheel by policy/explicit host action, allow no purchases, explicitly redraw/waive unavailable mandatory awards, restart inconclusive battle, correct erroneous result, independently recover TABS after crash and reconcile physical state. Classify feedback as informational (e.g. optional value absent), requires attention (aggregate inconsistency), or blocking (unestablished required king). Administrative obligations must be valid before battle; physical compliance may be collectively acknowledged. If native King Mode target setup fails, players may choose a resolution permitted by core §§8.2 and 12 (valid paired replacement, explicit host-adjudicated equivalent, or recorded suspension); record the chosen victory condition and reported result where applicable. Do not impose a separate detailed adjudication workflow unless playtesting establishes the need. Do not silently waive genuine obligations. Opening history or settings never mutates gameplay simply by navigation.

### 3.7 Simple result correction (AUD-B01, AUD-B07)

The host records the corrected result, with original result and amendment remaining visible. Recalculate scores, streaks, entitlements, placement priority and other affected administrative derivations. Flag only later rewards or effects actually changed by the amendment. A score-only correction with no material downstream discrepancy should be quick; where players already acted on a materially affected entitlement or effect, pause progression until the host resolves flagged entries and confirms the current TABS state. Retain committed selection records; do not resample, silently remove applied benefits, or reconstruct all past battlefields. Use the same correction path to reconcile a disagreement between the physical board and recorded administration. No prescribed rule for preserving an invalid historical bonus or a fixed scope for King Mode suspension was approved. Such exceptional choices remain explicit host resolutions under core §12, not invented defaults. Define this narrow contract before implementing corrections; M6 completes the workflow.

## 4. Shared application systems (Review D)

The functional systems are logical modules within a client-side modular monolith, not independently deployed services. Progression coordinates the nine systems: selection, obligations, economy, recruitment, unit awards, army administration, effects, configuration, and history. They communicate through typed operations and authoritative state, not through UI component state. A named outcome supplies operation parameters and context, not a second implementation of the shared mechanics.

### 4.1 Selection, pool membership, and commitments

All five wheels share eligibility, integer weighting, candidate generation, commitment, removal, restoration, and exhaustion logic. Definitions carry stable IDs, label, base/current weight, enablement, removal status/policy, applicable eligibility and operation. Match-shared default; optional individual player pools follow player identity; bilateral selection uses match-level pool, not an arbitrary player's pool. Units and Leaders are distinct even when referencing the same unit. Positive finite eligible weight determines probability (weight divided by sum of eligible weights). Base $1 per entry; cent precision; current weights affect future selections. No separate payments. Enabled, removed, contextual eligibility, temporary exclusion and positive weight are distinct conditions.

Commit once and consume at most one slice under applicable policy; fixed awards and non-wheel choices consume no unrelated slices. Default without replacement; Wacky referral retained unless configured otherwise; individual Wacky outcomes follow own policies. Restore eligible consumed entries when a draw is exhausted, default configured base weight; optional prior accumulated weight. Exclusions/disabled entries stay excluded. No invented outcomes on all-zero weights or unmet prerequisites; explicit resolution. Temporary reroll exclusions accumulate for the particular obligation and expire on its resolution. Candidate is frozen; editing underlying pool requires explicit discard. Waiver after commitment does not automatically restore a slice. A committed correction is not a hidden reroll.

### 4.2 Obligation model

An obligation identifies invoking rule, target player/army or match, pool, draw count, contextual exclusions, distribution, dependencies, and completion rules. Lifecycle: pending, in progress, resolved, explicitly waived (where allowed), superseded by replacement, or blocked; terminal match leaves future unresolved obligations recorded but nonactionable. Separate independent, nested, supplemental, replacement, and conditional relationships. A single shared draw can create two matching awards; a multi-draw obligation preserves each committed selection and updates availability between them. No generalized workflow language.

Comeback qualification follows two consecutive unused losses, not simply loss count or unrestricted streak. A win resets the streak, and a commitment or explicit waiver consumes the corresponding qualification while actual history is preserved. Five Random Units is five additional draws, ordinary previous-loser award independent. Reset — Pick Two replaces Warriors recruitment without eliminating the ordinary loss award. Wacky is referral-triggered, not an extra automatic losing-streak wheel. First round has ordinary recruitment, not loss rewards.

### 4.3 Economy

Core §5 formulas govern. Store allocation facts, permanent bonuses, and award facts; derive B (cumulative base), G (applied bonus), F (retained deployed free award value), N (assigned pending free award value), A (optional reported actual total). Standard `P = B + G`, `M_current = P + F`, `M_final = P + F + N`, `A_paid = A - F`, `R = P + F - A` when A is valid for the current deployment. Do not treat N as ordinary purchasing points. If the army is locked, unused R is not permission to buy immediately. No independent carry-forward wallet; allocation is cumulative.

| Operation | Economic consequence |
|---|---|
| Round initialization | Increase B once per army |
| Permanent bonus | Increase G on receiving army after ownership resolution |
| Assign current award | Increase N for that specific unit obligation |
| Deploy award | Transfer N to F upon applicable confirmation |
| Remove paid unit | Retain P, update/invalidate A as appropriate; no immediate ordinary reopening |
| Remove free unit | Remove that exemption; no credit to P |
| Reconstruction | Preserve B/G, remove ordinary old awards and paid units, preserve required king and current awards under applicable policy |
| Switch | Existing B/G/F remain with color, pending personal benefits follow player until assigned |

Do not expose speculative explicit penalty controls. Track actual reports with context; invalidate on material deployment changes unless reliably reconciled. Paid deletion need not record cost unless optional aggregate reconciliation or an explicit rule requires it. Full inventory/coordinates are excluded.

### 4.4 Recruitment

`eligible units = (base factions UNION additive factions) INTERSECT applicable unit predicates`. Ordinary paid recruitment only; existing locked units unaffected; free specific awards bypass restrictions. Standard faction choices limited to 12 standard factions, choose one or two distinct according to outcome, no spending proportions; direct Legacy/Secret permission separate; Special is distinct and undefined. Cost thresholds inclusive at 250. Melee and ranged independently classified, hybrid may satisfy both; no automatic approval of all support units. Affordability determines what can be purchased, not random availability or recruitment eligibility. Secret Always Available adds Secret but does not override cost/combat filters or unlock Legacy. Preserve standard Legacy recruitment restrictions; keep Banner Bearer’s provisional catalogue classification without introducing a general Banner Bearer recruitment exception. Fixed Flag Bearer ×3 awards must resolve to Legacy Flag Bearer only, never Banner Bearer. The same predicates power reference catalogue filtering.

### 4.5 Unit awards and leaders

An award carries source, unit identity, quantity, beneficiary, resolved army, recorded cost/provenance, role/designation, deployment state and applicable retention. Generate → assign → pending deployment → deployed/retained → removed/replaced, or explicit waiver when authorized. Group identical ordinary awards only when source/status/role distinctions remain recoverable. A king and an ordinary copy of the same unit are distinct. Pending and applied entitlements must not be double counted. Fixed quantities, random selections, manual selection, and explicit matching designation reuse share this lifecycle.

At most one designated leader per army. Starting leaders use one shared draw or approved alternative. Randomise the Leader uses one shared curated draw, replaces prior designations and exemptions; same type retains existing designation without duplicate. Dupe Both Kings activates match-long King Mode and establishes missing matching designation(s); if neither exists draw once from shared Units. Exclude Dupe once scheduled/active. Only active King Mode protects required target from enemy deletion and reconstruction; outside mode ordinary leader is removable. If multiple committed selections precede deployment, record each but deploy final required pair only. Preserve active king through rebuild without duplicate value. In the combined Dupe + reconstruction case, if only one designated king survives and its army also resets, use that surviving type for the paired requirement, retain or redeploy that required king once, and count its exemption once; award only the missing counterpart. Host executes the rebuild in TABS. Test both the administrative value and paired deployment instruction when king and reset interactions are available. No additional kings, immunity, simulated target adjudication, or sub-unit tracking.

### 4.6 Army administration

Two stable players, two persistent colored armies, one-to-one ownership. Ownership, owner recruitment/purchase authority, physical placement operator, and owner-turn priority are independent. Switch exchanges ownership, not armies/scores; parity restores assignments; prior assets stay with color. Delegation leaves owner responsible for choices and allowance, opponent positions new units; repeat activation is idempotent, lasts applicable round. Contexts: ordinary, reconstruction, restricted supplemental, tactical deletion, locked. Do not model entire TABS board. All old units remain locked unless explicit operation authorizes removal/replacement. Boundary rotation is manual; stranded units remain in place. Enemy deletion after target placement and supplements, one legal unit; free exemption reconciled; protected king excluded; no replacement until eligible future placement.

### 4.7 Effects and progression

Use finite typed operation vocabulary: grant bonus/award; request selection/choice; exchange ownership; establish additive permission/delegation; activate or replace modifier; reconstruct; authorize deletion; change designation; issue physical instruction. Parameterize shared behaviors; dedicated compound handlers for reconstruction/king replacement compose ordinary operations. Avoid a general scripting language. An effect records source, target, parameters, dependencies, selection/application/execution/expiration and duration. Lifetimes: immediate, pending physical execution, round, scored battle, persistent asset, match-long, and deferred. Physics bilateral, one scored battle default; compatible effects coexist, Big/Small latest replaces with no resurrection; repeats refresh duration, not intensity. Deferred effects due next playable round independent of later sequence settings; never execute after termination. Pending permanent permissions/King Mode influence eligibility without premature application.

Coordinator establishes due operations and next legal actionable obligation. Resolve ownership before personal benefits; reconcile existing assets before current award deployment; establish restrictions/authority before placement; supplements before deletion; final readiness before result. Sequential policy differs in timing, not shared behavior. Automatic operations run to next genuine decision/physical action, not on render. Core §§7–11 prevail over any illustrative ordering. Example: A selects Switch via Wacky, B gets five random plus ordinary sixth; resolve switch before assigning B's six awards to new army; B still places second. Existing deployed assets follow color.

### 4.8 Configuration and history

Layers: standard versioned ruleset → saved preset → match config → applicable wheel settings → entry-specific overrides. Not every property applies at every scope. Application preferences independent. Opening initiative/setup-only options cannot mutate midmatch; pool ownership is setup-only initially because consumed membership and weights have no migration rule. Sequence and base allocation changes become effective at the next playable round; wheel changes apply to future draws only. Record effective boundaries. Frozen draw retains generation context; if editing requires discarding a candidate, do so explicitly under the existing selection policy. Already-active effects retain their recorded terms, including duration; do not retroactively alter them through normal settings. History corrections require explicit reconciliation.

History stores committed facts, provenance, battle-time assignments and results, pool changes, awards, allocations, effects, configuration revisions, and corrections. Derived values include scores, streaks, comeback qualification, allowances, exemptions, assignments, eligible pool, and current conditions. Expose human-readable history and explanations for numerical totals. No duplicate independently editable derived counters.

## 5. Technical architecture (Review E)

### 5.1 Stack and layer boundaries

TypeScript, React, Vite, npm with lockfile; CSS Modules/shared tokens; centralized domain controller; Zod or equivalent runtime schema validation (Zod approved preference); SVG/Canvas as appropriate; IndexedDB; Vitest and Playwright; ESLint/Prettier; GitHub Actions and Pages. No production server. Pin chosen versions at implementation; no package version selected here. Avoid Redux, generic workflow frameworks, large UI libraries, monorepo and speculative packages unless justified by actual requirement. Domain engine is framework-independent; pure deterministic rules and reducers with no DOM, React, browser storage, random APIs, or networking. Infrastructure implements domain/application contracts; presentation queries derived view models and issues commands through application coordinator. Application composes persistence/random ports and publishes committed state. Dependencies point inward; no UI direct mutation of authoritative records.

### 5.2 Domain records and identity

| Record | Purpose / essential relationships |
|---|---|
| Match | Stable ID, initial setup, battlefield, ruleset revisions, status |
| Player | Stable independent ID, mutable display name |
| Army | Stable Red/Blue ID, deployed economic assets and designation |
| Assignment | One-to-one ownership and historical changes; battle-time snapshot |
| Round / battle attempt | Initialization, progression, attempts, at most one committed decisive result |
| Result | Winning color, corresponding players and battle attempt |
| Wheel definition / pool | Stable entry IDs and versioned parameters; contextual match/player membership and weights |
| Selection | Obligation, frozen distribution, result, status, relevant pool, provenance |
| Obligation | Invoking rule, dependencies, recipient, purpose, draw count, status |
| Award | Source, assigned recipient, unit/version/value, quantity, role, status |
| Allocation | Base or permanent bonus, target army and source |
| Effect | Scope, timing, parameters, status, dependencies and expiry |
| Ruleset revision | Versioned applicable settings and prospective effective point |
| Correction | Original reference, explicit amendment, dependencies and reconciliation |

Use stable identifiers; UUIDs for independent records, deterministic derived IDs where practical for idempotent generation of automatic obligations. Do not use display names or current colors as player IDs. Exact interfaces are M1 deliverables, not code already implemented.

### 5.3 Event history and commands

Lightweight event sourcing: ordered authoritative committed facts; reduce history to state, with optional reconstructable checkpoint only as performance cache. Never treat snapshot and history as competing authoritative sources. Separate uncommitted UI inputs and persisted provisional session state. Every authoritative action is a validated command (ID, match ID, expected revision, typed action), produces an ordered atomic event batch (IDs, command ID, sequence, typed payload), or a rejection. Read-only queries do not commit. Use discriminated unions, runtime validation and deterministic reducers. Event batches persist atomically before publication; duplicate IDs/revision checks prevent double commits. One command may generate related events, e.g. final result and terminal state. Historical replay reads committed outcomes; never generates randomness or new events. Reconstruct from compatible versions; avoid silently using updated rules or unit costs. Correction appends amended facts/reconciliation rather than silently mutating original records. Only materially invalidated downstream executed gameplay blocks progression until explicitly reconciled. Use the simple correction contract in §3.7: amend the result, recalculate derived scores and entitlements, flag affected later entries, retain original and correction, and let the host resolve flagged entries and confirm the current TABS state. Do not simulate physical undo, regenerate draws, or design a general historical battle reconstruction engine. Define the narrow contract before implementing corrections; defer more detailed exception policies unless demonstrated necessary.

### 5.4 State progression

Broad lifecycle: setup → round initialization → preparation → placement → battle → result → next playable round or complete. Sequential policy can alternate preparation and placement; inconclusive returns to battle; reconciliation blocking substate where applicable. Use finite phases plus explicit outstanding obligations, not a giant state for every combined outcome. Commands must validate phase/obligations, target/authority, version and invariants. Automatically resolve due administrative work until next human input; no implicit mutations in rendering or read-only screens.

### 5.5 Selection implementation

Keep eligibility/probability, unbiased RNG, and wheel animation independent. Represent dollar weights as integer cents; validate safe integer bounds for aggregate sampling. Use browser `crypto.getRandomValues()` through injectable port with unbiased integer sampling over `[0, totalWeight)`; avoid modulo bias. Deterministic test source supplies selected integers. Record exact candidate and frozen distribution before animation; replay and restoration reuse it. A candidate is confirmable once by stable obligation/candidate identity and state, not merely by command ID; its removal and reward must commit atomically with confirmation. Future authoritative host generates results. UI renderer animates toward already chosen result. Prototype Canvas for large 139-entry pool and SVG for smaller ones; rendering technology is reversible and not a game rule. Accessibility requires understandable result and probability without animation.

### 5.6 Data and configuration versions

Keep `data/units.json` or `unit-catalogue.json`, factions, standard ruleset and five wheel definitions separate from executable operations. Units/Leaders reference shared unit catalogue rather than duplicate costs/classification. JSON is parameters and typed handler keys, never executable scripts. Maintain separate application, gameplay ruleset, catalogue, and persisted schema versions; preserve match-specific configuration snapshots and relevant reference data. Historical award costs do not silently change with later catalogue releases. Provisional working catalogue v0.3-working is not verified current data. Verify reference prices used for free-unit exemptions or displayed restrictions before release. In-game prices are authoritative; permit a specific match correction when a discrepancy changes a ceiling or relevant restriction, preserving recorded original value and explicit correction. No routine paid inventory or catalogue editor. Catalogue updates must not rewrite historical award values automatically.

### 5.7 Persistence and recovery

IndexedDB structured transactional storage. Logical collections: match metadata/revision; ordered committed history; persisted pending session/candidate/exclusions; presets; preferences. Exact object store arrangement may be simplified. On action: validate expected revision and identity → compute candidate state/batch → validate invariants → persist all events and session metadata in a transaction → publish new state only after successful commit. Failure leaves last committed state visible and gives clear recovery error. Never indicate success before persistence. Reopen reconstructs authoritative state and resumes candidate or outstanding obligation; unfinished multi-draw preserves completed draws. A physical action already performed but not acknowledged is still the outstanding instruction; accept ordinary host acknowledgment without forcing reexecution. A board/record discrepancy uses the normal correction path (§3.7). Request persistent storage where appropriate; eviction/manual clearing remain possible, so export backups. Implement exclusive editor and transactional revision checks, including competing tabs.

### 5.8 Match portability

JSON envelope: `format: tabs-horse-match`, `schemaVersion`, `applicationVersion`, `rulesetVersion`, `catalogueVersion`, `exportedAt`, `match`, `ruleset`, `catalogue`, `history`, `pendingSession`. Include sufficient self-contained reference data, match configuration/revisions, committed records, deferred/active effects and unresolved candidate context for equivalent restore. Complete relevant catalogue is small enough to embed. A checkpoint may be included only as reconstructable cache. Validate shape, supported versions, reference identity, effective state/invariants, and duplicate match identity; reject unsupported/corrupt imports without partial writes. Existing ID requires explicit replace or distinct copied match. Export does not save physical TABS board. Maintain multiple local saved matches, clean rematch and explicit delete.

### 5.9 UI, windows, and future networking

Presentation primitives, tokens, gameplay components, interactive wheels, workflow components, and standard/compact/scoreboard layouts consume same derived view models. Separate presentation from commands; scoreboard read-only. Same-origin/same-storage-context windows use BroadcastChannel for notifications/updates and IndexedDB as committed store; Web Locks where supported plus revision checks/transactions protect exclusive editor. Reconcile stale editor and recovery; separate embedded browser may not share storage. Investigate Game Bar/browser overlays, no guarantee. Future desktop wrapper can reuse same app. Native integration deferred.

Future remote architecture: GitHub Pages hosts both clients; host validates/commits commands, stores authoritative history, generates randomness, distributes accepted events; guest requests actions and receives replicated state. WebRTC data channels possible; initial signaling, connectivity, TURN and rejoin concerns are later work, not solved here. Stable IDs, serializable commands/events, ordered revisions, deterministic reducers and runtime validation benefit local play now. Do not implement discovery, network sync, host migration, or custom protocol in v1. Offline service-worker/PWA installability deferred.

### 5.10 Repository / deployment

Single repository, static Pages build; intended URL `https://ethanlau8.github.io/horse/` not verified live. Vite base `/horse/`; hash or equivalent static-compatible routing. CI on PR/push: locked dependencies, lint/type check, unit/integration tests, build, browser tests; deploy approved main only. Initial documentation commit is separate from application scaffold. Proposed `src/domain/{model,lifecycle,selection,obligations,economy,recruitment,awards,armies,effects,rulesets,history}`, `src/application`, `src/infrastructure`, `src/ui/{components,screens,layouts,styles}`, `data/{rulesets,wheels}`, `tests/{unit,integration,e2e,fixtures}`, `validation/`, `.github/workflows/{ci.yml,deploy.yml}`, root README/AGENTS/package/config. Do not create empty files merely for layout. Actual filenames may evolve without changing responsibilities.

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

## Appendix B — Gameplay acceptance reference and traceability

The following scenario table is reproduced from the authoritative core v0.3 §13, not rewritten into application rules. Scenario IDs are the core's own namespace. They are expected checks, not executed tests. The master document does not replace the full core specification.

These are expected behavior checks, not executed game or software tests.

| ID | Scenario | Expected result |
|---|---|---|
| V01 | Opening round without leaders | Both receive 2,500; both Warriors; no ordinary loss rewards |
| V02 | Opening king duel / King Mode | One shared draw; paired free awards; duel unscored |
| V03 | Round 1 paid deployment 2,400 | Round 2 ordinary capacity 2,600 before other effects |
| V04 | Two consecutive losses | Next round one Losers plus ordinary Units draw |
| V05 | Four consecutive losses | Two separate comeback selections before battles 3 and 5 |
| V06 | Loss, win, loss | No comeback qualification |
| V07 | Failed comeback draw then retry | Entitlement remains until committed selection or waiver |
| V08 | Five Random Units | Five extra plus ordinary sixth draw; each respects wheel policy |
| V09 | Exhaustion during nested draw | Completed draws retained; resolve outstanding selection only |
| V10 | Pending free Ice Giant | Its value cannot fund other purchases |
| V11 | Paid deletion 1,500 | Paid cap unchanged; no replacement before battle |
| V12 | Free deletion 6,000 | Free exemption removed; paid cap unchanged |
| V13 | Reconstruction with old and current awards | Old ordinary assets forfeited; current awards, base, bonuses preserved |
| V14 | Switch and pending personal reward | Apply to new owner-controlled army; existing assets stay with color |
| V15 | Two swaps | Restore original assignment; retain both events |
| V16 | Secret plus ≤250 | Secret units over 250 remain ineligible |
| V17 | Wacky referral alone remains | Restore eligible non-referral entries for follow-up |
| V18 | Restore weighted entry | Configured base restored by default |
| V19 | Exhaustion with disabled Special outcome | Disabled entries stay excluded |
| V20 | All eligible weights zero | No invented spin; host resolves |
| V21 | Shared king draw using personal pools | Match-level pool consumed once; personal pools unaffected |
| V22 | Active King Mode + enemy deletion | Specific required king protected; ordinary copies targetable |
| V23 | Ordinary leader outside King Mode removed | Remove exemption and designation; no special protection |
| V24 | One leader remains before Dupe | Award matching type to missing side; no duplicate for existing side |
| V25 | King Mode + reconstruction | Required king retained/redeployed with same exemption |
| V26 | Repeated randomization | Final paired unit only; committed draws recorded |
| V27 | Late fixed award in sequential mode | Restricted supplemental placement before deletion; no ordinary reopening |
| V28 | Late switch in sequential mode | Apply next playable round, before new selections |
| V29 | Late Secret selection | No unequal immediate access; pending activation excludes repeats |
| V30 | Repeated permanent activation | Contextually excluded despite wheel restoration |
| V31 | Stalled battle | Same round; no new allocations, scoring, draws, or duration consumption |
| V32 | Big superseded by Small | Big never resumes; other compatible effects independent |
| V33 | Fifth HORSE letter with deferred event | End match; no future benefits/effect execution |
| V34 | Correction to historical result | Reconcile scores, priority, comeback history and affected later actions |
| V35 | Review prior phase | No implicit state mutation |
| V36 | No actual army value entered | Match can proceed via trust-based acknowledgement and calculated ceilings |

**Additional checks, core §16:** temporary reroll exclusions expire at obligation resolution without consuming rejected outcomes; tank composition choices independently award each army the chosen specific units without affecting paid capacity; same-type leader randomization plus reconstruction establishes one final designation per army; boundary rotation leaves stranded units locked; material corrections suspend progression until reconciled.

### Application-to-gameplay traceability (initial audit map)

| Application area | Core source | Tests / stage |
|---|---|---|
| Setup and lifecycle | §§2–3, 10.1–10.3, 10.6 | V01–V07, V31, V33; M2–M5 |
| Common selection / obligations | §4 | V07–V09, V17–V21; M2–M5 |
| Economy / awards | §§5–6 | V03, V08, V10–V13, V36; M2–M5 |
| Recruitment and global permissions | §§6, 7.6, 9.1 | V16, V29–V30; M2–M5 |
| Army operations and locking | §§2, 7, 10 | V11–V15, V27–V28; M4–M5 |
| King mechanics | §8 | V02, V21–V27; M5 |
| Effect timing / sequence | §§10–11 | V27–V33; M4–M5 |
| Correction and continuity | §12 | V34–V36; M3–M6 |
| Persistence / portability / overlays | Application E09–E13 | Technical cases §7.2; M1–M7 |
| Complete release | Core §§13,16; Application F06,F10 | All numbered and additional checks, physical playtests; M7 |

This original mapping is retained for core coverage; Appendix C records the approved audit-specific additions. Expand both into individual executable test IDs during implementation.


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
