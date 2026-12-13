# Primordial: Tidepool Field Station

A playable late-90s creature prototype. A small custom WebGL renderer builds a rigged-looking low-poly creature and tidal island from procedural geometry. It uses flat lighting, screen-space vertex snapping, fog and a low-resolution raster. No runtime libraries, art downloads or API calls.

Open via a local static HTTP server, for example `python3 -m http.server 8000 --directory dist`. Use arrows/WASD, tap the terrain or use the directional pad on a phone. Try the three body plans, change leg length and pigment, rotate the camera, or switch to **Let it wander** to watch a simple nearest-seed controller.

The walk is procedural and the autonomous controller is deterministic. This is not yet a learned policy, physics-based locomotion, or a persistence/sharing service.

Run `node --test test/core.test.mjs`.
