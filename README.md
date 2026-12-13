# Primordial: Tidepool Field Station

A playable late-90s creature prototype. A small custom WebGL renderer builds a rigged-looking low-poly creature and tidal island from procedural geometry. It uses flat lighting, screen-space vertex snapping, fog and a low-resolution raster. No runtime libraries, art downloads or API calls.

Open via a local static HTTP server, for example `python3 -m http.server 8000 --directory dist`. Use arrows/WASD, tap the terrain or use the directional pad on a phone. Try the three body plans, change leg length and pigment, rotate the camera, or switch to **Let it wander** to watch a simple nearest-seed controller.

The walk is procedural and the autonomous controller is deterministic. This is not yet a learned policy, physics-based locomotion, or a persistence/sharing service.

Run `node --test test/core.test.mjs`.

## Evolution experiment

**Run evolution** keeps the selected body and leg length fixed for six generations. A seeded search mutates cadence, drive, contact duration, leg phasing and lift. Every generation tries the same packed sand, mud and shell ridge. The strongest mutation becomes the new leader only if it improves the score. The visualization replays sampled motion from the simulation. Score rewards distance and faster finishes while penalizing wasted effort, slipping and wobble.

This is a simplified traction and balance model, not rigid-body contact physics or an LLM. Test both modules with `node --test test/*.test.mjs`.

## Manual creator

Shape, Face and Details tabs edit a shared 3D specimen, including three eye styles, four head and tail options, three markings, head size, leg length, and colour. Name and save up to eight creatures locally; load a creature to update that slot. Shuffle and Reset change the draft only. Saved designs aren't synced between browsers. The habitat and trial reuse the current specimen; gait scoring uses body and leg length, not decorative parts.

## Console presentation

**Workshop** is the manual creator on a 3D plinth. **Hatch** enters the full-viewport habitat and **Evolve** opens the trial console. The fullscreen button requests browser fullscreen where supported. The optional CRT mode bends the actual scene pixels; pointer movement applies the inverse mapping so taps still land in the right spot.
