import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { marks, faces, pairing, markURL } from '../dist/tune/identity.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { actions } from '../dist/library/actions.mjs'
import { components } from '../dist/library/components.mjs'
import { brandExamples } from '../dist/library/brand.mjs'
import { motions } from '../dist/library/motion.mjs'
import inventory from './library-inventory.json' with { type: 'json' }
import { GLYPHS } from '../src/glyphs.mjs'

test('each library example and variation has a stable, unambiguous link', () => {
  const entries = [...actions, ...components, ...brandExamples, ...motions]
  const ids = new Set()
  for (const item of entries) {
    assert.match(item.id, /^[a-z]+(?:-[a-z]+)*$/)
    assert.ok(!ids.has(item.id), item.id)
    ids.add(item.id)
    assert.equal(typeof item.mount, 'function')
    assert.ok(item.name && item.source && item.description)
    const keys = new Set()
    for (const {key, options, label} of item.controls) {
      assert.ok(key && label && !keys.has(key), item.id)
      keys.add(key)
      assert.ok(options.length > 1 && options.length === new Set(options).size)
      for (const option of options) {
        const query = new URLSearchParams({[key]:option}).toString()
        assert.equal(new URLSearchParams(query).get(key), option)
      }
    }
  }
  // The pre-#33 catalog is a floor. A shorter catalog cannot define its own passing test.
  for (const [id, settings] of Object.entries(inventory)) {
    const item = entries.find(entry => entry.id === id)
    assert.ok(item, id)
    for (const [key, values] of Object.entries(settings)) {
      const control = item.controls.find(c => c.key === key)
      for (const value of values) assert.ok(control?.options.includes(value), id + ' ' + key + '=' + value)
    }
  }
})

test('each cover mark has a file and a lettering treatment in the library', () => {
  const example = brandExamples.find(e => e.id === 'identity')
  assert.deepEqual(example.controls.map(c => c.options), [marks, ['Paired', ...faces]])
  for (const mark of marks) {
    assert.ok(existsSync(new URL(markURL(mark))), mark)
    assert.ok(faces.includes(pairing(mark)), mark)
  }
  assert.ok(existsSync(new URL('../dist/marks/cut.svg', import.meta.url)))
})

test('the library shows invented products only, and nothing of the retired studies is served', () => {
  const dir = new URL('../dist/library/', import.meta.url)
  for (const file of readdirSync(dir)) {
    assert.doesNotMatch(readFileSync(new URL(file, dir), 'utf8').replace(/© 2026 Misty Step/g, ''), /spellbook|overmind|chrondle|\bscry\b|misty step|\b(?:bloom|cinders)\b/i, file)
  }
  assert.ok(!existsSync(new URL('../dist/marks/family', import.meta.url)))
})

test('living glyphs offer every form and stay silent until asked', () => {
  const { controls: [form, energy], mount } = motions.find(e => e.id === 'motion-glyph')
  assert.deepEqual(form.options, Object.values(GLYPHS).map(({ label }) => label))
  assert.ok(energy.options.length > 1)
  assert.match(String(mount), /createSound\(\{ kind: 'app'/)
})

test('all playground pages ship the same complete rail and each link has a working destination', () => {
  const entries = [...actions, ...components, ...brandExamples, ...motions]
  const paths = ['components/', 'library/', 'motion/', 'surfaces/', 'canvas-viz/', 'glyphs/', 'palettes/', 'specimens/',
    'components/copy.html', 'particles/', 'craft/', 'tune/', 'atlas/', 'press/', 'atlas/guide.html',
    'docs/', 'laws/', 'changelog/', 'table-behaviors/']
  for (const path of paths) {
    const file = new URL('../dist/' + path + (path.endsWith('/') ? 'index.html' : ''), import.meta.url)
    const html = readFileSync(file, 'utf8')
    const rail = html.match(/<nav id="catalog"[^>]*>([\s\S]*?)<\/nav>/)?.[1]
    assert.ok(rail && html.includes('id="mobile-catalog"') && html.includes('id="browse"'), path)
    const links = [...rail.matchAll(/href="([^"]+)" data-entry="([^"]+)"/g)]
    assert.deepEqual(links.map(m => m[2]), entries.map(item => item.id), path)
    for (const [, href, id] of links) {
      const url = new URL(href, 'https://example.org/' + path)
      assert.ok(['/components/', '/library/'].includes(url.pathname) && url.hash === '#' + id, path + href)
    }
    for (const tool of ['motion/', 'surfaces/', 'canvas-viz/', 'glyphs/', 'palettes/', 'docs/#tokens', 'specimens/']) {
      assert.ok(rail.includes('href="/' + tool + '"'), path + tool)
    }
  }
})
