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
  for (const id of ['icons','field-glyphs','marks','buttons','accordions','illustrated-footer','motion-capsule','motion-field','motion-recovery']) assert.ok(ids.has(id), id)
})
