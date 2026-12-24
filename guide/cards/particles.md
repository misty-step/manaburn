# Particles

Start with what you have to say. Each form answers one question about real data.

| Say | Take | For | Not for | Close call | Real example |
| --- | --- | --- | --- | --- | --- |
| How much is passing, and from where? | Confluence | How much is passing between real things right now, and from where. | A single number, a finished total or a link that merely exists. | With no number behind it, take the Confluence glyph. With a number, take this one. | Overmind: voice, notes and files on their way to Kaylee |
| What is still open? | Quorum | Which few things are still open before something can close. | More than twelve things, or progress nobody is waiting for. | If the total matters more than the names, plain text says it faster. If somebody is waiting for the last one, take Quorum. | Linejam: whose line the table is still waiting for |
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
<!-- data -->

Give the canvas a size in CSS. Labels and controls stay in your HTML: `.mb-particle-lanes` sets sources beside their lanes, `.mb-particle-ring` centers words in a ring. `output` receives the sentence; without it the canvas carries it as its label. Use `say(data, words)` for another language and `empty` for your own words when there is no data.

Dress it in your stylesheet, never in script: `--mb-particle-ink`, `--mb-particle-accent` and `--mb-particle-second` default to the palette. `--mb-grain-shape` is `round`, `square` or `dash`. `--mb-grain-size`, `--mb-grain-density` and `--mb-grain-tempo` start at 1.

Never feed it invented values to make it move. Put `data-mb-motion="still"` on any element to stop everything inside it. For something of your own, stand on `mountStage` from `stage.mjs` and keep to its clock.
