---
name: manaburn
description: Build or review a Misty Step UI with @misty-step/manaburn. Refresh the package, compose a screen, and check both themes and motion on desktop and phone.
---

# Manaburn

Name the reader, what they need to recognize first and the next action. Bring a
real example with the longest likely labels. Compare it with a working specimen
in [Components](https://manaburn.mistystep.io/components/) and read the matching
card in `guide/start.md`. Use `intent/design/DESIGN.md` for the design laws. The product owns
its words, artwork and routes; land shared improvements in Manaburn first.

## Refresh from master

Use the [Manaburn source](https://github.com/misty-step/manaburn/tree/master)
for this skill and `package.json` for public exports. Choose one delivery path:

- **npm:** In the consumer, run `npm install github:misty-step/manaburn#master`.
  Check the lockfile revision against `git ls-remote https://github.com/misty-step/manaburn.git refs/heads/master`.
  If npm reused an old revision, install the same spec with the returned commit
  in place of `master`. Commit the manifest and lockfile together.
- **Vendored:** From a fresh checkout of master, replace the consumer’s dedicated
  asset directory with the complete contents of `src/`. Keep relative paths,
  including `fonts/`, WOFF2 files and license notices. Record the source commit.

Below, load files like `theme.mjs` as `@misty-step/manaburn/theme.mjs` or
from that asset directory. Serve browser assets from your own origin.

## Get the first paint right

For a plain HTML screen, serve the contents of `src/` under `/manaburn/`.
Save this as `index.html` and the module below as `appearance.mjs` beside it.

```html
<!doctype html>
<html class="mb" lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <title>Reading preferences</title>
  <script src="/manaburn/theme-init.js"></script>
  <link rel="stylesheet" href="/manaburn/manaburn.css">
  <link rel="stylesheet" href="/manaburn/primitives.css">
  <script type="module" src="./appearance.mjs"></script>
</head>
<body>
  <main class="mb-card mb-stack" data-gap="groups">
    <h1>Reading preferences</h1>
    <label class="mb-stack" data-gap="label">Appearance
      <select class="mb-select" id="appearance">
        <option value="system">System</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </label>
  </main>
</body>
</html>
```

```js
import { createTheme } from '/manaburn/theme.mjs'
const theme = createTheme()
const picker = document.querySelector('#appearance')
picker.value = theme.preference
picker.addEventListener('change', () => theme.set(picker.value))
theme.subscribe(({ preference }) => { picker.value = preference })
```

System follows the device live. For a bundled app, import `createTheme` from
`@misty-step/manaburn/theme.mjs` instead. Keep one controller per document.

Call `theme.set('light')` or `theme.set('dark')` to persist an override.
`theme.set('system')` clears it and resumes live updates. Start
canvas rendering with `theme.resolved`, follow changes with `theme.subscribe`,
and call `theme.destroy()` on teardown.

## Compose with roles

Open the full [component library](https://manaburn.mistystep.io/components/).
Run `npm run preview` for the same catalog in a local checkout.

- For a freeform stage or inline card, use `mountCanvasViz` from `canvas-viz.mjs` with `primitives.css`. See the README for the WebGL2 and 2D callbacks.

- For a product with its own temperament, load `palettes.css` and set
  `data-mb-palette` to `slate`, `volt`, `claret`, `moss`, `signal` or `cobalt`.
  Try them, the nine motion values and the sounds on the
  [craft page](https://manaburn.mistystep.io/craft/). See the README for
  `ink.mjs` and `sound.mjs`: games start with sound on, apps start silent.
- Unqualified `:root` in `manaburn.css` gives neutral, WCAG-verified Light and
  Dark fallback roles (`tokens.json`, `registers.default: null`). Author your
  product-native skin by overriding `--mb-*` roles with `light-dark()` in a
  later stylesheet, or opt explicitly into `data-register="instrument"` (vivid
  studio dashboards) or `data-register="editorial-ink"` (explicit literary
  opt-in only). Pair `--mb-canvas` and `--mb-surface` with `--mb-ink`,
  `--mb-muted` and `--mb-line`; use `--mb-accent` for focus and marks and
  `--mb-accent-text` for small colored text.
- Unqualified `:root` uses IBM Plex Sans for display (`.mb-display`, weight 500)
  and body (`.mb`), and IBM Plex Mono for metadata (`.mb-meta`). `Instrument
  Serif` activates only when you explicitly opt into `data-register="editorial-ink"`
  or set `--mb-display` yourself. Set prose width with
  `max-inline-size: var(--mb-measure)`.
- Use `.mb-stack` vertically or `.mb-cluster` across. Choose `data-gap` by
  relationship: `fact` 2, `label` 4, `siblings` 8, `groups` 16, `sections` 24,
  `regions` 40 px. Keep text on quiet paper above a halftone field.
- Give the primary action a native button with `.mb-pill`. For nearby views,
  add `navigation.css` and use `mountPillBar` from `navigation.mjs` for an
  interruptible selection spring. For custom motion see `spring`, `stepSpring`
  and `snapSpring` in `springs.mjs`. With `prefers-reduced-motion: reduce`,
  settle immediately and keep the field still.
- To show a live rate, an open question, a break or a spread of readings in grains, pick the form
  by its question in `guide/cards/particles.md`. Feed it real data only and dress it with your palette.
- [Specimens](https://manaburn.mistystep.io/specimens/): `instruments.css` for
  `.mb-plate` and `.mb-signature`; `instruments.mjs` for `mountWorkflow`,
  `mountScrubber` and `mountSystemGraph`. For a chart or map with its own
  rendering, use `mountPlayback` from the same module. Pair a miniature view
  with `mountViewport` for pointer and keyboard panning. Use `mountImageFrame` inside
  a sized `.mb-image-frame` to follow a region of a photograph or a scan. See `print.mjs` for `mountPrint`
  and `table.mjs` for `createSparkline` and `mountTable` with `cellFocus`.

## Verify the rendered product

At **1280px desktop**, **390px phone** and **1440px wide**, in Light and Dark:

1. Finish the task by pointer and keyboard. Check visible focus, 44px targets,
   readable contrast, full labels and zero horizontal page overflow.
2. Flip the OS theme while open in System. Override it, change the OS again
   and reload. Watch for the chosen palette from the first frame. Return to
   System and confirm live switching resumes.
3. Reverse a selection mid-motion. Enable reduced motion and repeat. Compare
   the final state and reading order with the reference.

Give anything that lights up `.mb-lit` (`.mb-lit-row` for a list row), or pad your
own component by `--mb-room` and pull its margin back by the same amount. Never
put a hover background on bare text.

Call `checkCraft()` from `craft.mjs` on the running page: press, hover and
focus, room around highlights, sound, both themes and layout. Fix what fails, then look for yourself.

In the Manaburn checkout, run `node bin/manaburn-check`, `npm test` and, on a
Boat box, `HEADED=1 npm run check:browser`. Anywhere else the browser check
refuses to start: use `boat run --push . -- npm run check:browser`. These check
the system itself; repeat the task in the consuming app.
