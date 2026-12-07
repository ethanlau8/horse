# Product requirements

> Derived from the approved Application Design v1.1; see [authority guide](../README.md). Gameplay v0.3 remains authoritative for game rules. Approved audit resolutions govern application-level interpretation.

## 1. Product foundations (Review A)

### 1.1 Purpose, actors, and responsibility boundary

HORSE is a game master, points counter, and administrative companion for two players playing Totally Accurate Battle Simulator (TABS). It guides setup, selections, effects, deployment, battle reporting, and completion. It does not simulate combat, inspect the TABS battlefield, place units, enforce physical placement, infer combat outcomes, or require the game to expose APIs. The host may be one of the players. An observer can use the read-only display. No accounts or access-control system are needed for the initial local mode. Both competitors have stable identities distinct from their armies. Trust-based confirmations establish that players have executed physical requirements, not that the software independently verified them. The primary purpose is to replace spreadsheet and wheel bookkeeping: save selections, record reported winners, calculate ceilings and benefits, and show the next action. Players deploy units, compare the native in-game total with the displayed ceiling, configure native settings and victory targets, and report outcomes. TABS executes combat and adjudicates native victory. Do not build a battlefield validator, physical-action reconstruction system, or per-unit paid inventory.

Primary operation is a single shared browser instance beside a local TABS sandbox, on the same computer, second display, or separate device used as the sole administrator. The app must not depend on an overlay, native TABS multiplayer, or remote networking. Standard desktop/tablet layouts are primary; responsiveness supports smaller screens. TABS-like visual identity is a product requirement. Where existing browser overlay software works, use the same app; dedicated overlay packaging is deferred. Remote shared-control TABS gameplay can be investigated without changing the companion; compatibility of native online TABS with persistent deployments and all HORSE mechanics is not established.

GitHub Pages is the intended host; no separately managed backend, Supabase, authentication, cloud database, API credentials, or production server for v1. Local persistence, multiple saved matches, and portable JSON support continuity. Future host-authoritative peer-to-peer participation should be possible without reimplementing gameplay; no networking dependency for launch. Manual signaling may avoid an operated signaling service; some networks still need TURN relays. Do not promise backend-free connectivity or game-state synchronization.

### 1.2 Release scope

v1 must support all defined and enabled gameplay v0.3 mechanics, including the alternate sequential ordering policy, ordinary and comeback rewards, special operations, kings, settings, corrections, and recovery. Early development builds may deliberately restrict mechanics, but must label the restricted ruleset and make unimplemented entries unavailable. No fictitious implementation placeholders in playable pools. Full inventories, a catalogue editor, battlefield coordinates, native TABS integration, actual payments, spectators' predictions/wagering, tournaments, advanced analytics, cloud sync, and custom-unit editing are outside initial scope. Special Faction and non-stacking physics remain disabled until defined. Rambo is excluded. Dollar-denominated weight adjustments are gameplay weights only, not real payments.

### 1.3 Product principles

Favor persistent information plus focused contextual actions over a collection of disconnected tools. Derive next actions from committed gameplay and reduce manual interaction. Actual army value and paid inventory are not mandatory. Explicit rerolls, overrides, and corrections must be identifiable workflows. The gameplay engine is independent of the interface and persistence. One implementation supports multiple presentations, not independent applications.
