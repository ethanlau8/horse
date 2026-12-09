# Visual design

> Derived from the approved Application Design v1.1; see [authority guide](../README.md). Gameplay v0.3 remains authoritative for game rules. Approved audit resolutions govern application-level interpretation.

### 2.3 Visual design

TABS-inspired rather than conventional business dashboard: red and blue army accents, navy/base panels, muted faction colors, flat/translucent surfaces, minimal borders, restrained uppercase headings, whitespace and simple rectangular controls, white silhouettes or original faction-inspired icons. Optional original low-poly inspired scenery, short purpose-driven wheel animations and optional sound. Use original or appropriately licensed assets; do not redistribute proprietary game artwork without permission. Establish design tokens for color, typography, spacing, motion, and contrast; palette examples from review (not final values): red `#bb4848`, blue `#456eb5`, base `#192438`, panel `#293951`, foreground `#ffffff`. Refine against actual game UI. Support keyboard and touch navigation, reduced motion, legible contrast, and display density. Do not use animation as gameplay authority.

The menu uses the prototype's layered terrain and red and blue flags. Continue reopens the last played unfinished match when it is available. New match gives each army its own name field and keeps battlefield selection separate. Saved matches contains backup and deletion controls.

The prototype's dark green backdrop and navigation rail frame the main menu, setup, saved matches and active match. The rail moves to the top in narrow windows. The playable match adds a compact red and blue army strip above the current action. History and scoreboard are read-only views with a direct return to the current action. The draw puts the faceted wheel at center stage. Placement foregrounds paid allowance, the total ceiling, eligible recruitment and required awards. Results use the winning army's color and make the next round action visible.

The wheel animates toward the already saved candidate and reveals it after the pointer settles. Restored candidates and reduced-motion sessions display the result immediately. Draw odds are available as text for every entry, including wheels too crowded for labels on individual slices.
