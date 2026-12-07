# TABS HORSE — Audit Resolution Handoff

The owner agreed with the revised audit recommendations after reviewing the original HORSE workflow and native TABS capabilities. Apply these resolutions when reconciling Application Design v1.0 with Core Game Design v0.3. This handoff supersedes the audit’s blanket M0 hold. Implementation authorization remains a separate decision.

## Product boundary

The companion replaces spreadsheet and wheel bookkeeping. It saves selections, records reported winners, calculates ceilings and benefits, and shows the next action. Players deploy units, compare the in-game total against the ceiling, configure native settings and victory targets, and report outcomes. TABS executes combat and adjudicates native victory. Actual-value entry stays optional.

## Resolutions

| Audit ID | Approved direction | Verify when |
|---|---|---|
| B01 | Keep result correction simple. Record the amendment, recalculate scores and entitlements, and flag later rewards or effects that actually change. When players already acted, the host resolves the flagged entries and confirms the current TABS state before resuming. Keep the original record and correction visible. Omit a general past-battle reconstruction workflow. | Design the simple correction contract before implementing corrections. Test a quick score-only fix and a later reward already used in TABS. |
| B02 | Keep combined king and reconstruction behavior as a gameplay acceptance case. If Dupe uses the only surviving king and that army also resets, show the correct paired requirement and count the retained exemption once. The host handles the rebuild in TABS. | Test when king and reset interactions are available. |
| B03 | Verify native target setup, replacement, and restart on the supported build. If native setup fails and the players use a Core v0.3 host resolution, record the chosen victory condition and reported result. Defer detailed adjudication workflow until a playtest establishes a need. | King Mode acceptance. The documentation review did not verify paired targets in the installed build. |
| B04 | Keep reference prices accurate where they influence free-unit exemptions or displayed restrictions. Verify relevant data for release and allow a specific match correction when a discrepancy matters. Keep routine play free of paid-unit inventory entry and a catalogue editor. | Verify reference data at release and exercise one price discrepancy that changes the displayed ceiling. |
| B05 | Preserve a revealed spin across refresh. Confirming it twice must consume the slice and apply the reward once. | Foundation and wheel primitives. Test reload of a revealed candidate and a repeat confirmation. |
| B06 | Apply sequence and allocation changes from the next round, wheel changes to future draws, and preserve the recorded terms of already-active effects. Document these boundaries as the features are built. | Test each prospective setting at its effective boundary. |
| B07 | Resume the outstanding instruction and let the host confirm it if already performed. When the TABS board disagrees with the record, use the normal correction path. Use ordinary acknowledgements for placement, deletion, and rotation. | Test an interruption after a physical action and before confirmation. |

The detailed exception policies floated in the first audit review, such as a fixed scope for King Mode suspension or a specific rule for preserving an invalid historical bonus, were not separately approved. The revised recommendations above govern.

## Milestone and acceptance guidance

- The first playable build should demonstrate that two players can complete a normal HORSE match with less administration than the spreadsheet. Prioritize saved spins, reported winners, calculated ceilings, and a clear next action.
- Keep the approved v1 gameplay scope. King Mode, late effects, and unusual corrections receive focused checks as their features land.
- Carry the nonblocking findings into milestone acceptance. Keep Banner Bearer’s provisional classification, retain standard Legacy recruitment restrictions, and test that Flag Bearer ×3 awards only Flag Bearers. Revisit optional engineering improvements if playtests or implementation measurements establish a need.

## References

Independent Application Design Audit (private source; link omitted) · Application Design v1.0 (private source; link omitted) · Core Game Design v0.3 (private source; link omitted)

Original HORSE Instructions (private source; link omitted) · Point Counter Template (private source; link omitted) · [Landfall TABS FAQ](https://landfall.se/tabs-faq)
