# Particles

Start with what you have to say. Each form answers one question about real data.

| Say | Take | For | Not for | Close call | Real example |
| --- | --- | --- | --- | --- | --- |
| How much is passing, and from where? | Confluence | How much is passing between real things right now, and from where. | A single number, a finished total or a link that merely exists. | For how much passes over a link, take Confluence. For whether the link works at all, take Fracture. | Overmind: voice, notes and files on their way to Kaylee |
| What is still open? | Quorum | Which few things are still open before something can close. | More than twelve things, or progress nobody is waiting for. | If a number has to reach zero, take Quorum. If it only changes, take Imprint. | Linejam: whose line the table is still waiting for |
| Where was it said? | Signal | Where in a recording something was said. | Decorating a player, or showing that something is listening. | While a microphone listens, take the Signal glyph. Once there is a recording to look through, take this one. | Cantrip: a searched word at its place in a long voice note |
| How are they spread? | Distribution | How single readings are spread, and which ones pass a line. | Fewer than about twenty readings, or a trend over time. | For many readings on one scale, take Distribution. For up to twelve things with names, take Quorum. | Scry: every answer, one grain each, against how sure Scry was |
| Where did it break? | Fracture | Whether a chain holds, and exactly where it broke. | Errors in general, a slow answer or how far a task has got. | For whether a link works, take Fracture. For how much passes over it, take Confluence. | Cantrip: whether a note got from the iPhone to the Mac |
| Which one is this? | Imprint | Which one of a series is open, at the moment it changes. | Words somebody has to read to act, or anything longer than eight characters. | If a number only changes, take Imprint. If it has to reach zero, take Quorum. | Chrondle: the year, once your range is locked in |
<!-- rows -->

Two names occur twice on purpose. A **glyph** (`glyphs.mjs`) is a symbol with an energy and no number, for a mood such as listening. A **particle form** (`particles.mjs`) needs data. If you have a value, take the form.

```js
import { mountParticles } from '@misty-step/manaburn/particles.mjs'
const picture = mountParticles(canvas, 'quorum', { noun: 'decisions', items }, { output })
picture.set({ items: next })
picture.destroy()
```

| Form | Data |
| --- | --- |
| `confluence` | `lanes: [{ name, rate }]`, `to`, `unit`, `focus` (a name), `full` (the rate drawn at full density). `rate: null` is a lane nobody measures. |
| `quorum` | `items: [{ name, open }]`, or `open` and `of`. `noun`, `done`. |
| `signal` | `levels` (loudness from 0 to 1, any number of them), `length` in seconds, `at` (a second, several, or `[]` for not found), `name` (the words looked for). |
| `distribution` | `values`, `min`, `max`, `from`, `to`, `unit`, `noun`. When readings outgrow the height one grain stands for several: `picture.each`. |
| `fracture` | `stops` (two or more names) and `links` between them: `true` holds, `false` is broken, 0 to 1 is on its way back, `null` is not known. |
| `imprint` | `text` (up to eight characters, in the font of the canvas) and `name`, read before it. |
<!-- data -->

With `onPick` a finger along Signal or Distribution returns the second or the reading beneath it. Pair it with a native range input, so a keyboard can do the same. `picture.frames` counts the frames a picture has drawn, so a page can show how much a phone is asked to draw without a meter.

Give the canvas a size in CSS. Labels and controls stay in your HTML: `.mb-particle-lanes` sets sources beside their lanes, `.mb-particle-ring` centers words in a ring, `.mb-particle-stops` names the stops of a chain. `output` receives the sentence; without it the canvas carries it as its label. Use `say(data, words)` for another language and `empty` for your own words when there is no data.

Dress it in your stylesheet, never in script: `--mb-particle-ink`, `--mb-particle-accent` and `--mb-particle-second` default to the palette. `--mb-grain-shape` is `round`, `square` or `dash`. `--mb-grain-size`, `--mb-grain-density` and `--mb-grain-tempo` start at 1.

Never feed it invented values to make it move. Put `data-mb-motion="still"` on any element to stop everything inside it. For something of your own, stand on `mountStage` from `stage.mjs` and keep to its clock.

## Activity

For the state of a single task, use [Ember, Current or Orbit](https://manaburn.mistystep.io/motion/). [Compare all sizes and states](https://manaburn.mistystep.io/particles/#activity). The three shapes express the same states. None reports a percentage or an elapsed time. Keep real durations and status text in HTML next to the canvas.

```js
import '@misty-step/manaburn/manaburn.css'
import { mountActivity } from '@misty-step/manaburn/activity.mjs'

const turn = mountActivity(canvas, {
  variant: 'current',
  state: 'thinking',
  size: 24,
  palette: { accent: 'var(--mb-accent-secondary)' },
})
turn.set({ state: 'waiting' })
turn.set({ variant: 'orbit', size: 'stage', palette: null })
turn.destroy()
```

- **Variant** defaults to `ember`. Its sparks gather around a ring. `current` streams across the available width. `orbit` follows a dotted path clockwise.
- **State** defaults to `idle`. Grains drift slowly until `thinking` gathers momentum. During work (`active`), each shape splits into three moving groups. On pause (`waiting`), the grains slow to a stop. Current straightens into a level thread, while Ember and Orbit flatten into low ovals. Success (`complete`) draws the grains together, then opens into a broad, bright band of turquoise, jade and gold. An `error` pulls the grains into tight red clusters after a brief shudder. `ACTIVITY_STATES` lists all six. Reduced motion and `data-mb-motion="still"` show the final shapes immediately.
- **Size** takes a positive number of CSS pixels for a square (default 24, try 20–32 inline). For `'stage'`, give the canvas a parent with a definite width and height. It fills that space and follows resizes.
- **Palette** accepts CSS colors or `var(...)` expressions for `ink`, `accent` and `second`. Each omitted color inherits its `--mb-particle-*` token, falling back to the state colors for `waiting`, `complete` and `error`, or to `--mb-ink`, `--mb-accent` and `--mb-accent-secondary` while moving. Replace the palette on a mode change, or pass `null` to inherit all three again. The stage tracks Manaburn themes. Call `refresh()` after changing an unrelated stylesheet.
- **Label** defaults to the state name. Pass translated text alongside each state, or `label: ''` when nearby text already communicates the status. Keep a visible mode name even when its color changes.
- **Lifecycle** uses `set(patch)` for changes. Call `destroy()` before removing or reusing the canvas. The stage sleeps out of view and in hidden tabs.
