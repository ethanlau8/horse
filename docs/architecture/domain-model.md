# Domain model and command contracts

> Derived from the approved Application Design v1.1; see [authority guide](../README.md). Gameplay v0.3 remains authoritative for game rules. Approved audit resolutions govern application-level interpretation.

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
