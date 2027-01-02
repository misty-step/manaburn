# Manaburn

Misty Step’s shared design system (`@misty-step/manaburn`) for **Scry**, **Spellbook**, **MistyStep**, **Overmind**, and **Cantrip**: neutral accessible token defaults, explicit product-native or named registers, self-hosted type, tactile springs, living particles and an interactive halftone field. Manaburn succeeds Umber Gable. No framework, runtime dependencies, bundling step or external requests.

[Components](https://manaburn.mistystep.io/components/) opens the full searchable library. Change an example, replay it or copy a link with your settings. [Motion](https://manaburn.mistystep.io/motion/) leads to the motion library, particles, glyphs and sound. [Surfaces](https://manaburn.mistystep.io/surfaces/) includes Canvas Viz, living print and the atlas. Mix [tokens and palettes](https://manaburn.mistystep.io/palettes/) or start with [Docs](https://manaburn.mistystep.io/docs/).

## Upstream-first package contract

`@misty-step/manaburn` is the upstream source of truth for shared Misty Step visual, motion, field, and component craft. **Any shared visual, motion, or component refinement must land directly in `misty-step/manaburn` first** and be consumed downstream by Scry, Spellbook, MistyStep, Overmind, and Cantrip rather than patched ad hoc inside consuming apps. Product-specific variation stays in CSS custom property overrides (`--mb-*`) and package control presets.

## All or nothing

Manaburn arrives whole. Three files are the entire contract:

| Load | What it carries |
| --- | --- |
| `@misty-step/manaburn/kit-init.js` | Classic head script. Turns the kit on and restores the saved theme and palette before the first frame. |
| `@misty-step/manaburn/kit.css` | Tokens, registers, palettes, resets, primitives, navigation, controls, instruments, tables, feedback, flipbook and cockpit pieces, in the one tested order. |
| `@misty-step/manaburn` | Every browser module: `mountKit`, controls, tables, springs, particles, activity, icons, sound, theme and the rest. Bundlers drop what you don’t call. |

**Express your product inside it.** Choose a register or palette, or point `--mb-*` roles at other tokens in your own stylesheet after `kit.css`. `manaburn-check` and `manaburn-audit` [reject the rest](#the-kit-contract): parts loaded on their own, trimmed or edited copies, and any raw color beyond two marked ones for your brand.

**Mount once.** `mountKit()` starts the theme, the palette and a silent speaker. It also gives everything marked `data-mb-press` the same 160 ms ease-out as a CSS press, including controls you add later.

The old subpaths (`@misty-step/manaburn/primitives.css`, `/table.mjs` and so on) still resolve, so nothing breaks while you migrate. The audit flags them. Module and file names in the sections below say where a feature lives in `src/`; import it from the root.

## Each app's design kit

An app on Manaburn keeps everything that makes it look like itself in `design/`. Outside that folder, code arranges and never paints.

```sh
npx manaburn init-design        # start design/; never overwrites a file
npx manaburn storyboard --serve # see every component and token, live
npx manaburn storyboard --check # the same page, tested in Chromium at four screens
npx manaburn-audit --strict     # hold the rest of the app to the kit; no browser
```

| File | What it holds |
| --- | --- |
| `design/brand.json` | `name`, `summary`, an optional `mark` image, the built-in `register` and `palette` (or null), `sound`, and `why`: a reason of five words or more for each component and each `--mb-*` role you change. |
| `design/tokens.css` | Your `--mb-*` roles and the styles of your components. Link it after `kit.css`. The [two marked raw colors](#the-kit-contract) live here. |
| `design/kit.mjs` | Your components, exported by name, and `storyboard`: `{ Component: { State: () => element } }`. Call `mountDesign()` once per page. |

Start from [the example app](guide/app/index.html). Put the register and palette from `brand.json` on `<html>` too; the audit compares them.

**React, TypeScript or npm imports.** Name the file `kit.tsx` (or `.jsx`, `.ts`). The storyboard builds it with the esbuild your app has installed. A state may draw into the host it is given: `Empty: host => createRoot(host).render(<Inbox />)`.

**The storyboard** is a folder of static files in `.manaburn/storyboard/`, ignored by Git. Serve it over HTTP, since browsers block modules opened from disk; `--serve` does that and rebuilds on reload. `--out` writes it elsewhere, and `--screenshots <folder>` saves 1440×900 and 390×844 in Light and Dark. `manaburn gallery` is the same command.

**The fence.** `--strict` reads CSS, HTML, JS, TS, JSX, Vue, Svelte, Astro and common templates. Outside `design/` it reports:

| Rule | Rejects | Use instead |
| --- | --- | --- |
| `design/raw-color` | hex, `rgb()`, `hsl()`, `oklch()` and named colors, in CSS, `style`, SVG attributes and script strings | a `--mb-*` role |
| `design/typography` | `font-family`, `@font-face`, sizes and tracking set by hand | `.mb-title`, `.mb-meta` and the other text classes |
| `design/spacing`, `design/motion` | margins, padding and gaps in px, rem or em; durations and curves | `--mb-gap-*`, `--mb-space-*`, `--mb-*-time`, `--mb-ease-*` |
| `design/raw-control` | a button or field with no Manaburn or `design/` class, one built with `createElement`, and a `div` acting as one | `.mb-pill`, `.mb-input`, a host such as `.mb-segment`, or a component |
| `design/component-style` | backgrounds, borders, corners, shadows and Tailwind color, corner or arbitrary-value classes | a Manaburn class or a component; `var(--mb-hairline)` is allowed |
| `design/token-override`, `design/skin`, `design/side-door` | `--mb-*` set elsewhere, a register that differs from `brand.json`, imports that go around `kit.mjs` | `design/` |

These hold everywhere, `design/` included, in the sources and in the rendered page:

| Rule | Rejects | Use instead |
| --- | --- | --- |
| `slop/pulsing-dot` | a small round mark that fades, grows or glows for ever | a shape and a word, as in `.mb-rail-track-state` |
| `type/tabular-figures` | a counter, timer or metric whose digits can change width; the `font` shorthand resets them | `font-variant-numeric: tabular-nums` or `var(--mb-mono)` |
| `copy/nav-ampersand` | “Runs & logs” in a `nav` or a list named for one | one destination, or “and” |
| `mobile/touch-target` | a primary button or `--mb-tap` set below 44px | `var(--mb-tap)`; smaller only inside `@media (pointer: fine)` |

Inside `design/`, `design/undocumented` names a component, style or role with no storyboard entry or reason, and `design/stale` a reason for something that left. There is no ignore comment.

Give `--strict` a page or URL to add the [rendered audit](#agent-and-ci-entry-points): `npx manaburn-audit --strict http://127.0.0.1:3000`. It reads text and never runs your code, so a color assembled from pieces at run time, or a class name passed in through a variable, can get past it. Tests and `.svg` artwork are left alone.

## Briefs, cockpits and films

Lead with [an action card](guide/cards/cockpit.md), fold the detail into `.mb-disclose`, show live work with `mountRailTrack()` and close with `.mb-receipt`. [Motion](guide/cards/motion.md) covers presses, `flip()`, sheets and the timeline that lets `render.mjs` move like the app. All of it is live in the storyboard.

## Build and verify a first-class register

Start from [Phase](guide/starter/index.html), its [module](guide/starter/phase.mjs) and
[stylesheet](guide/starter/phase.css). Serve the three files together, with the package
`src/` mounted as `/manaburn/`. Choose
`data-manaburn-register="cantrip-particles"` or `data-manaburn-register="teenage-engineering"`
(alias `hardware-instrument`) on the root or an `.mb` wrapper. Both follow the same theme
controller. See `tokens.json → registers` for palette, surface and motion overrides.

- **Cantrip:** `mountParticles(canvas, 'wave', { amplitude: .85, speed: 1 })` returns
  a controller. Call `.set({ shape: 'sphere' })` to retarget the same grains,
  `.set({ speed: 0 })` to pause and `.destroy()` to release. Amplitude is 0–1, speed
  0–3. These are expressive fields, not substitutes for the six data forms.
- **Hardware:** `instruments.css` provides a graphite `.mb-well`, `.mb-readout`
  output and tactile `.mb-key` button. Use `aria-pressed` for a latched key.
  `mountRuler(input, output, { divisions: 20, format: String })` enhances an
  `input[type=range]` inside `.mb-range`. Call `.sync()` after programmatic writes.
- **Views:** `mountViewTabs(bar, host, { onSelect })` in `navigation.mjs` connects
  direct child buttons via `aria-controls` to panels in a stable host. It uses
  `mountRouteShell`, not link interception or a travelling navbar decoration.
  Set `--mb-view-time` in milliseconds. Keep app routes as native links.
- **Split:** give a sized container two children: a workspace
  with an empty `button[data-stage-toggle]`, and a `[data-stage]` containing
  `button[data-stage-screen]`. Call `mountStageSplit(container, { share: .6, mobileShare: .5 })`
  from `stage.mjs`. Drag or arrow the separator; Home/End select 30/70%. Below
  701px the split stacks. Use `.collapse()`, `.expand()`, `.resize(fraction)`,
  `.fullscreen(true | false)` (viewport, Escape to exit) and `.destroy()`.
- **Icons:** `createIcon('paperclip', { size: 18 })` from `icons.mjs` sets
  `data-manaburn-icon`. Name the button. For a missing metaphor, install `lucide`
  and use its ESM API, e.g. `import { createIcons, Cable } from 'lucide'` then
  `createIcons({ icons: { Cable } })` on a page with `<i data-lucide="cable"></i>`.
  Preserve `data-lucide` on the resulting SVG. Don't use provenance attributes to
  bless hand-drawn icons.

### Agent and CI entry points

Use Node 24. Configure MCP stdio with command `manaburn-mcp` (or an absolute path to
`bin/manaburn-mcp`), no arguments. Protocol 2025-06-18: `manaburn_catalog({})`,
`manaburn_register({name})`, `manaburn_starter({register})` and
`manaburn_audit({target, strict})`. The first three require no browser. The starter returns
files, never writes to your workspace. Audit only trusted targets: it runs their JS
in a fresh Chromium context.

```sh
npm i -D playwright
npx playwright install chromium
npx manaburn-check
npx manaburn-audit ./public/index.html --screenshots proof
```

A target can be an HTTP(S) URL, an HTML file or a directory containing index.html.
File mode mounts its directory and package assets at `/manaburn/` in memory, with
external network requests blocked. Use a live URL for framework routing. The audit
lints loaded HTML, CSS and scripts, verifies that the whole kit arrived and is in force, and checks computed geometry and errors in both themes at 1440×900 and 390×844.
Stylesheets are read by content, so bundled, minified and renamed ones count. `kit.mjs` must
have run, not just been preloaded, with every module it imports byte for byte from the matching
package revision. A JS bundle keeps no such bytes, so there the audit asks the page whether
`mountKit()` is running. It cannot see edits inside a bundled module; run `manaburn-check` on the source.
Run the source checker separately for JSX and files not served by the app.
Exit 0 means clean, 1 findings, 2 a runner error. Inspect JSON for rule, phase,
viewport, selector or source location. From this checkout, `PROOF_DIR=/tmp/proof npm run test:foundation`
replays the planted faults, the kit contract, the MCP exchange and both starters.

## Use it

Install from GitHub with `npm install github:misty-step/manaburn`, or vendor `src/` intact. Once the [first public npm release](#npm-releases) is available, you can also use `npm install @misty-step/manaburn`. The CSS resolves its font files relative to itself. The playground stays out of your runtime. For the optional [CI checks](#check-source-files-and-rendered-pages-in-ci), install the package rather than copying the assets.

Serve the package assets under your own origin. To prevent a flash of the wrong theme, load the classic bootstrap **before** the stylesheet, without `async`, `defer` or `type="module"`:

```html
<html lang="en" class="mb">
<head>
  <meta charset="utf-8">
  <meta name="color-scheme" content="light dark">
  <script src="/assets/manaburn/kit-init.js"></script>
  <link rel="stylesheet" href="/assets/manaburn/kit.css">
  <link rel="stylesheet" href="/app.css">
</head>
```

```js
import { mountKit, mountSoundToggle } from '@misty-step/manaburn'
const { theme, palette, sound } = mountKit() // once per document
mountSoundToggle(soundButton, sound)         // silent until someone asks
```

CSS alone follows the OS. In your external module, use the `theme` that `mountKit()` returns to wire one appearance control to `theme.set('system' | 'light' | 'dark')`. Read `theme.preference` (the choice) or `theme.resolved` (the actual palette); `theme.subscribe(({ preference, resolved }) => …)` returns an unsubscribe function. Call `mountKit()` once per document and its `destroy()` on teardown. The explicit choice is stored per origin under `manaburn.theme`; System removes it.

- **Tokens:** `@misty-step/manaburn/tokens.json` and the matching `--mb-*` CSS properties, including per-role size and tracking (`--mb-display-scale`, `--mb-body-scale`, `--mb-meta-scale`, `--mb-body-tracking`, `--mb-meta-tracking`), `--mb-measure`, `--mb-pad`, `--mb-row`, `--mb-stroke` (which `--mb-hairline` uses) and `--mb-shadow`. The palettes use standard CSS `color-scheme` and `light-dark()`. Use `--mb-accent` for marks, rules, focus and display type, and `--mb-accent-text` for small accent text (4.5:1).
- **Vary your product’s look without forking:** override roles after `kit.css`, for the whole document or a wrapper. The [playground](#see-and-verify) exports exactly this block:

  ```css
  :root {
    --mb-accent: light-dark(#4A6A26, #9CBF6A);
    --mb-accent-secondary: light-dark(#4A6A26, #9CBF6A);
    --mb-accent-text: light-dark(#3F5E19, #9CBF6A);
    --mb-display: 'IBM Plex Sans', sans-serif;
    --mb-display-scale: 1.2;
    --mb-measure: 60ch;
    --mb-card-radius: 6px;
    --mb-pill-radius: 4px;
    --mb-press-scale: 0.93;
  }
  ```

- **Registers (`data-register`):** structure, spacing, motion, particles and the field are universal; unqualified `:root` provides clean, accessible neutral fallback roles (achromatic light/dark surfaces, IBM Plex Sans display, balanced corners) with **no** stylistic register forced by default. Products choose their own visual register by overriding `--mb-*` roles in their own stylesheet (or under `[data-register='your-name']`), or by explicitly opting into one of two classic registers on `<html>` or any `.mb` wrapper: `data-register="instrument"` (vivid high-contrast carbon and stone, cobalt, IBM Plex Sans 600 and sharp corners) or the explicit literary opt-in `data-register="editorial-ink"` (archival paper, slate, Instrument Serif and vermilion — reserved for genuinely literary surfaces). `tokens.json` (`registers.default: null`) lists every role per register and `design.mjs` exports `REGISTERS`. [Compare them live](https://manaburn.mistystep.io/library/#registers) or apply one to the whole library.

  ```html
  <!-- Neutral fallback (or override --mb-* in your own product stylesheet) -->
  <html lang="en" class="mb">

  <!-- Built-in high-contrast studio opt-in -->
  <html lang="en" class="mb" data-register="instrument">

  <!-- Explicit literary opt-in -->
  <html lang="en" class="mb" data-register="editorial-ink">
  ```

  Four more take `data-manaburn-register`: `cantrip-particles`, `teenage-engineering`, `systems-schematic` (pitch black or bright paper, square corners, for diagrams and system maps) and `quiet-stationery` (warm paper and soft obsidian, wider spacing).

- **Briefs without a stylesheet:** `guide/brief/` is a whole page made only of these parts. Read [the card](guide/cards/brief.md).
  - `.mb-gutters`, `.mb-measure-wide` and `.mb-text-display` set the page’s margins, its width and its one large headline.
  - `.mb-grid-marginalia` puts each `.mb-margin-note` beside its paragraph, or below it on a phone.
  - `.mb-scrolly` pins `.mb-scrolly-stage` while its steps scroll past.
  - `.mb-rule-list` separates rows with hairlines. `.mb-bar-row`, `.mb-bar-track` and `.mb-bar-fill` draw a named bar from `--mb-bar`, 0 to 100.
  - `.mb-tray` opens beside a choice. Toggle its `hidden` attribute.
- **Chart colors (`viz.mjs`):** in CSS and SVG, use `--mb-viz-*`. Marks clear 3:1, wires 2:1, and every color that may set words 4.5:1. Quiet a label with `--mb-viz-label-muted`, never with opacity. For a canvas:

  ```js
  import { isReducedMotion, onThemeChange, readVizTokens } from '@misty-step/manaburn'
  const draw = () => paint(readVizTokens(canvas), { still: isReducedMotion(canvas) })
  const stop = onThemeChange(draw, canvas) // call stop() when the drawing leaves
  draw()
  ```
- **Paired colors:** use `--mb-signal-bg` with `--mb-signal-fg`, and the same for `ok`, `warn` and `bad`. A wrapper that sets its own `--mb-accent` needs a `data-register` name for these and the chart colors to follow it.
- **Cascade:** plain `button`, `a`, `input` and `summary` styles sit in `@layer manaburn.base`, so any unlayered rule of yours wins. Their selectors are wrapped in `:where()`, so one class of yours wins even if a build drops the layers. If your own CSS uses layers, load `kit.css` first: later layers win. Registers, palettes and classed components are unlayered.

- **Your own palette (`palette.mjs`):** give four colors, get every role for Light and Dark. Contrast is solved, not hoped for: a color that already reads is left alone, one that doesn't moves in lightness and keeps its hue. [Mix one live](https://manaburn.mistystep.io/palettes/).

  ```js
  import { createPalette, createPaletteStore, paletteCSS } from '@misty-step/manaburn'
  const palette = createPalette({ paper: '#F6E7C8', ink: '#2B1A3D', accent: '#E0457B', second: '#1F7A6B' })
  paletteCSS(palette)                       // a stylesheet to ship
  createPaletteStore().set(palette.seeds)   // or live, remembered and shared between tabs
  ```

  `palette.moved` lists what changed and why, `auditPalette(palette)` returns each ratio, and `dark: { paper, ink, accent, second }` sets the night side by hand. `kit-init.js` restores a remembered palette on the first frame. The root carries `data-mb-dye` while a palette is on, so a canvas knows to repaint.
- **Living glyphs (`glyphs.mjs`):** `mountGlyph(canvas, { form, energy, sound, label })` draws one of twelve symbols in a few hundred grains of ink. `set({ form })` pours one into another, `set({ energy })` runs from rest to full voice, `poke(x, y)` rings it. Reduced motion shows a composed still. [Stroke them](https://manaburn.mistystep.io/glyphs/).
- **Particle activity** draws Ember, Current or Orbit with `mountActivity(canvas, { variant, state, size, palette })` from `@misty-step/manaburn`. [Interrupt a task and copy the example](https://manaburn.mistystep.io/motion/) or read the [API guide](guide/cards/particles.md#activity).
- **Particle forms (`particles.mjs`):** `mountParticles(canvas, form, data, { output })` draws real values and states in grains, one form for each question. [Choose one](https://manaburn.mistystep.io/particles/) or read `guide/cards/particles.md`. Without data nothing moves and the sentence says so. Colors, `--mb-grain-shape`, `--mb-grain-size`, `--mb-grain-density` and `--mb-grain-tempo` come from the product’s stylesheet.
- **The stage (`stage.mjs`):** `mountStage(canvas, { paint, resize })` is the one engine under glyphs, particle forms, prints, the ambient field and ink: a single clock, sleep at rest, off screen and in a hidden tab, theme and size changes, grains written straight to pixels, and fewer of them on a device that cannot keep up. `data-mb-motion="still"` on any element stops what is inside it. The WebGL field (`field.mjs`) keeps its own loop.
- **Primitives:** `mb-chrome`, `mb-segment`, `mb-tabs`, `mb-card`, `mb-card-divide`, `mb-lift`, `mb-pill`, `mb-pill-secondary`, `mb-pill-ghost`, `mb-pill-accent`, `mb-icon`, `mb-badge` (plus `mb-badge-ok`, `-warn`, `-bad` and `-new`, a single non-wrapping word for recent additions), `mb-notice`, `mb-empty`, `mb-pulse`, `mb-progress`, `mb-kbd`, `mb-skeleton`, `mb-input`, `mb-select` (with `mb-select-trigger` and `mb-listbox` from `mountSelect`), `mb-switch`, `mb-meta`, `mb-display`, `mb-title`, `mb-popover`, `mb-menu` and `mb-menu-item` (with `mountPopover`), `mb-options` and native `dialog.mb-dialog` (wire it with `showModal()` / `close()`). Pills and segments press with a scale (`--mb-press-scale`) and a tint, rely on plain action labels without decorative arrows, and scale cleanly from sharp (`0px`) through pill (`9999px`). See [the playground markup](kit/index.html) and [isolated consumer proofs](examples/folio.html) for accessible composition.
- **Design controls & consumer runtime (`design.mjs`):** `ACCENTS` (12 WCAG-verified editorial accent pairs), `IDENTITIES` (`folio` on `currents` and `instrument` on `caustics`), `SCHEMA`, `DEFAULTS`, `normalize`, `css`, `exportJSON`, `exportConsumerCode`, and `mountSurface({ design, theme, fieldBox, canvas, calmBox })` apply any tuned design via constructed stylesheets and drive both the WebGL2 living field and CSS-texture pointer lens/ripples without copying playground code.
- **Field (`field.mjs`):** `mountField(box, canvas, theme.resolved, () => calmElement)` keeps the calm element clear (by default every visible `[data-calm]`; several clear their union; hidden, inert and empty ones are skipped). It follows that element through resizes, scrolling and font loads on its own. Add `.mb-calm` from `primitives.css` to give copy a feathered paper surface over any texture, including the CSS `dots` and `hatch` fallbacks; `--mb-calm-feather` (the design's Quiet area) sets the feather, so pad the element at least that much. The field supports [three living fields](https://manaburn.mistystep.io/library/#motion-field?form=Currents). Choose `organic` for ink pools, `currents` for flowing lines or `caustics` for refracted light. The retired names still open: `orbits` and `bloom` become `caustics`, `cinders` becomes `currents`. Defaults apply less-is-more restraint (`dot: 0.7`, `speed: 0.6`, `count: 5`, `intensity: 0.8` with subtle resting energy that ramps up smoothly on pointer interaction, pokes, or dial adjustment). Palette and behavior are independent: `setTheme(resolved, [x, y]?)` and `setForm(behavior, [x, y]?)` sweep a dithered seam that can be interrupted mid-wave. `tune({ cell, dot, count, speed, balance, calm, lens, lensReach, ripple, rippleReach })` adjusts from `FIELD_DEFAULTS`. The renderer follows reduced motion on a static composed frame per behavior, pauses when hidden or frozen (`speed: 0`), and falls back cleanly without WebGL2.
- **Navigation (`navigation.mjs` & `navigation.css`):** `mountPillBar` for section tabs and filter bars, `mountCapsule`, `mountDrawer`, `mountRouteShell`, and `mountRail(rail, toggle, { storageKey })` for collapsible icon rails. Mark rows `.mb-rail-item` with an icon and a `.mb-rail-label`; CSS animates `--mb-rail-width` to `--mb-rail-collapsed` on `[data-collapsed="true"]`, collapsed labels stay readable by assistive tech and show beside the icon on hover or focus, and `.mb-rail-wide` / `.mb-rail-narrow` swap content such as a search field for a search button. While the width travels the rail carries `data-rail-moving`: it clips its own edge, labels stay on one line and fade in step, wide forms keep their open width instead of squeezing, and the wide/narrow swap waits for the ends of the motion. Give a wide form and its narrow stand-in the same height so nothing below them moves, and give the neighbouring pane a measure that does not depend on the rail so its text never rewraps mid-flight. The script only syncs `data-collapsed`, `aria-expanded`, `data-rail-moving` and the remembered choice, and names an icon-only toggle `Collapse <name>` / `Expand <name>` (pass `{ name }`, default `navigation`); `destroy()` releases it. **The toggle has one home:** make it the rail's last row (`.mb-rail-toggle` as a direct child), and put anything else that lives at the foot, such as a theme switch, in `.mb-rail-foot` above it. The foot stacks as a column open or closed, so the toggle sits on the same pixel in both states and never drops below the logo. **One active cue:** the current row's tile and its coloured icon. Do not add trailing dots or counts for the active row; collapsed rails hide `::after` markers and any trailing children, and the settled row is exactly the icon's `--mb-tap` square.
- **Table behaviors (`table.mjs` & `table.css`):** `mountTable(table, options)` enhances any semantic `<table class="mb-table">` with gliding sort (`aria-sort`, rotating chevron, interruptible spring-calibrated row FLIP transitions), bounded column resizing with a full-height live guide line (strict-CSP constructed stylesheets, min/max clamping, keyboard resizing on dividers, double-click reset), shift-range row selection (`Click`, `Shift+Click`, `Cmd/Ctrl+Click`, `Space`, `Shift+Arrow`, indeterminate select-all), a 240 Hz spring gliding focus ring without scroll jumps, and zero-jump row expansion (fixed column tracks so headers stay stationary while details open or close). Honors `prefers-reduced-motion: reduce` live and works in both Light and Dark themes and registers. [Try the workbench](https://manaburn.mistystep.io/table-behaviors/) or [library specimen](https://manaburn.mistystep.io/library/#table).

  ```js
  import { mountTable } from '@misty-step/manaburn'
  const ctrl = mountTable(document.querySelector('#runs-table'), { triStateSort: true })
  ```

- **Select (`select.mjs`, styles in `primitives.css`):** `mountSelect(select)` replaces the browser’s dropdown chrome on a labelled `<select class="mb-select">` with a Manaburn field and listbox, while the native select keeps the value, the form, the label and your `change` handler. Keys follow the select-only combobox: arrows, Home, End and Page keys move, Enter or Space chooses, Escape leaves the value unchanged and typing jumps to a matching label. The chosen option carries a check. Groups and disabled options carry over. Call `sync()` after setting `select.value` in script. [Try it](https://manaburn.mistystep.io/library/#select).

  ```js
  import { mountSelect } from '@misty-step/manaburn'
  const field = mountSelect(document.querySelector('#model'))
  ```

- **Forgiving popovers (`popover.mjs`, styles in `primitives.css`):** `mountPopover(trigger, panel, { placement, hover, group })` opens a panel from its trigger: it grows from `scale(0.95)` at the edge facing the trigger in 180 ms and reverses from where it is on a second press. With `hover: true`, a safe triangle from the pointer to the panel keeps a submenu open while the pointer travels diagonally across the rows beneath it. Siblings created with `createPopoverGroup()` share one open slot, so once a menu is open the next opens with no delay. Escape closes one layer and returns focus. Reduced motion opens and closes at once. Give menus `class="mb-menu" role="menu"` and rows `class="mb-menu-item" role="menuitem"`. [Try the menus](https://manaburn.mistystep.io/library/#menu?corridor=Shown).

  ```js
  import { createPopoverGroup, mountPopover } from '@misty-step/manaburn'
  const menus = createPopoverGroup()
  mountPopover(fileButton, fileMenu, { group: menus })
  mountPopover(exportRow, exportMenu, { placement: 'right-start', hover: true })
  ```

- **Ambient field (`ambient.mjs`, styles in `primitives.css`):** `mountAmbient(canvas, { pitch, glow, reach, twinkle })` runs a quiet phosphor dot field on `<canvas class="mb-ambient" aria-hidden="true">` placed first inside a positioned container. Dots catch a little light now and then, lean away from the pointer and ripple where it presses; the canvas never takes a click. Reduced motion paints one still frame; off screen or in a hidden tab it rests. Ink and glow follow the theme (`--mb-ambient-ink`, `--mb-ambient-glow`, default `--mb-ink` and `--mb-accent`). `createDotField`, `stepDotField` and `drawDotField` are exported for custom loops and tests. Returns `{ poke(x, y), set(options), destroy() }`.
- **Tactile feedback (`tactile.mjs`, styles in `primitives.css`):** `pop(node)` for a win, `shake(node)` for a miss, `stagger(nodes)` to deal a group in one by one and `spark(node)` for a burst of phosphor sparks. Each interrupts the previous animation on the same element. Add `.mb-squish` to any button for a fast press squash with a springy release. Reduced motion skips pop, shake, sparks and squash and fades arrivals together, so always say the result in words too.
- **Flipbook (`flipbook.mjs` & `flipbook.css`):** `mountFlipbook(root, { spreads: [{ label, icon, render }], source })` gives any sequence of full-bleed spreads chapter pills, Previous and Next, arrow keys, horizontal swipes and an optional drawer that shows `source` as plain text. Brand plates (`.mb-spread-pair`, `.mb-plate-paper`, `.mb-plate-slate`, `.mb-plate-mark`, `.mb-plate-swatches` with `createSwatch`, `.mb-plate-type`, `.mb-plate-texture`, `.mb-plate-voice`) lay out marks, palettes, type, textures and voice. Parse your own JSON or Markdown and pass finished nodes and text.
  For a reader that already draws its own pages, import `mountPageTurns` from `flipbook.mjs`. Call `mountPageTurns(root, { swipeArea: image, onTurn: step => turn(step) })` and call the returned controller’s `destroy()` on unmount. Set `touch-action: pan-y pinch-zoom` on the swipe area. Arrow keys within the reader and one-finger horizontal swipes produce a step of −1 or +1. Keep visible buttons and choose how your reader handles its first and last page.
- **Interruptible motion (`motion.mjs` & `springs.mjs`):** `spring(k, c, initial)`, `stepSpring`, `snapSpring`, `runSprings` plus `mountSegment` (240 Hz asymmetric spring selection follower for 2, 3 or N segments such as Day / Week / Month; choices size to their own labels and icons, wrap before they clip, and the inverse pill copies each icon), `mountTabs`, `createSwapper` (interruptible WAAPI transitions with calm reduced-motion fades) and `createFlowMachine` (generation-guarded waiting, cancel, error recovery, empty and returning lifecycles).
- **Icons & brand kit (`icons.mjs` & `brand.mjs`):** canonical `mark.svg` and `mark-dark.svg` are preserved byte-for-byte; `createProductMark`, `createFieldGlyph` (5×5 halftone field-echo stamp) and `createCadenceMark` (3-bar waiting pulse) extend the same visual grammar while `createIcon` provides [64 original icons](https://manaburn.mistystep.io/library/#icons) with SVG export. `manaburn.svg` identifies this library. [`PRODUCT_MARKS`](https://manaburn.mistystep.io/library/#marks) holds marks for invented products from different trades: a night train, a ferry, a bakery, a seed library, a clinic and a radio station, plus the Folio and Instrument demonstrations.

## Canvas Viz

[Try the stage and chat card](https://manaburn.mistystep.io/canvas-viz/). The [nerve study](kit/canvas-viz/nerve.mjs) supplies the art. The package supplies a canvas, input and a shared clock. Load `primitives.css` and give the host a definite block size with CSS, for example `.signal { height: clamp(12rem, 42vh, 32rem) }`. Use a separate host for each message.

Pass trusted local drawing functions. Treat message content as data. The example uses an existing local Three.js installation and an application-owned scene and perspective camera. Omit `webgl2` for a 2D-only card.

```js
import { mountCanvasViz } from '@misty-step/manaburn'
import { WebGLRenderer } from 'three'

function showSignal(host, scene, camera) {
  return mountCanvasViz(host, {
    label: 'Signal position across the recording',
    data: { position: 0.4 },
    webgl2(context, canvas) {
      const renderer = new WebGLRenderer({ canvas, context })
      return {
        resize({ pixelWidth, pixelHeight }) {
          renderer.setSize(pixelWidth, pixelHeight, false)
          camera.aspect = pixelWidth / pixelHeight
          camera.updateProjectionMatrix()
        },
        draw({ data, pointer }) {
          scene.position.x = 2 * (pointer?.x ?? data.position) - 1
          renderer.render(scene, camera)
        },
        destroy() { renderer.dispose() },
      }
    },
    fallback(ctx) {
      return {
        draw({ pixelWidth, pixelHeight, css, pointer, data }) {
          ctx.clearRect(0, 0, pixelWidth, pixelHeight)
          ctx.fillStyle = css.color
          ctx.fillRect((pointer?.x ?? data.position) * (pixelWidth - 4), 0, 4, pixelHeight)
        },
      }
    },
    fps: 0,
  })
}
```

- Call `viz.set({ position: 0.7 })` from your keyboard controls or data feed. This replaces data. Update the adjacent textual reading too. Use `viz.refresh()` for external scene changes.
- Each factory runs on first visibility. On WebGL2 failure or loss, Manaburn replaces the canvas and keeps the same data and clock. Attach persistent event listeners to the host. Read `viz.canvas`, `viz.backend` and `viz.frames` for diagnostics. Renderer exceptions go to `onError(error)` or the console.
- The resize and draw callbacks receive CSS `width` and `height`, `dpr` capped at 2, physical `pixelWidth` and `pixelHeight`, `css`, `data`, and `pointer` (null or normalized x and y from top left, plus down). Set a raw WebGL viewport on resize. Three.js uses the physical dimensions once, with its default pixel ratio.
- The clock supplies elapsed `time` and bounded `dt` in seconds. Default cadence is 30 fps. Use 0 for drawing only on change. Under reduced motion or `viz.pause()`, draw a complete still when `still` is true. Resume with `viz.pause(false)`. Hidden and offscreen cards sleep automatically.
- Removing a mounted message releases its renderer automatically. For immediate cleanup, call `viz.destroy()`. Release app-owned geometry, materials and textures when no longer shared. Keep animation on the supplied clock.

## Repository contract

Each numbered promise in `intent/*.md` has the ID `filename/number` without the extension. Keep IDs stable when editing. The [design contract](intent/design/DESIGN.md) can change independently. [Shared packs](automations/packs.toml) select the studio foundations catalog and craft. The scheduler needs a catalog containing `packs/foundations/automations/*.toml`. Each other top-level TOML file describes one project action and its limits and evidence.

[Scheduled walks](automations/simulacra/) give the visitor a title and a task. Keep expected outcomes under `## Observer` and map IDs in `verifies`. Run `node --test test/intent.test.mjs` to catch dangling and uncovered IDs. A mapped promise still needs a recorded result on the current release.

### Enable scheduled walks in Hands

On an isolated machine with Overmind’s `hands` executable on the path, rehearse the committed Manaburn and trusted Supercortex checkouts.

```sh
npm run --silent prepare:walks -- /path/to/supercortex
```

Hands reads both Git heads, syncs twice into temporary state and simulates two weeks of clock ticks without dispatching workers. Success prints one JSON entry for the controller’s `projects` list. The entry uses local paths. The scheduler owner must use the corresponding trusted host paths for the same revisions.

Activate only once Hands owns scheduling for Manaburn and the host has the shared catalog. Add or replace the single `manaburn` entry. This sync includes shared and project orders as well as walks. Check that `sync-manaburn` is healthy, each `walk-*` order appears once and the next due visitor is queued once. Keep the two-folder layout and avoid parallel cron jobs.

## Check source files and rendered pages in CI

After installing Manaburn, add a script to your app’s `package.json` and run `npm run lint` in CI. The command works with or without Oxlint; it needs only Node, not a plugin or a test runner.

```json
{ "scripts": { "lint": "oxlint && manaburn-check" } }
```

Run `npx manaburn-check` on its own, or name files and directories, e.g. `npx manaburn-check src tests`. With no arguments it walks the working directory. It skips symlinks, dependencies, Git metadata and common build outputs (including `dist`, `build`, `.next` and `coverage`). Clean runs are silent (exit 0). Findings go to stderr (exit 1); a missing or unreadable path fails the check (exit 2).

```text
cart.test.ts:8:3 focused-test: Remove test focus so the full suite runs.
app.css:5:10 raw-color: Replace #abc with a color token.
```

- **Focused tests:** Remove `.only` from calls like `test.only()`, `test.only.each()`, `it.only()`, `describe.only()` and `test.describe.only()`, or change `fit()` / `fdescribe()` to `it()` / `describe()`. Checks JS and TS (including JSX, TSX, CJS and ESM) named `*.test.*` or `*.spec.*` or under `test/`, `tests/` or `__tests__/`. This is a spelling check, not name resolution: it recognizes test chains rooted at `test`, `it`, `describe`, `suite`, `context`, `specify`, `bench` or `t`, not arbitrary aliases, unrelated methods like `Children.only()`, or intentional `.skip()` calls.
- <a id="the-kit-contract"></a>**The kit contract:**
  - `foundation/fragment-import`: a stylesheet, script or module loads one part of Manaburn, in CSS, HTML, JS, TS or JSX.
  - `foundation/partial-kit`: a vendored copy, or the CSS and JS that reached a page, lacks part of the kit.
  - `foundation/vendored-drift`: a vendored file, or a module that `kit.mjs` imports, differs from the package. Run the checker from the revision you vendored. Contents decide, so your own `styles/kit.css` is yours.
  - `raw-color-budget`: an app marks more than two raw hex values, counted across all its files. Two is one color in Light and Dark, or a brand and an accent.
- **Raw colors:** Use a token such as `var(--mb-ink)` instead of hex (three, four, six or eight digits) in CSS declaration values, including gradients, fallbacks, custom properties and `style` attributes. Every stylesheet counts, `tokens.css` too. Selectors, comments, strings, URLs, SVG files and JSON aren’t checked. The two exceptions work only on `--mb-brand` and `--mb-accent`, with the comment on the **same line** as the color:

```css
:root { --mb-accent: light-dark(#0765cb, #7bb8ff); } /* manaburn-allow-hex */
```

A bundler strips that comment. In a stylesheet that carries the kit, the audit skips Manaburn’s own colors and counts yours on those two roles without it.

The same file scan checks these UI patterns without starting a browser.

| Rule | What the scanner checks |
| --- | --- |
| `layout/cls-layout-shift` | Hover, active, selected and current CSS rules that set a font weight or a border width of at least 2px. Reserve the space in the resting state. |
| `slop/colored-left-border` | Visible `border-left` and `border-inline-start` shorthands at least 2.5px wide. Use a hairline around the surface. |
| `viz/chart-curve-overshoot` | Open SVG lines with at least two forward-moving cubic or quadratic segments. A curve that goes more than 1.5 units beyond its endpoints can suggest a false peak. Closed paths need `data-chart-curve` to opt in. |
| `ux/vague-or-fluff-copy` | Literal labels on buttons, links, summaries and submit or button inputs in HTML, JSX and TSX, including words wrapped in a `span` or beside an icon. Replace “Submit” with “Send request”, and “Yes” or “No” with the action each one takes. |
| `ux/internal-id-leak` | IDs such as `run_a9e51563`, `cast_…`, `need_…` and `eval_…` in page text, `aria-label`, `alt` or `placeholder`. Name the thing, or put the ID in `<details>`, `<code>` or an element marked `data-trace`. Plain words such as `run_tests` pass. |
| `mobile/row-target` | Rows people press that set a height under 44px. Use `min-block-size: var(--mb-tap)`. Rules inside `@media (pointer: fine)` may be shorter. |
| `layout/row-padding` | Rows people press that leave under 12px beside their words, and `--mb-row-pad-x` set below 12px. Zero passes here, because the cells may hold the space. |
| `type/zoom-unsafe-clamp` | A `font-size` or `font` whose `clamp()` grows with the window (`vw`, `cqi`) and has no `rem` in its floor or middle value. Use `clamp(1.5rem, 1rem + 2vw, 3rem)`. |

For editor integrations in Node, import `{ check }` from `@misty-step/manaburn/lint`. Pass a file path and its source text to get an array of `{ file, line, column, rule, message }` with one-based locations. The scanner skips dynamic labels and never executes source files.

### Check a running app

To measure actual layout, point the installed command at a page on a Boat box with Chrome and Node 22.4+.

```sh
npx manaburn-check --url http://127.0.0.1:3000/settings
```

This separate run checks just that URL at 1440×900 and 390×844 in Light and Dark. It reads rendered labels and styles, checks for false peaks, detects unreserved media, and measures layout shifts during load. It also checks sidebar icon and label columns (2.5px tolerance) and compares prices and actions across a row of cards (5px tolerance). The command prints the viewport, selector, severity and rule to stderr. Warnings are advisory. Errors exit 1 and page or launch failures exit 2. Only the computer owner may add `--on-this-computer` for one run outside Boat.

## Design laws and composable controls

[Compare the four product examples and try the controls](https://manaburn.mistystep.io/laws/). All mounts below are named exports of `@misty-step/manaburn`; see [markup](kit/laws/index.html) and [wiring](kit/laws/book.mjs).

- Use `.mb-stack` (vertical) or `.mb-cluster` (inline) with `data-gap` set to fact, label, siblings, groups, sections or regions (2, 4, 8, 16, 24 or 40 px). Cards include 16 px padding; remove duplicate wrapper padding when upgrading. Use `.mb-figures`, `.mb-optical` for a forward-pointing triangle, and `.mb-quiet[data-calm]` for a solid, padded reading area above a field.
- Pass a labeled native select to `mountSelect`, or a multiple select to `mountMultiSelect`. Type to locate, use Space or Enter to toggle multiple choices, then Escape to leave. Values remain on the native field and submit as repeated entries. The optional onChange callback receives the selected values and toggled index.
- `mountSegmentedTabs(container)` wires a labeled `.mb-segment` of buttons with aria-controls pointing at separate panel IDs. Use arrow keys, Home and End. Place a rail and its reading column in `.mb-rail-layout`; set --mb-rail-width there. Use the existing mountRail and mountDrawer mounts.
- `mountDialog(trigger, dialog)` uses a named native dialog.mb-modal with header, scrolling .mb-modal-body and footer. Place data-mb-close on dismiss buttons. Override --mb-modal-height and --mb-modal-width to fit the task. `mountToast(emptyContainer).show(message)` announces without taking focus; the timeout pauses on focus and hover. Pair with a visible .mb-badge for lasting feedback. Call destroy() on unmount.
- Deploy from a clean checkout via `npm run deploy` to bind the reviewed revision to `/api/health`. The response keeps the Git revision in `commit_sha` and `version`. Match `package_version` to the heading in [release notes](CHANGELOG.md). Plain static assets still serve all documentation routes.
- Before retrying a deploy, compare [live health](https://manaburn.mistystep.io/api/health) with the merged revision. A squash merge gives the release a different SHA from the branch. On Boat, run `ONLY=site,catalog,loading npm run check:browser -- https://manaburn.mistystep.io` to exercise the live menu, catalog and cold page loads.

## Craft: palettes, tactile ink, sound and checks

[Play with all of it](https://manaburn.mistystep.io/craft/).

- **Palettes.** Load `palettes.css` after `manaburn.css` and `primitives.css`, then set `data-mb-palette` to `slate`, `volt`, `claret`, `moss`, `signal` or `cobalt` on `<html>` or any `.mb` wrapper. Values are in `tokens.json` under `palettes`. Use `--mb-line-strong` for edges a person must find, like an input; `--mb-line` is for quiet rules.
- **Ink.** `mountInk(canvas, { paint, quiet, waiting })` from `ink.mjs` gathers springy dots into anything you draw. Call `touch(x, y)` for a ripple and `set({ stiffness: 400 })` to retune it live. `MOTION_PARAMETERS` lists the nine values with their ranges; `SALT_MURMUR` holds the defaults. `mountPress(button, () => ink.motion)` gives a button the same spring.
- **Sound.** `createSound({ kind })` from `sound.mjs` starts on for a `game` and silent for an `app`. `mountSoundToggle(button, sound)` is the whole setting: one speaker icon. Play `tap`, `settle`, `confirm`, `chime` or `error`. A saved choice always wins; reduced motion starts silent. Pass a different `key` for each product that shares an origin.
- **Room.** Add `.mb-lit` to a link or button that lights up, plus `.mb-lit-row` when it spans a list. The highlight reaches `--mb-room` (8 px) past the words on both sides, or `--mb-row-pad-x` (12 px) for a row, and the words stay in line. For your own component, set `padding-inline: var(--mb-room)` and `margin-inline: calc(-1 * var(--mb-room))` together. In your browser tests, `checkCraft(window, { only: ['room'] })` fails on any highlight that sits too close; open menus and dialogs first, because it only sees what is on screen.
- **Checks.** Run `await checkCraft()` from `craft.mjs` on your own page during development, or pass a same-origin frame’s window. Click the page once first so the browser allows sound. Mark the main action `data-craft-primary` and make its `pointerdown` play a sound. Rules inside stylesheets from another origin can’t be read. The checks catch flat, silent or broken controls; they don’t replace a person looking.

## Interactive specimens

[Explore the seven live examples](https://manaburn.mistystep.io/specimens/). They use the same three files as above. No framework, image service or playground imports are needed.

- **Surface & palette.** Give a `.mb-plate` wrapper `data-mb-pair="alpine"`, `"grove"` or `"orchid"`. The paired inks are `--mb-field` (background), `--mb-figure` (reading ink) and `--mb-spot` (marks, not type). A direct canvas child fills the plate behind the text. Leave the text area quiet. The specimen’s mountain artwork belongs to the gallery, not the package.
- **Fluid table.** With `table.css` and `table.mjs`, add `cellFocus: true` to `mountTable` for four-way navigation. Click a cell, Shift-click another row or use Shift+↑/↓. Space toggles a row, Enter opens its details. Append `createSparkline(samples, { label })` from the same module to a cell. It accepts finite numbers and defaults to their exact values for screen readers. Omit the option for the original row focus and arrow behavior.
- **Image framing.** Put an existing `img` in a sized `.mb-image-frame` from `instruments.css`. Call `mountImageFrame(img, {region})` from `instruments.mjs` with `{x, y, width, height}` measured as fractions of the source image. The default `fit: 'cover'` fills the frame at the original proportions and centers the region when space allows. For a signature, line of type or other detail that must stay visible, use `fit: 'region'`. This keeps the whole rectangle inside its padding and lets the host background show at the edges when necessary. Use `padding` to vary the breathing room on each side (default 0.1) and `maxZoom` to limit enlargement from the initial cover size (default 8). Call `update(region)` to move across one image and `destroy()` before removing it. The caller supplies alt text. The kit handles resizing, image loading and reduced motion.
- **Overview.** Position an empty host over the full size of a miniature map, page or drawing. Use `mountViewport(host, { label, view, onMove })` from `instruments.mjs`. Give `view` as `{ x, y, width, height }` in fractions of the whole drawing, measured from its top left. Pass the actual rectangle to `update(view)` whenever the view changes. Coordinates may extend outside the drawing. The callback receives a new center `{ x, y }` between zero and one, plus `drag`, `release`, `step` or `center`. Arrow keys pan by half a viewport. Home, Enter or Space recenter. Call `destroy()` at unmount.
- **Histogram.** `mountHistogram(host, { bins, label, initial, onSelect, onPreview })` in `instruments.mjs` lets a reader move through a distribution with a pointer, touch or native range keys. Use one `{ count, label }` per interval, including gaps. Include the interval and count in each accessible label. Zero bins keep their space and are skipped. Selection and optional hover preview use the original bin index. Preview clears with `undefined`. Call `update(index)` to follow a scroll position without firing selection events, then `destroy()` on unmount.
- **Stacked area.** `mountStackedArea(host, { bins, label, initial, onSelect, onPreview })` in `instruments.mjs` plots equally spaced intervals. Give each bin a spoken `label` with its time and values, plus a `values` array of nonnegative measurements in the same series order. Zero remains selectable. Drag or tap to seek, use the arrow keys for fine changes or Home and End for the bounds. The returned handle exposes the total `peak`, silent `update(index)`, optional `highlight(seriesIndex)` and `destroy()`. Call `highlight()` to clear emphasis. Provide a visible key in the same order and set `--mb-series-0`, `--mb-series-1` and subsequent colors on the host. Use `--mb-area-height` to size the plot. `stackAreas(bins)` returns the geometry and peak without using the DOM.
- **Contact sheet.** Pass image width-to-height ratios to `contactSheet(aspects, { width, target, gap, minWidth })` from `instruments.mjs`. Supply the container’s inner width in pixels. By default rows aim for 200px height with 12px gaps and 96px minimum tile widths. For each `{start, end, height}`, lay out `aspects.slice(start, end)` in order with the given gap and tile widths of `aspect * height`. A short last row stays near the target height. Recalculate on container resize. Without a DOM, you can also reserve space before loading any images.
- **Filmstrip.** For a sequence of thumbnails, add `.mb-filmstrip` from `instruments.css` to a labelled group of enabled `button type="button"` elements, one per frame. Supply an accessible name for each button. Import `mountFilmstrip` from `instruments.mjs` and call `const strip = mountFilmstrip(group, { initial: 0, onSelect: index => player.seek(index) })`. Use `strip.update(index)` during playback. Only a user selection emits `onSelect`. Arrow keys follow the reading direction. Home and End reach either edge. Jumps of a full strip width or more are instant. The strip scrolls within its own bounds and keeps one Tab stop. Call `strip.destroy()` before removing or replacing the buttons.
- **Playback.** Use `mountPlayback` for a map, chart or any changing view. Each observation needs a `time` label. The player starts paused, reports the initial frame and stops at the end. Dragging, using the arrow keys, switching tabs or changing the motion preference pauses it. Call `play()`, `pause()`, `seek(index)` or `destroy()` on the returned controller.
- **Workflow and system graph.** Use a dedicated empty element for each mount. Supply an acyclic fork/join diagram of unique IDs, short labels and `code` (deterministic), `model` (AI) or `owner` (human) kinds. Each edge points from predecessor to successor. The layout turns vertical in narrow containers. Select a node to inspect it. Use `inspect(id)` on a workflow or `seek(frameIndex)` and `pause()` on a graph. A graph replays observations, never executes actions.
- **Scrubber.** Event times, limits and window endpoints are integer ticks. The two endpoints are inclusive. Drag the middle to move the window, or focus an endpoint and use the native range keys. Map ticks to dates or units with `format`. The callback receives the initial slice and every new slice.
- **Print.** Use `mountPrint` from `print.mjs` on a sized canvas with your own tone function. Use `fm` for stipple, `am` for variable dot size or `bayer` for dither. Set `paused: true` for stills. Both stills and moving plates follow OS and root theme changes. Call `refresh()` after local ink changes. [Tone and pitch](guide/cards/print.md).
- **Signature footer.** Use the markup below on a full-width plane, after the content. Link text stays stationary. Supply your own destinations and always spell out **Terms of Service**.

```js
import { mountWorkflow, mountPlayback, mountSystemGraph, mountScrubber } from '@misty-step/manaburn'

const nodes = [
  { id: 1, kind: 'code', label: 'Measure', detail: 'Three sensors reported.' },
  { id: 2, kind: 'model', label: 'Summarize', detail: 'A draft is ready.' },
  { id: 3, kind: 'owner', label: 'Review', detail: 'The ranger approved.' }
]
const flow = mountWorkflow(flowBox, { nodes, edges: [[1,2], [1,3]], onInspect: showNode })
const player = mountPlayback(chartControls, {
  frames: [{ time: 'March', value: 14 }, { time: 'April', value: 27 }],
  label: 'Month', interval: 900, initial: 0, steps: true,
  onFrame: frame => drawChart(frame.value)
})

const graph = mountSystemGraph(replayBox, {
  nodes, edges: [[1,2], [2,3]],
  frames: [{id:1,time:'14:00'}, {id:2,time:'14:01'}, {id:3,time:'14:02'}]
})
const windowPicker = mountScrubber(filterBox, {
  events: readings, min: 0, max: 23, start: 8, end: 12,
  format: hour => hour + ':00', onChange: (subset, {start,end}) => showReadings(subset)
})
// On removal, call destroy() on each mounted controller.
```

Set `steps: true` to let a reader go back or forward one observation at a time. For specific accessible names, use `steps: {previous: 'Previous reading', next: 'Next reading'}`. Either control pauses playback. At an endpoint the button stays focused and reports its disabled state. For short or repeated time labels, set a frame’s `description` to the full value the slider should announce.

For a continuous time scale with gaps, provide a frame for each tick and set `stop: false` on intermediate frames without a reading. Play and the step buttons skip them. The slider, arrow keys and `seek(index)` still reach every tick. Keep the first and last observations as stops.

```html
<footer class="mb-signature" data-mb-pair="grove">
  <strong>Field notes</strong>
  <nav aria-label="Site">
    <a href="/privacy">Privacy</a>
    <a href="/terms">Terms of Service</a>
  </nav>
</footer>
```

## Component and motion library

Open [Components](https://manaburn.mistystep.io/components/). On a phone, use **Browse library**. Try [buttons](https://manaburn.mistystep.io/library/#buttons?result=Error), [accordions](https://manaburn.mistystep.io/library/#accordions), or the [selection spring](https://manaburn.mistystep.io/library/#motion-capsule?feel=Loose). Replay restarts an example with the selected variations. Reset restores its defaults.

Compare [seven Manaburn marks](https://manaburn.mistystep.io/library/#identity?mark=Pass) at display, header and favicon sizes. **Paired** gives each mark its own lettering. Fix the lettering to isolate the silhouette. **Try on the cover** keeps the live field and theme control. The arrows change the mark and update the URL. The studies leave the default identity and the package SVG intact.

In the [Identity kit](https://manaburn.mistystep.io/library/#identity-kit), enter your name and choose a local PNG, WebP or JPEG mark. Compare display and header sizes, then choose a typeface, ink and print. Copy link shares those choices only. Download brief includes your name and a set of instructions to use with a designer or agent in the product repository. Files stay in the tab. Reload to clear them.

Try [a slower accordion reveal](https://manaburn.mistystep.io/library/#accordions?settle=660&start=Closed). Compare Reading order, Dither and Plain. **Ink settling time** runs from 160 to 900 ms independently of the panel height. Use `--mb-reveal-time` in a product stylesheet to change the 420 ms default.

On the [range slider](https://manaburn.mistystep.io/library/#range), drag or press an arrow key to fill the slanted ticks beneath a round thumb. The ticks show progress independently of the native step. Use `data-track="plain"` on the wrapper for a continuous line. To reuse it, wrap a labelled native range input in `<span class="mb-range">`, then import `mountRange` from `@misty-step/manaburn`. Keep the input’s own value, events and focus. Call `const range = mountRange(input)` once, `range.sync()` after programmatic value changes, and `range.destroy()` to remove the enhancement. Match `--mb-range-paper` to the surrounding surface. Forced colors use the native slider.

The [panel transition](https://manaburn.mistystep.io/library/#motion-swap?pace=Slow) never paints two panels at once, so translucent text never stacks over the field. Use `const panels = createSwapper(container)`, decode the next image, then call `panels.reveal(next, { direction: 1, duration: 320 })`. The outgoing panel leaves the container first and the incoming one settles in with opacity and a 12 px shift. Direction −1 enters from the left and 0 rises. Another call interrupts the settle. Reduced motion switches immediately. The existing `play()` entrance remains available for a single panel.

Open [Living glyphs](https://manaburn.mistystep.io/library/#motion-glyph?form=Kelp) to change a glyph’s form and energy, with sound off until you ask for it. [Custom palette](https://manaburn.mistystep.io/library/#custom-palette) shows one card in the colors the page is wearing.

Use **Add to mix** to pin an example with its variations. Choose another and open **Mix** to try both together. [Try a rounded button and an accordion](https://manaburn.mistystep.io/library/#mix?buttons=shape%3DRounded&accordions=open%3DMultiple). Select either name to edit it. The tab remembers one variation per example. **Copy link** shares just the current example or mix and its settings.

**Save print** uses one `.mb-action-labels` grid inside the button. Keep every possible label in a direct child span. Set `aria-hidden="true"` on all but the active one so the longest still reserves space. While a save is pending, guard against another submission and apply `aria-busy` and `aria-disabled` to the button.

**Keep**, **Refine**, **Drop** and the text field save one private note per example in this browser. Open **Notes** to revisit the recorded variations, copy all feedback or download Markdown. Notes remain local. The sandbox at `/#kit/components` still tunes a design across entire product pages.

For an accordion, load the tokens, primitives and optional feedback styles. Native `details` and `summary` handle keyboard input. Set a shared name unique to the group for one open answer at a time. Omit the name for independent panels. For a reveal that follows the line breaks, use `data-reveal="reading"` and a single inline `.mb-reading` span per answer. Text stays selectable. Use `data-reveal="dither"` to resolve the entire answer at once. Omit the attribute for a plain reveal. Reduced motion leaves the answer immediately readable.

```html
<div class="mb mb-feedback">
  <div class="mb-accordion" data-reveal="reading">
    <details name="edition" open><summary>Which paper?</summary><p><span class="mb-reading">We print on uncoated mulberry paper.</span></p></details>
    <details name="edition"><summary>How many prints?</summary><p><span class="mb-reading">We pull thirty impressions by hand.</span></p></details>
  </div>
</div>
```

## Print studies

Try [The cliff library](https://manaburn.mistystep.io/press/#woodblock-product) in Screen and Dither. Each print has a chosen focal point. Subject and Space set the fine and coarse spacing in exported pixels. Ink adjusts how strongly the dots print. Switch off adaptive spacing for a uniform comparison. Read a Midjourney prompt or compare a local result without uploading it. The studies themselves are specimens; **Save print** exports only your own image. [Switchyard](https://manaburn.mistystep.io/press/#halftone-product) has an eight-second loop with a scrubber and starts paused for reduced motion.

## Visual atlas

Compare [indigo](https://manaburn.mistystep.io/press/#woodblock-product?ink=indigo), vermilion and carbon against the original palette. **Compare your result** opens a local image. **Print your image** gives it the same ink controls and **Save print** exports a PNG. The link includes the study and single-ink mode. Your file stays on the device.

Open [the atlas](https://manaburn.mistystep.io/atlas/). Pick a subject, then move across the seven media with the arrow keys or thumbnails. Try [woodblock beside halftone](https://manaburn.mistystep.io/atlas/#woodblock/scene/halftone), bookmark a study, copy the comparison link or bring in a local image. Bookmarks stay in your browser. Local images stay on the device and are excluded from links.

[The field guide](https://manaburn.mistystep.io/atlas/guide.html) shows how to take a subject from a product, choose a print process and compose for a phone. Use **View prompt** for a still or click an ink to copy its hex value. In **Saved**, use **Download commission brief** to take the prompts and ink colors into a text editor offline. The plates and motion loops stay in the showcase. To build a loop, write your own `draw(ctx, phase)` in a 1200 × 675 drawing space, run one cycle over eight seconds and provide pause and a still frame at phase 0.25 for reduced motion. See [the player](kit/atlas/player.mjs) for visibility and cleanup.

The [studies](kit/atlas/studies.mjs) are reference specimens, not product artwork. The rider, the atlas and print plates and the Folio and Instrument scenes live on the documentation site. The npm package ships no illustrations or photography, and a test fails if one appears. Study a plate, then commission or generate your product’s own subject from its brief.

## See and verify

- `npm run preview` serves the production build on port 4173 with its strict CSP. The older `--lab` flag serves the same site. Saved `/library/` links work with their original fragments. Open [Page tuner](https://manaburn.mistystep.io/tune/) from Palettes to change field, type and spacing. Old `/#kit` and `/#kit/studio` links still open. Carry one design through Advisory, Spellbook search and its field guide, the Overmind inbox, a run with evidence, the ledger, settings and every component. Compare with the starting point, reset a setting, a group or everything, copy a link that reopens the view and design, and export CSS or JSON.
- Both local and deployed Chrome checks exercise the public build. Use `ONLY=site,loading npm run check:browser` for the cover journey and `ONLY=catalog CATALOG_SHOTS=/tmp/manaburn-review npm run check:browser` for full-page images of every catalog entry. The inventory in `test/library-inventory.json` records the examples, controls and choices shipped at `b8b3572d`. Compare it with the proposed build before changing the inventory. Any removal requires separate approval.
- `npm run build` regenerates `dist/`, the deployable static site (public pages at the root, the package under `/src/`, `_headers` with the CSP and JavaScript type for `.mjs`). `npm run deploy` from the repository root serves it at `manaburn.mistystep.io` on the `manaburn-site` Worker with the bespoke 404 (`wrangler.jsonc`). A test fails if `dist/` is stale.
- `npm test` runs the dependency-free Node test suite. For just the [lint checks](test/lint.test.mjs), run `node --test test/lint.test.mjs`. Run `node bin/manaburn-check` from the repository root to scan Manaburn itself.
- To try the CLI in another app before upgrading, run `npm pack` here, then `npm install --no-save /path/to/the.tgz` in a scratch app and run `npx manaburn-check`. The [package manifest](package.json) maps the [command](bin/manaburn-check) and [text API](src/lint.mjs); neither loads the playground.
- `ONLY=loading npm run check:browser` opens Components and Motion from the cover with the cache disabled, 105 ms latency and 390 KB/s downloads. It measures layout shifts at 390 and 1440 px after the click and waits for the fonts.
- `npm run check:browser [-- <url>]` drives Chrome (`HEADED=1` for a visible window) against the preview or a deployed URL. It starts only on a Boat box. From any other computer, `boat run --push . -- npm run check:browser` runs it on a new box and deletes the box afterwards. To allow it on your own computer for one run, use `npm run check:browser -- --on-this-computer`. It checks that every setting changes the rendered page, springs and lens follow the tuning, compare and reload keep state, links reopen in a fresh profile (v2 and first-preview), 1280 and 390 px have no overflow and keep 44 px targets in Light and Dark, text contrast holds at every accent preset, and there are no console or CSP errors.
- `npm run check:unslop [-- <url>]` runs Misty Step’s calibrated 20-rule Chrome UI Unslop Linter ([scripts/check-unslop.mjs](scripts/check-unslop.mjs) & [scripts/unslop-probe.mjs](scripts/unslop-probe.mjs)) across 1440×900 and 390×844 in Light and Dark. It verifies that default neutral `:root` pages keep 0 newspaper-broadsheet triggers, 0 CTA baseline drift, 0 horizontal overflow/clipped text, and 0 WCAG AA contrast violations, while explicit `editorial-ink` opt-in still renders intentionally and nested `.mb-neutral` specimens stay neutral. Like `check:browser`, it runs on a Boat box (or `--on-this-computer` for one local run).
- [The design contract](intent/design/DESIGN.md) records the approved look, the source revision and extraction boundaries. [The checksum manifest](test/source-sha256.txt) pins the original mark and font bytes. Font license notices ship under `src/fonts/`.

### Product footers

For an illustrated ending, start with a wide, original image generated for the product. The studio default is Nano Banana 3 or its current successor. Keep the subject legible in a phone crop. Apply a dither treatment using the product palette, proof the still in light and dark, then layer motion or interaction over it if useful. Keep navigation live in HTML and respect reduced motion. Export the finished print locally so the page needs no image service at runtime.

Place `.mb-footer` inside the product’s `.mb` wrapper, after the main content or at the end of an article. Give the navigation a distinct label and keep the next useful product action first. The Spellbook field guide at `/#kit/guide` uses this markup.

```html
<footer class="mb-footer">
  <span class="mb-meta">Filed under Method</span>
  <nav aria-label="More from Spellbook"><a href="#kit/spellbook">Search all skills</a></nav>
  <span class="mb-credit">By <a href="https://mistystep.io" target="_blank" rel="noopener noreferrer">Misty Step</a></span>
</footer>
```

Replace the example route with your product’s destination. Metadata and credit are optional. Keep the credit last, in muted text with a single studio link. The footer wraps to its own available width, keeps link targets at least 44 pixels tall and inherits theme, focus and sizing tokens. It needs no JavaScript.

#### The Misty Step footer

Every Misty Step product can close on the studio’s classic footer: the mark and copyright linking to [mistystep.io](https://mistystep.io), an optional “Printed with Manaburn” line and the site links, on a rule over a quiet halftone. It never appears above the fold. Put the page in `.mb-page`, a full-viewport `min-height: 100dvh` flex column, and wrap everything above the footer in `.mb-page-main`, which fills at least one viewport (`--mb-page-fold`). On a short page the reader scrolls to reach the footer at 1440 × 900, 1280 × 800 and 390 × 844 alike. Inline the mark so it follows the theme without an image request.

```html
<body class="mb-page">
  <div class="mb-page-main">…header and content…</div>
  <footer class="mb-studio-footer">
    <div class="mb-studio-row">
      <div class="mb-studio-imprint">
        <a class="mb-studio-credit" href="https://mistystep.io"><svg viewBox="0 0 32 32" aria-hidden="true"><polygon points="3.5,26 9.5,6 14.3,6 8.3,26"/><polygon points="11.3,26 17.3,6 22.1,6 16.1,26"/><polygon points="19.1,26 25.1,6 29.5,6 23.5,26"/></svg>© 2026 Misty Step</a>
        <a class="mb-studio-printed" href="https://manaburn.mistystep.io/library/">Printed with Manaburn</a>
      </div>
      <nav aria-label="Site"><a href="/changelog">Changelog</a><a href="/privacy">Privacy</a></nav>
    </div>
  </footer>
</body>
```

Mark the current page with `aria-current="page"`. Links keep 44 pixel targets and the site row folds into two columns on a phone. See [the specimen](https://manaburn.mistystep.io/library/#studio-footer).

#### Illustrated public pages

Start a public page with a [painted ending](https://manaburn.mistystep.io/library/#footer) in mind. [Compare six compositions](https://manaburn.mistystep.io/library/#illustrated-footer). Give the product the largest type, group real destinations above the image and keep the optional studio credit on the quieter line. The [Folio](examples/folio.html#footer) example turns pages into river cliffs. [Instrument](examples/instrument.html#footer) takes the visitor out to a remote observatory. See both in the playground under Footers in the Brand kit. For a working tool, use just the compact row above when that serves the task.

On the [illustrated cover](https://manaburn.mistystep.io/?mark=Ridge), Ridge pairs with upright Book lettering and the live halftone meets the grain of a woodblock landscape. We made the night scene by relighting the day print with Nano Banana 3 so the same rider, river and mountains stay in place. Only the active print loads on arrival. Switching themes selects the matching print. Keep the art local to its page and give each product its own subject.

Original art can carry the idea elsewhere on the page, too. Try a paper texture under a reading sample, a landscape that establishes scale, or an atmospheric background that opens into the final scene. Keep the quiet regions aligned with text and controls. Compare a phone crop with the full composition before committing to an image.

Place an illustrated footer outside the reading column. Keep links on a solid surface and let a product-owned print reach both edges. The package supplies layout and inherits your typography. It ships no artwork.

```html
<footer class="mb-footer-illustrated">
  <header>
    <h2 class="mb-display">Folio</h2>
    <nav aria-label="Folio"><a href="/library">Library</a></nav>
  </header>
  <div class="mb-footer">
    <a href="#top">Back to top</a>
    <span class="mb-credit">By <a href="https://mistystep.io">Misty Step</a></span>
  </div>
  <img class="mb-footer-art" src="/valley.webp" width="1914" height="822" loading="lazy" alt="">
</footer>
```

Supply real destinations, a return target and a local image with its intrinsic dimensions. For decorative prints keep the alt text empty. Set `--mb-footer-focus` to the subject’s position, such as `53% 90%`, and `--mb-footer-blend` to the depth of the fade from the page color. Folio uses a `picture` with a night edition that follows the theme button and the system. Inspect the last viewport on a phone and a large screen in both themes. Check the composition, focus order and links even with images disabled.

### Native interaction feedback

`kit-init.js` puts `mb-feedback` on the root, which enables press and tint transitions, deduplicated option focus rings, and native dialog, popover, and disclosure motion. Controls stay native. Motion follows the system preference without JavaScript. Compatible with Manaburn (`--mb-*`) and pre-rename Umber Gable (`--ug-*`) timing tokens.

## Build from the brand kit

Start with the [agent router](guide/start.md), [working floor](guide/lite.md) and [portable brand](brand/brand.json). The [voice guide](brand/BRAND.md) and [asset workshop](brand/ASSETS.md) separate approved artwork from proposed commissions. Read the [package boundary](intent/promote-and-trim-manaburn.md) before adding product assets.

Open [Imagery and print](https://manaburn.mistystep.io/library/#print). Switch the print process, poke the image, then select Particles and change the subject. `/portal/` redirects there. Run `npm test` and, on a Boat box, `npm run check:browser`. Set `ONLY=print` for the focused browser journey.

## npm releases

**First publication.** A maintainer with access to the `@misty-step` npm scope should verify that the name is available while signed in. Start from a clean checkout of the matching `v<version>` tag. Run `npm test`, `node bin/manaburn-check` and `npm pack --dry-run`. Review the files before running `npm publish --ignore-scripts`. This makes the package public.

**One-time setup.** Just before the next release, protect the `npm` GitHub environment with a required reviewer. In the package’s [npm trusted publisher settings](https://docs.npmjs.com/trusted-publishers/), authorize GitHub Actions for `misty-step/manaburn`, workflow `npm-release.yml`, environment `npm`, with permission for `npm publish`. No stored npm token is needed.

**Later releases.** Update the package version and changelog, then publish a stable GitHub Release tagged `v<version>`. The [workflow](.github/workflows/npm-release.yml) verifies the tag, tests the release and lists the package contents before requesting approval. Check the files before approving. Merges, tags alone and prereleases do not publish. A published version cannot be reused. Deprecate a broken release and issue a new patch.
