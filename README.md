[![Primordial Creature Lab](docs/screenshots/title.svg)](https://primordial-creature-lab.nick-hu.chatgpt.site)

<h2 align="center">Six legs. One brain. Terrible clearance.</h2>

Somewhere on the far side of the Flooded Burrow, a glow seed is ripe for the picking. Between you and dinner lie a tangle of low roots, a stretch of bottomless mud and the unfortunate decision to give your creature antlers.

**Back to the lab!**

<p align="center">
  <a href="https://primordial-creature-lab.nick-hu.chatgpt.site"><img src="docs/screenshots/random.gif" width="648" alt="The Workshop rolls five different creatures before Flick, a purple winged creature with digging claws, bounds across the Playground."></a>
</p>

<h3 align="center"><a href="https://primordial-creature-lab.nick-hu.chatgpt.site">▶ PLAY PRIMORDIAL</a></h3>

<p align="center"><b>1 PLAYER &nbsp; • &nbsp; KEYBOARD, MOUSE OR TOUCH &nbsp; • &nbsp; BROWSER SAVE</b></p>

| **BUILD A LITTLE MONSTER** | **BRAVE THE BURROW** | **RACE THE WILD CIRCUIT** |
| :--- | :--- | :--- |
| ![Wobblet in the Workshop](docs/screenshots/workshop.jpg) | ![The two paths through Flooded Burrow](docs/screenshots/flooded-burrow.jpg) | ![Springy mushrooms in Canopy Bounce](docs/screenshots/canopy-bounce.jpg) |
| Pick from ten bodies. Bend the spine, bolt on a beak and fit a fresh set of legs. Or hit **Random** and live with the consequences. | Squeeze under roots, wade through reeds and scramble up the scree. Three habitats, six crossings and a new pigment for the determined collector. | Dive through flower rings, bounce off giant mushrooms and outrun the tide. Take on three courses back to back and beat your best time. |

### Survival of the weirdest

Send three variations of your favourite creature down the same trail in the **Evolution Lab**. Watch the replays, pick a winner and take it back to the Workshop. Keep up to 32 creatures in your collection and trace the family tree all the way back to the original disaster.

[Field guide and controls](docs/gameplay.md) · [Run your own AI experiments](docs/experiments.md) · [Connect an assistant](docs/assistant-playtest.md)

<details>
<summary><strong>Installation, development and licences</strong></summary>

Serve the game from the repository root and open [localhost:8000](http://localhost:8000).

```sh
python3 -m http.server 8000 --directory dist
```

With Node.js 22 or later, run `node --test` to check the simulation and `npm ci && npm run build` to bundle the game into `build/`.

The [mesh generators](art/) produce the creature parts in [dist/](dist/). The [movement guide](docs/movement-policies.md) covers how to test different footwork with the same body.

[MIT licence](LICENSE) · [Artwork and asset permissions](ASSETS.md)

</details>
