# Primordial release and implementation checklist

Scope: all 70 numbered items in **Primordial: what I’d keep, cut and build next**. The point is one game, not 70 independent toggles: the workshop builds a creature, the world gives it a problem, the lab compares its children, and the trail journal records the evidence.

## Release gate

1. Preserve the last good private version. Keep the workshop and campaign usable with no credentials. Publish verified slices to the same private site; do not enable public sharing.
2. Run `node --test` and check for unintended file or asset changes after each slice.
3. Play fresh workshop → failure → edit → retry → seed → next habitat; repeat at the awkward portrait browser size as well as desktop. Verify saved progress, completed ending, and a different route on replay.
4. In the Lab, breed three candidates from Wobblet while locking the head. Test parent and children on the same mud route. Verify parent fails, a child crosses, the actual replay shows that outcome, and both records survive reload. Back to Lab must restore the player’s campaign and workshop rather than overwrite them.
5. Test the local director’s controls and fixed budget; test external decisions with a mock. A successful real-provider run is a separate gate. Model output must never supply arbitrary code, mark trials successful or override the budget.
6. Verify import/export, challenge preview without automatic application, storage denial/limits, hotkeys, reduced motion, camera tap/drag separation and silent audio defaults. Keep the build private and check the archive has no QA or credential files.

## Milestone A: one game loop

| Critique items | Deliverable | Evidence |
| --- | --- | --- |
| 1–4, 10 | The three habitats have third-person framing and world-space scenery. Dedicated Trial Lab shot keeps both track endpoints visible and uses a matching arena. Recenter while orbiting. | Compare start, sharp turn, low ceiling and finish at wide and narrow phone ratios. |
| 5–9, 13, 23, 67 | Make mud, rock, ridge, lighting and turns read physically. Add sound/touch feedback with explicit toggles, grounded feet, contact marks and accessible CRT choices. | Cause readable without the banner: shimmer/sink, stumble/grip, low-head hit. Try asymmetric long legs through a blocked turn. |
| 11–12, 17–18 | Clues before play, feedback after contact. Label route assist; preserve manual steering and rapid bank retry. Ease the first obstacle. | A new player can choose, fail, explain why, and fix a trait without a walkthrough. |
| 14–16, 19–21 | Make the stages genuinely different, turn- and pose-aware, with visible terrain contacts and continuous failure where practical. | At least two materially distinct player-created builds solve the same level; results match visible anatomy and controls. |
| 22, 25–26, 33, 36 | The new Evolution Lab compares the exact specimen on actual campaign rules alongside the legacy gait experiment. Journal rewards communicate ancestry and run results. Give stage feedback room on a phone. | Same scenario and movement rules in Lab and game; UI clearly distinguishes campaign, Free Walk, Lab, old gait experiment. |
| 24, 69 | Free Walk ability spots and small ambient reactions. Add responses to terrain or rules, not just more collectible chores. | A player can find and exercise an ability without a text instruction. |
| 27–32, 34–35 | Part focus/preview, robust anatomy drags, global vs individual feet, undo/redo, clear save state, portable JSON, keyboard/tap/orbit, readouts and optional accessibility controls. | Repeated fine-grained edits undo in logical steps and survive save, named import and reload on a phone. |

## Milestone B: generation, evolution and the director

| Critique items | Deliverable | Evidence |
| --- | --- | --- |
| 37–45 | Versioned editable recipes shared by hand and generator; seeded variants, locks, schema, intent vs behaviour, realistic validation and quality tests. Add a real provider only behind an explicit trusted integration. | An oddly specific shape brief obeys the locked parts; two materially different variants stay fully editable; report local rules vs actual model honestly. |
| 46–54 | Parent/child records, genome and run revisions, compact replay, visible differences, branching, selection and retained diversity. Archive is separate from campaign and creature collection. | Save parent fail/child pass, fork either, reload both and inspect exact route, outcome and version. Test retention and recovery, then add mating only if it deepens choices. |
| 55–63 | Headless deterministic simulator; bounded local and model directors; fixed budgets, views/events, stop/resume, useful observations, held-out runs and neutral comparison. | A real model selects a child without receiving the hidden answer; same-seed comparison vs baseline; interruption maintains completed evidence. Until then, CLI callback + mock are integration evidence, not model performance. |

## Milestone C: content and sharing

| Critique items | Deliverable | Evidence |
| --- | --- | --- |
| 64, 68 | PNG specimen card, challenge code, replay/ghost comparison, private by default. | Anonymous challenge opens as a preview and runs the same route; any claimed result is explicitly unverified until replayed. |
| 65 | Course Builder with editable landmarks and obstacle pairs, portable courses, and two-fixture validation. | Standard and custom courses run shared headless physics. Play in 3D loads the custom course, with the selected obstacle on each side and the moved spawn/seed. Playtests do not modify campaign state. |
| 66 | Ability-based unlocks that reward alternatives without making the base set unwinnable. | Earn a reward for a different successful route; replay and reload keep it. |
| 70 | Defer multiplayer, economy, arbitrary mesh generation and public accounts until there is a good reason to add them. | Document exclusions; none may block offline first play. |

## Current implementation checkpoint

- **Integrated in this tranche:** local prompt/seed variants with trait locks, same-course parent/child trial comparisons, persistent lineage and replay, automatic local director, external executable model adapter and bounded mock tests, recipe import/export, undo/redo, field cards and challenge codes, optional sound/haptics and contact marks, fixed Trials camera, three optional Free Walk discoveries, and a first Course Builder.
- **Not equivalent to complete polish:** external provider is not connected to the hosted UI, some campaign mechanics are threshold approximations, and more content/art/UX work is still open. A browser preview and green tests are not same as a physical Android session. Do not describe the whole 70-point list as done.
- **Next finish work:** custom course playtest replay recording; real model run and fair report while keeping the private site credential-safe; more distinctive level geometry and reactions; more targeted per-joint history and a full parent ghost model; tangible route/lineage reward; measured QA on phone and desktop.

### Overnight release evidence

- Playable custom 3D courses use shared physics and individual lane scenery; duplicate routes and moved start/goal were tested. Playtesting does not write campaign progress.
- The Trail Journal retains first winning builds. The workshop reward opens it, and a winning creature can be restored. Older saves cannot recover a build they never recorded.
- The Field Guide introduces the workshop and route controls. Crouch adds a slower, lower posture; the default creature can now clear the first tunnel without changing parts. Contact effects follow the terrain. Compare Last Run keeps the exact previous recipe and result separate from the current draft.
- The local heuristic Director retains completed evidence across reloads. The optional Ollama adapter has automated protocol tests; no actual LLM provider run was verified. Physical phone, richer balance/traction and remaining art/UX suggestions are not signed off.

### Follow-through after the overnight release

- Route selection now only approaches a lane. Explicit Assist runs it, and Retry assisted reuses the failed route. Crossing width follows heading; body proportions still decide roof clearance. The water grade is continuous, with visible flat footholds that let a sinking creature recover. Default habitat lighting, lane shapes, and foot contact shadows were refined.
- The Workshop has selected-joint reset, apply a leg part to all attachments, explicit motion and scanline preferences, and pigments earned by crossing both routes in a habitat. A route coach tests the standing build and (where relevant) a crouched pass before proposing a new creature.
- The assistant-bridge experiment used genuine assistant decisions without model-provider keys; see [the evidence](assistant-playtest.md). It found a two-route Moonroot creature and failed the unseen Ridge. This is not an external Ollama test or a claim that the assistant beats the heuristic. Director can compare posture while respecting its fixed trial budget.
