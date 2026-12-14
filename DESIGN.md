# Primordial UI: the field cabinet

The interface is a PS1-era field kit, not a website. Keep the creature and the 3D habitat in front. Use the existing pixel face, purple beveled commands, cream lettering and lime for a confirmed selection or a route forward. Don't add a colored card or a new font role to make one button stand out.

## Implementation

`dist/game-ui.css` defines the shared cabinet primitives and semantic variables. `dist/typography.css` loads the one game face. The controls have a small CSS API so they work on the existing plain HTML and in the standalone Course Builder. Keep existing IDs and ARIA state attributes; JS owns behavior, CSS owns appearance.

| Role | Use |
| --- | --- |
| `--ui-type-note / label / body` | 12 / 14 / 16 px at default zoom. Notes and metadata are the smallest. Labels name controls. Body explains the current task. |
| `--ui-type-section / title / brand` | A short responsive scale for section, screen and game title. The scene logo and primary dock are intentionally larger. |
| `--ui-s1 … --ui-s6` | 4, 8, 12, 16, 24, 32 px. Start with 8 between siblings, 16 between groups. Don't invent arbitrary micro-gaps to match one viewport. |
| `.ui-command` | Shared button and action link. Optional `data-tone="primary"` and `data-tone="save"`. Pressed, disabled and keyboard focus are states, not one-off button designs. Keep the base touch target 44px. |
| `.ui-actions` | Wrapping command row. Container owns the row gap; don't set margins on individual buttons. |
| `.ui-field / .ui-input` | Label + value, used by Course Builder. Use the existing game-choice component for fixed choices, not a native select. Keep input IDs, values and constraints intact. |
| `.ui-title / .ui-section-title / .ui-note` | Consistent type roles for chrome. Use headings with real semantic levels. |
| `.ui-dialog / .ui-dialog-head` | The consistent dialog frame, keyboard focus and overlay palette. Width, fixed header/footer and scene view are decisions for each screen. |
| `.ui-scroll` | Cabinet scroll surface. Reserve a stable gutter; leave space between inputs and the rail. Prefer native scrolling to a scripted replica. |

## Audit inventory

- **Workshop (Body, Anatomy, Details, Colour, Field Kit):** one body scale, repeated fields and picker labels, scoped history and commands, dedicated scrollbar gutter. Keep the thumbnail and touch target dimensions independent of text size.
- **Expedition habitats / Playground / Jump Marsh / custom playtest:** action and HUD labels use the cabinet roles. Preserve the scene, touch-key placement and mode-specific hints. Compact is a layout, not a different font.
- **Gait Trials:** consistent primary/secondary controls. Stat labels are notes; terrain and timer remain legible without colour.
- **Evolution Lab (build, comparison, director, lineage and replay), Trail Journal, Compare Last Run, Field Guide and Modes:** shared action roles, dialog headings and focus. Let long text wrap; tables and replays keep their purpose-specific layout.
- **Course Builder:** shares the same skin, commands, input fields and game choices. The crossing map is the only custom visual system in this view.

Check actual screens at desktop, a compact phone, and landscape when changing these tokens. Preserve content and focus order. Custom canvas labels and the high-visibility in-game action dock intentionally use separate physical sizes.

## First audit result

Browser QA opened all five Workshop tabs, Modes, Field Guide and next entry, Evolution Lab's two views, the Expedition Journal, Compare dialog frame, Gait Trials, Playground, Jump Marsh, Expedition HUD, and Course Builder at 320×580, 820×420 and 1080×700. The game-choice overlay opened and selected; the Course Builder returned simulation results and opened its custom course in the actual 3D view. There was no horizontal page overflow in those checks. Chromium measured a beveled 14px scroll rail with 20px content padding and a stable gutter. Compare was checked as a dialog frame, not a new completed-run replay; the check did not use a physical handset.
