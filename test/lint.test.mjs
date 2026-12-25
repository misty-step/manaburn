import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { check, evaluateVisualGate, resolveFamilies, RULE_CATALOG, RULE_FAMILIES, supports } from '@misty-step/manaburn/lint'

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

test('ignore token definitions, brand assets, selectors, text, URL fragments and longer hashes', () => {
  for (const file of ['src/manaburn.css', 'styles/tokens.css', 'tokens.json', 'brand/logo.svg']) {
    assert.deepEqual(check(file, '.a { fill: #abc }'), [])
  }
  assert.deepEqual(check('app.css', `
    /* color: #fed; */
    #fff, a:is(#abc) { --mb-accent: #09A; color: var(--mb-accent); }
    .icon { mask: url(#abc); background: url("art.svg#fff"); content: '#fff'; }
    .alpha { color: #abcd; background: #12345678; }
  `), [])
})

test('opt-in is a real CSS comment on the color line only', () => {
  const css = `.a {
    background: #abc; /* manaburn-allow-hex */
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

// --- Shift-left v2: opt-in ux-writing & ui-slop rule families ---

test('rule families default to core only and validate opt-in selection', () => {
  assert.deepEqual([...resolveFamilies()], ['core'])
  assert.deepEqual([...resolveFamilies({ rules: 'ux-writing,ui-slop' })], ['ux-writing', 'ui-slop'])
  assert.deepEqual([...resolveFamilies({ all: true })].sort(), ['core', 'ui-slop', 'ux-writing'])
  assert.throws(() => resolveFamilies({ rules: 'nonexistent' }), /Unknown rule family/)
  assert.equal(RULE_CATALOG.length, 10)
  assert.equal(RULE_FAMILIES['ux-writing'].length, 4)
  assert.equal(RULE_FAMILIES['ui-slop'].length, 4)
  // Default supports() stays strictly backwards-compatible (ignores HTML unless opt-in enabled)
  assert.equal(supports('page.html'), false)
  assert.equal(supports('page.html', { rules: 'ux-writing' }), true)
  assert.equal(supports('page.html', { rules: 'ui-slop' }), true)
})

test('ux-writing catches all four seeded defect classes and clears specific recovery-rich copy', () => {
  const defectiveHtml = `
    <section>
      <button type="submit">Submit</button>
      <button type="button">OK</button>
      <a href="/docs">Click here</a>
      <p class="error">Something went wrong.</p>
      <p class="confirm">Are you sure you want to delete this?</p>
      <div class="empty">No items found.</div>
    </section>
    <script>
      const ok = window.confirm('Are you sure?')
      const cfg = { buttonText: 'OK', emptyMessage: 'No results.' }
    </script>
  `
  const findings = check('view.html', defectiveHtml, { rules: 'ux-writing' })
  const rules = new Set(findings.map(f => f.rule))
  assert.deepEqual([...rules].sort(), [
    'ux-dead-empty-state',
    'ux-generic-error',
    'ux-unnamed-confirm',
    'ux-vague-cta',
  ])
  assert.equal(findings.length, 9)

  // Clean Manaburn-grade copy passes with zero findings
  const cleanHtml = `
    <section>
      <button type="submit">Publish release notes</button>
      <button type="button">Keep current palette</button>
      <a href="/guide/start">Read the screen checklist</a>
      <p class="error">Request failed. Check your connection and try again.</p>
      <p class="confirm">Delete draft "Q4 Release Plan" and its 4 previews?</p>
      <div class="empty"><p>No matching jobs.</p><button type="button">Clear filters</button></div>
    </section>
    <script>
      const ok = window.confirm(\`Delete workspace "\${name}" permanently?\`)
      const cfg = { buttonText: 'Save palette', emptyMessage: 'No saved palettes yet. Create one to start.' }
    </script>
  `
  assert.deepEqual(check('view.html', cleanHtml, { rules: 'ux-writing' }), [])
})

test('ux-writing respects line-scoped opt-out comments', () => {
  const html = `
    <button>Submit</button> <!-- manaburn-allow-ux -->
    <p>Something went wrong.</p>
  `
  const findings = check('form.html', html, { rules: 'ux-writing' })
  assert.equal(findings.length, 1)
  assert.equal(findings[0].rule, 'ux-generic-error')
})

test('ui-slop catches raw emoji/PUA tofu, active-tab font-weight shift, clipped/unbounded tab strips, and inline hex', () => {
  const defectiveHtml = `<!doctype html>
  <html><head><style>
    .tab-bar { display: flex; gap: 8px; overflow: hidden; }
    .tabs { display: flex; gap: 12px; }
    .tab.active { font-weight: 700; color: #D23F1E; }
    button[role="tab"][aria-selected="true"] { font-weight: bold; }
  </style></head>
  <body>
    <button style="background: #111827; color: #fff">\u{1F525} Deploy \uE0A0</button>
  </body></html>`

  const findings = check('panel.html', defectiveHtml, { rules: 'ui-slop' })
  const rules = new Set(findings.map(f => f.rule))
  assert.deepEqual([...rules].sort(), [
    'slop-emoji-tofu',
    'slop-inline-hex',
    'slop-tab-strip-overflow',
    'slop-tab-weight-shift',
  ])
  assert.equal(findings.filter(f => f.rule === 'slop-emoji-tofu').length, 2)
  assert.equal(findings.filter(f => f.rule === 'slop-tab-weight-shift').length, 2)
  assert.equal(findings.filter(f => f.rule === 'slop-tab-strip-overflow').length, 2)
  assert.equal(findings.filter(f => f.rule === 'slop-inline-hex').length, 3)

  // Clean Manaburn-grade UI passes with zero findings (including standard © and ↔ symbols and --mb-* defs)
  const cleanHtml = `<!doctype html>
  <html><head><style>
    :root { --mb-canvas: light-dark(#ECE7DB, #0E1115); --mb-ink: light-dark(#1B1A16, #ECE8DE); }
    .tab-bar { display: flex; gap: 8px; overflow-x: auto; overscroll-behavior-x: contain; }
    .tabs { display: flex; flex-wrap: wrap; gap: 12px; }
    .tab { font-weight: 500; color: var(--mb-muted); }
    .tab.active { font-weight: 500; color: var(--mb-ink); }
    .mb-table { display: table; }
  </style></head>
  <body>
    <button class="mb-pill">Deploy release</button>
    <footer>© 2026 Misty Step ↔ Resize</footer>
  </body></html>`

  assert.deepEqual(check('panel.html', cleanHtml, { rules: 'ui-slop' }), [])
})

test('ui-slop catches JSX inline hex and JS template emoji while ignoring Canvas2D fillStyle', () => {
  const jsx = `export function Pill() { return <button style={{ backgroundColor: '#123456' }}>\u26A1 Run</button> }`
  const jsxFindings = check('Pill.tsx', jsx, { rules: 'ui-slop' })
  assert.deepEqual(jsxFindings.map(f => f.rule).sort(), ['slop-emoji-tofu', 'slop-inline-hex'])

  const canvasJs = `export function draw(ctx) { ctx.fillStyle = '#f2ffe0'; ctx.strokeStyle = '#1b1a16'; }`
  assert.deepEqual(check('canvas.mjs', canvasJs, { rules: 'ui-slop' }), [])
})

test('CLI supports --rules, --ux-writing, --ui-slop, --all, --json, --list-rules and rejects unknown flags', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'mb-v2-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  writeFileSync(join(cwd, 'page.html'), '<button style="color:#abc">Submit</button>')

  // Default core ignores HTML (backwards-compatible)
  assert.equal(run(cwd).status, 0)

  // Opt-in --ux-writing catches vague CTA
  const ux = run(cwd, '--ux-writing', '--json')
  assert.equal(ux.status, 1)
  const uxJson = JSON.parse(ux.stdout)
  assert.deepEqual(uxJson.findings.map(f => f.rule), ['ux-vague-cta'])

  // Opt-in --rules=ui-slop catches inline hex
  const slop = run(cwd, '--rules=ui-slop', '--json')
  assert.equal(slop.status, 1)
  const slopJson = JSON.parse(slop.stdout)
  assert.deepEqual(slopJson.findings.map(f => f.rule), ['slop-inline-hex'])

  // --all catches both
  const all = run(cwd, '--all', '--json')
  assert.equal(all.status, 1)
  const allJson = JSON.parse(all.stdout)
  assert.deepEqual(allJson.findings.map(f => f.rule).sort(), ['slop-inline-hex', 'ux-vague-cta'])

  assert.equal(run(cwd, '--list-rules').status, 0)
  assert.equal(run(cwd, '--bogus-flag').status, 2)
})

test('Original-Can-Win visual gate enforces 0% churn on clean controls and adopts real defect fixes', () => {
  const cleanBaseline = {
    staticErrors: 0, consoleErrors: 0, overflowPx: 0, clippedTabs: 0,
    tabShiftPx: 0, tofuCount: 0, contrastFails: 0, minTargetPx: 44,
    visionDefects: { tofu: 0.011, contrast: 0.064, alignment: 0.056, overflow: 0.010 },
  }
  const noisyCandidate = {
    ...cleanBaseline,
    visionDefects: { tofu: 0.010, contrast: 0.050, alignment: 0.048, overflow: 0.010 },
  }
  const keep = evaluateVisualGate({ baseline: cleanBaseline, candidate: noisyCandidate })
  assert.equal(keep.winner, 'original')
  assert.equal(keep.verdict, 'KEEP_ORIGINAL')

  const regressedCandidate = { ...cleanBaseline, overflowPx: 14 }
  const reject = evaluateVisualGate({ baseline: cleanBaseline, candidate: regressedCandidate })
  assert.equal(reject.winner, 'original')
  assert.equal(reject.verdict, 'KEEP_ORIGINAL')

  const defectiveBaseline = {
    staticErrors: 3, consoleErrors: 0, overflowPx: 28, clippedTabs: 2,
    tabShiftPx: 3.4, tofuCount: 2, contrastFails: 1, minTargetPx: 32,
    visionDefects: { tofu: 0.991, contrast: 0.964, alignment: 0.983, overflow: 0.989 },
  }
  const fixed = evaluateVisualGate({ baseline: defectiveBaseline, candidate: cleanBaseline })
  assert.equal(fixed.winner, 'candidate')
  assert.equal(fixed.verdict, 'ADOPT_CANDIDATE')
  assert.ok(fixed.delta.mechanicalFixed >= 6)
  assert.ok(fixed.delta.visionDrop > 0.9)
})

test('Manaburn clean surfaces (kit, guide, examples) pass ui-slop and ux-writing with 0% false positives', () => {
  const uiSlopAll = run(root, '--rules=ui-slop', '--json', 'kit', 'guide', 'examples', 'src')
  assert.equal(uiSlopAll.status, 0, uiSlopAll.stdout)
  assert.equal(JSON.parse(uiSlopAll.stdout).findingsCount, 0)

  const uxCleanSurfaces = run(root, '--rules=ux-writing', '--json', 'kit', 'guide', 'examples')
  assert.equal(uxCleanSurfaces.status, 0, uxCleanSurfaces.stdout)
  assert.equal(JSON.parse(uxCleanSurfaces.stdout).findingsCount, 0)

  const studioSelfLint = run(root, '--all', '--json', 'docs/labs/manaburn-shift-left-studio.html')
  assert.equal(studioSelfLint.status, 0, studioSelfLint.stdout)
  assert.equal(JSON.parse(studioSelfLint.stdout).findingsCount, 0)
})
