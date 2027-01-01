# Motion

Move something only to show where it came from, where it went or that it felt the press. Arrivals take their time and departures are brief. Everything can be interrupted, and everything still reads with motion off.

| Job | Use |
| --- | --- |
| A press | `data-mb-press` on any control. `mountKit()` does the rest. |
| A new order, across or down | `flip(list, () => list.append(...sorted))` |
| A bar or a marker reaching a new value | `var(--mb-settle-time)` with `var(--mb-ease-settle)` |
| A sheet | `<dialog class="mb-dialog" closedby="any">`, opened by `<button command="show-modal" commandfor="id">` |
| A tint, a lift, a drawer, a departure | `--mb-tint-time`, `--mb-lift-time`, `--mb-drawer-time`, `--mb-exit-time` |

Never loop a dot to say something is live. Show a state with a shape and a word, or a number that changes.

## The same motion on film

`kinetic.mjs` has no clock and no DOM, so a film drawn frame by frame uses the springs the app uses.

```js
import { createTimeline, springAt, tween, SPRINGS } from '@misty-step/manaburn'

const film = createTimeline({ fps: 30, scenes: [{ name: 'ask', seconds: 3 }, { name: 'answer', seconds: 4 }] })
for (let frame = 0; frame < film.frames; frame++) {
  const scene = film.at(frame)               // { name, seconds, progress, enter, leave }
  const y = tween(scene.seconds, { from: 24, to: 0, at: .2, spring: SPRINGS.settle })
  draw(scene, y)
}
```

Copy `guide/film/`. `film.mjs` draws, `page.mjs` plays it live, and `node guide/film/render.mjs out.mp4` writes the file with Playwright and ffmpeg. Rendering twice gives the same frames.
