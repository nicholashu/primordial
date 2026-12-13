# Primordial: Creature Lab

Build a small creature using interlocking low-poly parts, then take it on a three-habitat expedition. Find a glow seed in each habitat to unlock the next one. The trail journal records the route you used and lets you replay unlocked habitats.

1. **Flooded Burrow:** fit through a low root tunnel or spread your weight on the mud.
2. **Reedwater Causeway:** keep a narrow, balanced stance for a ridge, or bring enough broad feet to wade through deeper reeds.
3. **Moonroot Pass:** build low enough for the moonstone arch or give your creature feet that can grip loose scree.

Choose a route for assisted walking, tap the terrain, or use WASD, arrow keys or the on-screen directional pad. Use the two camera buttons or drag the terrain to orbit without moving the creature. When you get stuck, choose **Edit Creature** and try again from the same bank. There is no timer or score in the expedition. The workshop’s **Auto-walk** and **Evolve** are separate sandbox and gait experiments, not campaign gates.

## The creator

The ten torsos and the head, leg, tail and back pieces are individually authored JSON meshes. Swap parts without resetting the rest of the creature. **Body → Edit Anatomy** adds an editable spine and independent or mirrored legs. Tap **Chomp** in the workshop to preview the articulated mouth. Stance feet use world-space anchors, and turns schedule lifted steps toward the new heading. This is procedural animation, not full rigid-body physics.

The expedition saves unlocked habitats, the most recent route chosen for each seed and the working creature in this browser. Reloading resumes at the next unfinished habitat, not at the exact position mid-crossing. The creature collection is separate and holds up to 32 named designs. Neither save is synced to another browser or account. No API key or external runtime dependency is required.

## Run and verify

```sh
python3 -m http.server 8000 --directory dist
node --test
```

The game uses WebGL with a software renderer fallback. The optional CRT setting bends the picture and maps terrain taps through the inverse distortion. All static assets live in `dist/`. To rebuild the modular assets, run `node art/build-torsos.mjs && node art/build-parts.mjs`.

Release checks: a fresh run through all three habitats; alternate routes; camera drag and button orbit; turning and planted feet; phone-width controls; save/reload and replay; a clean console and complete asset bundle.
