import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { check } from '@misty-step/manaburn/lint'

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
