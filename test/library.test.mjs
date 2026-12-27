import { buildLab } from '../scripts/build.mjs'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { GLYPHS } from '../src/glyphs.mjs'

const lab = await buildLab()
const { marks, faces, pairing, markURL } = await import(lab + '/tune/identity.mjs')
const { actions } = await import(lab + '/library/actions.mjs')
const { components } = await import(lab + '/library/components.mjs')
const { brandExamples } = await import(lab + '/library/brand.mjs')
const { motions } = await import(lab + '/library/motion.mjs')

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
  for (const id of ['icons','field-glyphs','marks','custom-palette','identity-kit','motion-glyph','buttons','accordions','illustrated-footer','motion-capsule','motion-field','motion-recovery','segment','capsule','drawer','route']) assert.ok(ids.has(id), id)
})

test('each cover mark has a file and a lettering treatment in the library', () => {
  const example = brandExamples.find(e => e.id === 'identity')
  assert.deepEqual(example.controls.map(c => c.options), [marks, ['Paired', ...faces]])
  for (const mark of marks) {
    assert.ok(existsSync(new URL(markURL(mark))), mark)
    assert.ok(faces.includes(pairing(mark)), mark)
  }
  assert.ok(existsSync(lab + '/marks/cut.svg'))
})

test('the library shows invented products only, and nothing of the retired studies is served', () => {
  const dir = lab + '/library/'
  for (const file of readdirSync(dir)) {
    assert.doesNotMatch(readFileSync(dir + file, 'utf8').replace(/© 2026 Misty Step/g, ''), /spellbook|overmind|chrondle|\bscry\b|misty step|\b(?:bloom|cinders)\b/i, file)
  }
  assert.ok(!existsSync(lab + '/marks/family'))
})

test('living glyphs offer every form and stay silent until asked', () => {
  const { controls: [form, energy], mount } = motions.find(e => e.id === 'motion-glyph')
  assert.deepEqual(form.options, Object.values(GLYPHS).map(({ label }) => label))
  assert.ok(energy.options.length > 1)
  assert.match(String(mount), /createSound\(\{ kind: 'app'/)
})
