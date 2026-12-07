# TABS HORSE — Core Game Design Specification

**Version:** 0.3 — validation-resolution baseline  
**Status:** Approved gameplay baseline; ready for product design, with provisional reference data  
**Date:** December 4, 2026  
**Scope:** Core gameplay rules, shared operations, wheel catalogues, configuration, interactions, and match progression. Not a UI, software architecture, or implementation specification.

## 1. Purpose and design principles

HORSE is a two-player persistent-army competition played in Totally Accurate Battle Simulator (TABS). The companion serves as a game master and point counter alongside TABS, not as a replacement for it. Its purpose is to make playing the game more efficient and convenient than administering it manually.

1. Define shared gameplay operations once. Individual outcomes specify their parameters, dependencies, and exceptions.
2. Separate player identity, army identity, round context, and match-wide conditions.
3. Distinguish selection commitment from effect application and physical execution.
4. Derive gameplay obligations from committed results, selections, and applicable rules. Do not ask players to manually maintain derived counters.
5. Preserve player agency within recruitment restrictions and the previous loser's tactical and comeback advantages.
6. Maintain only information needed for administration, correction, continuity, or useful review. Avoid duplicating TABS inventory, placement, physics, and combat functionality.
7. Treat ordinary play as trust-based. Player confirmation advances the process; it is not independent verification of the physical game.
8. Distinguish approved modern rules from historical interpretations, unresolved mechanics, and untested native game behavior.

### 1.1 Responsibility boundary

| Responsibility | Companion | Players / TABS |
|---|---|---|
| Random selections, weights, removal, restoration | Administer | Host may explicitly override |
| Scores, round allocations, economic entitlements | Calculate from committed facts | Report outcomes and relevant changes |
| Recruitment and mandatory awards | Communicate applicable rules | Choose legal units and deploy required awards |
| Placement order, delegation, locking | Guide progression | Comply with rules; physically execute |
| Actual army value | Optional reporting and arithmetic checks | TABS displays total; players ensure compliance |
| Battle conditions and king targets | Communicate required conditions | Configure TABS and conduct battle |
| Battle result | Record reported result | TABS / host determines result |

No direct TABS integration is assumed. Ordinary placement, readiness, and special-event completion may be acknowledged as part of advancing play; separate attestations for every rule or unit are unnecessary. Only request extra information when it affects calculations, selection obligations, special designations, or a necessary gameplay decision.

### 1.2 Status and scope

Rules below are the approved modern baseline unless identified as a configurable variation, clarification, or open item. Historical labels do not establish historical semantics. Live catalogue accuracy remains provisional; native combat behavior is delegated to TABS. Keep undefined outcomes disabled rather than silently inventing effects.

Excluded from core: UI and implementation design, full inventories, actual payments, audience contributions, predictions/wagering, tournaments, analytics, and multi-device synchronization. Dollar-denominated weights and manual adjustments are part of the gameplay model, not actual money transfers.

## 2. Foundational game model

| Concept | Responsibility |
|---|---|
| Match | Competition, battlefield, persistent permissions, wheel pools, history, and active conditions |
| Player | Stable competitor identity; derived score and competitive history; current army assignment; personal pending benefits |
| Army | Persistent Red or Blue deployment in TABS; applied economic assets and free awards; designated unit if any |
| Round | One competitive cycle, including allocations, selections, recruitment, placement, battle attempts, and one committed scored result |
| Ruleset | Shared policies and defaults, supported variations, and exceptional host decisions |
| Unit catalogue | Unit identities, factions, costs, and HORSE recruitment classifications; shared reference for wheel pools and awards |

These are conceptual distinctions, not mandated software components or records.

### 2.1 Ownership and authority

Exactly two players control exactly two armies, one Red and one Blue. Each player controls one army and each army has one owner. Player identity and army color are independent. Ownership, event targeting, and physical placement authority are distinct relationships.

| Follows player | Remains with army | Match-wide |
|---|---|---|
| HORSE score; results; comeback eligibility; placement priority; current personal recruitment; unapplied personal rewards | Existing units and formations; cumulative base allowance; applied bonuses; deployed free awards; designated leader if retained; any explicit army penalty | Battlefield; global permissions; victory condition; physics; shared wheel pools |

A switch changes ownership only. A placement delegation changes physical placement authority only. Historical results use the army assignments at battle time, not current ownership.

### 2.2 Scoring, continuity, and locking

- Each decisive scored battle produces one winner and one loser. The loser receives the next letter of HORSE; the fifth loss immediately ends the match. Standard matches contain five to nine scored battles.
- Use the same battlefield throughout the match. Army units and positions persist between rounds. Battle casualties do not permanently remove deployment assets.
- The previous winner places first; the previous loser places second with visibility of the opposing formation. Setup establishes opening priority.
- Newly placed units can be revised during the applicable uncommitted placement, subject to recruitment, budget, and mandatory awards. Once committed, units and positions lock. Earlier deployments cannot voluntarily be repositioned or removed. Explicit events authorize only their stated exceptions.
- A round can contain multiple battle attempts, but only one committed scored result. Preliminary initiative duels are unscored.
- Scores, streaks, ordinary placement priority, and qualification derive from committed history. No independently managed score or streak is needed.

## 3. Configuration and defaults

Use shared defaults, wheel-level settings, and meaningful outcome-level exceptions, in that order of increasing specificity. Configuration is not permission to disregard gameplay invariants. Mid-match changes are explicit and prospective unless the host performs a historical correction. Preserve committed draw parameters and existing effects; deferred effects remain due next playable round regardless of sequence changes.

| System | Standard default | Supported variation / note |
|---|---|---|
| Allocation | 2,500 PTS per army per round, including Round 1 | Allocation may be configured prospectively |
| Round sequence | All spins before placement | Historical sequential spin-and-place sequence, with late-event policy |
| Opening initiative | Manual choice | Coin flip, dice, preliminary king duel |
| Starting designated leaders | Off | Shared unit selection; Units default, Leaders or manual alternative |
| Victory | Defeat opposing army | Protect the King |
| Comeback | Every two consecutive unused losses | Derived from results and fulfilled/waived comeback obligations |
| Wheel pools | Match-shared | Individual player pools for personal draws; bilateral selections still use match-level pools |
| Removal | On | Per-wheel variation and outcome exceptions |
| Base weight | $1.00 per outcome | Configured wheel/outcome weights and current adjustments |
| Exhaustion | Restore eligible consumed entries when possible | Explicit host resolution if unavailable; restoration policy configurable |
| Restoration weight | Configured base | Retain previous accumulated weight |
| Wacky referral | Retained | Removal may be configured; exclude immediate follow-up referral |
| Physics | One scored battle; compatible effects coexist | Configured duration; original optional non-stacking variation needs precise policy before enabling |
| Conflicting modifiers | Latest applicable selection replaces earlier | No automatic reactivation |
| Secret access | Off initially | Explicit persistent permission or event |
| Actual army-value reporting | Optional | Aggregate reporting only; full inventory outside core |
| Special Faction | Disabled | Enable only after roster defined |

Initial player names, assignments, and battlefield are setup choices. No mandatory map wheel. Do not expose speculative features merely because an underlying operation could support them (e.g., a deletion-penalty setting).

## 4. Shared wheel system

### 4.1 Selection and availability

All five wheels (Warriors, Units, Losers, Wacky, Leaders) use a common weighted selection mechanic. An outcome supplies a label, configured base weight, current weight, applicable prerequisites, removal policy, and associated gameplay operation or referral.

An outcome is selectable only if it is enabled, not removed from the applicable pool, contextually eligible, permitted for the particular draw, and positively weighted. These conditions are independent. Restoring an entry does not override disabling, contextual ineligibility, or a draw-specific exclusion. Known pending effects inform eligibility without granting their consequences prematurely. Physical prerequisites may be confirmed by players rather than inferred from nonexistent inventory data.

### 4.2 Weighting and pool ownership

`P(i) = current_weight(i) / sum(current_weight(j) for j in selectable_pool)`.

The base weight is the configured initial/restoration value; current weight is the value for future selections. Equal weights imply equal odds per entry, not per faction. Example: adding $3 to Viking's $1 on a 21-entry equal-weight wheel gives $4/$24 = 16.67%. Weights are finite, nonnegative; cent precision is the retained working convention, not a verified historical rule. Excluded entries do not contribute to the denominator. Freeze the eligible pool and weights at commitment; later edits affect future draws.

Shared pools belong to the match. If individual pools are enabled, personal draws use the relevant player's pool, not the army's. Switching armies does not exchange personal pools. A bilateral shared unit/king selection uses a match-level pool of the relevant wheel; it does not arbitrarily consume either player's personal pool. If the wheel already uses a shared pool, use that pool. Units and Leaders remain separate pools even when they contain the same unit type.

### 4.3 Removal, restoration, and exhaustion

- A committed outcome is removed once under the default without-replacement policy. With-replacement draws retain it. Wacky referral is retained by default; ordinary Wacky outcomes obey their own wheel policy.
- Removal concerns availability, not deletion of catalogue entries. Manual restoration restores membership and resets weight to configured base by default; retaining accumulated weight is an alternative.
- Determine exhaustion in the context of the required draw, not merely whether the wheel contains entries. Restore all enabled, contextually eligible consumed outcomes permitted for the particular draw if doing so can produce a selectable result. In particular, a retained Wacky referral does not prevent restoration of exhausted non-referral recruitment outcomes for a follow-up draw.
- Disabled outcomes stay disabled. All-zero weights or unmet prerequisites require explicit host resolution when restoration cannot produce a valid selection. Do not invent a result or silently assign weight.
- Committed manual selections from a wheel follow ordinary removal policy; manual selection outside a wheel consumes no slice. Spinner results are provisional until host confirmation. Before commitment the host may accept, spin again using the same eligible pool, or exclude the result temporarily and spin again. Temporary exclusions accumulate only within the current selection obligation and expire on its resolution. They do not permanently remove or disable entries. An empty eligible pool requires explicit host resolution. Uncommitted rejection consumes nothing. Waiving an already committed effect does not restore the outcome automatically. Correcting a committed selection is an explicit correction, not an unrecorded reroll.

### 4.4 Selection obligations and distribution

A selection obligation has an invoking rule, applicable pool, draw count, contextual exclusions, and resulting recipient/award distribution. The wheel itself does not dictate the recipient. A single draw may award the same unit to multiple recipients; multiple draws update availability between commitments.

- Independent obligations coexist (ordinary loss award and comeback reward).
- Nested obligations invoke another wheel (Five Random Units, Wacky referral).
- Supplemental obligations complete another requirement (Warriors follow-up after Wacky).
- Replacement obligations supersede another requirement (reconstruction supplies recruitment instead of a Warriors draw).
- Conditional obligations arise only if a prerequisite is met (new king selection when no designated leader exists at King Mode activation).

Completed draws remain committed if a later draw fails; restore or resolve the outstanding draws only. No automatic draws occur on revisiting history. Each actual selection consumes at most one applicable slice, regardless of the number of awards; fixed awards and faction choices do not consume corresponding unit/faction slices.

## 5. Shared economic system

### 5.1 Authoritative quantities and formulas

Maintain the underlying allocations, bonuses, and award facts; calculate derived totals. An independent wallet is unnecessary.

| Symbol | Meaning |
|---|---|
| B | Cumulative base allocation from initialized rounds |
| G | Applied permanent purchasing bonuses |
| F | Total value of deployed, retained free-unit awards |
| N | Total value of pending mandatory free-unit awards assigned to the army |
| A | Actual deployed TABS army value, if reported |

Standard paid allowance: `P = B + G`.

Current permitted deployed value: `M_current = P + F`.

Maximum final value including mandatory pending awards: `M_final = P + F + N`.

If actual value is reported: `A_paid = A - F`, and unused purchasing capacity `R = P - A_paid = P + F - A`.

If an explicitly defined future economic penalty D applies, use `P = B + G - D`; no enabled standard outcome automatically creates D. Standard reconstruction restores any applicable explicit deletion forfeiture under its defined policy. Do not require a penalty control for ordinary play.

Free units are unit-specific entitlements, not purchasing points. Pending awards may increase the final TABS value ceiling but cannot be spent on alternative units. Capacity is distinct from permission to place: a locked army may have unused points without being entitled to spend them now.

Example: Round 2 B=5,000, paid value=2,400, pending free Ice Giant=6,000. Remaining ordinary capacity=2,600; maximum final value=11,000. Players must deploy the specific Ice Giant, not substitute 6,000 points of purchases.

### 5.2 Economic operations

| Operation | Effect |
|---|---|
| Allocate | Increase B once per army per new playable round |
| Grant permanent bonus | Increase G for receiving army |
| Register/assign award | Establish specific free-unit obligation; include its value in N when assigned |
| Deploy award | Transfer its value from N to F on player confirmation |
| Remove paid unit | Retain P by default; reduce actual deployment value if tracked |
| Remove free unit | Remove corresponding award/exemption; do not create paid purchasing power |
| Explicit forfeiture | Reduce paid allowance only where expressly specified |
| Reconstruct | Preserve B/G, restore applicable forfeiture, reconcile removed and retained awards |
| Confirm placement | Acknowledge completion and lock; actual value report is optional |

Unspent points carry forward through the cumulative ceiling. No separate carry-forward operation is necessary. Bonuses and existing exemptions belong to the army after application; unapplied personal benefits follow the player until ownership is resolved.

### 5.3 Optional aggregate tracking

The companion can administer a whole match without knowing A. Players compare the permitted ceiling against TABS' displayed total. If A is reported, arithmetic checks may identify impossible values (negative, paid spend exceeding allowance, or an unexplained discrepancy), but cannot establish physical compliance. Prompt reconciliation where relevant, rather than require full inventory. Track free-award identity, quantity, value, source, recipient, and gameplay-relevant status; identical awards can be grouped if distinctions are preserved. No battlefield coordinates or paid-unit inventory is required. When identical paid and free copies exist, attribute a removal only if it changes a free exemption or designation. A paid deletion need not identify a cost unless optional reporting or an explicit penalty requires it.

## 6. Shared recruitment and unit-award systems

### 6.1 Recruitment permissions

Ordinary recruitment governs new paid units only. Existing units are unaffected. A player may spend any eligible amount, including zero, within available capacity.

`Eligible units = (base permitted factions UNION additive faction permissions) INTERSECT applicable unit predicates`.

Affordability determines what can actually be purchased, not recruitment eligibility or random slice availability. Free awards bypass ordinary faction, cost, and combat restrictions.

| Faction class | Participation |
|---|---|
| Standard (12) | Ancient, Dynasty, Fantasy Evil, Fantasy Good, Farmer, Medieval, Pirate, Renaissance, Spooky, Tribal, Viking, Wild West |
| Legacy | Direct faction outcome or explicit permission; excluded from ordinary cost/combat and choice pools |
| Secret | Direct faction outcome or persistent Secret permission; excluded from ordinary cost/combat and choice pools by default |
| Special Faction | Distinct historical reset-only roster; unresolved and disabled |

Faction choices are independent of corresponding wheel slice availability. Your Choice and Opponent's Choice each select one standard faction; Pick Two chooses two distinct standard factions with no required spending proportion. The chosen authority resolves the choice before the affected placement is committed, in either sequence. Secret Always Available expands final permitted factions, including reconstruction, without overriding cost/combat predicates or changing which factions may be chosen. It does not unlock Legacy.

Cost thresholds are inclusive at 250. Melee and ranged are independent HORSE eligibility flags; hybrids may satisfy both, and explicitly approved support units may satisfy both. Unclassified units require clarification; do not infer that all support units automatically qualify. Exact flags belong to the separate HORSE reference catalogue; prices displayed in TABS are authoritative. The working catalogue is provisional, with individually approved support exceptions eligible under both predicates.

### 6.2 Unit awards

Shared award generation supports random draws, fixed units, manual choices, and duplication of an existing unit type where expressly defined. Draw count, copies per draw, recipients, designation, and retention policy are independent parameters.

| Stage | Behavior |
|---|---|
| Generate | Determine unit type, quantity, source, and entitlement |
| Assign | Resolve personal recipient to their applicable army; bilateral awards apply to both |
| Pending | Communicate mandatory unit additions and final ceiling |
| Deploy | Player confirms collectively; corresponding exemption becomes retained |
| Remove / replace / forfeit | Reconcile entitlement and exemption as appropriate |
| Waive | Explicitly cancel unfulfilled award; no purchasing credit |

Awards persist once deployed unless an authorized operation removes them. Physical positions are not tracked. Units of the same type are distinguished only when source, designation, or other gameplay-relevant facts differ. Assume official units are available unless identified otherwise. If a known unit cannot be deployed, exclude it from applicable random draws; if discovered after selection, host may explicitly redraw or waive it. No monetary compensation or conversion to paid points.

## 7. Shared special-event operations

Events compose existing gameplay operations, specifying only relevant source, beneficiary, target, prerequisites, parameters, timing, duration, and exceptions. A committed selection can establish a pending obligation before its physical effect is executed. Resolve applicable ownership changes before applying personal rewards; resolve existing-asset removal before deploying current-round awards.

### 7.1 Unit removal and enemy deletion

Physical removal, economic adjustments, and permission to purchase replacements are independent. Ordinary uncommitted placement revisions retain paid allowance. Removing a paid unit by a special event also retains paid allowance unless an explicit penalty is specified. Removing a free unit forfeits its associated exemption, not paid points. Battle casualties are not persistent removals.

Delete 1 Enemy grants the qualifying loser the right to select one legal opposing unit after applicable ownership exchanges. The target may be an existing or newly deployed unit, including free awards; the designated king is protected if King Mode is active. Execute after the target's placement and any mandatory supplemental additions/replacements have been committed, ordinarily between the first and second placements. Do not reopen the target's ordinary placement or allow replacement before battle. The beneficiary retains target-selection authority even under delegated placement. If no legal target exists, explicitly resolve or waive; no automatic compensation.

Example: paid ceiling 10,000; deployed paid value 9,800; delete a purchased unit worth 1,500. Paid ceiling remains 10,000, deployed value becomes 8,300, and unused capacity becomes 1,700. It is available only in a subsequent eligible placement. Deleting a free unit instead removes its free exemption and deployed value by the same amount, leaving ordinary capacity unchanged.

### 7.2 Army reconstruction and scoped resets

A reset affects only its specified scope. Wheel restoration, battle restart, king replacement, army reconstruction, and match restart are different operations. Standard reconstruction:

1. Identify beneficiary's currently controlled army after applicable ownership exchanges.
2. Clear previous paid units and previous ordinary free awards; remove corresponding exemptions.
3. Preserve base allowance and permanent bonuses; restore applicable explicit deletion penalties if any.
4. If King Mode is active, retain or redeploy the same designated king without duplicating its exemption. Otherwise designated leaders are subject to ordinary removal rules.
5. Preserve current-round awards independently of selection order, including the ordinary loss award and bilateral fixed awards. Clear old assets before applying current additions.
6. Replace ordinary recruitment with the specified reconstruction permissions; skip the superseded Warriors obligation.
7. Rebuild within cumulative paid allowance, with mandatory retained/current free awards; ordinary delegation and placement locking still apply.

Reconstruction does not change ownership, scores, round number, wheel state, battlefield boundary, global permissions, or active modifier durations. No extra round allocation. Variants must explicitly specify deviations. Special Faction remains disabled until its roster is defined.

### 7.3 Army switching

Each applicable Switch Armies selection exchanges the players' ownership of Red and Blue. It does not physically move units or exchange scores. Two switches restore original assignments. All existing assets and applied bonuses stay with their armies; player-specific pending awards, recruitment outcomes, competitive history, and turn priority follow the player. In sequential mode a switch selected after first placement is deferred (see §10).

### 7.4 Placement delegation

Place Each Other's Units establishes a round-scoped condition, not a swap or toggle. Owners choose eligible units and spend their own army allowance; their opponents physically position the new units, including mandatory awards and reconstruction. Existing units remain locked. Owner-turn order is unchanged. Repeated activation does not reverse delegation. Supplemental placements follow applicable delegation. Formations persist after delegation expires.

### 7.5 Battlefield instruction

Randomise the Line directs players to manually rotate the existing straight deployment line in TABS, releasing the rotation control at an arbitrary moment. Existing deployments remain locked, including units caught on the opposing side; no corrective repositioning or compensation. The new orientation persists until changed. The companion does not calculate or record geometry. Offset or circular boundary variants and the custom Rambo character are outside the baseline. Late boundary changes are deferred under sequential mode.

### 7.6 Global conditions

Secret Always Available adds the Secret faction to both recruitment pools for the remainder of the match, including reconstruction, while preserving applicable unit predicates. It survives swaps/resets. It does not grant Legacy or waive cost/combat constraints. Once active or scheduled, the outcome is contextually ineligible.

Physics modifiers apply to both armies, existing and new units, with no economic adjustment. Default duration: one completed scored battle. Players apply the indicated TABS settings before combat and remove expired effects. Compatible conditions coexist by default; Big and Small are exclusive. Other pairings may coexist under HORSE rules; TABS determines their physical interaction. Repeated activation refreshes configured duration, not intensity. A conflicting latest applicable effect replaces the earlier effect; the replaced effect does not resume. Battle restarts do not consume duration. Settings changes do not retroactively alter active durations without explicit correction. Disable effects unsupported by the platform.

## 8. King and leader mechanics

A designated leader is a particular free unit with a role, not necessarily the unit named The King. King Mode changes the battle victory condition and ensures an identical designated free unit is available on each side. It does not introduce different scoring, purchasing, recruitment, or round systems. No combat immunity or special health is granted.

### 8.1 Shared selection and designation

A single committed selection from the applicable match-level Units or Leaders pool (or manual selection) awards the same unit type to both armies. At most one designated unit per army. Ordinary copies of that unit type are not designated. One selection consumes at most one applicable slice, even though it produces two awards. The shared unit type is identical when paired leaders exist; outside King Mode one or both designations may be lost through normal removal.

| Operation | Shared behavior |
|---|---|
| Starting leaders | Optional; shared Units draw by default; Leaders or manual alternative |
| Opening duel | One selected unit per army, no other troops, unscored; determines initial placement priority |
| Protect the King | Both sides have a particular designated unit; defeating that opposing unit is the alternative battle victory condition |
| Randomise the Leader | One shared Leaders draw; introduce or replace both designated units; preserve existing victory mode |
| Dupe Both Kings | Activate King Mode; reuse matching existing designated leaders where possible, or make a shared Units draw if neither exists |

If only one designated leader exists when King Mode is activated, award the matching type to the other side; no additional copy for the existing side. Once active or scheduled, Dupe Both Kings is ineligible. This modern rule intentionally does not duplicate designated targets. Historical meaning of the label remains unverified.

### 8.2 Replacement and persistence

Randomization physically replaces former designated units and their free exemptions; former kings do not accumulate as ordinary reinforcements. If the selected type matches an existing designated unit, retain that unit without another award; fill any missing counterpart. Unrelated units of the same type are unaffected. If several king selections occur before deployment, record each committed draw, but physically deploy only the final required designated pair.

King Mode is match-long once activated. While active, both armies must have valid designated targets at battle start. Enemy deletion cannot remove the required king; reconstruction preserves or redeploys it. Explicit leader replacement may change it while preserving the paired condition. Outside King Mode, designated leaders are ordinary free assets for deletion and reconstruction; clear the designation if the unit is removed. This supersedes unconditional protection in the earlier K07 decision. Army switches leave retained leaders with their colors. Physics affects them normally.

Players select the designated opposing deployable unit in TABS and accept native victory adjudication, including composite units. The companion does not interpret component deaths or combat physics. If a required target cannot be established, resolve through a valid paired replacement, an explicit host-adjudicated equivalent, or a recorded suspension of the victory mode before battle. Late king awards/replacements permit only required supplemental placement. No multiple-king victory system is part of core.

## 9. Outcome catalogues

Each outcome uses shared rules above. Initial enabled slices default to $1.00. Counts are historical/defined catalogue counts, not the number of currently selectable entries. A wheel outcome may invoke several shared operations; no outcome independently redefines economy or timing.

### 9.1 Warriors — 21 outcomes

Both players receive one ordinary recruitment obligation per round unless replaced by reconstruction. A Wacky referral is not itself recruitment permission.

| Outcome(s) | Count | Parameters |
|---|---:|---|
| Ancient; Dynasty; Fantasy Evil; Fantasy Good; Farmer; Medieval; Pirate; Renaissance; Spooky; Tribal; Viking; Wild West | 12 | Named faction |
| Legacy | 1 | Legacy faction |
| Secret | 1 | Secret faction |
| 250 PTS or more | 1 | Standard factions; cost ≥250 |
| 250 PTS or less | 1 | Standard factions; cost ≤250 |
| Melee Only | 1 | Standard factions; melee eligibility |
| Ranged Only | 1 | Standard factions; ranged eligibility |
| Your Choice | 1 | Owner chooses one standard faction |
| Opponent's Choice | 1 | Opponent chooses one standard faction |
| Wheel of Wacky | 1 | Invoke Wacky; follow-up Warriors draw excludes referral unless replacement recruitment supplied |

Additive Secret permission applies to the resulting pool. Faction choices do not consume corresponding Warriors slices.

### 9.2 Units — full official-unit pool

Historical catalogue has 139 entries; current validated roster is not yet established. Use all available official units, including Legacy, Secret, Dark Peasant, Super Peasant, and Super Boxer; no ordinary cost cap or round-dependent price exclusion. Custom units (including Rambo) are excluded. A unit is one independently selectable deployable TABS unit, irrespective of internal characters or components; no sub-unit accounting. Special Faction eligibility unresolved. Equal initial weight per unit, not per faction. Use for ordinary loss rewards, Five Random Units, default starting kings, and Dupe Both Kings if neither leader exists. Eligibility for a free award does not imply eligibility for paid recruitment. The historical price roster is reference data, not embedded as an unverified current database (see §14).

### 9.3 Losers — 7 outcomes

Invoked at most once per ordinary round, when the previous loser has two consecutive losses not already used for a comeback (see §10.2). Independent of the ordinary Units award.

| Outcome | Parameters / composition | Status |
|---|---|---|
| +1,500 PTS | Permanent paid bonus 1,500 | Enabled |
| +2,000 PTS | Permanent paid bonus 2,000 | Enabled |
| +2,500 PTS | Permanent paid bonus 2,500 | Enabled |
| 5 Random Units | Five additional Units draws; separate ordinary loss draw yields six total awards | Enabled |
| Delete 1 Enemy | One legal opposing unit removed after placement; standard paid allowance retained | Enabled |
| Reset — Pick Two | Standard reconstruction; choose two distinct standard factions; replaces Warriors | Enabled |
| Reset — Special Faction | Standard reconstruction; distinct Special Faction; replaces Warriors | Disabled: roster unresolved |

### 9.4 Wacky — 13 outcomes

Triggered by Warriors referral; not an independently history-triggered comeback wheel under the approved rules. Most effects are bilateral or match-wide. Follow up with a Warriors recruitment draw excluding the referral unless replacement recruitment is explicitly supplied.

| Outcome | Operation / parameters | Status |
|---|---|---|
| All Units Big | Size modifier: increased size | Enabled if supported |
| All Units Small | Size modifier: reduced size; modern addition | Enabled if supported |
| All Units Fly | Flight modifier: Valkyrie wings | Enabled if supported |
| All Units Spin | Spinning modifier: close-range spin | Enabled if supported |
| Fast Missile Weapons | Increased ranged attack frequency, not necessarily projectile speed | Enabled if supported |
| Switch Armies | Persistent ownership exchange | Enabled |
| Place Each Other's Units | Delegation for applicable placement cycle | Enabled |
| Randomise the Line | Manual rotation of existing straight boundary | Enabled |
| Randomise the Leader | Shared Leaders selection; replace/introduce kings, preserve victory mode | Enabled |
| Dupe Both Kings | Activate King Mode; shared Units selection if neither leader exists | Conditional: mode not active/scheduled |
| Flag Bearer ×3 | Three free Legacy Flag Bearers per army (historically 500 each); persistent | Enabled |
| Secret Always Available | Persistent additive Secret permission | Conditional: not active/scheduled |
| 3 Da Vinci Tanks or 2 Tanks | Each owner independently chooses three Da Vinci Tanks or two Tanks as persistent bilateral free awards; ordinary recruitment continues | Enabled |

Flag Bearer is not Banner Bearer; no general Banner Bearer exception is approved. Fixed awards do not consume Units slices. Physics settings are available through TABS Bug DLC; physical behavior and combinations are delegated to TABS.

### 9.5 Leaders — 17 historical entries

Curated pool referencing the same catalogue as Units. Used for Randomise the Leader and optional setup. Selection is shared between both armies.

| Leader | Faction | Historical PTS |
|---|---|---:|
| Artemis | Secret | 5,500 |
| Blackbeard | Secret | 2,600 |
| Chronomancer | Fantasy Good | 3,000 |
| Da Vinci Tank | Renaissance | 4,000 |
| Ice Giant | Secret | 6,000 |
| Lady Red Jade | Secret | 3,500 |
| Mammoth | Tribal | 2,200 |
| Pirate Queen | Pirate | 2,500 |
| Reaper | Spooky | 2,500 |
| Samurai Giant | Secret | 3,000 |
| Sensei | Secret | 3,500 |
| Shogun | Secret | 3,500 |
| Tank | Legacy | 6,000 |
| Thor | Legacy | 2,200 |
| Tree Giant | Secret | 4,000 |
| Ullr | Secret | 3,000 |
| Void Monarch | Fantasy Evil | 3,000 |

Prices are provisional historical values, not claims of current accuracy. Wheel removal and weights remain independent from the Units wheel.

## 10. Complete match and round progression

### 10.1 Setup

1. Establish players, initial army assignments, battlefield, and ruleset.
2. Initialize wheel pools and weights, permissions, and other match conditions.
3. Establish shared starting leaders if explicitly enabled, King Mode selected, or a king duel chosen. One shared selection suffices for multiple setup requirements.
4. Determine opening priority manually, by random method, or by preliminary duel. The duel winner places first; it grants no score, round allocation, or ordinary loser reward. Both designated units remain available afterward.
5. Start Round 1. No previous-result-dependent rewards yet.

### 10.2 History-derived obligations

The committed battle and selection history is authoritative. The companion derives competitive information rather than asking players to maintain counters.

- HORSE letters = number of committed losses for a player; wins and streaks derive from the same results.
- Previous winner places first; previous loser places second and receives one ordinary Units draw in the next playable round.
- Every two consecutive losses qualify for a Losers draw, but a pair of losses already used for a committed comeback selection or explicit waiver cannot qualify again. A victory breaks the qualifying streak. Actual consecutive-loss streak is independent of qualification consumption.
- An unsuccessful attempt to obtain a comeback draw does not consume qualification; committed selection or explicit waiver does. A committed but later waived effect remains consumed. These facts are derived from reward history, not an independently edited entitlement counter.
- Example: four consecutive losses produce comeback draws before battles 3 and 5, assuming the match continues; loss/win/loss does not qualify. Five straight losses end the match after battle 5, with no further benefits.
- Wacky is invoked by a Warriors referral, not directly by losing history. No additional historical trigger for Wacky has been approved.

### 10.3 Round initialization

Check that the match is playable. Resolve previously deferred effects due this round before new selections. Establish priority from setup or last committed battle. Allocate points to each army exactly once. Derive selection obligations. No duplicate allocation or wheel draws on navigation or resumption.

### 10.4 Default: all spins before placement

| Phase | Gameplay actions |
|---|---|
| First player's selections | Warriors; nested Wacky/unit/leader and follow-up selections as required |
| Second player's selections | Losers if qualified (including nested draws); Warriors unless replaced; Units if previous loser |
| Resolve ownership | Execute applicable exchanges; identify final owners/targets |
| Prepare armies and entitlements | Reconstruct old assets where applicable; apply bonuses and current awards; establish final king state, recruitment and persistent permissions |
| Prepare placement | Boundary instruction, faction choices, placement authority |
| First placement | Owner selects eligible purchases; applicable operator positions required and purchased units; acknowledge completion |
| Deferred tactical effect | Enemy deletion after first army's applicable placement; no ordinary reopening |
| Second placement | Complete second army and acknowledge completion |
| Battle preparation | Communicate remaining required actions: settings, targets, and mandatory awards; advance on player confirmation |
| Battle/result | Run TABS battle; report winning color and resolve player using battle-time ownership |
| Transition | Commit result, derive scores/history, expire effects, terminate or initialize next round |

Round 1 omits Losers and ordinary Units loss awards. Wacky and setup-related awards may still apply. Selection commitment and execution need not coincide. The first player sees both players' selection outcomes in this mode, but the second player retains full visibility of the first completed formation.

### 10.5 Alternative: historical sequential spin/placement

Initialize as above. First player performs Warriors sequence, resolves applicable effects, and commits placement before second player's selections. Second player performs Losers if eligible, Warriors unless replaced, and ordinary Units if prior loser. Resolve applicable late effects, mandatory supplemental placement of first army, then deletion if applicable, then second placement. Prepare battle and report result normally.

| Late outcome after first placement | Application |
|---|---|
| Personal loser bonuses, free awards, reconstruction | Current round, before second placement |
| Enemy deletion | After all applicable target placement, including supplemental placement |
| Physics | Before current battle |
| Flag Bearer ×3, tank awards, new/replacement kings | Restricted supplemental placement for affected locked army; regular second placement for other army |
| King Mode activation | Current battle; ensure both targets via supplemental placement if needed |
| Switch Armies | Next playable round |
| Place Each Other's Units | Next playable round's placement cycle |
| Randomise the Line | Next playable round before placement |
| Secret Always Available | Next playable round, equally available to both |

Deferred effects retain committed selection history. They do not alter current conditions; their applicable duration starts next round. If match ends, they remain unexecuted. A late event never grants full reopening of a committed army. Supplemental placement permits only required units/replacements and their positioning, under applicable delegation; no ordinary spending, unrelated movement, or replacement of enemy-deleted units.

### 10.6 Battle attempts, readiness, and conclusion

The companion resolves administrative obligations and communicates remaining actions; players acknowledge readiness as part of the normal flow. Do not require independently checked physical conditions or separate checklists for every rule. A player-provided result is the authoritative competitive input. Preserve battle-time assignment in the result history.

A stalled or failed attempt can restart without new spins, allocations, scores, ordinary purchases, or modifier expiry. Retain conditions by default; if needed, host can explicitly disable a problematic condition or adjudicate a decisive result. Record the intervention. Only one scored result per round.

Commit the result, derive scores and comeback information, expire applicable durations, and determine termination. The fifth HORSE letter ends the match immediately. No subsequent round, allocation, selection, award, or deferred effect. Do not create an actionable reward for a nonexistent next round.

## 11. Repetition, persistence, and interactions

### 11.1 Common effect policies

| Policy | Meaning | Examples |
|---|---|---|
| Additive | Accumulate each applied benefit | Bonuses, ordinary awards, Flag Bearers |
| Exchange | Execute each applicable exchange | Switch Armies; parity governs final ownership |
| Activation | Establish condition once | Secret access, King Mode, placement delegation |
| Refresh | Reset remaining duration to configured duration, not intensity | Repeated physics modifier |
| Replacement | Supersede old value | King type, deployment boundary |
| Conflicting replacement | Latest applicable effect wins; no later resumption | Big vs Small |
| Scoped reconstruction | Execute specified reset, preserving unrelated state | Pick Two |

Conditions affecting independent attributes coexist. Permanently redundant activations are ineligible when active or scheduled; repeated temporary delegation is idempotent. Pending selections can inform future eligibility without changing current gameplay. Resolve nested draws against the relevant committed/pending conditions; confirm physical prerequisites at execution if not known earlier.

| Lifetime | Examples / expiry |
|---|---|
| Immediate operation | Exchange, reconstruction, deletion: execute once; consequence persists |
| Pending | Until applied, superseded, waived, or match ends |
| Placement cycle | Delegation, ordinary recruitment: expire at applicable round conclusion |
| Scored battle duration | Physics: decrement on committed scored result only |
| Persistent asset | Awards and bonuses: remain until explicitly removed or match ends |
| Persistent configuration | Ownership/boundary: until changed or match ends |
| Match-long condition | Secret access, King Mode: remainder of match |

### 11.2 Dependency and interaction rules

Terminate before creating future obligations. Resolve ownership before personal effects. Clear old assets before current awards. Establish recruitment and placement conditions before affected placement. Honor locks except for narrowly scoped authorized actions. Delete after applicable opposing placement. Establish final battle settings and victory targets before combat. Expire applicable conditions after scored result.

| Combination | Resolution |
|---|---|
| Switch + pending bonus or personal award | Follow beneficiary to final army; previous applied assets stay with colors |
| Switch + reset | Reconstruct beneficiary's final army |
| Switch + deletion | Target beneficiary's final opponent; late switches deferred under sequential rules |
| Two swaps | Each executes; parity restores original assignment |
| Reset + current ordinary/bilateral award | Preserve current awards; forfeit previous ordinary free assets |
| Reset + King Mode | Preserve required designated king and exemption |
| Reset + ordinary leader outside King Mode | Remove under normal asset rules, including designation |
| Reset + leader randomization | Clear old assets subject to active king requirement, then establish final shared kings; a same-type final selection is retained or redeployed once even outside King Mode |
| Reset + delegated placement | Owner chooses legal purchases; opponent positions rebuilt army |
| Fixed bilateral award + deletion | Deploy target's mandatory additions before deletion; remove relevant exemption if targeted |
| Secret access + cost/combat | Add faction, retain predicate |
| Secret access + reconstruction | Add Secret to final reconstruction pool; not one of Pick Two choices |
| Randomize → Dupe | New shared leader established from Leaders; activate King Mode using it |
| Dupe → Randomize | Establish/retain matching kings; activate mode; Leaders selection determines final king type |
| Repeated randomization | Commit draws; only final required pair deployed if intermediate choices unexecuted |
| Repeated Dupe / Secret | Exclude already active or scheduled permanent activation |
| Same size modifier twice | Refresh duration |
| Big + Small | Latest applicable wins; previous does not return |
| Fly + Spin | Coexist under HORSE rules; TABS handles behavior |
| Deletion + reset | Mutually exclusive as new Losers selections in a normal round |
| Reset + loser's Wacky referral | Not ordinarily reachable; reset replaces that player's Warriors draw |
| Match ends with pending next-round effect | Record as unexecuted; no gameplay application |

Ordinarily at most one Losers outcome and two Wacky outcomes per round; reconstruction reduces possible Wacky referrals to one. Repeated identical Wacky outcomes may require independent pools, restoration, replacement selection, or host intervention. Previously active effects can interact even when new outcomes are mutually exclusive.

## 12. Exceptional circumstances and continuity

| Circumstance | Shared response |
|---|---|
| No affordable eligible purchase | Spend zero; unused paid capacity carries forward |
| Known unavailable unit or unsupported setting | Exclude relevant selection before draw if possible |
| Impossible mandatory award discovered after selection | Explicit redraw/correction or waiver; no paid credit |
| No legal deletion target | Explicit waiver or host resolution; no automatic compensation |
| No valid army / missing required king | Players confirm both armies can battle; required kings must be replaced, adjudicated equivalently, or victory mode explicitly suspended before battle |
| Exhausted contextual selection | Restore eligible removed entries; otherwise explicit resolution |
| Stalled battle or failed duel | Restart without scoring or grants; explicit host resolution if persistent |
| Invalid or erroneous input | Reconcile affected facts, not arbitrary calculated totals |
| Correction to committed result or spin | Explicit change; flag downstream implications; preserve original/corrected history or equivalent |
| Reviewing prior actions | Read-only in gameplay terms; no accidental spin, grant, or state change |
| Interrupted match | Resume from last committed action with outstanding obligations intact |
| New match | Initialize new competition from chosen settings; prior active state does not carry over |

Host may manually select, adjust weight, restore, reroll/correct, or skip with explicit recording. No unrestricted ordinary rerolls. A correction does not automatically reverse physical TABS actions. Suspend progression when a correction materially invalidates downstream executed gameplay; host explicitly reconciles affected history and confirms the physical state before continuing. Do not silently erase committed draws or remove units. Maintain sufficient history to review, correct, resume, and export/import a match (including rules, results, wheel state, assignments, accounting, and active/pending effects). JSON export/import was previously requested; implementation and representation are outside this document.

## 13. Design acceptance scenarios — pending full-match validation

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

## 14. Remaining reference and scope register

| Item | Treatment |
|---|---|
| Special Faction | Disabled until its recruitment roster is defined; not a baseline blocker |
| Unit reference data | Working 139-unit catalogue; in-game prices authoritative; proposed HORSE classifications separately maintained |
| Native TABS combat, target adjudication, composite units, and physics | Delegated to TABS; no companion simulation or physics compatibility testing prerequisite |
| Boundary rotation | Manual rotation; accept existing unit positions |
| Rambo | Custom character excluded from system |
| Restricted console compatibility | Outside initial scope; full game assumed |
| Optional non-stacking physics | Disabled until defined |
| Historical reset and king semantics | Historical uncertainties do not override approved modern rules |

## 15. Provenance and approval reconciliation

### 15.1 Historical references

- Original Instructions (private source; link omitted): five wheels, 2,500 per round, restrictions on removal, free points, exclusion of Legacy/Secret from Your Choice, Rambo addendum, winner-first sequential procedure, and HORSE scoring.
- Point Counter Template (private source; link omitted); historical December 20, 2022 match 1 (private source; link omitted), December 20, 2022 match 2 (private source; link omitted), and February 18, 2025 match (private source; link omitted). Original folder: [private source link omitted] . Reviewed earlier during comparative audit; historical sheets are not a fully reconciled accounting system or current unit database.
- [Horse Saddle](https://github.com/LiruJ/HorseSaddle), earlier community HORSE companion: supporting evidence of shared leader selections, not proof of modern king-event semantics.
- [Landfall TABS FAQ](https://landfall.se/tabs-faq): prior research on Bug DLC/platform constraints. Native settings and community documentation were reviewed during discussion; no physical playtesting was performed in this consolidation.
- Original v0.1 Markdown and the user's explicit audit decisions are the sources for the modern baseline. Historical rules can differ intentionally.

### 15.2 Decision traceability

| Approved decision group | Consolidated sections / reconciliation |
|---|---|
| F01–F08; minimum-administration clarification F09 | §§1–3; §12 |
| W01–W08 | §4 |
| E01–E08 | §5; E04 superseded by D01–D06 where inconsistent |
| R01–R09 | §§6, 9 |
| S01, S02, S04, S05, S09, S10 | §§7, 11 |
| S03 | Resolved through D01–D06 and P06 |
| S06–S08 | Superseded by K01–K08, C04, P06; no leader groups or multiple targets |
| D01–D06 | §§5, 7; standard deletion retains ordinary allowance |
| K01–K08 | §8; K07 unconditional protection superseded by P06 |
| C01–C04 | §§7–8 |
| T01–T06 | §§10–11 |
| P01–P06 | §§8, 11 |
| L01–L06 and final clarification | §§1, 10, 12; history-derived triggers, trust-based acknowledgements |

### 15.3 Consolidation choices and limitations

This version rewrites the baseline around approved shared systems instead of appending historical conflicting decisions. It preserves v0.1 separately. No implementation or external files were edited. The prior source's proposed configurable round allowance and cent precision are retained working directions; optional non-stacking physics requires a precise rule before use. The match-level pool used by bilateral selection is interpreted as separate from personal pools when individual mode is enabled, and the existing shared pool otherwise. Wacky retains its approved referral trigger; no new losing-streak trigger is inferred from the final clarification. The historical catalogue and native TABS behavior were not freshly validated in this consolidation. The open register marks limitations explicitly.

## 16. Next stage — product design

The independent historical reconciliation reproduced 54 recorded army-round ceilings, and the standard scoring model was examined through terminal histories. The validation-resolution decisions G01–G10, spinner confirmation, boundary rotation, and tank reinforcement interpretation are consolidated above. Constructed scenarios are design checks, not a completed gameplay engine or physical playtest. Proceed to product and UX design; retain separate reference-data and validation records. No application implementation is specified here.

Additional acceptance scenarios: temporary reroll exclusions expire at obligation resolution without consuming rejected outcomes; tank composition choices independently award each army the chosen specific units without affecting paid capacity; same-type leader randomization plus reconstruction establishes one final designation per army; boundary rotation leaves stranded units locked; material corrections suspend progression until reconciled.
