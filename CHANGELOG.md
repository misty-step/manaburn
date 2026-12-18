# Changelog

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
