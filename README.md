<p align="center">
  <img src="dist/glow-seed.svg" width="48" alt="">
</p>

<h1 align="center">Primordial · Creature Lab</h1>

<p align="center">
  Grow a creature that fits through a root tunnel, walks on mud or outruns the tide.
</p>

<p align="center">
  <strong><a href="https://primordial-creature-lab.nick-hu.chatgpt.site">Play Primordial</a></strong>
  · <a href="#first-crossing">First crossing</a>
  · <a href="#wild-courses">Wild courses</a>
  · <a href="#run-locally">Run locally</a>
</p>

[![Wobblet in the Workshop, with torso, head and leg choices on the right](docs/screenshots/workshop.jpg)](https://primordial-creature-lab.nick-hu.chatgpt.site)

## First crossing

Start with Wobblet and choose **Hatch**. The glow seed is on the far bank of Flooded Burrow. You can duck through the roots on the left or try the mud on the right.

1. **Pick a route.** Your creature walks to the entrance. Turn on **Assist** first to watch it attempt the whole crossing.
2. **Watch where it gets stuck.** If its head clips the roof, try **Crouch**. If its feet sink, choose **Edit creature** and fit **Webbed paddles** under **Body → Legs**.
3. **Reach the seed.** The next habitat opens and the **Trail Journal** keeps the first creature to clear each route.

| Habitat | Left route | Right route |
| --- | --- | --- |
| Flooded Burrow | **Root Tunnel** · Keep your head low. | **Mud Crossing** · Spread your weight over broad feet. |
| Reedwater Causeway | **Narrow Ridge** · Keep a slim, balanced stance. | **Deep Reeds** · Try a lighter body with more feet. |
| Moonroot Pass | **Moonroot Tunnel** · Lower the spine to fit under the arch. | **Scree Steps** · Fit digging claws for grip. |

For a new pigment, clear both routes in a habitat or switch off Assist, collect all three fireflies on one route and finish the crossing. Equip your reward in **Colour**.

| Flooded Burrow | Canopy Bounce |
| :---: | :---: |
| ![Two routes to the glow seed in Flooded Burrow](docs/screenshots/flooded-burrow.jpg) | ![Wobblet approaching the first logs and springy red mushrooms](docs/screenshots/canopy-bounce.jpg) |

## Wild courses

Open **Courses** in the Workshop. All three races are available from the start. The clock starts when you move.

| Course | Distance | How to go faster |
| --- | ---: | --- |
| Bloom Run | 26 m | Steer through six flower rings to chain speed boosts. |
| Canopy Bounce | 28 m | Land on red mushroom caps to spring over fallen logs. |
| Tideglass Rapids | 32 m | Chase the moving rings. Jump the reefs to escape the current while airborne. |
| **Wild Circuit** | **86 m** | Run all three back to back on a single clock. |

Broad feet help resist the current in Tideglass Rapids. Each race has its own personal best and leaves your expedition progress untouched.

## Controls

| Action | Keyboard | Mouse or touch |
| --- | --- | --- |
| Move | `WASD` or arrow keys | Tap the ground or use the directional pad |
| Jump | `Space` or `J` | Choose **Jump** |
| Duck under a low roof | `C` | Choose **Crouch** |
| Look around | | Drag the terrain or use the camera buttons |

## Workshop and Evolution Lab

Choose one of ten torsos, swap parts, then open **Anatomy** to bend the spine or place individual legs. Tap the portrait in **Field Kit** to cycle through poses for your Field Card.

To see what a change actually does, open **Evolution Lab**, choose a habitat and route, then select **Test 3 variants**. Compare each attempt with your current creature. **Replay** shows where a build struggled. **Use in Workshop** lets you keep editing the one you like.

- **Manual variants** lets you describe a change and lock parts you want to keep.
- **Advanced trials** compares footwork and offers coaching.
- **Lineage** holds saved trials, the evolution tree and journal backups.
- **Course Builder** lets you mix routes, move the spawn and seed, test two reference creatures and play your crossing in 3D.

> **Saves stay in this browser.** The expedition resumes at the next unfinished habitat. Your collection holds up to 32 named creatures. Export favourites and download a journal backup before changing browsers or clearing site data.

## Run locally

The game uses WebGL with a software fallback. It runs entirely in the browser, with no account or API key required by the game. The hosted site keeps its own access settings.

For the fast build, install dependencies once, bundle the game and serve `build/`. Open [localhost:8000](http://localhost:8000/).

```sh
npm ci
npm run build
python3 -m http.server 8000 --directory build
```

Run `npm run build` after edits. To work directly on the source without bundling, serve `dist/` instead.

```sh
python3 -m http.server 8000 --directory dist
```

<details>
<summary><strong>Development and release checks</strong></summary>

The [mesh generators](art/) produce the JSON parts in [dist/](dist/). The renderer plants feet in world space and lifts them into position as the creature turns. The optional CRT effect maps taps back through the screen curvature.

```sh
# Regenerate the creature meshes after editing the art
node art/build-torsos.mjs && node art/build-parts.mjs

# Run the test suite
node --test

# Compare builds with the Local Director
node tools/director-cli.mjs --seed=42 --trials=8
```

The Local Director compares a candidate with its parent on a second route. The CLI can also use an optional local Ollama adviser. See the [playtest guide](docs/assistant-playtest.md) and [movement policies](docs/movement-policies.md).

Before release, check both routes in each habitat, turning and planted feet, camera controls, phone layouts, save and reload, replay, the browser console and the complete static bundle.

</details>
