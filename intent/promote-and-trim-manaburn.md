# Promote verified Manaburn package to master and preserve the original living fields

Phaedrus approved the verified Manaburn Studio (`native-e869814b@4661ce8b4c31df566d098d988c1219524fcea282`) and established the initial field roster, restraint philosophy and upstream-first package contract so all five Misty Step flagship products can consume `@misty-step/manaburn`.

## Outcome
- **Promote `native-e869814b@4661ce8b4` onto `master`:** Land the verified zero-dependency `@misty-step/manaburn` package, native-navigation `/#kit` studio, and standalone package-only identity proofs onto the default branch.
- **Keep the three winning living fields (`organic`, `currents`, `caustics`) and remove `lattice` and `contours`:**
  - Delete `lattice` and `contours` from the package exports, studio selector, tests (`test/field.test.mjs`), simulations (`sim/*.tear.ts`), and docs.
  - Remap **Advisory** (currently paired with `contours`) and **`examples/instrument.html`** (currently `Instrument · Lattice`) cleanly onto the original fields (`organic`, `currents`, or `caustics`) so every proof and preset works with zero dangling references.
  - Tune default field motion and dot size with less-is-more restraint (calmer default speed, smaller default dots, subtle resting energy that ramps up on interaction or dial adjustment).
- **Plain button craft:** Remove decorative arrow icons and glyphs (`#i-arrow` SVG icons, `→`, `↗`) from buttons and interactive links across `kit/` and standalone examples, relying on clear labels and typography instead.
- **Upstream-first package contract:** Document clearly in `DESIGN.md` and `README.md` that `@misty-step/manaburn` is the shared Misty Step house design system (for Scry, Spellbook, MistyStep, Overmind, and Cantrip) and that any shared visual, motion, or component refinement must land directly in `misty-step/manaburn` first and be consumed downstream rather than patched ad hoc inside consuming apps.

## Bootstrap Authority (while Claude weekly quota is capped until Dec 15)
- System 2 Foreman is explicitly authorized to dispatch Builder on `codex/gpt-6.3-astra` (`high`) or `antigravity/gemini-4-neon` (`xhigh`) and an independent cold Blind Verifier on `antigravity/gemini-4-neon` (`xhigh`) or `codex/gpt-6.3-astra` (`high`) if `POST /api/runs/:id/compose` escalates to `claude/opus-5-5` only.

## Verification & Authority
- Pass all package unit tests, Tear simulations, and headed browser checks across Light & Dark desktop (1440px) and phone (390px) viewports, verifying `organic`/`currents`/`caustics`, zero `lattice`/`contours` references, zero decorative arrow buttons, and working native links + standalone proofs.
- Independent fresh-context blind review required.
- Direct merge to `master`, deploy the updated `manaburn` Worker live, and report `SETTLED` on blind `PASS`.