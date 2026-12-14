import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { test } from 'node:test'
import { plates } from '../kit/press/plates.mjs'
import { bayer, phase, screen } from '../kit/press/screen.mjs'

test('every press study connects to the atlas and has a Midjourney prompt', () => {
  const root = new URL('../kit/press/', import.meta.url)
  for (const p of plates) {
    assert.ok(existsSync(new URL(p.art, root)), p.art)
    assert.ok(existsSync(new URL(p.thumb, root)), p.thumb)
    assert.match(p.mj, / --ar 16:9/)
    if (p.id.endsWith('-scene')) assert.match(p.match, / --ar 16:9$/)
  }
})

test('the ordered dither repeats every eight cells on both sides of the focal point', () => {
  const thresholds = new Set()
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++) {
      thresholds.add(bayer(x, y))
      assert.equal(bayer(x, y), bayer(x - 8, y + 8))
    }
  assert.equal(thresholds.size, 64)
})

test('spacing widens continuously without doubling back, even at the extremes', () => {
  for (const [fine, coarse] of [
    [4, 11],
    [2, 16],
    [6, 6],
  ]) {
    const at = d => phase(d, 20, 60, fine, coarse)
    let previous = 1 / fine
    for (let d = 1; d <= 120; d++) {
      const step = at(d) - at(d - 1)
      assert.ok(step > 0 && step <= previous + 1e-12)
      if (d <= 20) assert.ok(Math.abs(step - 1 / fine) < 1e-12)
      if (d > 80) assert.ok(Math.abs(step - 1 / coarse) < 1e-12)
      previous = step
    }
  }
})

for (const mode of ['Dither', 'Screen']) {
  test(mode + ' keeps ink on the subject while printing more boldly at the edges', () => {
    const width = 320,
      height = 128
    const data = new Uint8ClampedArray(width * height * 4).fill(128)
    const output = new Uint8ClampedArray(data.length)
    function contrast(x) {
      let sum = 0
      for (let i = x; i < x + 32; i++)
        for (let y = 48; y < 80; y++) {
          sum += Math.abs(output[(y * width + i) * 4] - 128)
        }
      return sum / (32 * 32)
    }
    const settings = { mode, fine: 4, coarse: 12 }
    const plate = { focus: [0.5, 0.5, 0.1] }
    screen({ data, width, height }, output, plate, { ...settings, adaptive: true })
    assert.ok(contrast(144) > 10)
    assert.ok(contrast(0) > 2 * contrast(144))
    screen({ data, width, height }, output, plate, { ...settings, adaptive: false })
    assert.ok(Math.abs(contrast(144) - contrast(0)) < 5)
  })
}
