# Changelog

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
