import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { AMBIENT_DEFAULTS, createDotField, drawDotField, pokeDotField, stepDotField } from '../src/ambient.mjs'

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8')
const quiet = { twinkle: 0 }

test('a dot field covers its box with the same jittered grid for the same seed', () => {
  const a = createDotField({ width: 200, height: 100, pitch: 20, seed: 3 })
  const b = createDotField({ width: 200, height: 100, pitch: 20, seed: 3 })
  const c = createDotField({ width: 200, height: 100, pitch: 20, seed: 4 })
  assert.equal(a.count, 11 * 6)
  assert.deepEqual([...a.hx], [...b.hx])
  assert.notDeepEqual([...a.hx], [...c.hx])
  assert.ok(Math.max(...a.hx) >= 200 && Math.max(...a.hy) >= 100, 'reaches past the far edges')
})

test('the pointer lights nearby dots and leans them away; let alone they spring home and fade', () => {
  const field = createDotField({ width: 200, height: 200, pitch: 20, seed: 1 })
  const pointer = { x: 100, y: 100 }
  for (let i = 0; i < 30; i++) stepDotField(field, 1 / 60, pointer, quiet)
  let near = -1, best = Infinity
  for (let i = 0; i < field.count; i++) {
    const d = Math.hypot(field.hx[i] - 100, field.hy[i] - 100)
    if (d > 8 && d < best) best = d, near = i
  }
  assert.ok(field.light[near] > .5, 'a dot under the pointer is lit')
  const away = Math.hypot(field.hx[near] + field.ox[near] - 100, field.hy[near] + field.oy[near] - 100)
  assert.ok(away > best, 'and leans away from it')
  const far = field.light.findIndex((_, i) => Math.hypot(field.hx[i] - 100, field.hy[i] - 100) > AMBIENT_DEFAULTS.reach + 10)
  assert.equal(field.light[far], 0, 'dots out of reach stay dark')
  let energy = Infinity
  for (let i = 0; i < 600; i++) energy = stepDotField(field, 1 / 60, null, quiet)
  assert.ok(energy < .5, 'settles once the pointer leaves: ' + energy)
  assert.ok(Math.abs(field.ox[near]) < .05)
})

test('a poke sends one ring outward and the shimmer lights a few idle dots', () => {
  const field = createDotField({ width: 300, height: 300, pitch: 20, seed: 2 })
  pokeDotField(field, 150, 150)
  for (let i = 0; i < 20; i++) stepDotField(field, 1 / 60, null, quiet)
  const ring = field.ripples[0]
  assert.ok(ring.r > 80 && ring.r < 120, 'travels about 300 px a second')
  const lit = [...field.light].filter(v => v > .3).length
  assert.ok(lit > 4, 'the ring lights the dots it passes')
  const idle = createDotField({ width: 300, height: 300, pitch: 20, seed: 2 })
  for (let i = 0; i < 120; i++) stepDotField(idle, 1 / 60, null, { twinkle: 1 })
  const shimmer = [...idle.light].filter(v => v > .01).length
  assert.ok(shimmer > 0 && shimmer < idle.count / 4, 'a few, never a flood: ' + shimmer)
})

test('drawing batches resting dots into one path and lit dots into a few bands', () => {
  const field = createDotField({ width: 100, height: 100, pitch: 20 })
  field.light[3] = .9
  const calls = { fill: 0, arc: 0 }
  const ctx = { setTransform() {}, clearRect() {}, beginPath() {}, moveTo() {}, arc() { calls.arc++ }, fill() { calls.fill++ } }
  drawDotField(ctx, field, { ...AMBIENT_DEFAULTS, ink: '#000', accent: '#f00' })
  assert.equal(calls.fill, 3, 'one resting fill, one lit band and its bloom')
  assert.equal(calls.arc, field.count + 1)
})

test('the ambient field honors reduced motion, rests off screen and never blocks the pointer', () => {
  const js = read('src/ambient.mjs'), stage = read('src/stage.mjs')
  for (const token of ['mountStage(', 'passive: true']) assert.ok(js.includes(token), token)
  for (const token of ['prefers-reduced-motion: reduce', 'IntersectionObserver', 'visibilitychange', 'ResizeObserver']) assert.ok(stage.includes(token), token)
  assert.doesNotMatch(js, /innerHTML|\.style\b|setAttribute\('style'/)
  const css = read('src/primitives.css')
  const rule = css.slice(css.indexOf('.mb-ambient {'), css.indexOf('}', css.indexOf('.mb-ambient {')))
  assert.match(rule, /pointer-events: none;/)
  assert.match(rule, /color: var\(--mb-ambient-ink, var\(--mb-ink\)\);/)
})
