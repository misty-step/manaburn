# Changelog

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
