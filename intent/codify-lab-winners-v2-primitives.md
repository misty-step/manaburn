# Codify Verified Lab Winners as First-Class Manaburn v2 Primitives

## Why
Across Phaedrus's blind calibration waves (`lab-wave2` `3eafef84`, `LAB-3`, `LAB-4`, `LAB-5`), clear visual and interaction winners emerged that break the flat-beige monoculture and embody *"text as a last resort"*. Codify those winners cleanly into reusable, OS-default Light & Dark Manaburn primitives so every Misty Step product and Overmind cockpit inherits them directly.

## First-Class Primitives to Ship (Light & Dark OS-Default, Reduced-Motion Safe)
1. **Expressive Surface & Palette Pairings (`lab-wave2` 4/4 landslide):**
   - Rich tactile figure-and-field surfaces and bold, high-contrast Light & Dark accent pairings (beyond flat beige) documented with live interactive specimens.
2. **Fluid Table:**
   - Gliding row transitions on sort, live-guide column resizing, Shift-click / keyboard selection, tabular numerals, optional inline micro-charts/sparklines, gliding 2D cell focus ring, and zero-jump row expansion.
3. **Drawn Interactive Pulse/Fork Workflow Canvas (`LAB-3 B`):**
   - Tactile hand-drawn/vector canvas primitive for branching agent/product workflows with animated edge pulses and interactive node inspection.
4. **Drag-to-Filter Interactive Data Scrubber (`LAB-3 C`):**
   - Direct-manipulation pointer/touch drag scrubber filtering dots/events/time windows live with crisp readout and keyboard support.
5. **Scrubbable Living System Graph (`LAB-5 A + C`):**
   - Play/Pause + timeline scrubbable system topology with **explicit, unmistakable visual glyphs distinguishing Code (deterministic), Model (AI), and Owner (human decision) nodes**.
6. **Dither / Stipple Visual Surface (`LAB-4 C`):**
   - Refined monochrome/duotone stipple, AM halftone, and dithered surface treatments with crisp foreground typography (zero flat-gradient slop).
7. **Signature Footer Primitive:**
   - Expressive, grounded architectural/editorial footer with **high legibility and crisp motion** — **hard content law: ALWAYS spell out `"Terms of Service"` (NEVER `"TOS"`), and NO slow rocking-wave floaty text!**

## Constraints & Scope
- Keep existing `@misty-step/manaburn` exports backwards-compatible and `SKILL.md` (`42b8284c`) accurate (update `SKILL.md` lightly only to mention the new exports!).
- Every primitive must default to OS `prefers-color-scheme`, react live to system theme changes, support complete Light and Dark themes, honor `prefers-reduced-motion: reduce`, and stay crisp at `1280px` & `390px`.
- Verify consumer import safety and unit/browser tests cleanly.

## Acceptance Criteria
- All automated tests & browser checks pass (`node bin/manaburn-check`, `npm test`, live Chromium Light/Dark checks).
- Independent blind verification confirms all 7 primitives render crisply on `1280px` and `390px` in Light & Dark, `"Terms of Service"` spelled out (zero `"TOS"`, zero rocking-wave text).
- Released with bumped semver tag and updated live specimen gallery (or exact GitHub auth error surfaced cleanly in run proofs if Boat's managed GitHub token hits HTTP 401 again!).
