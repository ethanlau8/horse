# Visual design

> Derived from the approved Application Design v1.1; see [authority guide](../README.md). Gameplay v0.3 remains authoritative for game rules. Approved audit resolutions govern application-level interpretation.

### 2.3 Visual design

TABS-inspired rather than conventional business dashboard: red and blue army accents, navy/base panels, muted faction colors, flat/translucent surfaces, minimal borders, restrained uppercase headings, whitespace and simple rectangular controls, white silhouettes or original faction-inspired icons. Optional original low-poly inspired scenery, short purpose-driven wheel animations and optional sound. Use original or appropriately licensed assets; do not redistribute proprietary game artwork without permission. Establish design tokens for color, typography, spacing, motion, and contrast; palette examples from review (not final values): red `#bb4848`, blue `#456eb5`, base `#192438`, panel `#293951`, foreground `#ffffff`. Refine against actual game UI. Support keyboard and touch navigation, reduced motion, legible contrast, and display density. Do not use animation as gameplay authority.

The first visual pass uses original layered terrain on the match menu, red and blue status cards beside the current action, and a gold accent for primary actions. The round rail shows the current phase. Scoreboard view uses the same committed scores and ceilings and offers a way back to the current match action. Wheel motion follows the saved candidate, skips restored candidates, and respects reduced motion. The candidate and its odds are also available as text.
