# Running Primordial with an offline assistant

The assistant chooses which existing creature and route to try, asks for a set
of locally generated variants, or stops. The same headless physics used by the
Director resolves every attempt. It keeps full replay frames when requested,
reports the original creature as a control, and withholds the final test route
from the assistant. This is a way to test planning, not a replacement for
hand-playing the course or a way to infer that one model beats another.

No provider, credentials or Ollama daemon is needed. Use a shell on the machine
running Primordial and a second shell or assistant with access to the same
private session directory.

```sh
SESSION=$(node tools/assistant-director.mjs new)
echo "$SESSION"
node tools/director-cli.mjs --stage=2 --seed=73 --trials=8 \
  --decision-ms=30000 --duration-ms=180000 \
  --model-command="$(command -v node)" --model-arg=tools/assistant-director.mjs \
  --model-arg=request --model-arg="$SESSION" > director-evidence.json
```

In the second shell, read the current request:

```sh
node tools/assistant-director.mjs pending "$SESSION"
```

Use only the observation in that response, not the final evidence file.
Use the ID from the response to submit one decision. The following is an example
format, not a suggested solution to any particular course:

```sh
printf '%s\n' '{"type":"trial","candidateId":"c1","route":"crosswind"}' |
  node tools/assistant-director.mjs answer "$SESSION" REQUEST_ID
```

Other allowed actions are `{"type":"variant","parentId":"c0","brief":"shorter with a wide stance"}`
and `{"type":"stop"}`. A trial must exactly match an item under `availableTrials`.
The assistant only receives candidate labels, measured physical traits, previous
training trials, and legal next actions. It cannot send system commands, upload
designs or choose the test route. If an answer is late or invalid, the local
policy continues with the remaining budget.

The CLI's existing `decision` events label decisions from an outside policy as
`source:"model"`. In this setup they are decisions supplied through the local
assistant exchange. `source:"local"` identifies the built-in policy, and
`source:"holdout"` is the benchmark, not an assistant decision. Use
`--frames` if the final JSON should include the physics replay samples.
Use a fresh session for each test. Exchange files can contain specimen names;
treat the session folder and evidence file as private when using a real save.

## Observed blind playtest

A separate assistant without project history or source access drove the
Moonroot course (stage 2, seed 73, eight total trials). It received only the
observations above. The original creature failed both course routes. The
assistant chose Slate Crawler for the low arch and Stone Burrower for the scree;
both cleared their selected route. It then tested Stone Burrower on the low
arch to see whether one creature could clear both, and it passed. The final
training attempt was a local fallback because no fourth reply arrived in time.
The unseen Ridge check failed for both Stone Burrower and the original: both
were too wide. This verifies the assistant can drive and respond to real
physics evidence; it is not proof of generalization or an Ollama smoke test.

The built-in policy on the same seed and budget also cleared all four of its
training attempts but spread them across four creatures. Neither the selected
Gravel Digger nor the original transferred to Ridge. The useful difference in
this run was how the assistant spent an attempt: it verified that one creature
could handle both Moonroot routes. The result does not establish a higher pass rate.
