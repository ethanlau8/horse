# Requirements traceability

> Derived from the approved Application Design v1.1; see [authority guide](../README.md). Gameplay v0.3 remains authoritative for game rules. Approved audit resolutions govern application-level interpretation.

## Appendix B — Gameplay acceptance reference and traceability

M1 foundation checks: `tests/foundation.test.ts` covers identity validation, ordered replay, duplicate command IDs, stale match creation, competing transactions, and publication after persistence. `tests/e2e/match.spec.ts` covers creation and reload in a browser. AUD-B05's revealed candidate and duplicate confirmation remain M2 acceptance because selections are not implemented in M1. Revision checks for later gameplay commands, candidate persistence, export/import, and full recovery remain future milestone work.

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

This original mapping is retained for core coverage; the approved audit-specific additions are in the decision register. M2 domain and transaction coverage:

| Tests | Acceptance exercised |
|---|---|
| `tests/lifecycle.test.ts` | Opening allocation, battle-time ownership, placement and locks, no new allocation on restart, decisive results and termination |
| `tests/economy.test.ts` and `tests/recruitment.test.ts` | V03, V10 and V16 as pure economy, award and recruitment operations |
| `tests/catalogue.test.ts` and `tests/selection.test.ts` | Stable reference IDs; weighted eligibility, removal and contextual restoration (V17–V21); provisional prices remain subject to native verification |
| `tests/obligations.test.ts` | Dependency guards, non-overlapping loss pairs and retained draws during an interruption (V04–V09 as primitives) |
| `tests/selection-session.test.ts` | AUD-B05 storage boundary: reopen a pending reveal and record one consumption and obligation commitment across repeat confirmations |

These checks do not exercise the complete gameplay workflow. Later milestones must cover the integrated scenario behavior and native TABS acceptance.

M3 `tests/e2e/match.spec.ts` exercises an ordinary browser match through five losses and a fresh rematch. It checks saved matches, pending reveal recovery without another random draw (AUD-B05), cumulative allocations and ordinary loss awards, placement, optional actual values, restart without scoring (V31), nonmutating history (V35), and progression without entering an actual value (V36). Native TABS usability and current roster/prices remain unverified by this browser test.

The optional M4 ruleset uses the same committed history and ordinary round sequence. `tests/advanced-play.test.ts` verifies the application path for V05, V08 and V14, a Wacky follow-up without another referral, and exactly one bilateral Flag Bearer award per army. The advanced Chromium flow reopens a pending boundary acknowledgement (AUD-B07). Native TABS behavior and the separate M5 sequential and king workflows require further acceptance.

M6 backup coverage in `tests/portability.test.ts`, `tests/saved-matches.test.ts`, and Chromium validates version and replay, rejects invalid or duplicate saves, imports new or copied matches atomically, and preserves the frozen candidate. Older saves provide only the unit metadata originally captured. Export does not preserve the physical TABS board.

Saved match deletion is covered by `tests/saved-matches.test.ts` and Chromium. Confirming deletion removes the chosen save and its pending session without affecting other matches. A competing change rejects the deletion, and a previously exported backup can restore the removed match.
