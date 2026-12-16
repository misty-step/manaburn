# Ship Manaburn frontier design-system upgrades to production

Publish the merged Manaburn frontier design-system upgrades on `master` to `https://manaburn.mistystep.io` so every Misty Step product consumes the latest zero-dependency package and portal live.

## Scope on master
- **Visual field & imagery primitives:** AM halftone, FM blue-noise stipple, Bayer/Atkinson dithering, morphing Lagrangian particles, and shared ripple/curl/lens pointer forces exposed as package primitives and showcased at `/portal/#imagery`.
- **Spacing, surfaces & navigation:** 6-question spacing & concentric corner-radius tokens, Tone UI L0-L2 documentation + recessed nested cards, and 4 animated navigation primitives (morphing menu, bouncy bar, expanding pill, sliding drawer) with `prefers-reduced-motion` support.
- **Brand kit & portal:** DTCG `brand/brand.json` + 7-chapter Brand Portal (`/portal/#brand`) plus Quiver/Astra asset authoring guides, keeping zero runtime dependencies and full OS-reactive Light/Dark parity.

## Verification & Authority
- **Builder verification (before isolated review):** Run `npm run build`, `npm test`, and `npm run check:browser` on `master` with zero skips or regressions, and serve the built preview for isolated verification.
- **Pre-merge isolated review (preview only):** Judge only the running preview surface across Light & Dark desktop (`1440px`) and phone (`390px`) viewports: verify `/portal/#imagery`, `/portal/#brand`, navigation transitions, reduced-motion behavior, zero console/page errors, zero horizontal overflow, and a plausible 404/broken-route check.
- **Settlement (after passing isolated review):** Deploy `dist/` directly to `https://manaburn.mistystep.io` via `npx wrangler deploy`, confirm live HTTP 200 and updated portal routes, and report `SETTLED` without pausing for human vote.
