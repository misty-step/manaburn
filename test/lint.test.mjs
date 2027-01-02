import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { check, checkPage } from '@misty-step/manaburn/lint'

const root = fileURLToPath(new URL('../', import.meta.url))
const run = (cwd, ...args) => spawnSync(process.execPath, [join(root, 'bin/manaburn-check'), ...args], { cwd, encoding: 'utf8' })

test('focus calls in JS and TS tests, including comments between tokens', () => {
  const cases = [
    ['card.test.tsx', 'it.only("draw", fn)'],
    ['card.spec.jsx', 'test . only (name, fn)'],
    ['matrix.test.ts', 'test.only.each(rows)("cell", fn)'],
    ['context.test.js', 't.only(true)'],
    ['test.mjs', 'describe /* suite */ .only\n(name, fn)'],
    ['tests/card.cjs', 'fit(name, fn)'],
    ['__tests__/card.ts', 'fdescribe(name, fn)'],
    ['test/nested/game.mts', 'test.describe.only(name, fn)'],
  ]
  for (const [file, code] of cases) {
    const findings = check(file, '/* first\nline */\r\n  ' + code)
    assert.equal(findings.length, 1, file)
    assert.deepEqual([findings[0].rule, findings[0].line, findings[0].column], ['focused-test', 3, 3])
  }
})

test('examples, unrelated methods and non-test files do not focus a suite', () => {
  assert.deepEqual(check('src/game.ts', 'fit(); test.only()'), [])
  assert.deepEqual(check('game.test.js', [
    '// describe.only("x")', '/* fit() */', '"fdescribe()"', "'it.only()'", '`test.only()`',
    'const pattern = /fit()/;', 'function fit() {}', 'image.fit()', 'class Device { fit() {} }', 'profit()', 'Children.only(node)',
    'const label = /* a / b: fit() */ 42;',
    'test.onlyIf()', 'it.skip(name, fn)', 'const method = it.only',
  ].join('\n')), [])
})

test('reports individual raw colors in declaration values, including multiline fallbacks', () => {
  const css = '#abc { background: linear-gradient(\n  #aBc, var(--ink, #123456)); border: 0 solid #fff }'
  const findings = check('app.module.css', css)
  assert.deepEqual(findings.map(({ rule, line, column }) => [rule, line, column]), [
    ['raw-color', 2, 3], ['raw-color', 2, 20], ['raw-color', 2, 47],
  ])
})

test('ignore brand assets, selectors, text, URL fragments and hashes that are no color', () => {
  assert.deepEqual(check('tokens.json', '.a { fill: #abc }'), [])
  assert.deepEqual(check('brand/logo.svg', '<svg style="fill:#abc"><path style="fill: #123456"/></svg>'), [])
  assert.deepEqual(check('app.css', `
    /* color: #fed; */
    #fff, a:is(#abc) { --mb-accent: var(--mb-brand); color: var(--mb-accent); }
    .icon { mask: url(#abc); background: url("art.svg#fff"); content: '#fff'; }
    .hash { content: #12345; margin: #123456789; }
  `), [])
})

test('opt-in is a real CSS comment on the color line only', () => {
  const css = `.a {
    --mb-brand: #abc; /* manaburn-allow-hex */
    color: #123;
    content: "/* manaburn-allow-hex */"; border-color: #222;
  }`
  assert.deepEqual(check('app.css', css).map(f => f.line), [3, 4])
})

test('CLI reports both rules, respects paths, avoids generated trees and fails on missing input', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'mb-check-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  for (const dir of ['node_modules', 'dist', 'app']) {
    mkdirSync(join(cwd, dir))
    writeFileSync(join(cwd, dir, 'bad.css'), 'a { color: #bad }')
  }
  symlinkSync(cwd, join(cwd, 'app/loop'), 'dir')
  writeFileSync(join(cwd, 'bad.test.js'), 'fit(); fdescribe()')
  const result = run(cwd)
  assert.equal(result.status, 1)
  assert.match(result.stderr, /bad\.css:1:12 raw-color/)
  assert.match(result.stderr, /bad\.test\.js:1:8 focused-test/)
  assert.equal(result.stderr.trim().split('\n').length, 3)
  assert.equal(run(cwd, 'missing').status, 2)
  writeFileSync(join(cwd, 'app/bad.css'), 'a { color: var(--mb-ink) }')
  assert.equal(run(cwd, 'app').status, 0)
})

test('Manaburn itself passes the installed rules with no exceptions by directory', () => {
  const result = run(root)
  assert.equal(result.status, 0, result.stderr)
  assert.equal(result.stderr, '')
})

test('interactive CSS and thick stripes are reported before colors at their original offsets', () => {
  const css = [
    '.tab[aria-selected="true"] {',
    '  font-weight: 600;',
    '  border-left: 3px solid #fff;',
    '}',
    '@media (hover: hover) { .tab:hover { border-width: 2px } }',
    '.note { border-inline-start: solid 2.5px var(--brand) }',
    '.tab { &:active { font-weight: bold } }',
  ].join('\r\n')
  assert.deepEqual(check('a.css', css).map(f => [f.rule, f.line, f.column]), [
    ['layout/cls-layout-shift', 2, 3],
    ['slop/colored-left-border', 3, 3],
    ['layout/cls-layout-shift', 3, 3],
    ['raw-color', 3, 26],
    ['layout/cls-layout-shift', 5, 38],
    ['slop/colored-left-border', 6, 9],
    ['layout/cls-layout-shift', 7, 19],
  ])
})

test('interactive top, right and bottom borders flag both shorthand and explicit widths', () => {
  for (const side of ['top', 'right', 'bottom']) {
    const css = `
      .tab { border-${side}: 3px solid }
      .tab:hover { border-${side}: solid 3px }
      .tab:active { border-${side}-width: 2px }
      .tab:hover { border-${side}: 2px none; border-${side}-width: 1px }
    `
    assert.deepEqual(check('app.css', css).map(f => [f.rule, f.line]), [
      ['layout/cls-layout-shift', 3],
      ['layout/cls-layout-shift', 4],
    ], side)
  }
})

test('steady states, hairlines, reserved transparent space and decorative text stay clean', () => {
  assert.deepEqual(check('app.css', `
    /* .tab:hover { font-weight: bold } */
    .active-indicator { font-weight: 500 }
    .tab[aria-selected='false'] { font-weight: 400 }
    .tab:hover { font-weight: inherit; border-color: var(--ink) }
    @media (hover:hover) { .tab { font-weight: 500 } }
    .tab { border: 3px solid var(--ink); border-left: 4px solid transparent }
    .tab::after { content: "border-left: 4px solid red"; border-inline-start: 1px solid }
    .tab:active { color: red } .tab { font-weight: 600 }
  `), [])
})

test('control copy checks exact labels, whitespace, arrows, submit values and JSX event handlers', () => {
  for (const file of ['app.html', 'app.jsx', 'app.tsx']) {
    const source = [
      '  <button> OK </button>',
      '<input value="Submit" type="submit" />',
      '<a href="/blog">Read   more →</a>',
      file.endsWith('html') ? '<button>Continue</button>' : '<button onClick={() => save()}>Continue</button>',
      '<summary>View details</summary>',
    ].join('\n')
    const findings = check(file, source)
    assert.deepEqual(findings.map(f => f.line), [1, 2, 3, 4, 5], file)
    assert.equal(findings[0].column, 3)
    assert.ok(findings.every(f => f.rule === 'ux/vague-or-fluff-copy'))
  }
  assert.deepEqual(check('app.html', `
    <!-- <button>Yes</button> -->
    <pre><button>OK</button></pre><script>const text = '<button>Submit</button>'</script>
    <p>Click here</p><input type="text" value="OK"><button>Submit order</button>
    <a href="/">Continue to billing</a>
  `), [])
  assert.deepEqual(check('app.tsx', `
    // <button>Yes</button>
    const example = '<button>OK</button>'
    const value = '<button>Yes</button>'
    const action = <button>{label}</button>
  `), [])
  assert.deepEqual(check('app.test.tsx', '<button>OK</button>'), [])
})

test('chart checks catch a false peak, leaving monotone lines and closed artwork alone', () => {
  const bad = 'M 20 100 C 50 95, 70 40, 100 40 C 130 40, 150 12, 180 40'
  const good = 'M 0 100 C 30 100, 70 40, 100 40 C 130 40, 170 60, 200 60'
  for (const file of ['plot.svg', 'app.html', 'app.tsx']) {
    const findings = check(file, `<svg width="300" height="100">
      <path d="${good}" /><path d="${bad}Z" />
      <path d="${bad}" />
      <path data-chart-curve d="${bad} Z" />
    </svg><svg width="24"><path d="${bad}" /></svg>`)
    assert.deepEqual(findings.map(f => [f.rule, f.line]), [
      ['viz/chart-curve-overshoot', 3], ['viz/chart-curve-overshoot', 4],
    ])
  }
  assert.deepEqual(check('plot.svg', '<path d="M1 2 Z 4 2 C 0 0"/>'), [])
})

test('page lint preserves selectors and severity without enforcing showcase register policy', () => {
  const relevant = [
    'layout/sidebar-column-alignment', 'layout/card-row-baseline-drift', 'layout/cls-layout-shift',
    'viz/chart-curve-overshoot', 'slop/colored-left-border', 'ux/vague-or-fluff-copy',
  ].map(rule => ({ rule, selector: 'button', severity: 'warn', message: 'detail' }))
  assert.deepEqual(checkPage({ findings: [...relevant, { rule: 'slop/newspaper-broadsheet' }] }), relevant)
})

test('CLI catches markup in a directory and rejects invalid page arguments before launching Chrome', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'mb-controls-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  writeFileSync(join(cwd, 'app.tsx'), '<button>Submit</button>')
  const result = run(cwd)
  assert.equal(result.status, 1)
  assert.match(result.stderr, /app\.tsx:1:1 ux\/vague-or-fluff-copy/)
  assert.equal(run(cwd, '--url', 'file:///example').status, 2)
})

test('no filename, role, alpha channel or marker exempts an app color', () => {
  const css = `body { --mb-ink: #123; color: #abc; } /* manaburn-allow-hex */
    .card { --mb-accent: #0123; background: #fedcba99; --mb-made-up: #123456 }`
  for (const file of ['src/manaburn.css', 'styles/tokens.css', 'app.css']) {
    assert.deepEqual(check(file, css).map(f => [f.rule, f.line]), [1, 1, 2, 2, 2].map(line => ['raw-color', line]), file)
  }
  assert.match(check('app.css', css)[0].message, /works only on --mb-brand or --mb-accent/)
})

test('colors written on an element count, in HTML and JSX', () => {
  const html = `<p title="a > b" style="color:#fff">Ferry</p>
<textarea style='background: #12345678'>style="color:#abc"</textarea>
<i style=color:#fed></i>
<main style="--mb-brand: #abc /* manaburn-allow-hex */">Night</main>
<!-- <p style="color:#fff"> --><p data-style="color:#fff" style="color:var(--mb-ink)">Day</p>`
  assert.deepEqual(check('app.html', html).map(f => [f.rule, f.line, f.column]), [['raw-color', 1, 31], ['raw-color', 2, 30], ['raw-color', 3, 16]])
  const jsx = "const a = <p style={{ color: '#fff', background: 'var(--mb-surface)' }}>Ferry</p>\n// <p style={{ color: '#fff' }}>\nconst b = <a href=\"#fff\">Day</a>"
  assert.deepEqual(check('app.tsx', jsx).map(f => [f.rule, f.line, f.column]), [['raw-color', 1, 31]])
  assert.equal(check('app.tsx', "<p style={{ ...base, color: '#123456', padding: `${pick({ a: { b } })}px` }}>Ferry</p>").length, 1)
})

test('name the action, including both choices in a decision deck', () => {
  for (const file of ['app.html', 'app.tsx']) {
    const buttons = ['Submit', 'Click here', 'OK', 'Learn more', 'Yes', 'No']
    const deck = labels => '<div>' + labels.map(label => '\n<button><span>' + label + '</span></button>').join('') + '</div>'
    assert.deepEqual(check(file, deck(buttons)).map(f => [f.rule, f.line]),
      buttons.map((_, i) => ['ux/vague-or-fluff-copy', i + 2]))
    assert.deepEqual(check(file, deck(['Submit order', 'Keep draft']) + deck(['Yes']) + deck(['No'])), [])
  }
})

test('only visible copy leaks internal identifiers, not attributes, expressions or traces', () => {
  for (const file of ['app.html', 'app.tsx']) {
    const ids = ['run_a32f', 'cast_1891', 'need_357', 'eval_123abc']
    const copy = ids.map(id => '<p>Ready: ' + id + '</p>').join('\n')
    assert.deepEqual(check(file, copy).map(f => [f.rule, f.line, f.column]),
      ids.map((_, i) => ['ux/internal-id', i + 1, 11]))
    assert.deepEqual(check(file, `
      <details><summary>Trace</summary><div>${copy}</div></details>
      <section data-trace>${copy}</section><pre>${copy}</pre><code>cast_123</code>
      <div hidden>${copy}</div><a href="/run_123" id="need_123">Open run</a>
      <p>{run_123}</p><!-- eval_456 --><script>const id = "cast_123"</script>
    `), [])
    assert.equal(check(file, '<details>run_123</details><p>cast_321</p>').length, 1)
  }
})

test('interactive rows keep a 44px target and 12px on both sides', () => {
  const css = `button.mb-rule-row { min-block-size: 43px; padding: 12px 16px 12px 0 }
.mb-rule-list > a { height: 2rem; padding-inline: 1rem .5rem }
.mb-lit-row { padding-left: 8px }
:root { --mb-row-pad-x: 10px }`
  assert.deepEqual(check('rows.css', css).map(f => f.rule),
    ['mobile/touch-target', 'layout/row-padding', 'mobile/touch-target', 'layout/row-padding', 'layout/row-padding', 'layout/row-padding'])
  assert.deepEqual(check('rows.css', `
    .mb-rule-list > button { min-height: var(--mb-tap); padding: 0 var(--mb-row-pad-x) }
    a.mb-keyline-row { height: 2.75rem; padding-inline: .75rem 12px }
    .mb-rule-row > span, .mb-rule-list > li { height: 16px; padding: 0 }
    .mb-rule-list > a { padding: 0; padding-inline: var(--mb-row-pad-x); min-height: var(--mb-tap); height: 36px }
    li:has(> .mb-rule-row) { padding: 0 }
    .mb-lit-row { padding-block: 4px; padding-inline: calc(var(--room) * 2) }
  `), [])
})

test('fluid typography needs a zoomable base when the clamp floor is zero', () => {
  const css = `h1 { font-size: clamp(0rem, 5vw, 3rem) }
h2 { font: 500 clamp(0px, calc(0rem + 4cqi), 32px)/1.2 sans-serif }
h3 { font-size: clamp(1rem, 0rem + 4vw, 2rem) }`
  assert.deepEqual(check('type.css', css).map(f => [f.rule, f.line]), [['type/zoom-safe', 1], ['type/zoom-safe', 2], ['type/zoom-safe', 3]])
  assert.deepEqual(check('type.css', `
    h1 { font-size: clamp(1rem, 3vw, 3rem); padding: clamp(0px, 2vw, 10px) }
    h2 { font-size: clamp(0rem, calc(.75rem + 2cqi), 2rem) }
    h3 { font-size: clamp(0rem, var(--size), 3rem) }
  `), [])
})
