# Primordial: Creature Lab

Build a small creature using interlocking low-poly parts, then take it on a three-habitat expedition. Find a glow seed in each habitat to unlock the next one. The trail journal records discovered routes and the first winning build for each new route. You can replay unlocked habitats, reuse a winning creature, and earn a workshop seed lamp by completing the expedition.

1. **Flooded Burrow:** fit through a low root tunnel or spread your weight on the mud.
2. **Reedwater Causeway:** keep a narrow, balanced stance for a ridge, or bring enough broad feet to wade through deeper reeds.
3. **Moonroot Pass:** build low enough for the moonstone arch or give your creature feet that can grip loose scree.

Choose a route to walk to the entrance. Toggle Assist on for a full guided attempt, or cross yourself by tapping terrain or using WASD, arrow keys or the on-screen directional pad. Use the two camera buttons or drag the terrain to orbit without moving the creature. Use **Crouch** or **C** to duck under a low roof; it slows walking and does not change width or foot grip. Open **Compare last run** in the Workshop to see the previous crossing build next to your draft. When you get stuck, choose **Edit Creature** and try again from the same bank. There is no timer or score in the expedition. The workshop’s **Auto-walk** and **Evolve** are separate sandbox and gait experiments, not campaign gates.

## The creator

The ten torsos and the head, leg, tail and back pieces are individually authored JSON meshes. Swap parts without resetting the rest of the creature. **Body → Edit Anatomy** adds an editable spine and independent or mirrored legs. Tap **Chomp** in the workshop to preview the articulated mouth. Stance feet use world-space anchors, and turns schedule lifted steps toward the new heading. This is procedural animation, not full rigid-body physics.

The expedition saves unlocked habitats, the most recent route chosen for each seed and the working creature in this browser. Reloading resumes at the next unfinished habitat, not at the exact position mid-crossing. The creature collection is separate and holds up to 32 named designs. Neither save is synced to another browser or account. No API key or external runtime dependency is required.

## Evolution Lab

Enter a brief and lock the traits you want to keep. The offline generator proposes editable designs from the same parts as the workshop. You can run parent and child through the same route, replay the result, fork an ancestor, or export a specimen recipe. Trials have a separate browser-local journal. Free Walk has three optional discoveries; different builds reach them at different speeds.

The browser's Local Director runs a bounded comparison on campaign physics and checks its winning candidate against the parent on a second route. For a headless run: `node tools/director-cli.mjs --seed=42 --trials=8`. An optional local Ollama adviser can be connected via the CLI; the browser never asks for a provider key. Course Builder can place a spawn and glow seed, mix any two crossings, test two reference creatures or launch your custom course in the same third-person view. Playtests do not change expedition saves. The browser remembers completed Local Director runs even if a reload cuts the experiment short.

## Run and verify

```sh
python3 -m http.server 8000 --directory dist
node --test
```

The game uses WebGL with a software renderer fallback. The optional CRT setting bends the picture and maps terrain taps through the inverse distortion. All static assets live in `dist/`. To rebuild the modular assets, run `node art/build-torsos.mjs && node art/build-parts.mjs`.

Release checks: a fresh run through all three habitats; alternate routes; camera drag and button orbit; turning and planted feet; phone-width controls; save/reload and replay; a clean console and complete asset bundle.
