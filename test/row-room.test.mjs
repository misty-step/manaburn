import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const sheets = Object.fromEntries(['manaburn', 'primitives', 'navigation', 'cockpit', 'table', 'feedback', 'controls'].map(name => [name, read(`src/${name}.css`)]))
const tokens = Object.fromEntries([...sheets.manaburn.matchAll(/(--mb-[\w-]+): ([^;]+);/g)].reverse().map(([, name, value]) => [name, value]))
const px = value => {
  const [, name] = value.match(/^var\((--[\w-]+)(?:, [^)]+)?\)$/) ?? []
  return name ? px(tokens[name]) : parseFloat(value)
}
/** Every declaration made for exactly this selector, later ones winning. */
function rule(sheet, selector) {
  const starts = sheets[sheet].split('\n'), bodies = starts.flatMap((line, i) => line.trim().startsWith(selector + ' {') ? [starts.slice(i).join('\n').split('{')[1].split('}')[0]] : [])
  assert.ok(bodies.length, `${sheet}.css has no rule for ${selector}`)
  return Object.fromEntries(bodies.join(';').split(';').filter(line => line.includes(':')).map(line => line.trim().split(/:\s*(.*)/s)))
}
/** Left and right padding in px, from padding-inline or the shorthand. */
function sides(css) {
  const parts = (css['padding-inline'] ?? css.padding).match(/var\([^)]*\)|[^\s]+/g)
  return css['padding-inline'] ? [px(parts[0]), px(parts.at(-1))] : [px(parts[3] ?? parts[1] ?? parts[0]), px(parts[1] ?? parts[0])]
}

// Words start inside the hairline, or line up with the text around the list and the fill reaches past it.
const INSET = [
  ['primitives', ':where(.mb) :where(summary, .mb-rule-list > :is(a[href], button, label, [role=button], [tabindex]))'],
  ['primitives', '.mb-rule-row:is(a, button)'], ['primitives', '.mb-keyline-row:is(a, button)'],
  ['primitives', '.mb-listbox-option, .mb-menu-item'], ['primitives', '.mb-option'], ['primitives', '.mb-tray-item'],
  ['navigation', '.mb .mb-view-tabs > button'],
  ['table', '.mb-table-sort'], ['table', '.mb-table tbody tr.mb-table-row > :is(th, td)'],
]
const BLEED = [
  ['primitives', '.mb-accordion > details > summary'], ['primitives', '.mb .mb-lit-row'],
  ['navigation', ':is(.mb-drawer, .mb-capsule) a'],
  ['cockpit', '.mb-disclose > summary'], ['cockpit', '.mb-receipt-line'],
]

test('one token sets 12 to 16 px beside every row, and no row lights up closer to its words', () => {
  const room = px('var(--mb-row-pad-x)')
  assert.ok(room >= 12 && room <= 16, `--mb-row-pad-x is ${room}px`)
  for (const [sheet, selector] of [...INSET, ...BLEED]) {
    for (const side of sides(rule(sheet, selector))) assert.ok(side >= room, `${selector} leaves ${side}px`)
  }
  // A rail row centres its icon in the tap target. What is left over is its padding.
  const icon = Number(sheets.navigation.match(/--mb-rail-icon: (\d+)px/)[1])
  assert.ok((px('var(--mb-tap)') - icon) / 2 >= room, 'the rail row')
})

test('a fill that reaches past its column gives back exactly what it took, and nothing clips it', () => {
  for (const [sheet, selector] of BLEED) {
    assert.equal(rule(sheet, selector)['margin-inline'], 'calc(-1 * var(--mb-row-pad-x))', selector)
  }
  for (const [sheet, selector] of INSET) assert.equal(rule(sheet, selector)['margin-inline'], undefined, selector)
  assert.equal(rule('controls', '.mb-modal-body')['padding-inline'], 'var(--mb-row-pad-x)')
  for (const sheet of ['navigation', 'feedback']) {
    const [, margin] = sheets[sheet].match(/overflow-clip-margin: ([^;]+);/)
    assert.ok(px(margin) >= px('var(--mb-row-pad-x)'), `${sheet}.css clips at ${margin}`)
  }
})

test('a focus ring on a row stays at least 8 px from the words', () => {
  const [, width] = sheets.primitives.match(/\.mb :focus-visible \{ outline: (\d+)px/)
  const rings = Object.values(sheets).flatMap(css => [...css.matchAll(/^\s*(.*(?:rule-row|disclose > summary|accordion > details > summary|lit-row|tray-item|drawer a).*:focus-visible) \{ outline-offset: (-?\d+)(?:px)?; \}/gm)])
  assert.ok(rings.length >= 5, `found ${rings.length} rings`)
  for (const [, selector, offset] of rings) {
    assert.ok(px('var(--mb-row-pad-x)') + Math.min(0, Number(offset)) >= 8, selector)
    assert.ok(Number(offset) >= -Number(width), selector)
  }
})

test('a press takes 120 to 160 ms, never overshoots, and holds still under reduced motion', () => {
  const [x1, y1, x2, y2] = tokens['--mb-ease-out'].match(/[\d.]+/g).map(Number)
  assert.deepEqual([x1, y1, x2, y2], [0.23, 1, 0.32, 1])
  assert.equal(Number(tokens['--mb-press-scale']), 0.97)
  assert.ok(px('var(--mb-press-time)') >= 120 && px('var(--mb-press-time)') <= 160)
  const gated = sheets.primitives.slice(sheets.primitives.indexOf('@media (prefers-reduced-motion: no-preference) {\n  :where(.mb) :where(button, summary'))
  assert.match(gated.split('scale: var(--mb-row-press')[0], /transition: scale var\(--mb-press-time\) var\(--mb-ease-out\);/)
  // Nothing but an ink study may bring a spring to a press.
  const press = read('src/ink.mjs').split('export function mountPress')[1]
  assert.match(press, /if \(motion\) return stepSpring\(depth, dt\)/)
  assert.match(press, /tween\(elapsed, \{ from, to: depth\.t, seconds \}\)/)
  // Every other scale transition uses the same curve. The opt-in game squash is the one exception.
  for (const [name, css] of Object.entries(sheets)) for (const [, value] of css.matchAll(/transition: ([^;]+);/g)) {
    for (const part of value.split(/,(?![^(]*\))/).map(text => text.trim())) {
      if (!/^scale /.test(part) || part.includes('linear(0, .5 14%')) continue
      assert.match(part, /^scale var\(--mb-(?:press-time|feedback-press)\) var\(--mb-(?:ease-out|feedback-ease)\)$/, `${name}.css: ${part}`)
    }
  }
})

test('a full row holds still under the finger, and only the row does', () => {
  const css = sheets.primitives
  assert.match(css, /@property --mb-row-press \{ syntax: '\*'; inherits: false; \}/, 'a button inside a row keeps its own press')
  const [, rows] = css.match(/:where\(\.mb\) :where\(([^{]*)\) \{ --mb-row-press: 1; \}/)
  for (const row of ['summary', '.mb-lit-row', '.mb-menu-item', '.mb-rail-item', '.mb-rule-row', '.mb-keyline-row', '.mb-drawer']) assert.ok(rows.includes(row), row)
  assert.match(css, /scale: var\(--mb-row-press, var\(--mb-press-scale\)\);/)
})

test('the reference kit shows the shipped padding at every width', () => {
  const demo = read('kit/home/reference.css')
  for (const [, selector, body] of demo.matchAll(/([^{}]*#kit-(?:rows|room)[^{}]*(?:\.mb-rule-row|summary|\.mb-lit-row)) \{([^}]*)\}/g)) {
    assert.doesNotMatch(body, /(?:^|[\s;])(?:padding|padding-inline|margin|margin-inline):/, `${selector.trim()} sets its own side padding`)
  }
  const page = read('kit/index.html')
  for (const row of ['mb-lit-row', 'mb-disclose', 'mb-receipt-line', 'id="room-clear"']) assert.ok(page.includes(row), row)
})
