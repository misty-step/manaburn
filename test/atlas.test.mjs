import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { studies, subjects } from '../kit/atlas/studies.mjs'

const dir = new URL('../kit/atlas/', import.meta.url)

test('every visual study has a usable prompt, matching art and a local preview', async () => {
  const ids = new Set()
  const art = ['lantern-wake.webp']
  const thumbs = []
  for (const s of studies) {
    assert.match(s.id, /^[a-z]+$/)
    assert.ok(!ids.has(s.id))
    ids.add(s.id)
    assert.deepEqual(Object.keys(s.plates), Object.keys(subjects))
    assert.ok(s.medium && s.note && s.use && s.name)
    for (const ink of s.palette) assert.match(ink, /^#[0-9a-f]{6}$/i)
    for (const [k,p] of Object.entries(s.plates)) {
      assert.ok(p.alt && p.title && p.prompt && p.width && p.height)
      const file = s.id + '-' + k + '.webp'
      thumbs.push(file)
      if (k === 'motion') {
        const module = new URL('motion/' + s.id + '.mjs', dir)
        assert.equal(typeof (await import(module)).draw, 'function')
        assert.doesNotMatch(readFileSync(module, 'utf8'), /^import\s/m)
      } else {
        art.push(file)
        const data = readFileSync(new URL('art/' + file, dir))
        assert.equal(data.toString('ascii', 8, 12), 'WEBP')
        assert.ok(data.length < 1024 * 1024, file)
      }
    }
  }
  assert.deepEqual(readdirSync(new URL('art/', dir)).sort(), art.sort())
  assert.deepEqual(readdirSync(new URL('thumbs/', dir)).sort(), thumbs.sort())
})
