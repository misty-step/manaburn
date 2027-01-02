# Cockpit and brief pieces

Four pieces for one reader with little time. They are native HTML with a class. Only the rail needs a script. See them live with `npx manaburn storyboard`.

## One decision

Write the ask as a question someone can answer. Give one reason, at most three facts, one primary button and one or two others. Put nothing above the ask.

```html
<article class="mb-action-card">
  <div class="mb-action-card-words">
    <h2 class="mb-action-card-ask">Ship the tide table fix tonight?</h2>
    <p>Two harbors show high water an hour early. The fix can be undone in one step.</p>
  </div>
  <dl class="mb-action-card-facts">
    <div><dt>Boats affected</dt><dd>14</dd></div>
    <div><dt>Checks</dt><dd data-tone="ok">38 of 38</dd></div>
  </dl>
  <div class="mb-action-card-actions">
    <button type="button" class="mb-pill" data-mb-press>Ship tonight</button>
    <button type="button" class="mb-pill mb-pill-secondary" data-mb-press popovertarget="later">Decide later</button>
  </div>
  <div class="mb-popover" data-mb-anchored popover id="later">
    <button type="button" class="mb-menu-item" popovertarget="later" popovertargetaction="hide"><span>In an hour</span></button>
  </div>
</article>
```

Once answered, set `data-state="decided"`, replace the words with a `.mb-action-card-outcome` carrying `role="status"`, and move focus to Undo.

## Detail on request

The gist is a real answer, not a teaser. Give related sections the same `name` to keep one open at a time.

```html
<details class="mb-disclose">
  <summary><span class="mb-disclose-title">How it was checked</span><span class="mb-disclose-gist">38 checks passed, including a full year of tides.</span></summary>
  <div class="mb-disclose-body"><p>Every high and low water was compared with the printed almanac.</p></div>
</details>
```

## Who is doing what

```js
import { mountRailTrack } from '@misty-step/manaburn'
const rail = mountRailTrack(host, {
  label: 'Jobs since four', start: 240, end: 300, now: 276, ticks: ['04:00', '04:30', '05:00'],
  rows: [{ id: 'buoys', name: 'Import buoy readings', state: 'active', from: 246, to: 276, value: '30 min' }],
})
rail.set({ now: 277, rows })
```

States are `done`, `active`, `waiting` and `blocked`. Use `word` for a better word. Sort `rows` however you like: they travel to the new order. Call `set` when something changes, not on a timer that changes nothing.

## What shipped

Use a `div` when there is nothing to open. Put a `<video controls preload="none">` or a picture in the figure. `mountKit()` pauses the clip when the receipt folds.

```html
<details class="mb-receipt" data-tone="ok">
  <summary class="mb-receipt-line">
    <!-- createIcon('check') -->
    <span class="mb-receipt-title">Tide tables corrected</span>
    <span class="mb-receipt-meta">Live at 23:04</span>
    <span class="mb-receipt-open"><!-- createIcon('play') -->Watch 0:42</span>
  </summary>
  <figure class="mb-receipt-preview"><video controls preload="none" src="/clip.mp4"></video><figcaption>Both harbors agree with the gauge.</figcaption></figure>
</details>
```

## Status rails

Use one child for the title and description, one for the status. The rail holds the right edge while both columns wrap. Keep the actual word; a check mark alone cannot tell “verified” from “shipped”.

```html
<ul class="mb-rule-list">
  <li class="mb-rule-row">
    <div><strong>Release checks</strong><br>All 28 checks passed.</div>
    <span class="mb-badge" data-tone="good">Verified</span>
  </li>
</ul>
```

```js
import { semanticStatus } from '@misty-step/manaburn'

function showStatus(badge, label, tone) {
  badge.textContent = label
  badge.dataset.tone = semanticStatus(label, tone)
}
```

A known explicit tone wins. Otherwise the label determines the tone, with unknown words falling back to `quiet`. For static markup the modifiers `.mb-badge-live`, `.mb-badge-ok`, `.mb-badge-warn`, `.mb-badge-bad` and `.mb-badge-quiet` correspond to `live`, `good`, `warn`, `bad` and `quiet`. Use a modifier **or** a data attribute. A supplied SVG replaces the automatic mark.

Try the [reference kit](https://manaburn.mistystep.io/#kit) to see all the words, override a tone and check the contrast.
