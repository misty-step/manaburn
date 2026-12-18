import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { pop, shake, spark, stagger } from '../src/tactile.mjs'

function node() {
  const runs = []
  return {
    runs,
    animate(frames, timing) {
      const run = { frames, timing, cancelled: false, cancel() { this.cancelled = true }, finished: Promise.resolve() }
      runs.push(run)
      return run
    },
  }
}
function prefer(reduce, fn) {
  globalThis.matchMedia = () => ({ matches: reduce })
  try { return fn() } finally { delete globalThis.matchMedia }
}

test('pop swells past its size and settles at rest; a second pop interrupts the first', () => prefer(false, () => {
  const n = node()
  pop(n)
  const scales = n.runs[0].frames.map(f => +f.scale)
  assert.equal(scales[0], 1)
  assert.equal(scales.at(-1), 1)
  assert.ok(Math.max(...scales) > 1.1 && Math.min(...scales) < 1)
  pop(n)
  assert.equal(n.runs[0].cancelled, true, 'never stacks')
}))

test('shake is damped and ends where it started', () => prefer(false, () => {
  const n = node()
  shake(n, { distance: 10 })
  const xs = n.runs[0].frames.map(f => parseFloat(f.translate))
  assert.equal(xs[0], 0)
  assert.equal(xs.at(-1), 0)
  assert.ok(Math.abs(xs[1]) > Math.abs(xs.at(-2)))
}))

test('reduced motion skips pop, shake and sparks and fades arrivals together', () => prefer(true, () => {
  const n = node()
  assert.equal(pop(n), null)
  assert.equal(shake(n), null)
  assert.equal(spark(n), null)
  assert.equal(n.runs.length, 0)
  const group = [node(), node(), node()]
  stagger(group)
  for (const g of group) {
    assert.deepEqual(Object.keys(g.runs[0].frames[0]), ['opacity'])
    assert.equal(g.runs[0].timing.delay, 0)
  }
}))

test('stagger brings a group in one after another', () => prefer(false, () => {
  const group = [node(), node(), node()]
  stagger(group, { gap: 50 })
  assert.deepEqual(group.map(g => g.runs[0].timing.delay), [0, 50, 100])
  assert.equal(group[0].runs[0].timing.fill, 'backwards')
}))

test('the press squash is CSS, springs back and stands still under reduced motion', () => {
  const css = readFileSync(new URL('../src/primitives.css', import.meta.url), 'utf8')
  assert.match(css, /\.mb \.mb-squish:active \{ scale: var\(--mb-squish\);/)
  assert.match(css, /\.mb \.mb-squish, \.mb \.mb-squish:active \{ scale: none; transition: none; \}/)
  const js = readFileSync(new URL('../src/tactile.mjs', import.meta.url), 'utf8')
  assert.doesNotMatch(js, /innerHTML|\.style\b|setAttribute\('style'/)
})
