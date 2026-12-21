# Canonical Manaburn Project `SKILL.md`

## Why
Overmind's dynamic Boat skill composer and Spellbook's unified project-skill registry need a concise, canonical, project-owned `SKILL.md` inside `misty-step/manaburn` so any agent building or reviewing a Misty Step UI loads Manaburn's real tokens, primitives, theme laws, and update flow straight from source — zero duplicate copies or stale summaries.

## User Story
As an agent working inside a Misty Step product repository that consumes `@misty-step/manaburn`:
1. A clean `SKILL.md` at the root of `misty-step/manaburn` teaches the exact living design-system contract: OS-default `prefers-color-scheme` with live switching and full Light + Dark palettes, real tokens/typography/motion primitives, how to refresh/vendor Manaburn from `master`, and how to verify rendered UI on desktop (`1280px`) and phone (`390px`).
2. It reflects Manaburn's actual shipped files, package exports, and `DESIGN.md` — concise, actionable, zero jargon leaks, zero stale negative rules (positive craft + visual reference mindset).

## Constraints & Scope
- Write ONLY the canonical `SKILL.md` (plus any lightweight README/package index pointer if helpful) — do not alter CSS tokens, component behavior, or existing demos/tests.
- Ground every export path, command, and token name in the actual `misty-step/manaburn` `master` branch.

## Acceptance Criteria
- `SKILL.md` passes repo lint/tests and independent blind review confirming every referenced file/export/command exists and is accurate.
- Merged to `master` with a clean semantic release/tag if repo conventions require one.
