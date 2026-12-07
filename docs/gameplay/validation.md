# TABS HORSE — Gameplay validation record

## Scope and evidence

Review of v0.2, the original instructions, template, and three historical match sheets. Source links are in core specification §15. The accompanying `tabs_horse_validation.py` and `historical_reconciliation.csv` preserve the computational fixtures. Historical winner colors are not guaranteed player identities after switching.

## Historical findings

- All 54 army-round historical ceilings reproduced by cumulative base + bonuses + all recorded free awards.
- 2022 match 1: reset in R3 leaves 80 historical Farmer points in spreadsheet; scoped counterfactual exceeds by 80 in R6–9 if Farmer removed. R6 five awards total 9,890; modern sixth ordinary reward not recorded. R6 comeback invalid under modern non-overlapping pairs.
- 2022 match 2: R4 reset retains 450 historical exemption points in spreadsheet. Scoped counterfactual R4 actual 15,400 vs 15,000 ceiling; R4–9 excess 400,120,420,320,420,420. Reset itself not eligible under modern comeback policy.
- 2025 match: R2 switch obscures player scoring; only one recorded free award; R4 Blue actual 990 retained as recorded anomaly. Missing selections prevent exact modern replay.
- Template first Blue round references V11 rather than U11; no observed impact. Historical reset asset retention is unverified. No inferred units or results inserted.

## Modern validation

Scoring enumeration: 252 terminal histories (2,10,30,70,140 for lengths 5–9). Arithmetic tests and deterministic interaction walkthroughs support standard accounting, ownership, rewards, restart, and termination. These are not executable tests of every gameplay operation. See core §13 for V01–V36 and §16 for additional scenarios. G01–G10 resolutions are traced in core v0.3; the standalone original decision log is not recovered.

## Readiness

Ready for product design. No combat simulation or native physics QA required. Working unit prices remain provisional until checked against TABS; Special Faction disabled. Historical wheel weights, exact inventories, and original tank semantics cannot be recovered from available records. Modern tank interpretation approved separately. No application implementation performed.
