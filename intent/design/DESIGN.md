---
version: "0.12"
arms: 1
name: "Manaburn"
description: "Accessible neutral Light/Dark fallback tokens on :root, shared spacing/motion/particle mechanics, self-hosted IBM Plex + Instrument Serif fonts, and explicit opt-in stylistic registers (instrument, editorial-ink) or product-native overrides — with full System/Light/Dark theme support everywhere."
colors:
  light:
    canvas: "#F5F5F5"
    surface: "#FFFFFF"
    surface-inset: "#EAEAEA"
    float: "#FFFFFF"
    ink: "#171717"
    muted: "#525252"
    line: "#C4C4C4"
    line-strong: "#6B6B6B"
    accent: "#0E6E6B"
    accent-text: "#005F5D"
    accent-secondary: "#3A51A3"
    cta-bg: "#171717"
    cta-fg: "#FFFFFF"
  dark:
    canvas: "#101010"
    surface: "#161616"
    surface-inset: "#090909"
    float: "#222222"
    ink: "#F2F2F2"
    muted: "#ADADAD"
    line: "#3C3C3C"
    line-strong: "#8F8F8F"
    accent: "#4AC7BE"
    accent-text: "#5CD6CC"
    accent-secondary: "#94B0FF"
    cta-bg: "#F2F2F2"
    cta-fg: "#101010"
typography:
  display:
    fontFamily: "IBM Plex Sans"
    fontWeight: 500
    lineHeight: 1.08
    letterSpacing: "-0.02em"
  body:
    fontFamily: "IBM Plex Sans"
    fontWeight: 400
    lineHeight: 1.55
  mono:
    fontFamily: "IBM Plex Mono"
    fontWeight: 400
    lineHeight: 1.45
    fontVariantNumeric: "tabular-nums"
theme:
  default: "system"
  supports: ["system", "light", "dark"]
  liveSystemUpdates: true
  fouc: false
---

# Manaburn

Derived directly from the live `mistystep.io` implementation (`app/umber-gable.css`), locked as the shared Misty Step house design system (`@misty-step/manaburn`) for **Scry**, **Spellbook**, **MistyStep**, **Overmind**, and **Cantrip** (with room for tasteful product variation via CSS custom properties and package controls).

## Upstream-first package contract

`@misty-step/manaburn` is the single upstream source of truth for Misty Step's shared visual, motion, living-field, and component craft across Scry, Spellbook, MistyStep, Overmind, and Cantrip. Any shared visual, motion, or component refinement **must land directly in `misty-step/manaburn` first** and be consumed downstream by updating the package dependency — never patched ad hoc or forked inside consuming applications. Consuming apps customize through documented `--mb-*` custom properties and package APIs (`mountSurface`, `mountField`, `mountSegment`, `createTheme`) rather than overriding or copying internal styles.

## How to use this contract

Start with the reader's job: who is here, what they must decide, and what would change their mind. When two rules pull apart, the earlier one wins:

1. Facts, units and states stay true.
2. The reader's question and its answer come first.
3. The product keeps its own subject, name and voice.
4. Manaburn supplies type, space, surfaces and feedback.
5. Decoration goes last, and goes first when space runs out.

Every border, color and movement needs a reason you can say in one sentence. If you can't, remove it.

### The first screen

Check these at 1440 × 900 and 390 × 844, in Light and Dark, before anything below the fold:

1. **One focal point.** The answer, the decision or the working tool is the largest thing on the screen.
2. **Real content.** Show the product's own data or work. No stock panels, invented numbers or filler art.
3. **One primary action.** Its label is a verb and an object: “Send invoice”, never “Submit”. Everything else is quieter.
4. **Type and space before boxes.** Group with the spacing scale and hairlines. A frame marks something that stands alone.
5. **Plain words.** Say what happened and what to do next. Internal IDs stay in a folded trace.
6. **Readable and reachable.** Quiet text clears 4.6:1, rows are 44px tall with 12px beside their words, type follows the reader's text size, and nothing scrolls sideways.

Cygnus tested six first-screen rules against no skill at all: 48 of 48 gates passed, with 6 wins, no losses and 2 ties (one-sided sign test, p = 0.016). Eight pairs is a small trial. Its record isn't in this repository, so the rules above are this contract's wording of that idea, not the tested text.

`manaburn-check` catches vague labels, leaked IDs, tight rows and type that ignores text size. `manaburn-audit --strict` measures contrast and overflow in the page. Focus, truth and restraint need a person.

## Core Principles

1. **System-first Light & Dark everywhere:** Default to OS `prefers-color-scheme`, react live when the OS setting changes (unless the visitor explicitly toggled a theme), and provide a clean Light/Dark toggle on every route with zero flash of wrong theme.
2. **Neutral fallback & product-owned registers:** Unqualified `:root` ships an achromatic, WCAG-verified neutral fallback (`#F5F5F5`/`#FFFFFF` light, `#101010`/`#161616` dark, `#171717`/`#F2F2F2` ink, `#0E6E6B`/`#4AC7BE` accent) so no product is forced into warm cream paper or cool-slate monoculture. Products author their own `--mb-*` palette and register, or opt explicitly into `data-register="instrument"` or the literary `data-register="editorial-ink"`.
3. **Self-hosted typography:** Unqualified `:root` sets `IBM Plex Sans` for display (`500`) and prose (`400`) alongside `IBM Plex Mono` for measurements and tabular figures. Self-hosted `Instrument Serif` stays bundled for explicit literary opt-in (`data-register="editorial-ink"`) and the Manaburn wordmark. Zero cross-origin font requests.
4. **Tactile craft & ergonomics:** High-contrast primary CTAs, balanced neutral corners (`10px` cards, `8px` buttons on `:root`, overridden per register), `1px` hairline dividers, plain action labels with zero decorative arrow icons or glyphs (`→`, `↗`) on buttons and interactive links, `>= 44px` tap targets on mobile, `0px` horizontal overflow at `390px`, and `prefers-reduced-motion` honored cleanly on the interactive halftone dot field.
5. **Less-is-more living field restraint:** Build on `organic`, `currents` and `caustics` with distinct silhouettes, time evolution and touch responses. Default to smaller round dots (`70%`), calmer drift speed (`60%`), and subtle resting energy (`80%` intensity, quieter resting density) that wakes up smoothly on pointer interaction, pokes, or dial adjustment.

Choose a field by its silhouette and response. Organic gathers pools of ink. Currents traces streams. Caustics catches points of light. The three stills must remain distinct when motion is off.

## Library and print studies

Manaburn is a library of components and motion. Its own emblem takes the slant of the studio mark into the landscape of the cover. Pair Ridge with Book, the upright Instrument Serif study. Keep the name on one line. The cover owns its warm paper, ink and vermilion even when a visitor has tuned an example. Leave paper between the emblem and the moving field. Compare proposals at cover, header and favicon sizes against the same landscape. Keep a mark still when the pointer crosses it. The Misty Step mark belongs to the studio. Preserve its original files.

Lead with two choices. Use the real selection spring for category changes and separate the navigation from the work with paper tones and rules. Reserve a button’s footprint across states. Resolve dots into type line by line from the leading edge. Never paint two panels at once over the field: the outgoing panel leaves before the incoming one settles in with opacity and a 12 px shift, and native route transitions fade the old page out before the new one arrives. Allow 320 ms for a print to replace its neighbour. Keep Previous and Next available throughout so a press interrupts the settle. The panel can open promptly while the ink takes a little longer to settle. A slider needs one clear axis and a steady thumb. Use a round thumb. Let short diagonal strokes fill in sequence across the rail. Keep a continuous line available for quieter controls. Settle to crisp, selectable type. Give plain forms quiet feedback and keep reduced motion immediate. Put the actual component or motion in the middle of the page. Give it room for changes in size and state. Keep the index close and the selected example addressable on its own. A reviewer should be able to keep private notes against individual examples and take them away as one file.

Develop each identity inside its own product. Manaburn supplies material, typography, a proof at multiple sizes and a portable brief. A clinic opens on today’s visits, a ferry on the next boat, a repair shop on what is ready. Try each mark beside its name on that surface, then shrink it to a tab icon. Keep the same hierarchy, focus and feedback when changing the mark, face, ink and field. Bring repeated needs back into Manaburn. The product owns its name, assets and voice.

Look at the horse in [Praveen Kumar’s dither studies](https://x.com/praveenisomer/status/2132075562583646598). The head reads at thumbnail size. The shoulder breaks up until there is only paper. Try this in one ink, leaving the highlights unprinted. Keep detail at the silhouette and give each subject a recognizable edge.

Try the transition on a cold phone, adapting the [AI for UI prompts](https://aiforui.dev/prompts) to this library. Disable cache, slow the connection, and open Motion from the cover. Watch for a false selection, a font change or an example that jumps after it appears. Repeat by keyboard, reverse direction mid-transition and repeat with reduced motion. Record the first usable frame and layout shifts before and after changing the design.

Use the halftone to connect different media. In the print studies, preserve the detail of the subject with a fine, lighter screen, transitioning to larger, stronger marks in the surrounding space. Leave the original print available to compare. In Switchyard let the train follow the rails cleanly. The moving carriages supply the action.

## Art direction under study

Explore the relationship between the living field and the material that carries an image. Try the scale of a tiny witness in a vast world, the structure of a single wing and the marks left by the printing surface. Test motion as a change in the subject itself. The gallery should give different media equal room to argue their case. Keep the original cover and separate the studies from the consumer package.

A starting point to try in the [visual atlas](https://manaburn.mistystep.io/atlas/guide.html) is a woodblock landscape with one halftone transition. In *Lantern wake*, warm blank paper becomes mist. The blue-green river breaks into dots along the ferry’s wake. One vermilion lantern fixes the scale. Keep the light, the hierarchy and the change in marks across products. Find a fresh subject in each product’s work. A footpath through shelves suits a search tool. A flock unfolding from a gramophone suits a recorder.

## One shell

Every page wears the same bar and the same closing scene, stamped in from `kit/shell/` at build time so nothing arrives late. The bar names six places people look for: Specimens, Components, Palettes, Glyphs, Particles, Craft lab. More holds the rest. On a phone one Menu holds everything. The rider's valley closes each page at day and at night, with a flock that is a living glyph. Under a custom palette the valley is reprinted in that palette's inks.

## One page frame

`kit/shell/page.css` is the page between the bar and the closing scene. A second bar, 60 px high, says which part of the page or which view you are in, and its choices are always the same pills. The page then opens with its name, one plain sentence and at most three actions. Sections follow with one heading size and one rhythm. Anything you can play with sits on a framed stage with its settings to the right, or below on a phone. Code sits on one card. A new page starts from these parts and adds only what is its own. The bar leaves with its page, so it never covers the closing scene. The build refuses a page without the shared bar and footer. The few that stand alone are named in `STANDS_ALONE` in `scripts/build.mjs`.

## Front page

The front page is the emblem and name over the valley, one sentence and two ways in. Phaedrus kept it on 22 December 2026 over three replacements, so improve it in place and do not design another. On a desktop its index runs along the ground of the valley. On a phone the index follows the picture, so the rider stays clear.

## Any four colors

Paper, ink, accent, second. At night ink becomes the paper and paper becomes the ink. Hue is the person's choice and survives; lightness gives way to reading. When a color moves, say so plainly and show both.

## Playground

At the root, place the signature, a short line about the system and the entrances to Components and Motion above the river valley. The rider crossing between ridges is the site’s closing image. Compose the credit, secondary destinations and artwork together. Blend day into night through the landscape as well as the living halftone. Keep the full painting legible on phones. Place advanced tuning with the page examples.

Studio at https://mistystep.io/ is the visual reference and opening composition for `/#kit`. Match its floating mark, segmented navigation and primary action, the scale and line breaks of “Tools and games we run *every day.*”, the field fading around the type, and the asymmetry of the four-product index alongside the Advisory invitation. Preserve the real content, movement, whitespace and responsive reflow. The headline sits directly on the canvas. Compare at equal viewport sizes with the tuning controls hidden.

Studio's native pairing is warm paper with drifting ink and vermilion `organic` halftones. Advisory at https://mistystep.io/advisory pairs slate with luminous `caustics` ridges around the engagement ladder. Overmind views default to `currents`. Make both Studio and Advisory complete looks easy to recall. A dark Studio keeps the `organic` forms. A light Advisory keeps `caustics`. System remains the default. Changing the app or page must never silently discard a design experiment.

The page being tuned gets the space. Keep controls quiet, organized by what changes, and independent of the specimen's styling. Let me focus on just the page and bring the controls back without losing my place. On phones keep the effect visible while tuning. Prefer direct manipulation, meaningful units, a way back to individual defaults and a short path to the controls for the element I am looking at. Use plain actions, inline feedback, a single drawn theme control and no modal inspectors.

Spellbook reads like a well-set field guide. Overmind uses compact rows and aligned figures. Carry the same material, typography and tactile feedback into actual components and their states. Avoid wrapping every view in the same card.

## Shipped playground

- **Frame.** The page being tuned sits in a framed stage under the shared page opening, almost one screen high, with a 360 px controls panel on its right. At 760 px and below the stage takes the full width and the panel is a bottom sheet at `min(48svh, 440px)` that starts closed and stays in reach while the stage is in view. On short screens the sheet contents scroll together below the dock. `Hide controls` slides the panel away (240 ms drawer ease) without losing its tab or scroll; the dock (theme icon and `Show controls`) then floats mid-right on desktop and anchors in a 52 px surface strip below the stage on phones, with a sliders icon and `Tune` to reopen. The panel keeps the package defaults: tuning never restyles it.
- **Studio and Advisory.** Recreated at the live proportions with tuning hidden: 64 px header (60 px under 640 px) with the mark pill, the Studio/Advisory segment (80/98 px buttons on the tuned spring) and `Scope a build`; the headline at `clamp(48px, 6.7cqi, 100px)`, leading .93, tracking −.018em, max 16ch, directly on the canvas; the four-product index (1.45fr) beside the always-slate Advisory door (1fr), 12 px apart, max 1000 px; the mono footer, which waits below the fold because the header and page fill the first screen. Advisory shows the three-rung ladder (middle rung tinted) and `Request a …`, whose label follows the chosen rung. Header controls are 40 px on desktop as on the live site and 44 px on phones. Navigation belongs to the browser: every page link—verified public outbound destinations (`Chrondle`, `Linejam`, `Cantrip`, `Book a call`, `Privacy`, `Terms`, `llms.txt`), standalone proofs, and internal `#kit/<view>` routes—follows native browser navigation with no stage link interception or per-link allowlists, while inquiry CTAs remain non-submitting preview buttons and all page subresources stay self-contained under the strict CSP.
- **Views.** The illustrated Cover (appearance control in its header), Studio, Advisory, Spellbook search (results expand to skill detail, safe wrapping at 160% Mono on phones), Spellbook field guide (a long read kept clear of decoration), Overmind inbox (row titles open the run), run detail with interruptible actions and evidence, ledger (sortable, filterable table with totals), settings (validated form with interruptible save), Components (every shared primitive in motion: Day/Week/Month spring selection, waiting/cancel/failure/recovery/empty/returning lifecycle, sharp-through-pill press depth) and Brand kit (one visual grammar across marks, field-echo glyphs, waiting cadence and whole-page fields alongside familiar drawn icons and two standalone consumer proofs). App views use their product's top bar and never wrap the page in one card. The field's quiet area covers the hero on Studio and Advisory and the whole page column elsewhere.
- **Panel.** `Tune`, `Compare` (disabled until there is something to compare; `Show edits` while pressed), then seven tabs in two balanced rows of four and three (one row on wide, short sheets). Each of Page, Color, Type, Space, Buttons, Field and Share remembers its scroll position. Keyboard shortcuts at the start of the document are `Skip to page` and `Skip to controls`. A dot marks tabs with changes. One mono status line carries feedback and `Undo` after a bulk reset, original look, or product identity recall. Every control has a mono uppercase label, its value in meaningful units, and a reset glyph (44 px hit area) once it differs from the default. Unavailable options are disabled with a one-line reason (background off, halftone-only, reduced motion, weights a face does not ship, comparing).
- **Page tab.** The views grouped by product, `Studio original` (Studio in Light), `Advisory original` (Advisory in Dark), two distinct package-driven **Product identities** (`Folio · Currents` and `Instrument · Caustics`), and `Find controls for an element`: the next click on the page opens and focuses that element's controls. Hovering or focusing any control traces the elements it changes with a dashed accent outline.
- **Settings.** Color: twelve WCAG-verified expressive accent presets, then canvas, surface, text, accent and divider (with strength) for the theme showing, each with contrast feedback; small accent text is derived to keep 4.5:1. Type: face, size, weight, leading and tracking for display, body and metadata. Space: reading width, margins, gaps, padding, row height, corner radius, stroke, elevation. Buttons and motion: shape (0–24 px sharp through pill), size (44–60 px), press depth, transition timing, spring stiffness and damping. Field: Halftone, Dots, Hatch, Still or Off; three living behaviors (`Organic`, `Currents`, `Caustics`) and a `Page` setting that follows the example with distinct kinematics, pointer response and poke response; dot spacing and restrained default size (`70%`); density/forms (`5`); calmer default speed (`60%`); ink and accent balance; subtle default intensity (`80%`); quiet area; lens and ripple strength and reach.
- **Share tab.** The link (view plus changed settings and theme, no form input or URL query) with `Copy link`; the exported CSS and JSON with `Copy CSS` and `Copy JSON`; the package-only consumer recipe (`Copy package code`) plus direct links to the isolated Folio and Instrument standalone proofs (`examples/folio.html`, `examples/instrument.html`); `Reset everything`.
- **Comparing** shows the starting point (defaults, or the design a link opened) on the page and field with every control disabled; edits, the page and its task state return unchanged.
- **Theme.** One 44 px icon button cycles System (half disc), Light (sun), Dark (moon); its label names the current state and the next. Palette and field form are independent: a dark Studio keeps `organic`, a light Advisory keeps `caustics`.
- **404.** `Page not found` on the shared page frame, with the front page and the components as ways back.

## Identity in a consuming product

Start in the product repository with a real task, its vocabulary and the smallest place its mark must fit. Collect one object, one verb and one feeling specific to that task. Sketch their silhouettes in one ink. Reject anything that depends on color, a gradient or a large canvas to be understood. Try the strongest mark alone at 16 px, in a header at 32 px and next to the full name on paper and slate.

Use the [identity kit](https://manaburn.mistystep.io/library/#identity-kit) to test a name and a local raster proof. Hold two choices steady while changing one. Book gives a long name narrow proportions, Sans suits compact controls and Mono emphasizes measured intervals. Set the gap by eye against the first letter. Take the brief back into the product and check both themes, an unfamiliar long name and the smallest real screen.

Keep Manaburn’s type hierarchy, surface contrast, focus, feedback and reduced motion. Vary the subject, silhouette, lettering, accent and print together. Use the atlas as a reference for material and composition. The product owns the final vectors, exports, usage rules and accessible name. Confirm the result in a working header and at the end of a real page.

## Product footer

For public products, default to an image made for the page. Generate a wide original with Nano Banana 3 or the studio’s current image model. Choose a subject and a viewpoint that belong to the product. Leave type and navigation out of the artwork. Art-direct the still first, then dither it in the product’s own inks. Test the narrow crop and both themes at their delivery sizes. Preserve a quiet area for the links.

Add motion or pointer response only when the static print already works. Let the still carry the full composition for reduced motion and touch. Keep long-running effects pausable. Ship an optimized local asset with intrinsic dimensions and a meaningful fallback when the image is informative.

Use a compact row for utilities and an editorial ending inside the article measure. For a public page, consider the last viewport alongside the first. Leave room below the links for an illustration that could only belong to this product. The text stays on a calm plane and the art reaches the bottom and both edges. Keep the focus visible and the navigation usable even when the image fails.

The Brand kit’s Footers section links to the finished standalone examples. Folio’s reading landscape follows a small sail between cliffs of paper. Instrument ends with a radio telescope under a cobalt sky. The anchor at the end of each page is `#footer`. Use a full-width `.mb-footer-illustrated` with a product heading and navigation, a quiet `.mb-footer` row for the return link and studio credit, and a decorative `.mb-footer-art` image. Each product owns its framing, palette and artwork. Keep the body’s halftone clear of the print.

Folio’s sun becomes a moon when the resolved theme is dark. Instrument keeps the night sky in both themes. Preserve the boat, dish and foreground when cropping. A direct visit to the desktop footer should reveal the bottom edge of the print.

Use `.mb-footer` on a native footer inside the product’s reading measure. A single hairline closes the content. Product links come first in ink, with a fine underline. A trailing `.mb-credit` uses muted body type at 0.8125rem before scaling, with only the studio name underlined. Let it wrap below the product links when space runs out. In Spellbook the closing line reads `Filed under Method`, `Search all skills`, then `By Misty Step` with `Misty Step` linking to https://mistystep.io. No studio mark, badge or call to action.

## Registers

Structure and behaviour are shared by every Misty Step product: the spacing scale, 44 pixel targets, rails, segments, springs, focus, System/Light/Dark parity, particles and the field. Unqualified `:root` provides accessible neutral fallback roles (achromatic light and dark surfaces, IBM Plex Sans display, balanced corners) without locking products into either broadsheet cream or cool-slate monoculture. A register changes only the skin: palette, display lettering, corners, stroke and press depth. Neither built-in register is forced by default (`registers.default: null`): `instrument` is an explicit high-contrast opt-in for instruments and dashboards (near-black ink on cool stone or near-white on carbon, cobalt accent and solid cobalt call to action, IBM Plex Sans 600 display with tight tracking, 2 to 4 pixel corners and a deeper press), and `editorial-ink` is an explicit literary opt-in for archival reading surfaces (warm archival paper and slate, Instrument Serif display, vermilion, round pills). Neutral `:root` and both registers meet 4.5:1 for body, muted and small accent text across all four surfaces and hover/press washes in both themes. A product overrides `--mb-*` roles in its own stylesheet for a product-native look, or opts into `data-register` on `<html>` or an `.mb` wrapper; the library compares the opt-in registers side by side and can wear Neutral, Instrument, or Editorial ink. The Manaburn wordmark keeps its own lettering under any register. Products author further registers in their own stylesheet rather than adding presets here. Automated regression protection runs via `npm run check:unslop` (`scripts/check-unslop.mjs`), enforcing Misty Step’s calibrated 18-rule Chrome UI Unslop gate across 1440×900 and 390×844 in Light and Dark (0 broadsheet triggers, 0 CTA baseline drift, 0 horizontal overflow, and 0 WCAG AA contrast violations on neutral `:root`, alongside verified explicit `editorial-ink` opt-in and `.mb-neutral` isolation).

`systems-schematic` is for diagrams, traces and system maps: pitch black or bright paper, square corners, a large tight headline, sky blue for the signal and copper for caution. `quiet-stationery` is for letters and slow reading: warm paper by day, soft obsidian by night, blue-black ink and wider gaps. Both take `data-manaburn-register`.

## Briefs, charts and diagrams

Order a brief with type, columns, hairlines and space. A margin note belongs beside its sentence, and under it on a phone. A pinned stage lets the page scroll at its own pace. A box marks something that stands alone, and never sits three deep.

Print the name and the number beside the mark, so nobody has to match a legend. Marks clear 3:1 against every surface, wires 2:1 and words 4.5:1, hovered and pressed too. Quiet a label by its ink, never by fading it. Status colors always come with a word. Take both halves of a pair, so a tint never meets an ink it was not solved with.

## Misty Step footer

The studio’s classic footer closes a product the way mistystep.io does: a rule, the three-bar mark with © and the year linking to https://mistystep.io, an optional mono “Printed with Manaburn”, and the site links with optional icons, over a faint 6 pixel dot screen that strengthens toward the bottom. It always sits below the fold. `.mb-page` is a `min-height: 100dvh` flex column and `.mb-page-main` fills at least one viewport, so a short page still opens on content alone at 1440 × 900, 1280 × 800 and 390 × 844. On narrow containers the row stacks and the site links fall into two columns.

## Rails

A rail's collapse button has one home: the last row of the rail, in the icon column. It sits on the same pixel open or collapsed and never drops below the logo. Controls that share the foot (a theme switch, an account) stack above it in a column in both states, so nothing refolds around it. The active row has one cue, its tile and its coloured icon; collapsed, that is a single square centred on the rail with no trailing dot, count or badge beside it.

## Ambient field and play

Games and playful apps may sit on the ambient dot field: a quiet phosphor grid, resting ink at about 16% opacity, that catches a little accent light now and then, leans away from the pointer and ripples where it is pressed. It stays behind the content, never takes the pointer, and holds still under reduced motion. Use it on a title screen, a lobby or an empty state, not behind long reading. Tactile feedback is small and earned: a squash on press, a pop for a right answer, a damped shake for a miss, a staggered deal for a new hand and sparks only for a real win. Every one of them also says its result in words, because reduced motion keeps only the fades.

## Specimens

The cover’s rider, the atlas and print plates, the invented product marks and the Folio and Instrument scenes are specimens of the house family. They live only on the docs site and are labelled as references. The package carries no illustrations or photography, so no product can pick one up by installing Manaburn. Each product commissions or generates its own subject.

## Small halftones

Preserve the ink at the center of each dot when a canvas cell is larger than its physical pixel footprint. Folio’s 65% dots must remain visible and responsive on a 390 px, 1× screen. Keep the crisp pixel grid at native size and when enlarging.

## Native controls

The kit turns native feedback on for the whole page with `mb-feedback` on the root. Links and choices tint in 120 ms. Buttons press by 3% in 160 ms without double-pressing `.mb-pill` or `.mb-lift` primitives. Native disclosures open and close in 220 ms. Dialogs and popovers travel six pixels as they fade, with no delay before input. Option inputs inside `.mb-option` deduplicate focus rings cleanly. Reduced motion keeps immediate feedback. Leave continuous motion and content choreography to the product.

## Cockpits, briefs and films

Lead with one decision a person can read in nine seconds: the ask, one reason, at most three facts, the answer. Fold detail under a line that already answers most readers. Say what shipped in one line. Show live work on one clock, with a shape and a word for every state; a bar or a row moves only when its number does. Never pulse a dot.

A button sinks and returns on the same 160 ms ease-out, never past its mark. A full row holds still and answers with its wash: one that shrank would slip out from under a finger near its end, and the click would be lost. Everything that travels settles on a spring that doesn’t visibly bounce. Arrivals take up to 280 ms and departures 180. Whatever is moving can be turned around from where it is. A film of the product takes its positions from the same springs, frame by frame.

## Select and popovers

A select is a field, not browser chrome. The Manaburn select keeps the native element as the value of record and draws a field in the input’s shape with a quiet chevron. Its list opens from the field’s edge at least as wide as the field, stays below while it can scroll there and flips above only when it cannot. Rows are 44 pixels. One check in the accent marks the chosen option; the row under the pointer or keys takes an 8% ink wash. Focus stays on the field. Typing jumps to a label, Escape leaves the choice alone and the list closes the moment a choice is made.

Popovers grow from what opened them. They start at `scale(0.95)` and transparent with the transform origin on the trigger, settle in 180 ms on a strong ease-out and leave faster than they arrive. Nothing starts from a zero scale. A second press reverses from the current frame. A submenu opens after a short rest and forgives the diagonal: a safe triangle from the pointer to the submenu’s near edge, narrowing as the pointer travels, holds it open and keeps the rows it crosses from opening their own. Once one menu in a row is open, the next opens at once and the switch is immediate. Where a submenu has no room beside its menu, as on a phone, it stacks below the whole menu (or above it), indented under its row, so every command in the menu stays readable. Escape closes one layer at a time. Reduced motion opens and closes without travel and settles anything already moving.

## Original extraction reference

These notes describe the Umber Gable source, including historical names and interactions. The Manaburn playground replaced the specimen UI and its inspector drawer; its Studio and Advisory views recreate the live doors.

Source: `misty-step/misty-step` master at `33441f854a337cd1cee92a46fd64c1cc7798a1f9`. The source design contract above is preserved. The standalone package exposes its roles in `src/tokens.json` and `src/manaburn.css` (`--mb-*`).

- **Theme and doors are independent.** The source implementation ties Studio to paper and Advisory to slate (using slate-blue accents). The package lets either door use either palette: vermilion remains the editorial accent in both themes; slate-blue remains available as dark's secondary accent and colors Advisory's dark `caustics` field. The independent System/Light/Dark controller and appearance picker implement the contract in this document; they were not present in the source Umber Gable chrome.
- **Chrome and surfaces.** The source mark/door/CTA layout, display proportions, editorial index, three-card Advisory grid, mono footer and right/bottom sheet translate into scoped CSS primitives. A 16 px card, 20 px sheet, 1 px rules and 44 px controls resolve the source's varying sizes against the package intent. No inquiry form, backend, links or analytics from the site are copied.
- **Type and mark provenance.** All seven WOFF2s and both OFL notices come directly from `app/fonts/`, and the CSS faces come from `app/globals.css`. The playground preloads both mark variants and loads all seven local faces through `@font-face` and `document.fonts.load`, then remeasures the field's calm region once the faces settle rather than hiding the entire page behind the source React font gate. There is no standalone SVG in the source tree: `src/mark.svg` is the exact SVG string fixture in `lib/design-tokens.test.ts`; the dark variant is the unmodified output of the same upstream `lib/mark.ts` serializer with its dark fills. Both omit the separate favicon serializer's embedded stylesheet. Geometry, fills and bytes are not redrawn or normalized.
- **Motion and CSP.** The original Bayer shader, pointer lens, ripples and 240 Hz spring integrator are vanilla ESM. Canvas dimensions are set via canvas properties and its external stylesheet; segment motion uses the Web Animations API instead of inline styles. UI transitions use 120–280 ms; the field retains the source's longer optional seam. Reduced motion snaps controls and renders one static halftone frame per state or size change.

## Print study and product surfaces

The print study lives in the library at `/library/#print`; the retired Brand Portal redirects there. Manaburn is the package, not Misty Step’s brand site. Keep the studio mark still. Let the print carry motion. Compare processes at a fixed crop and ink, then change the subject. A regular screen varies dot area, stipple varies point density, dithering trades tone for binary ink, and particles retain identity as the picture changes. Leave text on quiet paper. Stop motion at the reader’s request.

Choose space by relationship. Use 2px within one fact, 4px from label to target, 8px among siblings, 16px between groups, 24px between sections and 40px between page regions. Containers use 16, 24 or 32px of padding and the same inner gap. A nested card recedes into its parent, with no second frame. Subtract padding from the outer radius and clamp to at least 2px.

Use a pill for nearby views, a floating capsule for optional destinations and a serif drawer for the full index. Section tabs and filters share one spring pill; every choice keeps its icon and full label, and a crowded bar wraps rather than clips. A rail collapses to its icons with labels still named, remembers the reader’s choice and settles at once under reduced motion. While it moves, only its edge travels: icons hold still, labels and wide fields keep their open size and fade as the edge passes, and the neighbouring page never rewraps. A brand book turns full-bleed spreads (marks on paper and slate, palette, type, texture, voice) by chapter, button or arrow key, with the written source a drawer away. The route shell moves only the reading surface. Preserve browser history, visible focus and an immediate path through every motion.

## The design lawbook

Designers and engineers comparing products need to see what carries across before they copy a control. Pair a measured spacing key with one large, switchable working example. Let the Go board lead in pine and honey. Separate the editorial queue from vermilion dots with clear paper. Use cobalt rules and signed changes for contracts, acid yellow on plum for play. Texture belongs outside text, never behind it.

Ask in order: parts of one fact (2), a label and its target (4), siblings (8), groups (16), sections (24), or regions (40 pixels). Cards have 16 pixels of padding. Subtract that and the stroke from the outer corner for the inner radius, stopping at zero. Balance a single leading heading, constrain reading measure, align comparisons with tabular digits and correct asymmetric glyphs optically inside stationary targets. Reserve the rail track and dialog frame; scroll the contents, not the action row.

**Room to light up.** A fill needs 8 px beside its words, a whole row 12 px, a fill inside a sentence 4 px, a focus ring 4 px. In a sentence the ring stays inside the fill, clear of the next word. Padding makes the room and an equal negative margin gives it back, so the words hold their line at rest, on hover, on focus and on press. `--mb-room` is the value for a word and `--mb-row-pad-x` for a row; `checkCraft` measures both against the 8 px floor. When the hairline belongs to the list, inset the words and end the fill at the hairline. When it belongs to the section, let the fill reach past the column so the words stay in line. Give a plain `summary` the padding only: a product that replaces it must not be left with half of a pair.

## Table behaviors

Data-dense studio tables share one first-class primitive (`table.mjs` and `table.css`) across Overmind ledgers, Research matrices, Venture acquisition tables, and Scry review logs. Sticky opaque headers stay anchored and show a scroll rule only when rows pass beneath them. Clicking a sortable header cycles ascending, descending, and original order with `aria-sort`, a smoothly rotating indicator, and interruptible spring-calibrated row transitions that settle immediately when motion is reduced. Dragging a column divider projects a full-height vertical guide and clamps cleanly to per-column min and max bounds via constructed stylesheets so columns never collapse or shift their neighbours. Click, Shift+Click, Space, and Shift+Arrow select contiguous ranges in visual order while a 240 Hz spring focus ring glides cleanly across rows without viewport scroll jumps. Expanding or collapsing a detail row animates smoothly inside fixed column tracks so header alignment never shifts.


## Live specimens

The gallery is a working field notebook for product designers and developers. Let a reader try the material before reading code. A single illustrated plate sets the ink pair; the readings, branching checks and human decision share a recognizable setting. Keep type off the print, reserve spot ink for marks, orient paths to the available width and preserve shape as well as color for each actor. Use the single theme button from the atlas. On phones keep the timeline and its outcome together. Anchor the closing type to the page and animate only the link rule, never the letters.

## Craft

The craft page is the front door to how Manaburn feels, anchored on the owner’s pick, slate-prism. Its name is the demonstration: eight letters, five palettes, each printed by its own process and turned on its own spring. The page around them stays neutral so all the color belongs to the palettes. One live frame carries the playground and the checks, so what a reader tunes is exactly what gets measured.

- **Palettes** replace color, never structure. Neutral fallback tokens stay on `:root` until a product sets its own palette or register. Choose one per product, by temperament. Never mix two inside one task.
- **Motion** comes from nine numbers taken from Salt Murmur: dot spacing, stiffness, damping, ripple speed, width and fade, push, kick and waiting swell. Buttons share the ink’s spring. Reduced motion keeps every state and drops the travel.
- **Sound** comes from Amber Relay: a clean key on a five-note scale, so any run of touches stays in tune. It answers a touch and never plays unasked. Never let sound be the only signal.
- **Checks** measure the running page and must be able to fail. “Flatten it” proves that they do.

## Canvas Viz

The frame inherits the host’s type, controls, focus and palette. Leave the picture to the product. In the Overmind study the original crimson diamond eye holds still while light travels along fine, branching bundles. Keep ember and violet synapses legible against near-black tissue in both themes. Tap to start a wave at that point. On a still frame, let the same action step the wave forward. Keep labels and controls off the picture, with a readable caption under it even in a narrow thread.

The eye comes from Overmind’s Stage B specimen (`thing-06ha1vd9fg0kjrg0/static/eye.svg`). Like the rider it belongs only on the showcase. The shader, the eye and the drawing on the 2D plate can all change together without altering the package API.

## Reference decisions

Phaedrus kept the valley cover over Harbour, Score and Dye on 22 December 2026. Preserve the Book lettering, clear space around the rider, and the two entrances. Use Slate Prism for the craft lab, Salt Murmur for the nine motion settings and Amber Relay for sound. The lab choices behind the specimens were the paired surfaces in wave 2, the drawn fork and drag filter in LAB-3, stipple in LAB-4 and the scrubbed topology with distinct actors in LAB-5. The retained field family is Organic, Currents and Caustics. Use these references to judge a change in context.

## Status and inspection

A reader scanning for failures should not have to follow the changing length of each title. Keep status in the last track of a rule row. Leave the description whole, let long translations reflow, and reserve an opaque ink/ground pair for each shape and word. Mark live work in blue: borrowing an app’s accent could make “running” read as “failed” or “verified”.

In the reference kit, keep the inspector beside the work. On narrow screens use the same inspector as a native popover so closing it returns to the chosen row or icon, even hundreds of choices down a list. A press can compress a control; a data mark must never travel past its reading.
