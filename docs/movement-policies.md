# Trial movement policies

A movement policy controls how a creature moves in one trial. It is not a
heritable trait, does not change the workshop design, and does not alter body
dimensions, weight or grip. The same 60 Hz course physics still decides whether
it sinks, clears the roof and reaches the seed.

- **Ordinary** (`ordinary`): the existing route line and speed.
- **Cautious footwork** (`cautious`): slow down on approach. In wet crossings,
  steer toward the same firm footholds the game measures instead of holding a
  straight line through soft ground.
- **Short quick steps** (`quick-steps`): alternate short faster bursts and rests.
  The pauses still spend time and soft ground can still sink beneath the feet.

```js
const result = runHeadlessTrial(pieces, design, {
  stage: 0, route: 'mud', seed: 36, movementPolicy: 'cautious'
});
```

When supplied, the result includes `movementPolicy` (along with the regular
frames, events, time and peak sink). A recorded replay can play the exact saved
frames. To recreate a run, pass the same design, route, seed, and policy; for
custom courses or altered budgets retain those options too. Old or omitted
policy values are shown as Ordinary; unknown values on a new run are rejected.

A fixed-design smoke test demonstrates real outcomes: stock Wobblet fails
the ordinary Mud Crossing, then crosses with cautious footwork in 4.97 seconds
with a 44% peak sink. Lowering Wobblet in the editor to make it tunnel-fit and
using quick steps takes 3.45 seconds, compared with 3.82 seconds ordinarily.
Neither mode allows a standing stock Wobblet through the low tunnel.
