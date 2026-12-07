# Shared application systems

> Derived from the approved Application Design v1.1; see [authority guide](../README.md). Gameplay v0.3 remains authoritative for game rules. Approved audit resolutions govern application-level interpretation.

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
