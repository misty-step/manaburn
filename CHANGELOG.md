# Changelog

Manaburn is v0 until the owner graduates it: a minor release may change things and a patch only fixes. The two releases tagged v2.0.0 and v2.0.1 were numbered too early. They are 0.10.0 and 0.10.1 below, and their tags still work.

## 0.24.1 — 2027-01-02

Rows that light up keep their words 12 px clear of the highlight on both sides. They used to keep 8 px or less, and a plain summary kept none. Try them in the [reference kit](/#kit).

- `--mb-row-pad-x` sets the space beside every row: rule rows, keyline rows, `.mb-lit-row`, disclosures, receipts, accordions, menus, options, tray items, table cells, and drawer and capsule links. Set it once to widen them all. `--mb-room` stays at 8 px for a single link, tab or button.
- Where the hairlines belong to the list, the highlight ends where they end. Disclosures, receipts, accordions and `.mb-lit-row` reach 12 px past their column instead, so their words stay in line with the text around them.
- A link, button or label placed straight in a `.mb-rule-list` gets the same space, and so does a plain `summary`. Any padding of your own still wins.
- A plain link or button alone in an `li` of a rule list is now the whole row, with its hairline, its padding and its highlight. If words sit beside the link, wrap the sentence in a `p` to keep it on one line.
- Once one row in a list can be pressed, the rows that can’t start on the same line. A list of plain facts stays flush.
- Pressing a row no longer shrinks it, so a click near either end lands. Rows, menu items, rail items and summaries answer with a tint instead. A button inside a row still presses, and so does a button in a tray.
- Everything marked `data-mb-press` sinks and returns in 160 ms and never past its mark. Turning on reduced motion stops a press already under way. `mountPress(button, motion)` keeps its spring when you pass one.
- Plain summaries and the links in a drawer or capsule light up on hover and press.
- The focus ring on a rule row sits inside the row, 10 px from the words, and no longer crosses the next one.
- An open disclosure no longer trims the highlight of a row inside it.

**If you upgrade:** a plain `summary` now starts 12 px in. To line it up with the text around it again, add `margin-inline: calc(-1 * var(--mb-row-pad-x))`, or use `.mb-disclose`. A scrolling panel with less than 12 px of padding needs 12 px to hold a `.mb-lit-row`.

## 0.24.0 — 2027-01-02

Open the [reference kit](/#kit) to try a status word, measure a press, replay a curve or copy an icon at 16, 20 or 24 px.

- `semanticStatus(word, tone)` returns `live`, `good`, `warn`, `bad` or `quiet`. Set that value on a badge’s `data-tone`. A distinct shape accompanies each label. The last child of `.mb-rule-row` stays aligned with the right edge, even when the description wraps.
- The [icon specimen](/#kit-icons) includes fleet, trace, status-live, scry, capture, eval, shield and radar-off. The model icon now shows a solid in perspective.
- Buttons, pills, tabs and triggers share one press scale and timing. Reduced motion keeps the controls still. Table rows highlight immediately and data bars stop at their values.
- Collapsed rails show labels on touch even when a tap doesn’t focus the control. Flipbook type gives more weight to the reader’s font size.

**If you upgrade:** use [the page tuner](/tune/#kit) to resume a personal design. Saved views and shared design links still open there automatically.

## 0.22.0 — 2027-01-01

Briefs and cockpits get four pieces of their own, and everything in Manaburn now moves on the same few springs, in the app and on film. See each one live in `npx manaburn storyboard`.

- **Action card** (`.mb-action-card`) puts one decision on screen: the ask, the reason, three facts, the answer. **Disclosure** (`.mb-disclose`) keeps the detail folded under a line that answers most readers. **Receipt** (`.mb-receipt`) says what shipped in one line and opens a clip in place. All three are plain HTML.
- `mountRailTrack()` draws who is doing what on one clock. Each state has a shape and a word, and nothing moves until something changes.
- `flip()` lets rows, cards and tiles travel to a new order in two dimensions. Interrupt it and each piece carries on from where it is.
- `data-mb-press` now works on any element. A quick tap still shows, and sliding off a button and back on does what your hand expects. The press is shorter and no longer wobbles.
- Sheets and drawers leave the way they came. Close one while it is still opening and it turns around.
- `createTimeline()`, `tween()` and `springAt()` give a film the app’s own timing, one frame at a time. `guide/film/` is a working example with a renderer.
- Sliding views no longer cut off a highlight or a focus ring at their edge.
- `data-mb-anchored` places a native popover beside its button with no script.
- `manaburn-audit --strict` also rejects pulsing dots, counters whose digits change width, ampersands in navigation, primary buttons under 44px and Three.js color numbers. It looks inside `design/` too.

**If you upgrade:** a page that passed `--strict` may have something to fix. Without `--strict` the audit is unchanged. A drawer that set its own `animation` on `.mb-dialog` should set `--mb-drawer-time` and `--mb-exit-time` instead.

## 0.21.0 — 2027-01-01

Every app now keeps its look in one folder, `design/`, where a person can see all of it and a check can hold the rest of the app to it.

- `npx manaburn init-design` starts the folder: `brand.json` for who the app is and why each addition exists, `tokens.css` for its colors and timing, `kit.mjs` for its components. A React app can use `kit.tsx`.
- `npx manaburn storyboard` draws every component in every state, with the app’s colors, type, space, height, motion and sound. Try them in Light and Dark, or see 1440 and 390 in both themes at once. Add `--check` to fail on faint words or errors, or `--serve` to keep it open while you work.
- `npx manaburn-audit --strict` rejects raw colors, fonts, spacing and timing, unstyled controls and one-off looks anywhere outside `design/`. Inside it, a component needs a storyboard entry and a reason.
- The package includes a small working app, `guide/app/`, that passes all of it.

**If you upgrade:** nothing changes until you ask for `--strict`. An app without `design/` fails it.

## 0.20.0 — 2026-12-31

Manaburn now arrives whole. One head script, one stylesheet and one module carry everything, and a product shows its character through a register, a palette or `--mb-*` roles set to other tokens.

- Load `kit-init.js` and `kit.css`, and import every name from `@misty-step/manaburn`. `mountKit()` starts the theme, the palette and a sound that stays silent until someone turns it on. Mark a button `data-mb-press` and it sinks and returns on the house spring.
- `manaburn-check` and `manaburn-audit` reject parts loaded on their own, incomplete bundles, and trimmed or edited copies, down to one changed module. A preloaded script that never runs doesn’t count as the kit. Apps built with Vite or esbuild pass when they carry all of it.
- An app may mark two raw colors, on `--mb-brand` or `--mb-accent` only. Alpha hex, `style` attributes and `tokens.css` are checked like everything else.
- An unclassed button on a dark panel in Light keeps dark words on its light ground. They used to turn white on white.
- A product’s classed link keeps its own color in the studio footer, drawer, capsule and credit line. Dark buttons with white words could turn dark on dark there.
- Plain element resets carry no specificity, so one class of yours wins even when a build removes cascade layers.

**If you upgrade:** the old file-by-file imports still work, but the checks now fail on them. Replace them with the three files above. Raw colors in your own tokens fail too: choose a register, make a palette or use a Manaburn token.

## 0.19.0 — 2026-12-30

A brief can now be written with Manaburn alone. Essays with margin notes, pinned stories, labeled bars and an inspector tray need no stylesheet of their own, and every word in them clears its contrast floor in every built-in theme. Start from `guide/brief/` in the package.

- Two registers join the set. **Systems schematic** is pitch black or bright paper with square corners. **Quiet stationery** is warm writing paper and soft obsidian. Choose one with `data-manaburn-register`.
- Charts and diagrams get their own colors: `--mb-viz-primary`, `-primary-ink`, `-secondary`, `-positive`, `-caution`, `-danger`, `-wire`, `-label-muted`, `-track` and `-hatch`. They follow every register, palette and picked color.
- `--mb-signal`, `--mb-ok`, `--mb-warn` and `--mb-bad` come as `-bg` and `-fg` pairs that stay readable when hovered and pressed.
- `viz.mjs` hands those colors to a canvas and tells it when the theme or the motion preference changes.
- Manaburn’s plain button, link, input and summary styles moved into a cascade layer. A product’s own colors now win, whichever stylesheet loads last.
- Secondary accents, and small text on a pressed well, were too faint in most registers and palettes. Those colors moved a little in lightness and kept their hue.
- `manaburn-audit` and `manaburn-check --url` now catch faint words in HTML and SVG, including words faded by a parent, bars with no length and boxes three deep. A page that passed before may have something to fix.
- `--mb-inset` now names the recessed surface. A length set there still sets the padding of `.mb-container`.

## 0.18.1 — 2026-12-27

[Components](/components/) and [the original library](/library/) both open the complete catalog. Saved example links, palettes, glyphs, particles, tables, Canvas Viz, specimens, the atlas and the page tuner work on the public site again. The copy button walkthrough is in [Docs](/docs/).

## 0.18.0 — 2026-12-27

The cover pairs a copyable install command with a live particle surface. Open Components, Motion, Surfaces and Docs from the same menu on every screen. Run `npm run preview -- --lab` for the full local collection, including the atlas, workflow and Canvas Viz studies.

Canvas Viz lets a drawing fill a stage or sit inside a message. Supply a WebGL2 or local Three.js renderer and a 2D fallback. The drawing keeps its input after context loss and releases its renderer when the message leaves the page.

- Components and Motion acknowledge a selection while the example loads. Workflow pulses follow only the selected branch.
- Quiet areas follow panels as they appear, move or become inactive. Exported designs keep all marked reading areas clear.
- Two optional helpers let apps update a POST form in place and serve private media from R2 through a Worker. See the runtime guide for setup.
- The package checker catches layout shifts and checks a running page on Boat. The health endpoint now pairs the deployed revision with the package version.

## 0.17.0 — 2026-12-26

**Ember**, **Current** and **Orbit** show six states of work in particles. Use `mountActivity` from `activity.mjs` to change the state, size or palette in place. Each state has a still frame for reduced motion.

[Compare the three shapes](https://manaburn.mistystep.io/particles/#activity) on an Overmind turn, switch between Cantrip cleanup colors and copy the matching example.

## 0.16.0 — 2026-12-24

**Fracture** and **Imprint** complete the six particle forms: where a chain broke, and which one of a series is open.

- **Fracture** draws a chain of named stops and the grains between them. A broken link tears open exactly where it failed; a link on its way back is drawn half mended with its share; a link nobody checked is a dotted line. The sentence names each break, each recovery and each unknown.
- **Imprint** prints up to eight characters in grains, in the font of the canvas, and reforms the same grains into the next value, leaving from where they are even halfway through the last change. The sentence says the name and the value.
- The particles page now shows all six forms, each with its own question, its refusal, the close call and a real place in our products. [Touch all six](https://manaburn.mistystep.io/particles/).

## 0.15.0 — 2026-12-24

Two more particle forms that carry real data: where a word was said in a recording, and how readings are spread.

- **Signal** finds where in a recording a word was said, and how often. Give it loudness levels, the length and the moments; the sound gathers at each moment and the sentence names the times. A word never said is said to be absent. A finger along the picture returns the second beneath it through `onPick`, so a native range input can follow.
- **Distribution** shows single readings one grain each, with up to two threshold lines. Readings on either side of a line lift and turn to the accent ink; the sentence counts them. When readings outgrow the height, one grain stands for several and `picture.each` says how many.
- Both stand still without data, say why in words, sleep at rest and off screen, and take the product's palette, grain and tempo from CSS. [Touch them](https://manaburn.mistystep.io/particles/).

## 0.14.0 — 2026-12-24

Two particle forms that carry real data, on one engine that everything made of grains now shares.

- Add particles.mjs: `mountParticles` with **Confluence**, for how much is passing and from where, and **Quorum**, for what is still open. Each says its data in a sentence and stands still without any. [Touch them](https://manaburn.mistystep.io/particles/).
- Add stage.mjs, one engine for particles, glyphs, prints, the ambient field and ink. They share one clock, sleep at rest, off screen and in a hidden tab, and draw fewer grains on a slow device. Five separate loops are gone.
- A product dresses all of them in its own stylesheet: three inks, `--mb-grain-shape`, `--mb-grain-size`, `--mb-grain-density` and `--mb-grain-tempo`. `data-mb-motion="still"` stops everything inside an element.
- The seeded grains of a glyph fall in slightly different places than before.

## 0.13.0 — 2026-12-22

Things that light up now leave [room around their words](https://manaburn.mistystep.io/laws/#room), and the words stay in line with what is above and below.

- Add `.mb-lit` for a link or button that lights up, and `.mb-lit-row` for a row that spans its list. The highlight, the press and the focus ring reach 8 px past the words. `--mb-room` holds that distance for your own components.
- A plain link in a paragraph, table cell or caption lights up with 4 px on each side, about the width of a space. This is new: it had no highlight before.
- Tabs, accordions, drawer and capsule links, dialog bodies and every footer had little or no room. They now use `--mb-room`; their words have not moved.
- Focus rings sit 4 px out instead of 3. Where the room is built in, the ring hugs the highlight instead, and in a sentence it stays inside it.
- `checkCraft` has a sixth check, `room`. It hovers, presses and focuses everything on screen and names each highlight that sits too close or moves its words. Run it alone with `checkCraft(window, { only: ['room'] })`.

**If you upgrade:** a component of your own that pads these links itself should drop that padding, or set `--mb-room: 0px` on the wrapper.

## 0.12.1 — 2026-12-22

For people working on Manaburn itself: the browser check no longer opens Chrome on your own computer. Outside a Boat box it stops before anything starts and prints the command that runs it on one. To allow it on your computer for one run, use `npm run check:browser -- --on-this-computer`. Nothing changes in the package.

## 0.12.0 — 2026-12-22

[Pick any four colors](https://manaburn.mistystep.io/palettes/) and the whole site wears them, readable in Light and Dark. Every page is now part of one site: the same navigation bar, the same opening, one type scale, one set of controls and one closing scene. The front page keeps its valley.

- Add palette.mjs and palette-init.js: `createPalette` turns paper, ink, accent and second into every color role for both themes and moves a color only as far as reading needs. `createPaletteStore` applies it live, remembers it and shares it between tabs. `auditPalette` lists every contrast ratio. color.mjs holds the shared color math.
- Add glyphs.mjs: twelve [living glyphs](https://manaburn.mistystep.io/glyphs/) made of loose ink, from a voice signal to light in a cup. They part under a hand, ring when pressed and pour from one shape into the next.
- sound.mjs: `sound.flow` is water under the hand. It stays silent until a person turns sound on.
- **Removed:** the Bloom and Cinders fields and glyphs. Saved links and `fieldName` open Caustics and Currents instead. The Spellbook and Overmind marks are gone from brand.mjs. If you used either, stay on 0.11.2 or draw your own mark.
- `mountSurface` works in a field of any size and place. Touch and light used to land off target unless the field filled the window.
- Hints in empty fields and quiet labels on tinted rows stay readable in any palette, even four identical greys.
- Fields, selects, switches and checkboxes wear `--mb-line-strong`, so their edges are as easy to find as the palette checker says: at least 3:1 in Light and Dark. The page tuner works that edge out for a tuned page too.
- These notes have [their own page](https://manaburn.mistystep.io/changelog/).
- The page tuner moved to [/tune/](https://manaburn.mistystep.io/tune/). Old links still open. Its example pages, the library and the specimens now come from a boatyard, a seed library, a repair shop and other everyday places.

## 0.11.2 — 2026-12-22

In the release queue on [/craft/](https://manaburn.mistystep.io/craft/), you can decide the next app while the last one is still shipping. Ship and Hold answer Enter, a click or a drag right away.

## 0.11.1 — 2026-12-22

On [/craft/](https://manaburn.mistystep.io/craft/) the speaker icon now mutes the whole page, a muted sound card offers to turn sound on, and Ship and Hold keep your keyboard place.

- sound.mjs: `sound.kind` can be set, for a page that shows a game and an app in turn.
- The craft page and its specimens share one remembered sound choice.
- Add Slate letters, so the word and the palette cards show the same six. Offer the install command, say what Manaburn is at the top, give sliders spoken units and keep only the phone preview on phones.

## 0.11.0 — 2026-12-22

Touch, tune, hear and check Manaburn at [/craft/](https://manaburn.mistystep.io/craft/). Flip the letters of its name through five palettes, play a game or an app made of living ink, change nine motion settings while it moves and watch five checks press, mute and repaint the page.

- Add palettes.css: Slate, Volt, Claret, Moss, Signal and Cobalt, each with a Light and a Dark side that follows the device. Contrast is tested pair by pair. Every palette and register gains `--mb-line-strong` for control edges.
- Add ink.mjs: `mountInk` and `mountPress`, with nine tunable values that start from the Salt Murmur study.
- Add sound.mjs: five sounds computed as they play, from the Amber Relay study. Games start with sound on and apps start silent behind one speaker icon. A person’s own choice always wins, and a device set to reduced motion starts silent.
- Add craft.mjs: `checkCraft` measures press, hover and focus, sound, Light and Dark, and layout on any page you serve.
- Add IDENTITY.md. Return to v0 version numbers.
- The site may now frame its own pages. Other sites still cannot.

## 0.10.1 — 2026-12-21 (tagged v2.0.1)

Copy the Signature footer as neatly indented HTML, ready to paste.

- Replace XML serialization with an HTML example and a valid stylesheet comment. Check the snippet against the rendered footer and exercise repeated OS theme changes.

## 0.10.0 — 2026-12-21 (tagged v2.0.0)

Explore seven live examples from an illustrated mountain print to a working weather table. Follow a warning through automated checks, AI drafting and a human decision. Drag across time to see which readings were included.

- Add instruments.css and instruments.mjs: paired plates, signature footer, branching workflow, replay timeline and event window. Keep earlier package paths and defaults intact.
- Extend table.mjs with optional cell focus and sparklines. Refresh paused print inks on theme changes. Add the /specimens/ gallery and headed browser coverage.

## 0.9.0 — 2026-12-20

Catch tests left in focus and accidental hex colors before merging. Diagnostics point to the exact line and suggest the fix.

- Added the zero-dependency `manaburn-check` CLI and `@misty-step/manaburn/lint` text API. Marked intentional artwork and mask colors with line-scoped CSS comments; no visual changes.

## 0.8.0 — 2026-12-20

Data-dense studio tables now share one accessible, spring-calibrated primitive: glide rows into place when sorting, resize columns against a full-height live guide without collapsing neighbors, select ranges with Shift or Space while a focus ring glides smoothly across rows, and expand row details with zero header shift.

### Added
- `table.mjs` & `table.css` (exported as `./table.mjs` and `./table.css`, with `mountTable` also re-exported from `./controls.mjs`): enhances any semantic `<table class="mb-table">` with tri-state or two-state gliding sort (`aria-sort`, rotating chevron, interruptible spring-calibrated FLIP transitions), bounded column resizing with a full-height live guide line (strict-CSP constructed stylesheets, per-column min/max clamping, keyboard resizing on dividers, double-click reset), shift-range row selection (`Click`, `Shift+Click`, `Cmd/Ctrl+Click`, `Space`, `Shift+Arrow`, indeterminate select-all), a 240 Hz spring gliding focus ring without scroll jumps, and zero-jump CSS-grid row expansion inside locked column tracks. Honors `prefers-reduced-motion: reduce` live and wears both Light/Dark themes and `editorial-ink` / `instrument` registers.
- Interactive workbench at `/table-behaviors/` (`kit/table-behaviors/`) with filterable release ledger, density and register switches, contextual selection and width controls, and keyboard shortcut reference.
- Upgraded `/library/#table` specimen to the first-class `mountTable` primitive (marked `New`) and added `guide/cards/table.md`.
- Automated unit tests (`test/table.test.mjs`) and headed Chrome browser checks (`ONLY=table npm run check:browser`) covering sorting, bounded resizing, shift-range selection, gliding focus ring, zero-jump expand, and reduced motion across 1280px and 390px in Light and Dark themes.

## 0.7.0 — 2026-12-20

Compare four product styles against one design lawbook, try the controls together, read full Ledger rows on a phone and start your first note without an empty dialog.

- Expose semantic stack and cluster gaps, 16px card insets, concentric corners, optical and quiet-zone primitives; ship controls.mjs and controls.css with multiple selection, segmented tabs, a fixed rail track, stable dialogs and dismissible status messages.
- Add standalone privacy and terms pages, and bind the deployed Git revision to the uncached health probe. The existing MIT license applies.

## 0.6.1 — 2026-12-19

Interactive menu specimens stay cleanly inside their frames, mobile section tabs stay on a single scannable row, and browsing the component library on a phone happens inline without a blocking modal.

### Added
- `primitives.css` & `motion.mjs`: `.mb-segment-scroll` wraps multi-item `.mb-segment` rails for crisp single-row horizontal scrolling on narrow viewports, keeping the outer capsule bezel closed while `mountSegment` scrolls the chosen tab into view and tracks overflow edges (`data-overflow-start`, `data-overflow-end`).

### Fixed
- `navigation.mjs` & `navigation.css`: `mountCapsule` remembers open state on `pointerdown` so clicking a visible trigger toggles an auto-popover closed instead of reopening after light-dismiss, and `.mb-capsule` uses a theme-aware directional shadow in Light and Dark mode.
- Library (`Capsule menu`): opens below its visible `Resources` trigger inside a reserved specimen stage area (`min-block-size: 19.5rem`), keeping documentation prose and the trigger unobstructed across desktop and 390 px phone screens in Light and Dark themes.
- Library (`Section tabs`): wraps `Sections` and `Filters` in `.mb-segment-scroll` so narrow 390 px screens stay on one scannable row instead of wrapping into a multi-row stack.
- Library mobile catalog: removes the blocking `<dialog id="index-sheet">` modal and replaces it with an inline `#mobile-catalog` disclosure directly below the workspace bar, keeping the active component in view while browsing or filtering. Desktop headings now lead directly without a red eyebrow kicker above `<h1>`, and `scroll-padding-top` keeps specimens clear of the sticky header during keyboard Tab navigation.

## 0.6.0 — 2026-12-18

Products get a Manaburn select in place of the browser’s own dropdown, and menus that open from their trigger, forgive a diagonal path into a submenu and switch between neighbours without waiting.

### Added
- `select.mjs` (exported as `./select.mjs`): `mountSelect(select)` turns a native `<select class="mb-select">` into a select-only combobox with a listbox that grows from the field. The native select stays in the form as the value of record, so submission, reset, `id`, labels and existing `change` handlers keep working. Arrow keys, Home, End, PageUp and PageDown move; Enter, Space or Alt+ArrowUp choose; Escape closes without a change; Tab chooses and moves on; typing jumps by prefix and a repeated letter cycles. Focus stays on the field (`aria-activedescendant`). Option groups, disabled options, a check on the chosen option, 44 pixel rows and both registers in Light and Dark come from tokens. `sync()` repaints after a value is set in script; option and `disabled` changes are observed.
- `popover.mjs` (exported as `./popover.mjs`): `mountPopover(trigger, panel, options)` for menus, submenus and small panels. Panels grow from `scale(0.95)` and transparent at the edge facing the trigger in 180 ms on `cubic-bezier(0.23, 1, 0.32, 1)` and leave in 130 ms; a second press reverses from the current frame. With `hover`, a submenu opens on intent (140 ms) and a dynamic safe triangle from the pointer to the panel’s near edge keeps it open while the pointer crosses the rows beneath, holding back the siblings it passes. `createPopoverGroup()` gives siblings one open slot: once a menu is open, or just closed, the next opens with zero delay and the switch is immediate. Escape closes one layer at a time and returns focus; outside presses close the chain; `role="menu"` panels get arrow-key movement, scoped to the panel that holds focus. A submenu with no room beside its menu, as on a phone, stacks clear of the whole menu instead of covering it. Reduced motion is read live: layers open and close at once, and motion already running settles when the preference changes. Pure `placePanel`, `graceArea`, `insidePolygon`, `typeahead` and `stepIndex` are exported and tested.
- `primitives.css`: `.mb-select-trigger`, `.mb-listbox`, `.mb-listbox-option`, `.mb-listbox-check`, `.mb-listbox-label`, `.mb-menu`, `.mb-menu-item`, `.mb-menu-sep` and `.mb-floating`.
- Library: **Select** (Manaburn or native field, short or long grouped list, enabled or disabled), **Menu and submenu** (open on click or hover, forgiving or strict safe area, an optional drawn corridor and a slowed pace) and **Popover** on the new primitive. The library’s own Variations use the same select, and so do the page examples: the Overmind Settings default model, the Ledger status filter and the Components gallery. All three carry the New badge; Ambient and Tactile retire theirs.
- Browser check `ONLY=overlays` covers keys, typeahead, the check, change events, pointer choice, the inspector, a grouped list with a sold-out option, origin and scale at the first frame, a diagonal sweep with and without the safe area, zero-delay chaining, Escape layer by layer and reduced motion turned on mid-flight, at 390 and 1280 in Light and Dark.

### Changed
- `feedback.css` leaves scripted layers (`.mb-floating`) to `popover.mjs` instead of also fading them.

### Fixed
- Page examples: the Studio and Advisory pages fill the first screen, so their footer waits below the fold at 1440 × 900, 1280 × 800 and 390 × 844, as on mistystep.io. Spellbook, Overmind and the Manaburn kit now close on the Misty Step footer (`.mb-studio-footer`) the same way. Browser check `ONLY=shell` holds every example there.

### Upgrade notes
- Call `mountSelect(select)` after the select is labelled; keep reading `select.value` and listening for `change`. After assigning `select.value` in script, call `sync()` or dispatch `change`.
- Replace `popovertarget` menus with `mountPopover(trigger, panel, { group })`; give menu panels `class="mb-menu" role="menu"` and their rows `class="mb-menu-item" role="menuitem"`.

## 0.5.0 — 2026-12-18

Rails keep their collapse button in one place and show a single, centred active icon when collapsed. Apps and games get a quiet ambient dot field and a small kit of tactile, joyful feedback.

### Added
- `ambient.mjs` (exported as `./ambient.mjs`): `mountAmbient(canvas, options)` runs a Canvas2D phosphor dot field behind content. Dots twinkle faintly, lean away from the pointer on a spring and light up where it passes; a press sends one ring outward. Reduced motion paints one still frame; it rests off screen and in hidden tabs; the canvas never takes the pointer. Colours come from CSS (`.mb-ambient`, `--mb-ambient-ink`, `--mb-ambient-glow`) so themes and registers repaint it. Pure `createDotField`, `stepDotField`, `pokeDotField` and `drawDotField` are exported.
- `tactile.mjs` (exported as `./tactile.mjs`): `pop`, `shake`, `stagger` and `spark`, each one interruptible Web Animations call, plus `.mb-squish` in `primitives.css` for a press squash with a springy release. Reduced motion keeps only arrivals, as a fade.
- `.mb-rail-foot`: a column for controls that share the rail's foot with the toggle, in both states.
- Library: **Ambient dot field** (a title screen over the field, with density and glow) and **Tactile feedback** (a one-question quiz that pops, shakes, sparks and deals answers in). Both carry the New badge.
- Browser check `ONLY=play` covers the field (paints, answers the pointer, holds still under reduced motion, never blocks clicks) and the quiz (shake, score, sparks and their clean-up) at 1280 and 390 in Light, Dark and reduced motion. `ONLY=navigation` now fails if the rail toggle moves between open and collapsed, or if the collapsed active icon is off-centre, uncoloured or followed by a marker.

### Fixed
- `mountRail` and `.mb-rail`: the collapse toggle has one home, the rail's last row in the icon column, so it sits on the same pixel open or collapsed and never drops below the logo. Collapsed rails drop trailing `::after` markers and trailing children (no more active dot pushing icons off-centre), and a settled collapsed row is exactly the icon's `--mb-tap` square even when a border trims the rail. An icon-only toggle is named `Collapse …` / `Expand …` (`{ name }`), unless the app already named it.

### Upgrade notes
- Move a toggle that sits in a header row beside the logo, or in a footer row that refolds when collapsed, to the rail's last row; put its neighbours in `.mb-rail-foot`. Remove any custom active dot.

## 0.4.0 — 2026-12-18

Products can now wear a second, vivid register without forking Manaburn, close every page on the classic Misty Step footer without it ever showing above the fold, and install the package knowing it carries none of the showcase artwork.

### Added
- **Registers.** `manaburn.css` separates the universal structure (spacing, targets, motion, field) from a swappable skin selected with `data-register` on the root or an `.mb` wrapper. `editorial-ink` is the default; `instrument` is a vivid, high-contrast register (carbon and stone, cobalt, IBM Plex Sans 600 display, sharp corners, deeper press). `tokens.json` gains `registers` with every role per register, and `design.mjs` exports `REGISTERS`.
- **Misty Step footer and page shell.** `.mb-page` (a `min-height: 100dvh` flex column), `.mb-page-main` (fills at least `--mb-page-fold`, one viewport by default) and `.mb-studio-footer` with `.mb-studio-row`, `.mb-studio-imprint`, `.mb-studio-credit` and `.mb-studio-printed`. The footer links to https://mistystep.io, keeps 44 pixel targets, folds to two columns on phones and never starts above the fold, even on a short page. CSS only.
- Library: **Token registers** compares both registers side by side and can apply either to the whole library; **Misty Step footer** shows the shell in a scrollable window with a short or long page. The library and the 404 page now close on the studio footer.
- Browser check `ONLY=shell` holds the footer below the fold at 1440 × 900, 1280 × 800 and 390 × 844 in Light and Dark and confirms registers repaint palette, lettering and corners while spacing holds.

### Changed
- Showcase illustrations are docs-site specimens only. Atlas plates are labelled as references, and a test fails if the published package ever contains an image or points at showcase art.

### Upgrade notes
- Stylistic roles (`--mb-canvas` … `--mb-press-scale`, including `--mb-hairline`) now live in `:root, [data-register='editorial-ink']`. Overrides on `:root` after `manaburn.css` behave as before.

## 0.3.1 — 2026-12-18

Rails now collapse and expand without anything jumping, squeezing or rewrapping mid-flight, and recent additions carry a quiet New badge.

### Fixed
- `mountRail` marks the rail `data-rail-moving` until its own width transition ends, including when a reader reverses it mid-flight. While moving, `.mb-rail` clips its edge, labels clip instead of ellipsizing and fade in step with the width (out first when closing, in once there is room when opening), and `.mb-rail-wide` forms keep their open width instead of squeezing.
- `.mb-rail-wide` / `.mb-rail-narrow` now swap only at the ends of the motion, so a search field no longer vanishes on the first frame of a collapse and its button no longer pops in early. The narrow form fades in when the rail settles.
- Collapsed labels stay in the row (clipped and transparent) and become chips only on hover or focus once the rail has settled, so they never flash beside a moving rail.
- Library: the directory rail's search field and search button are the same height and share one magnifier position, so the project emblems below never shift. On phones the reading pane slides in under the rail at a fixed width instead of squeezing its text to one letter per line, and on desktop its measure no longer depends on the rail.

### Added
- `.mb-badge-new`: one quiet, non-wrapping word for something recently added, in the accent ink on a faint accent tint. It rides inside a rail label (fading and clipping with it) or a list row without splitting. The library marks its 0.3 examples (Collapsible rail, Directory rail, Section tabs, Brand flipbook) with it, and the Badges example shows it beside the four states.
- Library: on a phone, choosing a section or project in an open rail folds the rail away so the choice is visible.
- A real-browser check samples every frame of a collapse and an expand at 390, 1280 and 1440 px in Light and Dark and fails on any row jump, icon drift or text rewrap.

## 0.3.0 — 2026-12-17

Collapsible rails, icon-safe spring tabs and a brand flipbook.

### Added
- `mountRail(rail, toggle, { storageKey })` in `navigation.mjs` with `.mb-rail` styles in `navigation.css`. Primary and directory rails collapse to their icons and back. CSS animates `--mb-rail-width` to `--mb-rail-collapsed`. Collapsed icons keep their names for assistive tech and show them on hover or focus. The reader's choice is remembered, reduced motion settles at once, and `destroy()` releases the rail.
- `flipbook.mjs` and `flipbook.css` (exported as `./flipbook.mjs` and `./flipbook.css`). `mountFlipbook(root, { spreads, source })` turns full-bleed spreads by chapter pill, Previous and Next, or ArrowLeft and ArrowRight. An optional drawer shows the source as plain text. Brand plate styles cover marks on paper and slate, palettes (`createSwatch`), type, textures and voice. Apps parse their own JSON or Markdown.
- Library specimens: Collapsible rail, Directory rail, Section tabs and Brand flipbook, plus real-browser checks for each.

### Changed
- `mountSegment` and `.mb-segment` now use measured flex tracks instead of fixed 90 px grid columns. Each choice sizes to its own label and icons, never below `--mb-seg-width`, and a crowded bar wraps rather than clips. The inverse pill copies each choice's icons (with ids stripped and `aria-hidden` set), and every copy is pinned over its measured button. Section tabs and filter bars share one spring.

### Upgrade notes
- A `--mb-seg-width` set to a grid track value such as `minmax(…)` is now read as a minimum width. Use a length.
