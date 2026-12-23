import assert from 'node:assert/strict'
import test from 'node:test'
import { contactSheet } from '../src/instruments.mjs'

test('a complete row and a short last row keep their proportions', () => {
  const options = { width: 624, target: 200 }
  assert.deepEqual(contactSheet([], options), [])
  assert.deepEqual(contactSheet([1,1,1,1,1], options), [
    { start: 0, end: 3, height: 200 }, { start: 3, end: 5, height: 200 },
  ])
  assert.deepEqual(contactSheet([1,2], { ...options, gap: 24 }), [{ start: 0, end: 2, height: 200 }])
  assert.deepEqual(contactSheet([3.2], { width: 320 }), [{ start: 0, end: 1, height: 100 }])
})

test('the entire sequence is visible once, with usable caption widths and no overflow', () => {
  const ratios = Array.from({ length: 1001 }, (_, i) => [.64, 1, 1.7, 2, 3.35][i % 5])
  for (const width of [82, 237.5, 328, 390, 616, 988, 1200, 2000]) {
    const rows = contactSheet(ratios, { width, gap: 14, minWidth: 105 })
    let i = 0
    for (const { start, end, height } of rows) {
      assert.equal(start, i)
      assert.ok(start < end && end <= ratios.length && height > 0)
      const widths = ratios.slice(start, end).map(a => a * height)
      const total = widths.reduce((a, b) => a + b) + 14 * (widths.length - 1)
      assert.ok(total <= width + 1e-5 && (end === ratios.length || total >= width - 1e-5))
      assert.ok(widths.length === 1 || Math.min(...widths) >= 105 - 1e-5)
      i = end
    }
    assert.equal(i, ratios.length)
  }
})

test('the sheet rejects invalid proportions and measurements', () => {
  for (const bad of [NaN, Infinity, 0, -1, '2']) {
    assert.throws(() => contactSheet([bad], { width: 380 }), RangeError)
    for (const prop of ['width', 'minWidth', 'target']) {
      assert.throws(() => contactSheet([1], { width: 380, [prop]: bad }), RangeError)
    }
  }
  assert.throws(() => contactSheet([1], { width: 380, gap: -1 }), RangeError)
  assert.throws(() => contactSheet(new Array(2), { width: 400 }), RangeError)
})
