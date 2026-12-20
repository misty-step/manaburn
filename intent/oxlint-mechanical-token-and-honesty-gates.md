# Manaburn Mechanical Oxlint Guardrails (`.only` & Raw-Color Drift)

## Why
Our 881-item archive triage surfaced `outtrue` (`X:2125643437743702524`) and `landmines` (`X:2125690326971236702`). Following our Bitter-Lesson critique (`81e5aad4`), we skip brittle heuristic AST policing and ship **strictly mechanical, zero-false-positive lint checks** that any Misty Step app can drop into CI alongside `@misty-step/manaburn`:
1. **No committed focused/skipped test traps:** Flag `.only(` / `fit(` / `fdescribe(` in test files so no suite silently passes by skipping 95% of tests.
2. **No stray hardcoded hex colors in app stylesheets outside Manaburn tokens / explicit token definition files:** Catch accidental hardcoded `#rrggbb` / `#rgb` drift in app CSS while cleanly exempting token definitions (`tokens.json`, `manaburn.css`, SVG brand marks, and explicit opt-in lines).

## Acceptance Criteria
- Export a lightweight, zero-bloat shareable lint config / CLI check (`@misty-step/manaburn/lint` or `bin/manaburn-check`) with clean documentation and tests verifying both positive catches and clean exemptions (zero false positives on Manaburn's own source/tests).
- All existing Manaburn tests (including freshly shipped `/table-behaviors`) pass cleanly before settle.
