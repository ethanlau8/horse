# Information architecture

> Derived from the approved Application Design v1.1; see [authority guide](../README.md). Gameplay v0.3 remains authoritative for game rules. Approved audit resolutions govern application-level interpretation.

## 2. Information architecture and visual direction (Review B)

| Area | Responsibilities and navigation |
|---|---|
| Main menu | Continue unfinished match (prominent when available), New Match, Saved Matches, Import Match, Settings, How to Play |
| Match setup | Player names, initial army assignments, battlefield; standard ruleset/preset; opening and advanced settings |
| Active match | Persistent round, ownership, HORSE letters, ceilings; contextual current gameplay action; access to supporting tools without mutating state |
| Management | Wheel management, match-specific settings, prospective changes and overrides; distinguish read-only review from mutation |
| Reference | Search/filter unit catalogue, rules, definitions, historical rounds and calculations |
| Match conclusion | Final winner/score, history, export, clean rematch, return to menu |

Use a game-style main menu and a dedicated active-match environment; players never need to return to main menu between rounds. Default configuration makes normal matches startable with names/map and opening decision, with advanced options optional. Presets are reusable starting configuration snapshots, not live shared settings that retroactively affect existing matches. Setup can derive prerequisites automatically.

### 2.1 Active-match layout

Three principal regions: persistent match status; dynamically selected gameplay workflow; secondary navigation for wheels, history, catalogue, and settings. In standard mode show both players/armies, scores and value ceilings. Always distinguish player identity from colored army identity. Player/army labels should not rely solely on color. Full-screen stepper guides selections, choices, preparation, placement, and results, skipping irrelevant phases. Read-only navigation cannot advance play, reset a pending result, generate rewards, or alter any draw. Returning restores the same outstanding action.

### 2.2 Display modes

| Mode | Behavior |
|---|---|
| Standard | Complete administration, status and navigation |
| Compact | Lower information density for small windows or overlays; prioritized current instructions and key scores/ceilings |
| Scoreboard | Read-only match status, shared derived data |

Responsive mobile presentation is part of the same application. Multiple same-browser windows can share state; opening an app on another device does not imply synchronized state. Only the authoritative editor can commit gameplay.

### 2.3 Visual design

See [visual design](visual-design.md).

### 2.4 Settings hierarchy

Application preferences (audio, animation, accessibility, display) apply immediately and are independent of gameplay history. Presets define match starting settings. Active-match changes have explicit scope and prospective application: sequencing and base allocations start with the next playable round; wheel edits affect future draws; recorded terms of already-active effects remain unchanged. Committed history is not edited via ordinary settings. Entry weight, restore, availability, and manual overrides are contextually accessible from wheel workflows. Setup-only choices cannot be changed after setup without an approved correction policy.
