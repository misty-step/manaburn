import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mountField } from '../src/field.mjs'

test('reduced motion draws a static field, snaps appearance and cleans up its frame loop', (t) => {
  const document = new EventTarget()
  document.hidden = false
  const motion = new EventTarget()
  motion.matches = true
  const window = {
    devicePixelRatio: 1,
    matchMedia(query) {
      assert.equal(query, '(prefers-reduced-motion: reduce)')
      return motion
    },
  }
  let observer
  class ResizeObserver {
    constructor(fn) { this.resize = fn; observer = this }
    observe() { this.connected = true }
    disconnect() { this.connected = false }
  }
  let id = 0
  let now = 0
  const pending = new Map()
  const requestAnimationFrame = (fn) => { pending.set(++id, fn); return id }
  const cancelAnimationFrame = (key) => pending.delete(key)
  for (const [key, value] of Object.entries({ document, window, ResizeObserver, requestAnimationFrame, cancelAnimationFrame })) {
    Object.defineProperty(globalThis, key, { configurable: true, value })
    t.after(() => delete globalThis[key])
  }
  t.mock.method(globalThis.performance, 'now', () => now)
  const step = () => {
    now += 1000 / 60
    const frames = [...pending.values()]
    pending.clear()
    frames.forEach(fn => fn(now))
  }

  let draws = 0
  const uniforms = new Map()
  const gl = new Proxy({
    drawArrays() { draws++ },
    getShaderParameter: () => true,
    getProgramParameter: () => true,
    getUniformLocation: (_, name) => name,
    uniform1f: (name, value) => uniforms.set(name, value),
    uniform2f: (name, a, b) => uniforms.set(name, [a, b]),
    uniform3fv: (name, v) => uniforms.set(name, [...v]),
  }, { get: (target, key) => target[key] ?? (() => {}) })
  const classes = new Set()
  const canvas = new EventTarget()
  canvas.getContext = (type) => { assert.equal(type, 'webgl2'); return gl }
  canvas.classList = {
    add: value => classes.add(value),
    contains: value => classes.has(value),
    remove: value => classes.delete(value),
  }
  const box = { clientWidth: 390, clientHeight: 844 }
  const field = mountField(box, canvas, 'light')
  assert.ok(observer.connected)
  step()
  assert.ok(classes.has('ready'))
  assert.equal(draws, 1)
  assert.equal(pending.size, 0)
  assert.equal(uniforms.get('uT'), 23)
  assert.deepEqual(uniforms.get('uBase'), [0, 0])
  field.pointer(20, 20)
  field.poke(20, 20)
  step()
  assert.equal(draws, 1)
  field.setTheme('dark', [200, 30])
  step()
  assert.equal(draws, 2)
  assert.deepEqual(uniforms.get('uBase'), [1, 1], 'until a form is set, the form follows the palette as in the source')
  assert.equal(pending.size, 0)

  motion.matches = false
  motion.dispatchEvent(Object.assign(new Event('change'), { matches: motion.matches }))
  step()
  assert.equal(pending.size, 1)
  field.setTheme('light', [200, 30])
  motion.matches = true
  motion.dispatchEvent(Object.assign(new Event('change'), { matches: motion.matches }))
  step()
  assert.deepEqual(uniforms.get('uBase'), [0, 0])
  assert.equal(pending.size, 0)

  // Palette and form are independent once a form is chosen: dark organic, light contours.
  field.setForm('organic')
  field.setTheme('dark', [10, 10])
  step()
  assert.deepEqual(uniforms.get('uBase'), [0, 1])
  field.setForm('contours', [10, 10])
  field.setTheme('light')
  step()
  assert.deepEqual(uniforms.get('uBase'), [1, 0])

  // Every tuned value reaches the shader; colors default to the source.
  assert.deepEqual(uniforms.get('BG0').map((v) => Math.round(v * 255)), [0xEC, 0xE7, 0xDB])
  assert.deepEqual(uniforms.get('AA1').map((v) => Math.round(v * 255)), [0x7E, 0xA2, 0xFF])
  assert.equal(uniforms.get('uCount'), 6)
  assert.equal(uniforms.get('uSub'), 1, 'full-size dots keep one pixel per cell')
  field.tune({ count: 9, balance: -0.5, lensReach: 2, ripple: 0.5, rippleReach: 1.5, dot: 0.6, cell: 6, calm: 40, bogus: 3 })
  field.setColors({ canvas: ['#FFFFFF', '#000000'], accent: ['#2F4FC4', '#7EA2FF'] })
  step()
  assert.equal(uniforms.get('uCount'), 9)
  assert.equal(uniforms.get('uBal'), -0.5)
  assert.equal(uniforms.get('uLensR'), 2)
  assert.equal(uniforms.get('uRipS'), 0.5)
  assert.equal(uniforms.get('uRipR'), 1.5)
  assert.equal(uniforms.get('uDot'), 0.6)
  assert.ok(uniforms.get('uSub') > 1, 'round dots draw several pixels per cell')
  assert.equal(canvas.width % uniforms.get('uSub'), 0)
  assert.deepEqual(uniforms.get('BG0'), [1, 1, 1])
  assert.deepEqual(uniforms.get('AS0').map((v) => Math.round(v * 255)), [0x2F, 0x4F, 0xC4])
  field.destroy()
  motion.dispatchEvent(Object.assign(new Event('change'), { matches: motion.matches }))
  assert.equal(pending.size, 0)
  assert.equal(observer.connected, false)
  assert.equal(classes.has('ready'), false)
})

test('all five living field behaviors sweep, interrupt mid-wave, track velocity and settle cleanly', (t) => {
  const document = new EventTarget()
  document.hidden = false
  const motion = new EventTarget()
  motion.matches = false
  const window = { devicePixelRatio: 1, matchMedia: () => motion }
  class ResizeObserver {
    constructor(fn) { this.resize = fn }
    observe() {}
    disconnect() {}
  }
  let id = 0
  let now = 0
  const pending = new Map()
  const requestAnimationFrame = (fn) => { pending.set(++id, fn); return id }
  const cancelAnimationFrame = (key) => pending.delete(key)
  for (const [key, value] of Object.entries({ document, window, ResizeObserver, requestAnimationFrame, cancelAnimationFrame })) {
    Object.defineProperty(globalThis, key, { configurable: true, value })
    t.after(() => delete globalThis[key])
  }
  t.mock.method(globalThis.performance, 'now', () => now)
  const step = (ms = 1000 / 60) => {
    now += ms
    const frames = [...pending.values()]
    pending.clear()
    frames.forEach((fn) => fn(now))
  }
  const uniforms = new Map()
  const gl = new Proxy({
    getShaderParameter: () => true,
    getProgramParameter: () => true,
    getUniformLocation: (_, name) => name,
    uniform1f: (name, value) => uniforms.set(name, value),
    uniform2f: (name, a, b) => uniforms.set(name, [a, b]),
    uniform2fv: (name, v) => uniforms.set(name, [...v]),
    uniform3fv: (name, v) => uniforms.set(name, [...v]),
    uniform4fv: (name, v) => uniforms.set(name, [...v]),
  }, { get: (target, key) => target[key] ?? (() => {}) })
  const classes = new Set()
  const canvas = new EventTarget()
  canvas.getContext = () => gl
  canvas.classList = { add: (v) => classes.add(v), contains: (v) => classes.has(v), remove: (v) => classes.delete(v) }
  const field = mountField({ clientWidth: 1280, clientHeight: 900 }, canvas, 'light')
  step()
  assert.equal(field.inspect().form, 'organic')

  // Trigger currents wave, interrupt mid-sweep with lattice, then caustics
  field.setForm('currents', [200, 200])
  step(300)
  assert.equal(field.inspect().waves, 1)
  field.setForm('lattice', [600, 400])
  step(300)
  assert.equal(field.inspect().waves, 2)
  field.setForm('caustics', [900, 500])
  assert.ok(field.inspect().waves <= 2)
  assert.equal(field.inspect().targetForm, 'caustics')

  // Pointer velocity updates uVel
  field.pointer(300, 300)
  step(16)
  field.pointer(520, 340)
  step(16)
  const vel = uniforms.get('uVel')
  assert.ok(Math.hypot(vel[0], vel[1]) > 0.01, `expected pointer velocity, got ${JSON.stringify(vel)}`)

  // Advance past WAVE_MS -> all waves settle onto caustics (index 4)
  for (let i = 0; i < 80; i++) step(20)
  assert.equal(field.inspect().waves, 0)
  assert.equal(field.inspect().form, 'caustics')
  assert.deepEqual(uniforms.get('uBase'), [4, 0])

  field.destroy()
})
