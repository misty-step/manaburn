import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as kit from '@misty-step/manaburn'
import { inspectSources } from '../bin/manaburn-audit.mjs'

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8')
const pkg = JSON.parse(read('package.json'))

test('one stylesheet and one inert ESM root deliver the browser kit without an install step', async () => {
  const css = readFileSync(new URL(import.meta.resolve(pkg.name + '/all.css')), 'utf8')
  const sheets = [...css.matchAll(/^@import '(\.\/.+\.css)';$/gm)].map(m => m[1])
  assert.deepEqual(sheets.slice(0, 3), ['./manaburn.css', './palettes.css', './primitives.css'])
  assert.deepEqual(sheets.sort(), Object.keys(pkg.exports).filter(path => path.endsWith('.css') && path !== './all.css').sort())
  for (const [module, name] of Object.entries({
    theme: 'createTheme', design: 'REGISTERS', palette: 'createPalette', controls: 'mountDialog',
    navigation: 'mountViewTabs', instruments: 'mountRuler', table: 'mountTable', tactile: 'pop',
    ink: 'mountPress', springs: 'stepSpring', sound: 'createSound', activity: 'mountActivity',
    particles: 'mountParticles', icons: 'createIcon', craft: 'checkCraft', stage: 'mountStageSplit',
  })) {
    const legacy = await import(pkg.name + '/' + module + '.mjs')
    assert.ok(kit[name] && kit[name] === legacy[name], name)
  }
  assert.equal(kit.createSound().on, false)
  assert.equal(typeof kit.mountManaburn, 'function')
})

test('a recognizable fragment is not the kit; a real entry cannot bless changed dependencies', () => {
  const files = Object.values(pkg.exports).filter(path => /\.(?:css|m?js)$/.test(path) && !/lint|cf-edge/.test(path)).map(path => ({
    url: 'https://app.test/manaburn/' + path.slice('./src/'.length),
    type: path.endsWith('.css') ? 'stylesheet' : 'script',
    source: read(path),
  }))
  const rules = files => inspectSources(files, new Set(files.map(f => f.url))).map(f => f.rule)
  assert.deepEqual(rules(files), [])
  for (const entry of ['all.css', 'index.mjs']) {
    assert.deepEqual(rules(files.filter(f => !f.url.endsWith(entry))), ['foundation/partial-import'])
  }
  assert.deepEqual(rules(files.filter(f => /\/(?:manaburn.css|icons.mjs)$/.test(f.url))), ['foundation/partial-import'])
  for (const path of ['controls.css', 'springs.mjs', 'color.mjs']) {
    const changed = files.map(f => f.url.endsWith(path) ? { ...f, source: f.source + '\n/* fork */' } : f)
    assert.deepEqual(rules(changed), ['foundation/vendor-drift'])
  }
  assert.equal(inspectSources(files, new Set())[0].rule, 'foundation/partial-import')
})
