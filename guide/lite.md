# The working floor

Load the package files under a same-origin URL. Keep the bootstrap synchronous, before CSS. Serve WOFF2 files next to their notices under src/fonts. Use a module for behavior and a stylesheet for product choices.

```html
<html class="mb" lang="en">
<head>
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <script src="/manaburn/theme-init.js"></script>
  <link rel="stylesheet" href="/manaburn/all.css">
  <script type="module" src="/app.mjs"></script>
  <title>Print queue</title>
</head>
<body>
  <main class="mb-card mb-container" data-mb-density="compact">
    <h1 class="mb-title">Print queue</h1>
    <section class="mb-card mb-container">
      <label class="copies">Copies
        <input class="mb-input" type="number" min="1" value="1">
      </label>
    </section>
    <button type="button" class="mb-pill">Print proof</button>
  </main>
</body>
</html>
```

In the product stylesheet, use `.copies { display: grid; gap: var(--mb-gap-label); }`. Keep .mb on a wrapper if the host owns the rest of the page. Unclassed headings, text, controls, code and keyboard focus get a baseline. Use native HTML first. Bind buttons to actions, anchors to real destinations and labels to their inputs. Give an icon-only action an accessible name. Use .mb-meta for supporting facts and .mb-display for the one large title. Use .mb-pill-secondary when an action can wait.

## Ask in order and stop at the first yes

Michael Barsky’s six questions describe the space between two things.

| Relationship | Token | px |
| --- | --- | ---: |
| Are these two pieces of one fact, like value and unit? | --mb-gap-fact | 2 |
| Does one label the other? | --mb-gap-label | 4 |
| Are they siblings in one group? | --mb-gap-siblings | 8 |
| Do they belong to different groups? | --mb-gap-groups | 16 |
| Is this a new section? | --mb-gap-sections | 24 |
| Is this a different page region? | --mb-gap-regions | 40 |

A container pairs padding and inner gap at compact 16, regular 24 or roomy 32px. Set data-mb-density on the container or its ancestor. Use a small wrapper inside it for tighter relationships, such as a label with its input. Cards always use 16px padding. Set the inner corner to max(0px, outer radius minus padding and border). .mb-card .mb-card takes care of the recessed treatment. The legacy numbered scale remains available for existing layouts.

## Ink and lettering

Use --mb-canvas for the page, --mb-surface for the raised plane, --mb-ink for reading, --mb-muted for metadata and --mb-line for quiet dividers. Use --mb-accent-text on paper for small emphasis. Reserve --mb-accent for marks of attention. Check text at 4.5 to 1 and large type at 3 to 1 in both exposures.

By default on :root, IBM Plex Sans carries display (500) and work (400), and IBM Plex Mono carries measurements. Opt into data-register="editorial-ink" for Instrument Serif literary display, or set --mb-display to your product face. The stacks are --mb-display, --mb-sans and --mb-mono. Let a long title wrap before shrinking it. Test the actual language and supply licensed script coverage when needed.

## State

In app.mjs, use `import { mountManaburn } from '/manaburn/index.mjs'` and `const { theme } = mountManaburn()`. Import all UI mounts from this same entry. Offer system, light and dark. Subscribe canvas repaint to changes. Keep actions in place through waiting, failure, retry and success. Reserve width for the longest label. Never let a late response replace a newer choice.

Keep one owner for selection. Let native history report a changed URL before animating the new panel. Destroy mounts on removal. Use external CSS or Web Animations under strict CSP. Honor the live motion preference and leave a legible first frame. See [start](start.md) for the final visual checks.
