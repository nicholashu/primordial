# Can a model improve on the built-in Director?

Use the same starting body, habitat, seed and trial budget for both runs. The Director reserves two trials to test the selected creature and its parent on a new route. Look at both results, even if the training run went well.

## 1. Run the baseline

From the repository root, run this in a POSIX shell with Node.js 22 or later.

```sh
node tools/director-cli.mjs --stage=0 --seed=42 --trials=8 > baseline.json
```

## 2. Add a local adviser

Start Ollama on the same machine. Use a model you already have installed and replace the example tag below. The adapter sends structured observations to the local server. It does not download a model.

```sh
node tools/director-cli.mjs --stage=0 --seed=42 --trials=8 \
  --decision-ms=16000 --duration-ms=180000 \
  --model-command="$(command -v node)" \
  --model-arg=tools/ollama-adviser.mjs \
  --model-arg=--model=qwen3:4b --model-arg=--timeout-ms=15000 > adviser.json
```

The model can choose a legal trial, request a batch of local variants with a short description, or stop. A model command runs as your user. Only run an adapter you trust. The [offline assistant guide](assistant-playtest.md) has the request and response format for another agent.

## 3. Compare the outcomes

```sh
node <<'JS'
for (const file of ['baseline.json', 'adviser.json']) {
  const r = require('./' + file)
  console.log(file, r.status, r.best?.label, {fallback: r.fallback})
  console.table([r.heldOutBaseline, r.heldOut].filter(Boolean).map(t => ({
    creature: t.candidateId, route: t.route, passed: t.result.passed,
    seconds: t.result.time, reason: t.result.reason
  })))
}
JS
```

For seed 42 the built-in Director picked Puddle Paddle. The parent failed in the reeds and the variant passed. That gives the model a baseline to match.

Check `events` for timeouts and invalid decisions. If `fallback` is true, the local policy took over. Count that separately from a model completing the run. Report incomplete runs too. Add `--frames` to keep the replay data.

Repeat both commands with the same set of seeds and record the model tag, commit, trial budget and timeout. Compare the fraction of unseen routes cleared, then compare completion times on routes both cleared. One seed is a useful smoke test. It cannot establish which model is better.
