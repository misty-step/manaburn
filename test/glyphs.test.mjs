import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createGrains, GLYPH_FORMS, GLYPHS, placeGrain } from '../src/glyphs.mjs'

const grains = createGrains(600), frame = (form, t, energy = .5) => grains.map((seeds, i) => placeGrain(form, i, seeds, t, energy, 1, []))

test('twelve distinct glyphs, none of them the retired Bloom or Cinders', () => {
  assert.equal(GLYPH_FORMS.length, 12)
  for (const gone of ['bloom', 'cinders', 'orbits']) assert.throws(() => placeGrain(gone, 0, grains[0], 0), RangeError)
  assert.equal(new Set(Object.values(GLYPHS).map(({ motion }) => motion)).size, 12)
})

test('every grain stays in its frame with a real size and ink, at any time and energy', () => {
  for (const form of GLYPH_FORMS) for (const [t, energy] of [[0, 0], [7.3, .35], [91.7, 1]]) {
    const placed = frame(form, t, energy)
    for (const [x, y, size, ink] of placed) {
      assert.ok(Math.abs(x) < 1.35 && Math.abs(y) < 1.35, `${form} ${x} ${y}`)
      assert.ok(size >= 0 && size < 2.2 && [0, 1, 2].includes(ink), `${form} ${size} ${ink}`)
    }
    assert.ok(placed.filter(([, , size]) => size > .15).length > 250, `${form} has ink on the page`)
  }
})

test('motion is continuous, so nothing jumps between frames', () => {
  for (const form of GLYPH_FORMS) {
    const before = frame(form, 20), after = frame(form, 20 + 1 / 60)
    const steps = before.map(([x, y], i) => Math.hypot(after[i][0] - x, after[i][1] - y)).sort((a, b) => a - b)
    assert.ok(steps[Math.floor(steps.length * .97)] < .06, `${form} ${steps[Math.floor(steps.length * .97)]}`)
    assert.ok(steps.at(-1) > 0, `${form} moves`)
  }
})
