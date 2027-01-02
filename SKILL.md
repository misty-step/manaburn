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
   `/manaburn/`, fonts and licenses intact. Never import the playground (`kit/`).
2. Copy [the runnable starter](guide/starter/index.html), [CSS](guide/starter/phase.css)
   and [module](guide/starter/phase.mjs). Serve same-origin. **All or nothing:** `kit-init.js` in
   the head, then `kit.css`, then one `mountKit()` for theme, palette, sound and `<button data-mb-press>` feedback. Import
   every name from the root: `import { mountKit, mountViewTabs } from '@misty-step/manaburn'`.
   Never load a part such as `primitives.css` or `table.mjs`; the audit rejects it.
3. Pick the task and longest real labels. Keep `<html class="mb">` and
   express the product inside the kit: a register, a palette or `--mb-*` roles set to tokens. At most
   two raw hex values, on `--mb-brand` or `--mb-accent` only, carry `/* manaburn-allow-hex */`. Choose:
   - `data-manaburn-register="cantrip-particles"`: `mountParticles(canvas, 'wave')`,
     then `.set({shape:'sphere'})`. Keep the field off text and navigation.
   - `data-manaburn-register="teenage-engineering"`: `.mb-well`, `.mb-readout`,
     `.mb-key`, `mountRuler`. Orange signals state only.
   - Neutral by default; `data-register="instrument"` or `"editorial-ink"` remain available.
4. Wire `mountViewTabs`, `mountStageSplit` and `createIcon('paperclip')`. No hand-drawn control SVGs. For gaps,
   import Lucide and retain `data-lucide` on the SVG. Reserve `data-brand-mark` for logos.
   Decisions, receipts, live rails and folded detail: [cockpit](guide/cards/cockpit.md). Presses, reorders and films: [motion](guide/cards/motion.md).
   Use [the component guide](guide/start.md) for other tasks.
   **The app's own look lives in `design/`** (`npx manaburn init-design`; [example](guide/app/design/kit.mjs)). Add a component
   there with a storyboard state and a reason in `brand.json`. Elsewhere, only arrange.
5. Install Playwright in the consumer (`npm i -D playwright && npx playwright install chromium`).
   Run `npx manaburn-check` and **`npx manaburn-audit <path-or-URL>`**.
   Then `npx manaburn storyboard --check` and `npx manaburn-audit --strict`.
   Require zero findings at 1440×900 and 390×844, Light and Dark. Reverse tabs,
   resize and dismiss Stage, try keyboard and touch, flip OS theme and reduced motion.
   Inspect the screenshots. Fix shared faults upstream, not with a local fork.
