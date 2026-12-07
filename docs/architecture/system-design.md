# System design

> Derived from the approved Application Design v1.1; see [authority guide](../README.md). Gameplay v0.3 remains authoritative for game rules. Approved audit resolutions govern application-level interpretation.

## 5. Technical architecture (Review E)

### 5.1 Stack and layer boundaries

TypeScript, React, Vite, npm with lockfile; CSS Modules/shared tokens; centralized domain controller; Zod or equivalent runtime schema validation (Zod approved preference); SVG/Canvas as appropriate; IndexedDB; Vitest and Playwright; ESLint/Prettier; GitHub Actions and Pages. No production server. Pin chosen versions at implementation; no package version selected here. Avoid Redux, generic workflow frameworks, large UI libraries, monorepo and speculative packages unless justified by actual requirement. Domain engine is framework-independent; pure deterministic rules and reducers with no DOM, React, browser storage, random APIs, or networking. Infrastructure implements domain/application contracts; presentation queries derived view models and issues commands through application coordinator. Application composes persistence/random ports and publishes committed state. Dependencies point inward; no UI direct mutation of authoritative records.

### 5.2–5.3 Domain records and command history

See [domain model](domain-model.md).

### 5.4 State progression

Broad lifecycle: setup → round initialization → preparation → placement → battle → result → next playable round or complete. Sequential policy can alternate preparation and placement; inconclusive returns to battle; reconciliation blocking substate where applicable. Use finite phases plus explicit outstanding obligations, not a giant state for every combined outcome. Commands must validate phase/obligations, target/authority, version and invariants. Automatically resolve due administrative work until next human input; no implicit mutations in rendering or read-only screens.

### 5.5 Selection implementation

Keep eligibility/probability, unbiased RNG, and wheel animation independent. Represent dollar weights as integer cents; validate safe integer bounds for aggregate sampling. Use browser `crypto.getRandomValues()` through injectable port with unbiased integer sampling over `[0, totalWeight)`; avoid modulo bias. Deterministic test source supplies selected integers. Record exact candidate and frozen distribution before animation; replay and restoration reuse it. A candidate is confirmable once by stable obligation/candidate identity and state, not merely by command ID; its removal and reward must commit atomically with confirmation. Future authoritative host generates results. UI renderer animates toward already chosen result. Prototype Canvas for large 139-entry pool and SVG for smaller ones; rendering technology is reversible and not a game rule. Accessibility requires understandable result and probability without animation.

### 5.6 Data and configuration versions

Keep `data/units.json` or `unit-catalogue.json`, factions, standard ruleset and five wheel definitions separate from executable operations. Units/Leaders reference shared unit catalogue rather than duplicate costs/classification. JSON is parameters and typed handler keys, never executable scripts. Maintain separate application, gameplay ruleset, catalogue, and persisted schema versions; preserve match-specific configuration snapshots and relevant reference data. Historical award costs do not silently change with later catalogue releases. Provisional working catalogue v0.3-working is not verified current data. Verify reference prices used for free-unit exemptions or displayed restrictions before release. In-game prices are authoritative; permit a specific match correction when a discrepancy changes a ceiling or relevant restriction, preserving recorded original value and explicit correction. No routine paid inventory or catalogue editor. Catalogue updates must not rewrite historical award values automatically.

### 5.7–5.8 Persistence and portability

See [persistence](persistence.md).

### 5.9 UI, windows, and future networking

Presentation primitives, tokens, gameplay components, interactive wheels, workflow components, and standard/compact/scoreboard layouts consume same derived view models. Separate presentation from commands; scoreboard read-only. Same-origin/same-storage-context windows use BroadcastChannel for notifications/updates and IndexedDB as committed store; Web Locks where supported plus revision checks/transactions protect exclusive editor. Reconcile stale editor and recovery; separate embedded browser may not share storage. Investigate Game Bar/browser overlays, no guarantee. Future desktop wrapper can reuse same app. Native integration deferred.

Future remote architecture: GitHub Pages hosts both clients; host validates/commits commands, stores authoritative history, generates randomness, distributes accepted events; guest requests actions and receives replicated state. WebRTC data channels possible; initial signaling, connectivity, TURN and rejoin concerns are later work, not solved here. Stable IDs, serializable commands/events, ordered revisions, deterministic reducers and runtime validation benefit local play now. Do not implement discovery, network sync, host migration, or custom protocol in v1. Offline service-worker/PWA installability deferred.

### 5.10 Repository / deployment

Single repository, static Pages build; intended URL `https://ethanlau8.github.io/horse/` not verified live. Vite base `/horse/`; hash or equivalent static-compatible routing. CI on PR/push: locked dependencies, lint/type check, unit/integration tests, build, browser tests; deploy approved main only. Initial documentation commit is separate from application scaffold. Proposed `src/domain/{model,lifecycle,selection,obligations,economy,recruitment,awards,armies,effects,rulesets,history}`, `src/application`, `src/infrastructure`, `src/ui/{components,screens,layouts,styles}`, `data/{rulesets,wheels}`, `tests/{unit,integration,e2e,fixtures}`, `validation/`, `.github/workflows/{ci.yml,deploy.yml}`, root README/AGENTS/package/config. Do not create empty files merely for layout. Actual filenames may evolve without changing responsibilities.
