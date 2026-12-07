# TABS HORSE

A local-first administrative companion for Totally Accurate Battle Simulator HORSE matches. It replaces spreadsheet and wheel bookkeeping: saved selections, reported winners, calculated allowances, and contextual next actions. Players operate TABS; the companion does not simulate combat or enforce physical gameplay.

**Status:** M3 development build under review. The restricted ruleset supports ordinary matches with manual, coin or dice opening priority, recruitment draws and faction choices, ordinary loss awards, cumulative allowances, placement confirmations and reported results. The owner authorized work across the roadmap. The intended deployment is GitHub Pages.

Create a match, choose opening priority and follow the on-screen instructions alongside TABS. The match ends after one player receives all five HORSE letters. The restricted build has comeback, Wacky and king outcomes disabled. Catalogue prices are provisional, and the physical TABS playtest is a separate acceptance check.

Use Node 24 and npm: `npm ci`, then `npm run dev`. Run `npm run lint`, `npm run format:check`, `npm test`, `npm run build`, and `npm run test:e2e` (install Chromium with `npx playwright install chromium`). Match data is stored in this browser's IndexedDB; clearing browser data can remove it. Backup/export and full recovery arrive in later milestones.

## Start here

- [Documentation authority and index](docs/README.md)
- [Core Game Design v0.3](docs/gameplay/core-game-design-v0.3.md)
- [Archived Application Design v1.1](docs/archive/TABS_HORSE_Application_Design_v1.1.md)
- [Decision register and audit resolutions](docs/decision-register.md)
- [Implementation roadmap](docs/development/implementation-plan.md)
- [Independent validation assets](validation/README.md)
- [Agent instructions](AGENTS.md)

The original standalone gameplay decision log is unrecovered; see [provenance](docs/gameplay/decision-log.md). Reference catalogue values remain provisional, and native game acceptance is scheduled in the roadmap. The public documentation omits private source URLs, and historical match IDs are anonymized consistently.
