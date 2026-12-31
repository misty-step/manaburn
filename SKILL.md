---
name: manaburn
description: Build on real @misty-step/manaburn primitives and gate a product in Chromium before review.
---

# Manaburn

**Import the system. Never redraw the specimen.** Start with MCP
`manaburn_catalog` → `manaburn_register({name})` → `manaburn_starter({register})`.
Run `manaburn_audit({target})` before review. Stdio command: `manaburn-mcp`.

1. Install `npm i github:misty-step/manaburn#master`. Verify the lock revision
   against `git ls-remote https://github.com/misty-step/manaburn.git refs/heads/master`;
   pin the returned SHA if stale. Or vendor the complete fresh `src/` as
   `/manaburn/`, fonts and licenses intact. Never import `kit/`.
2. Copy [the runnable starter](guide/starter/index.html), [CSS](guide/starter/phase.css)
   and [module](guide/starter/phase.mjs). Serve same-origin. Load `theme-init.js`
   before CSS. Use **both** `/manaburn/all.css` and `/manaburn/index.mjs`.
   Bundler equivalents:

   ```js
   import '@misty-step/manaburn/all.css'
   import { mountManaburn, mountViewTabs } from '@misty-step/manaburn'
   const kit = mountManaburn()
   ```

   Use one `kit.theme` including System. Mark spring actions `data-mb-press`
   and the optional sound button `data-mb-sound`. Call `kit.destroy()` on teardown.
3. Pick the task and longest real labels. On `<html class="mb">` choose a skin:
   - `data-manaburn-register="cantrip-particles"`: `mountParticles(canvas, 'wave')`,
     then `.set({shape:'sphere'})`. Keep the field off text and navigation.
   - `data-manaburn-register="teenage-engineering"`: `.mb-well`, `.mb-readout`,
     `.mb-key`, `mountRuler`. Orange signals state only.
   - Neutral by default; `data-register="instrument"` or `"editorial-ink"` remain available.
   - Or set `data-mb-palette="slate"` or use `createPaletteStore()` for product colors.

   Never import UI fragments. No raw CSS hex except two literals total on
   `--mb-brand` or `--mb-accent` with `/* manaburn-allow-hex */` on their line.
4. Wire `mountViewTabs` (navigation), `mountStageSplit` (stage) and
   `createIcon('paperclip')` (icons). No hand-drawn control SVGs. For gaps,
   import Lucide and retain `data-lucide` on the SVG. Reserve `data-brand-mark` for logos.
   Use [the component guide](guide/start.md) for other tasks.
5. Install Playwright in the consumer (`npm i -D playwright && npx playwright install chromium`).
   Run `npx manaburn-check` and **`npx manaburn-audit <path-or-URL>`**.
   Audit unbundled package bytes at the installed revision. Require zero
   findings at 1440×900 and 390×844, Light and Dark. Reverse tabs,
   resize and dismiss Stage, try keyboard and touch, flip OS theme and reduced motion.
   Inspect the screenshots. Fix shared faults upstream, not with a local fork.
