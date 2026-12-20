# Manaburn First-Class `/table-behaviors` Primitive

## Why
Data-dense studio tables (Overmind ledgers, Research matrices, Venture acquisition tables, Scry review logs) currently reinvent sorting, column resizing, range selection, and row expansion inconsistently. Inspired by `@batukrskl`'s `/table-behaviors` craft benchmark, Manaburn should ship one zero-dependency, accessible, spring-calibrated **table behaviors** primitive (`src/table.mjs` + `src/table.css`).

## User Story & Behaviors
As a Misty Step app developer building a rich data table with `@misty-step/manaburn`:
1. **Gliding sort:** Clicking column headers smoothly sorts rows with clear `aria-sort` state and calm FLIP/spring row transitions (respecting `prefers-reduced-motion: reduce`).
2. **Bounded column resize with live guide:** Dragging column dividers shows a crisp full-height vertical guide line and clamps cleanly to sensible min/max bounds so columns never collapse or break layout.
3. **Shift-range selection & gliding focus ring:** Clicking + `Shift+Click` selects contiguous row ranges cleanly; keyboard arrow navigation moves a smooth gliding focus ring without scroll jumps.
4. **Zero-jump row expand:** Expanding/collapsing row details animates cleanly without shifting header alignment or causing layout jitter.

## Acceptance Criteria
- Exported cleanly from `@misty-step/manaburn` with full Light & Dark token styling, keyboard accessibility (`aria-sort`, roving/gliding focus, `Shift+Click` & `Space` selection), `prefers-reduced-motion: reduce` support, and interactive demo page.
- Automated unit & headed browser tests verify sorting, bounded resizing, shift-range selection, zero-jump expand, and keyboard navigation before settle.
