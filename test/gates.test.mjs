import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { check } from '@misty-step/manaburn/lint'
import { contrast, mix } from '../src/color.mjs'
import { cssLines, DEFAULTS } from '../src/design.mjs'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const rules = (file, source) => check(file, source).map(f => f.rule)
const faults = (file, rule, samples) => { for (const sample of samples) assert.deepEqual(rules(file, sample), [rule], sample) }
const clean = (file, samples) => { for (const sample of samples) assert.deepEqual(check(file, sample), [], sample) }

// ---- --mb-muted -----------------------------------------------------------------
const SURFACES = ['canvas', 'surface', 'surface-inset', 'float']
/** The least contrast muted words have on any surface, at rest or under the 8% and 14% washes. */
const faintest = (muted, ink, grounds) => Math.min(...grounds.flatMap(ground => [0, .08, .14].map(wash => contrast(muted, mix(ground, ink, wash)))))

test('muted words clear 4.6:1 on every surface and wash, in every palette, Light and Dark', () => {
  const seen = []
  for (const sheet of ['manaburn', 'palettes']) for (const [, selector, body] of read(`src/${sheet}.css`).replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]*)\{([^{}]*--mb-muted:[^{}]*)\}/g)) {
    const role = name => body.match(new RegExp(`--mb-${name}: light-dark\\((#\\w{6}), (#\\w{6})\\);`)).slice(1)
    for (const [i, theme] of ['light', 'dark'].entries()) {
      const least = faintest(role('muted')[i], role('ink')[i], SURFACES.map(name => role(name)[i]))
      assert.ok(least >= 4.6, `${selector.trim()} ${theme}: ${least.toFixed(2)}:1`)
    }
    seen.push(selector.trim())
  }
  assert.equal(seen.length, 13, 'the neutral default, two registers, six palettes and four product registers')
})

test('a tuned design keeps its muted words at 4.6:1 too', () => {
  // Warm paper left these at 4.21:1 on a hovered row.
  for (const tuned of [{ canvasL: '#F3EFE5', surfaceL: '#F8F5EE', textL: '#1B1A16' }, { canvasL: '#E6EAEF' }, { textL: '#333333' }, { canvasD: '#1B1A16', textD: '#D0CCC0' }]) {
    const design = { ...DEFAULTS, ...tuned }
    const [light, dark] = cssLines(design).find(line => line.startsWith('--mb-muted')).match(/#\w{6}/g)
    assert.ok(faintest(light, design.textL, [design.canvasL, design.surfaceL]) >= 4.6, `light ${light}`)
    assert.ok(faintest(dark, design.textD, [design.canvasD, design.surfaceD]) >= 4.6, `dark ${dark}`)
  }
})

// ---- manaburn-check -------------------------------------------------------------
test('a bare label is caught however it is wrapped, and a named action is left alone', () => {
  const rule = 'ux/vague-or-fluff-copy'
  for (const file of ['app.html', 'app.tsx']) {
    faults(file, rule, ['Submit', 'Click here', 'OK', 'Learn more', 'Yes', 'No'].map(label => `<button>${label}</button>`))
    faults(file, rule, [
      '<button type="submit"><span>Submit</span></button>',
      '<a href="/x"><svg data-lucide="book"><title>Book</title></svg> Learn more</a>',
      '<summary><strong>View details</strong></summary>',
    ])
    clean(file, [
      '<button>Send request</button><button>No, keep the notebook</button><button>Delete notebook</button>',
      '<a href="/x">Learn more<span class="sr-only"> about pricing</span></a>',
      '<a href="/x"><img src="p.png" alt="Pricing guide"> Learn more</a>',
      '<p>No</p><p>Click here</p>',
    ])
  }
  clean('app.tsx', ['const a = <button>{busy ? "Sending" : "Submit"}</button>', 'const a = <button><Icon /> {label}</button>'])
})

test('an internal ID in the words of a page is caught, and one in a trace is not', () => {
  const rule = 'ux/internal-id-leak'
  for (const file of ['app.html', 'app.tsx']) {
    faults(file, rule, ['run_a9e51563c1fd', 'cast_06ha8hbplm', 'need_7f3a', 'eval_01KR13HJ7W'].map(id => `<p>Finished ${id} today</p>`))
    faults(file, rule, ['<button aria-label="Open run_a9e51563">Open run</button>', '<input placeholder="run_a9e51563" />'])
    clean(file, [
      '<details><summary>Technical trace</summary><p>run_a9e51563</p></details>',
      '<details><details><p>a</p></details><p>run_a9e51563</p></details>',
      '<p>See <code>run_a9e51563</code></p>', '<div data-trace><p>cast_06ha8hb</p></div>', '<div class="run-trace"><p>cast_06ha8hb</p></div>',
      '<a href="/runs/run_a9e51563" id="run_a9e51563" data-run="run_a9e51563">Nightly build</a>',
      '<p>Set run_tests, eval_set_2, need_review and eval_v2. prerun_a9e51563</p>',
    ])
  }
  faults('app.html', rule, ['<details><p>a</p></details><p>run_a9e51563</p>', '<p>One<br>run_a9e51563'])
  clean('app.html', ['<!-- run_a9e51563 --><script>const id = "run_a9e51563"</script><p>{{ run_a9e51563 }}</p>'])
  clean('app.tsx', ['const [id] = useState<string>("run_a9e51563"); const x = run_a9e51563; <p>{run_a9e51563}</p>'])
  const [found] = check('app.html', '<main>\n  <p>Finished run_a9e51563</p>\n</main>')
  assert.deepEqual([found.line, found.column], [2, 15])
})

test('a row people press needs 44px of height and 12px beside its words', () => {
  faults('app.css', 'mobile/row-target', [
    '.mb-option { min-block-size: 36px }', 'a.run-row { height: 2.5rem }', '.run-row { cursor: pointer; min-height: 40px }',
    '.mb-rule-list > li > a { min-height: 32px }', '.mb-rule-row:is(a, button) { min-height: 40px }',
  ])
  faults('app.css', 'layout/row-padding', [
    '.mb-lit-row { padding-inline: 8px }', 'button.rule-row { padding: 12px .5rem }', '.mb .mb-menu-item { padding: 0 var(--mb-room) }',
    '.mb-tray-item { padding-inline: var(--mb-row-pad-x) 4px }', '@media (pointer: fine) { .mb-option { padding-left: 6px } }',
    ':root { --mb-row-pad-x: 8px }',
  ])
  clean('app.css', [
    '.mb-option { min-block-size: var(--mb-tap); padding: var(--mb-space-2) var(--mb-row-pad-x) }',
    '.mb-lit-row { min-height: 40px; height: 48px; padding: 8px 12px }',
    '@media (pointer: fine) { .mb-option { min-height: 32px } }',
    '.row { height: 20px; padding: 4px }', '.mb-rule-row { padding: 4px 8px }', 'a.row > span { padding: 4px; height: 16px }',
    'a.row::before { height: 2px }', 'a.row { padding: 0 } a.row > span { padding-inline: 12px }', '.arrow:hover { height: 12px }',
    ':root { --mb-row-pad-x: 1rem }', '.throw-row-icon { cursor: pointer; height: 20px }',
  ])
})

test('fluid type needs a rem that follows the reader’s text size', () => {
  faults('app.css', 'type/zoom-unsafe-clamp', [
    'h1 { font-size: clamp(24px, 5vw, 48px) }', 'h1 { font: 600 clamp(24px, 5cqi, 48px)/1.1 serif }',
    'h1 { font-size: clamp(0rem, 4vw + 8px, 3rem) }', 'h1 { font-size: calc(clamp(24px, calc(5dvw + 2px), 48px) * 1.1) }',
  ])
  faults('app.html', 'type/zoom-unsafe-clamp', ['<style>h1 { font-size: clamp(24px, 5vw, 48px) }</style>'])
  clean('app.css', [
    'h1 { font-size: clamp(1.5rem, 5vw, 3rem) }', 'h1 { font-size: clamp(24px, 1rem + 2vw, 48px) }', 'h1 { font-size: clamp(var(--min), 4vw, 48px) }',
    'h1 { padding: clamp(16px, 4vw, 48px); inline-size: clamp(200px, 50cqi, 400px) }', 'h1 { font-size: clamp(14px, 1.2em, 20px) }',
    '/* h1 { font-size: clamp(24px, 5vw, 48px) } */',
  ])
})
