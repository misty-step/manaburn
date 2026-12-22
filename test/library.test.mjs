import { existsSync } from 'node:fs'
import { marks, faces, pairing, markURL } from '../dist/tune/identity.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { actions } from '../dist/library/actions.mjs'
import { components } from '../dist/library/components.mjs'
import { brandExamples } from '../dist/library/brand.mjs'
import { motions } from '../dist/library/motion.mjs'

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
  for (const id of ['icons','field-glyphs','marks','family','buttons','accordions','illustrated-footer','motion-capsule','motion-field','motion-recovery','segment','capsule','drawer','route']) assert.ok(ids.has(id), id)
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

test('product studies keep the kit mark and both downloadable proposals for each product', () => {
  const { controls: [products, marks] } = brandExamples.find(e => e.id === 'family')
  assert.deepEqual(products.options, ['Studio', 'Spellbook', 'Overmind'])
  assert.deepEqual(marks.options, ['Kit', 'Emblem', 'Monogram'])
  for (const product of products.options) {
    for (const mark of marks.options.slice(1)) {
      const file = (product + '-' + mark).toLowerCase() + '.svg'
      assert.ok(existsSync(new URL('../dist/marks/family/' + file, import.meta.url)), file)
    }
  }
})
