# HORSE agent instructions

## Authority and scope

Read [documentation authority](docs/README.md), the applicable core gameplay requirements, application decisions, and audit resolutions before modifying behavior. Core v0.3 governs gameplay; audit resolutions constrain the application only. Do not invent rules, silently resolve contradictions, or mistake a historical fixture for the modern ruleset. Raise consequential ambiguity for owner resolution. M0 is documentation only; no production implementation without explicit M1 authorization.

## Design and development

The companion replaces spreadsheet and wheel administration. TABS and the players execute and adjudicate physical gameplay. Actual army-value reporting is optional; do not build a paid-unit inventory, game simulation, physical-action reconstruction, or catalogue editor. Reuse common wheel, award, economy, recruitment, effects, and progression operations. Keep the deterministic domain independent of React, browser APIs, animation, and storage. Preserve stable player and army identities, transactional idempotent commands, persisted provisional spins, explicit corrections, and prospective settings boundaries. Do not regenerate previously committed random draws during replay or correction. Keep the initial release local-first and GitHub Pages hosted; no separately managed backend or speculative networking.

## Work process

Inspect existing code and authoritative docs; define package objective, dependencies, acceptance tests, and exclusions. Use focused branches and PRs; keep main stable. Run relevant tests, lint/type checks, and regression checks when available. Preserve independent historical validation; document verification limitations. Update affected maintained documentation and traceability, not the archived baseline. Require independent review of actual diffs, report assumptions and unresolved failures, and avoid new dependencies without need. Never publish private Drive or Library links or unnecessary personal information. See [development governance](docs/development/governance.md) and [implementation plan](docs/development/implementation-plan.md).
