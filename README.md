# Primordial

**Can an AI figure out how to evolve a creature by watching it fail?**

I wanted to see if a model could work out why a little guy kept getting stuck and what it should change for the next attempt. Then I got a bit distracted building the character creator.

[Play Primordial](https://primordial-creature-lab.nick-hu.chatgpt.site) · [Run an experiment](#run-an-experiment) · [Game guide](docs/gameplay.md)

[![Five taps of Random in the Workshop produce five different creatures. Flick, a purple creature with wings and digging claws, trots and jumps in the Playground.](docs/screenshots/random.gif)](https://primordial-creature-lab.nick-hu.chatgpt.site)

## What would you change?

Wobblet hits its head on the roots. Shorter legs might get it through the tunnel, but how well will it cross the mud?

Try it yourself in **Experimental → Expedition**. Or open **Evolution Lab** and choose **Test 3 variants** to compare different builds on the same route. You can also hit **Random** until you find one you like and take it to the **Playground**.

The GIF shows the Random button. The AI experiments run separately from the command line.

## Run an experiment

Clone this repo and run the following from its root with Node.js 22 or later. The baseline uses the built-in Director and needs no model, API key or dependency install.

```sh
node tools/director-cli.mjs --stage=0 --seed=42 --trials=8 > run.json
node -e "const r = require('./run.json'); console.table(r.trials.map(t => ({creature:t.candidateId, route:t.route, test:t.heldOut, passed:t.result.passed})))"
```

The Director tries different builds in Flooded Burrow. It saves the last two attempts for a route it hasn't seen, where the original creature and its challenger go head to head.

In this run, **Puddle Paddle** cleared the deep reeds and Wobblet sank. Puddle Paddle changed several traits at once. To find out whether the feet made the difference, try swapping just those.

## Give a model the same eight tries

The model gets measurements, trial results and a list of available moves. It can pick a creature and route, ask for variants or stop. The simulator handles movement and decides whether the creature makes it across. The model gets no screenshots or access to the final route during training.

[Run a model comparison](docs/experiments.md) with a local Ollama model or [connect your own assistant](docs/assistant-playtest.md).

### Questions I'd like to test next

- **Memory** — How much does the next generation benefit from 100 characters of advice?
- **Vision** — Can a model diagnose a failed crossing more accurately with a replay than with measurements alone?
- **Adaptation** — What happens when a creature spends ten generations getting good at one habitat and then the terrain changes?

## Run the game locally

```sh
python3 -m http.server 8000 --directory dist
```

Open [localhost:8000](http://localhost:8000). Saves live in your browser. The game uses WebGL with a software fallback.

For development, run `node --test` to check the simulation and `npm ci && npm run build` to bundle the site into `build/`. The [mesh generators](art/) produce the creature parts in `dist/`. See [movement policies](docs/movement-policies.md) for how to vary footwork while keeping the body fixed.

## Licence

The code is available under the [MIT licence](LICENSE). See [asset permissions](ASSETS.md) for the artwork, font and gameplay captures.
