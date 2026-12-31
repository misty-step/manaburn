import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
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

test('ignore brand assets, selectors, text, URL fragments and non-color hashes', () => {
  for (const file of ['tokens.json', 'brand/logo.svg']) {
    assert.deepEqual(check(file, '.a { fill: #abc }'), [])
  }
  assert.deepEqual(check('app.css', `
    /* color: #fed; */
    #fff, a:is(#abc) { --mb-accent: var(--mb-brand); color: var(--mb-accent); }
    .icon { mask: url(#abc); background: url("art.svg#fff"); content: '#fff'; }
    .hash { content: #123456789; }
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

test('no file, role or annotation can exempt arbitrary app colors', () => {
  for (const file of ['src/manaburn.css', 'styles/tokens.css', 'app.css']) {
    const css = `body { --mb-ink: #123; color: #abc; } /* manaburn-allow-hex */
      .card { --mb-accent: #0123; background: #fedcba99; }`
    assert.deepEqual(check(file, css).map(f => f.rule), Array(4).fill('raw-color'))
  }
  const html = `<style>:root { --mb-accent: light-dark(#176688, #77bbff); } /* manaburn-allow-hex */</style>
<style>.panel { --mb-brand: #abc } /* manaburn-allow-hex */</style>
<button style="color:#fff">Publish</button>`
  assert.deepEqual(check('app.html', html).map(f => [f.rule, f.line]), [['raw-color', 2], ['raw-color', 3]])
})

test('literal fragment imports fail across bundlers, native modules, HTML and CSS', () => {
  for (const [file, source] of [
    ['page.tsx', "import { createIcon } from '@misty-step/manaburn/icons.mjs'"],
    ['entry.js', "import /* legacy */ '@misty-step/manaburn/primitives.css'"],
    ['app.mjs', "export * from '/manaburn/table.mjs'"],
    ['app.ts', "await import('./vendor/manaburn/navigation.mjs?v=2')"],
    ['app.cjs', "require('@misty-step/manaburn/controls.mjs')"],
    ['app.css', "@import url('/manaburn/palettes.css');"],
    ['app.css', "@import url(/manaburn/feedback.css);"],
    ['app.css', "@import '@misty-step/manaburn/manaburn.css';"],
    ['page.html', '<link href="/manaburn/manaburn.css" rel="stylesheet">'],
    ['page.html', '<script type="module" src="/manaburn/icons.mjs"></script>'],
    ['page.html', '<script type="module">import "/manaburn/icons.mjs"</script>'],
  ]) assert.deepEqual(check(file, source).map(f => f.rule), ['foundation/partial-import'], source)
  assert.deepEqual(check('entry.ts', `// import '/manaburn/icons.mjs'
    import '@misty-step/manaburn/all.css'
    import { mountManaburn } from '@misty-step/manaburn'
    const note = "import '/manaburn/table.mjs'"`), [])
  assert.deepEqual(check('app.css', "/* @import '/manaburn/table.css'; */ @import '@misty-step/manaburn/all.css';"), [])
})

test('installed scan trusts only intact vendored sources and shares one brand budget', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'mb-consumer-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  cpSync(join(root, 'src'), join(cwd, 'manaburn'), { recursive: true })
  writeFileSync(join(cwd, 'entry.js'), "import '@misty-step/manaburn/all.css'; import { mountManaburn } from '@misty-step/manaburn'; mountManaburn()")
  const accent = ':root { --mb-accent: light-dark(#176688, #77bbff); } /* manaburn-allow-hex */'
  writeFileSync(join(cwd, 'brand.css'), accent)
  const clean = run(cwd)
  assert.equal(clean.status, 0, clean.stderr)
  writeFileSync(join(cwd, 'extra.css'), accent)
  writeFileSync(join(cwd, 'manaburn', 'icons.mjs'), 'export const icons = {}')
  const bad = run(cwd)
  assert.equal(bad.status, 1)
  assert.match(bad.stderr, /extra\.css:1:\d+ raw-color/)
  assert.match(bad.stderr, /icons\.mjs:1:1 foundation\/vendor-drift/)
})
