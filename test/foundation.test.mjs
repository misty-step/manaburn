import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { promisify } from 'node:util'
import { check } from '@misty-step/manaburn/lint'
import { contrast } from '@misty-step/manaburn/color.mjs'
import { ICON_NAMES, createIcon } from '@misty-step/manaburn/icons.mjs'
import { COMPOSITIONS, readParticles } from '@misty-step/manaburn/particles.mjs'
import { projectField } from '@misty-step/manaburn/field.mjs'
import { parseArgs } from '../bin/manaburn-audit.mjs'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')

test('both first-class registers ship matching roles, motion and readable text', () => {
  const { registers } = JSON.parse(read('src/tokens.json'))
  const css = read('src/palettes.css')
  for (const name of ['cantrip-particles', 'teenage-engineering']) {
    const block = css.split("[data-manaburn-register='" + name + "'] {")[1].split('}')[0]
    const roles = registers[name]
    for (const [key, value] of Object.entries(roles)) {
      const expected = typeof value === 'string' ? value : `light-dark(${value.light}, ${value.dark})`
      assert.ok(block.includes(`--mb-${key}: ${expected};`), key)
    }
    for (const scheme of ['light', 'dark']) {
      const pair = (fg, bg) => contrast(roles[fg][scheme], roles[bg][scheme])
      for (const ground of ['canvas', 'surface', 'surface-inset', 'float']) {
        for (const role of ['ink', 'muted', 'accent-text', 'accent-secondary']) {
          assert.ok(pair(role, ground) >= (role === 'ink' ? 7 : 4.5), [name, scheme, role, ground, pair(role, ground)].join(' '))
        }
      }
      assert.ok(pair('cta-fg', 'cta-bg') >= 4.5)
    }
  }
  const te = registers['teenage-engineering']
  assert.deepEqual(te.canvas, { light: '#f1f2f2', dark: '#101113' })
  assert.equal(te.signal, '#e1560d')
})

test('view controls use catalogue geometry and carry provenance', () => {
  const doc = { createElementNS: () => ({ setAttribute(key, value) { this[key] = value }, append() {} }) }
  for (const name of ['paperclip', 'attachment', 'collapse-stage', 'expand-stage', 'fullscreen', 'exit-fullscreen', 'sun', 'moon', 'approve', 'undo', 'pause', 'andon', 'search', 'chevron', 'external-link', 'play']) {
    assert.ok(ICON_NAMES.includes(name))
    assert.equal(createIcon(name, { doc })['data-manaburn-icon'], name)
  }
})

test('compositions preserve depth, differ and clamp input', () => {
  assert.deepEqual(COMPOSITIONS, ['wave', 'sphere'])
  for (const shape of COMPOSITIONS) {
    assert.deepEqual(readParticles(shape, { amplitude: 2, speed: -1 }).facts, { amplitude: 1, speed: 0, shape })
    const points = Array.from({ length: 100 }, (_, i) => projectField([], [.3, i / 100, .5, .2], 1, .9, shape === 'sphere'))
    assert.ok(points.flat().every(Number.isFinite))
    assert.ok(new Set(points.map(p => p[2])).size > 20)
    assert.equal(new Set(points.map(p => p[0])).size > 1, shape === 'sphere')
  }
})

test('static gate rejects claimed imports, ad hoc icons and 2px card edges without blocking real icons or charts', () => {
  const html = '<html data-manaburn-register="cantrip-particles"><button><svg/></button></html>'
  assert.deepEqual(check('index.html', html).map(f => f.rule), ['foundation/missing-import', 'foundation/ad-hoc-icon'])
  for (const file of ['app.html', 'app.tsx']) {
    assert.equal(check(file, '<button><span><svg /></span></button>')[0].rule, 'foundation/ad-hoc-icon')
    for (const attr of ['manaburn-icon', 'brand-mark', 'lucide']) {
      assert.deepEqual(check(file, `<button><svg data-${attr}="ok" /></button><svg/>`), [])
    }
  }
  for (const edge of ['left', 'top']) {
    assert.equal(check('app.css', '.card{border-' + edge + ':2px solid orange}')[0].rule, 'slop/colored-' + edge + '-border')
  }
})

test('literal sizes and marked input icons keep source coordinates even inside HTML', () => {
  const html = [
    '<style>',
    'button { width:75% }',
    '@media (max-width: 390px) {',
    '  header {height:65px}',
    '  button {inline-size:43px}',
    '}',
    '</style>',
    '<label><svg/><input></label>',
    '<label><svg data-lucide="search"/><input></label>',
  ].join('\n')
  assert.deepEqual(check('index.html', html).map(f => [f.line, f.rule]), [
    [2, 'layout/full-row-action'], [4, 'mobile/topbar'], [5, 'mobile/touch-target'], [8, 'foundation/ad-hoc-icon'],
  ])
})

test('manaburn-audit CLI parser accepts optional --json in any position and rejects unknown flags', async () => {
  assert.deepEqual(parseArgs(['./index.html']), { target: './index.html', screenshots: undefined, json: true })
  assert.deepEqual(parseArgs(['./index.html', '--json']), { target: './index.html', screenshots: undefined, json: true })
  assert.deepEqual(parseArgs(['--json', './index.html']), { target: './index.html', screenshots: undefined, json: true })
  assert.deepEqual(parseArgs(['./index.html', '--screenshots', 'proof', '--json']), { target: './index.html', screenshots: 'proof', json: true })
  assert.deepEqual(parseArgs(['--json', '--screenshots', 'proof', './index.html']), { target: './index.html', screenshots: 'proof', json: true })
  assert.deepEqual(parseArgs(['--screenshots=proof', './index.html', '--json']), { target: './index.html', screenshots: 'proof', json: true })

  for (const invalid of [
    [],
    ['--json'],
    ['./a.html', './b.html'],
    ['./index.html', '--screenshots'],
    ['./index.html', '--screenshots', '--json'],
    ['./index.html', '--screenshots', 'a', '--screenshots', 'b'],
    ['./index.html', '--unknown'],
    ['-x', './index.html'],
  ]) {
    assert.throws(() => parseArgs(invalid), /Usage: manaburn-audit/, JSON.stringify(invalid))
  }
  assert.throws(() => parseArgs(['./index.html', '--unknown']), /Unknown flag: --unknown/)

  const bad = await promisify(execFile)('bin/manaburn-audit.mjs', ['./index.html', '--unknown']).catch(e => e)
  assert.equal(bad.code, 2)
  assert.match(bad.stderr, /Unknown flag: --unknown/)
})
