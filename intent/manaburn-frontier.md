# Ship Manaburn frontier design-system upgrades to production

Publish Manaburn on `master` to `https://manaburn.mistystep.io` so every Misty Step product consumes the latest zero-dependency package and clean interactive library live.

## Scope on master
- **Visual field, quiet zones & imagery primitives (`src/field.mjs`, `src/primitives.css`):**
  - Keep AM halftone, FM blue-noise stipple, Bayer/Atkinson dithering, morphing Lagrangian particles, and shared ripple/curl/lens pointer forces as package primitives.
  - Keep the existing `mountField(box, canvas, theme, calmBox)` signature (no competing imperative `setCalmTarget` API) and harden `measureCalm()` internally: ignore `inert`, `[hidden]`, and zero-area elements; when `calmBox()` yields multiple visible elements (or default visible `[data-calm]` elements), compute their union rect; observe the currently resolved calm target with `ResizeObserver` (rebinding when the target node changes), plus passive `scroll` and `document.fonts?.ready` recalibration so route/tab switches, scrolling, and font loads never lose or drift the quiet zone.
  - Add a pure-CSS feathered quiet-surface rule (e.g. `.mb-calm` backed by `--mb-canvas`) in `src/primitives.css` so dense multi-column layouts and non-WebGL `dots`/`hatch` fallbacks get deterministic, compositor-native quiet zones without background bleed over copy.
- **Clean non-colliding view transitions (`src/motion.mjs`, `src/navigation.css`):**
  - Simplify `createSwapper.reveal` via subtraction so outgoing and incoming panels never coexist visibly over `.mb-field` (no overlapping transparent text walls or `scale(1.065)` curtain collisions): clear/unmount outgoing content before revealing incoming content with a crisp, interruptible entrance settle (`opacity` + minimal directional shift), respecting `prefers-reduced-motion`.
  - Stagger `::view-transition-old` and `::view-transition-new` in `src/navigation.css` so native View Transitions never cross-bleed transparent text over `.mb-field`.
- **Retire conflated `kit/portal/` & consolidate into `/library/`:**
  - Move the interactive `mountPrint` imagery/field study showcase into `/library/` where package primitives belong.
  - Delete `kit/portal/` (eliminating the sparse 5th microsite, the conflation of Manaburn with Misty Step, and the narrow-column `Applications` mid-word wrap in one subtraction), and keep a clean redirect from `/portal/` to `/library/` (or `/library/#print`) so existing links never 404.
  - Keep `brand/brand.json` and `brand/BRAND.md` intact as package data without adding a speculative `renderBrandKit` runtime viewer.
  - Keep spacing/radius tokens, Tone UI L0-L2 recessed cards, and the 4 animated navigation primitives intact with zero runtime dependencies and full OS-reactive Light/Dark parity.

## Verification & Authority
- **Builder verification (before isolated review):** Run `npm run build`, `npm test`, and `npm run check:browser` on `master` with zero skips or regressions, and serve the built preview for isolated verification.
- **Pre-merge isolated review (preview only):** Judge only the running preview surface across Light & Dark desktop (`1440px`) and phone (`390px`) viewports: verify `/portal/` redirects cleanly into `/library/`, the imagery/print study works inside `/library/`, rapid repeated view/tab switches over `.mb-field` never collide/double-expose text and hold quiet zones cleanly across single-column, multi-column, and scrolled layouts, zero mid-word display wraps, reduced-motion respected, zero console/page errors, zero horizontal overflow, and a plausible 404/broken-route check.
- **Settlement (after passing isolated review):** Merge directly to `master`, deploy `dist/` to `https://manaburn.mistystep.io` via `npx wrangler deploy`, confirm live HTTP 200 on `/`, `/library/`, and redirect from `/portal/`, and report `SETTLED` without pausing for human vote.
