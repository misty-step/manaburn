import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SEEDS, highlight, search } from '../kit/tune/seeds.mjs'

const names = (query) => search(query).map((seed) => seed.name)

test('search matches every word, ranks name hits first, and empties cleanly', () => {
  assert.equal(search('').length, SEEDS.length)
  assert.equal(search('   ').length, SEEDS.length)
  assert.deepEqual(names('tomato').sort(), ['Brandywine', 'Cherokee Purple', 'Moneymaker'])
  assert.deepEqual(names('tomato late'), ['Brandywine'])
  assert.deepEqual(names('QUICK').sort(), ['Cherry Belle', 'French Breakfast'])
  assert.deepEqual(names('light shade').sort(), ['Little Gem', 'Lollo Rossa'])
  const bean = search('red')
  assert.equal(bean[0].name, 'Detroit Dark Red', 'a name hit comes before a description hit')
  assert.ok(bean.length > 1)
  assert.deepEqual(names('pineapple'), [])
  assert.deepEqual(names('tomato pineapple'), [])
})

test('highlighting splits text into runs without markup strings', () => {
  const runs = highlight('Broad, sweet leaves, hates the cold.', 'swe col')
  assert.equal(runs.map((r) => r.text).join(''), 'Broad, sweet leaves, hates the cold.')
  assert.deepEqual(runs.filter((r) => r.hit).map((r) => r.text), ['swe', 'col'])
  assert.deepEqual(highlight('<b>x</b>', ''), [{ text: '<b>x</b>', hit: false }])
})

test('every seed in the catalogue is unique and complete', () => {
  const all = SEEDS.map((s) => s.name)
  assert.equal(new Set(all).size, all.length)
  assert.ok(all.length >= 10 && all.length <= 20)
  for (const s of SEEDS) for (const key of ['name', 'crop', 'summary', 'depth', 'days', 'sow', 'detail']) assert.ok(s[key], `${s.name} ${key}`)
})
