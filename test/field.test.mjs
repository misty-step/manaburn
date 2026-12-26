import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FIELD_DEFAULTS, FIELD_FORMS, mountField } from '../src/field.mjs'

test('reduced motion draws a static field, snaps appearance and cleans up its frame loop', (t) => {
  const document = new EventTarget()
  document.hidden = false
  document.querySelectorAll = () => []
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
  assert.deepEqual(uniforms.get('uBase'), [2, 1], 'until a form is set, light uses organic and dark uses caustics')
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

  // Palette and form are independent once a form is chosen: dark organic, light caustics.
  field.setForm('organic')
  field.setTheme('dark', [10, 10])
  step()
  assert.deepEqual(uniforms.get('uBase'), [0, 1])
  field.setForm('caustics', [10, 10])
  field.setTheme('light')
  step()
  assert.deepEqual(uniforms.get('uBase'), [2, 0])
  for (const [index, form] of FIELD_FORMS.entries()) {
    field.setForm(form, [200, 30])
    field.pointer(120, 180)
    field.poke(120, 180)
    step()
    assert.deepEqual(uniforms.get('uBase'), [index, 0], form)
    assert.equal(field.inspect().waves, 0)
    assert.equal(field.inspect().ripples, 0)
    assert.equal(pending.size, 0)
  }

  // Restrained defaults reach the shader; colors default to the source.
  assert.deepEqual(uniforms.get('BG0').map((v) => Math.round(v * 255)), [0xF5, 0xF5, 0xF5])
  assert.deepEqual(uniforms.get('AA1').map((v) => Math.round(v * 255)), [0x94, 0xB0, 0xFF])
  assert.equal(FIELD_DEFAULTS.dot, 0.7)
  assert.equal(FIELD_DEFAULTS.speed, 0.6)
  assert.equal(FIELD_DEFAULTS.count, 5)
  assert.equal(uniforms.get('uCount'), 5)
  assert.equal(uniforms.get('uDot'), 0.7)
  assert.equal(uniforms.get('uE'), 0)
  assert.ok(uniforms.get('uSub') > 1, 'smaller default dots draw centered multi-pixel cells')
  assert.equal(canvas.width % uniforms.get('uSub'), 0)
  field.tune({ cell: 2.5, dot: 0.65 })
  step()
  assert.ok(classes.has('mb-downsample'), 'Folio keeps the dot core when reducing 3px to 2px')
  window.devicePixelRatio = 1.5
  observer.resize()
  step()
  assert.ok(!classes.has('mb-downsample'), 'native 3px cells stay crisp')
  window.devicePixelRatio = 1
  field.tune({ dot: 1 })
  step()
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

test('living fields sweep, interrupt mid-wave, ramp energy on interaction and settle cleanly', (t) => {
  const document = new EventTarget()
  document.hidden = false
  document.querySelectorAll = () => []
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
  assert.deepEqual(FIELD_FORMS, ['organic', 'currents', 'caustics'])
  assert.equal(field.inspect().form, 'organic')
  assert.equal(field.inspect().energy, 0, 'resting energy starts at 0')

  // Trigger currents wave, interrupt mid-sweep with organic, then caustics
  field.setForm('currents', [200, 200])
  step(300)
  assert.equal(field.inspect().waves, 1)
  field.setForm('organic', [600, 400])
  step(300)
  assert.equal(field.inspect().waves, 2)
  field.setForm('caustics', [900, 500])
  assert.ok(field.inspect().waves <= 2)
  assert.equal(field.inspect().targetForm, 'caustics')

  // Pointer velocity updates uVel and interaction ramps energy above rest
  field.pointer(300, 300)
  step(16)
  field.pointer(520, 340)
  step(16)
  const vel = uniforms.get('uVel')
  assert.ok(Math.hypot(vel[0], vel[1]) > 0.01, `expected pointer velocity, got ${JSON.stringify(vel)}`)
  assert.ok(uniforms.get('uE') > 0.1, `expected interactive energy ramp, got ${uniforms.get('uE')}`)

  // Advance past WAVE_MS -> all waves settle onto caustics (index 2) and energy relaxes
  field.leave()
  for (let i = 0; i < 80; i++) step(20)
  assert.equal(field.inspect().waves, 0)
  assert.equal(field.inspect().form, 'caustics')
  assert.deepEqual(uniforms.get('uBase'), [2, 0])
  assert.ok(field.inspect().energy < 0.05, `expected energy to relax toward rest, got ${field.inspect().energy}`)

  // A palette change mid-sweep should keep the incoming form.
  for (const form of ['currents', 'caustics']) {
    const index = FIELD_FORMS.indexOf(form)
    field.setForm(form, [200, 200])
    step(160)
    assert.deepEqual(uniforms.get('uWT0'), [index, 0])
    field.setTheme('dark', [100, 400])
    step(160)
    assert.deepEqual(uniforms.get('uWT1'), [index, 1])
    step(1100)
    assert.deepEqual(uniforms.get('uBase'), [index, 1])
    assert.equal(field.inspect().form, form)
    field.setTheme('light')
  }

  for (const name of ['flock', 'dunes', 'unknown-form']) {
    assert.throws(() => field.setForm(name), /Unknown field form/)
    assert.equal(field.inspect().form, 'caustics')
  }
  // Retired names open as their closest relative.
  for (const [old, form] of [['cinders', 'currents'], ['bloom', 'caustics'], ['organic', 'organic'], ['orbits', 'caustics']]) {
    field.setForm(old)
    assert.equal(field.inspect().form, form, old)
  }

  field.destroy()
})

test('phone calm clearing bounds padding so living field remains visible above and below hero copy', (t) => {
  const document = new EventTarget()
  document.hidden = false
  document.querySelectorAll = () => []
  const motion = new EventTarget()
  motion.matches = true
  const window = { devicePixelRatio: 1, matchMedia: () => motion }
  class ResizeObserver {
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
  const step = () => {
    now += 16
    const frames = [...pending.values()]
    pending.clear()
    frames.forEach((fn) => fn(now))
  }
  const uniforms = new Map()
  const gl = new Proxy({
    getShaderParameter: () => true,
    getProgramParameter: () => true,
    getUniformLocation: (_, name) => name,
    uniform1f: (name, v) => uniforms.set(name, v),
    uniform2f: (name, a, b) => uniforms.set(name, [a, b]),
    uniform4fv: (name, v) => uniforms.set(name, [...v]),
  }, { get: (target, key) => target[key] ?? (() => {}) })
  const canvas = new EventTarget()
  canvas.getContext = () => gl
  canvas.classList = { add() {}, contains: () => true, remove() {} }
  const heroBox = { isConnected: true, closest: () => null, getBoundingClientRect: () => ({ left: 22, right: 368, top: 225, bottom: 485, width: 346, height: 260 }) }
  const field = mountField({ clientWidth: 390, clientHeight: 844 }, canvas, 'light', () => heroBox)
  field.tune({ calm: 24 })
  step()
  const calm = uniforms.get('uCalm')
  // On 390x844 phone, calm padding is clamped (padX<=10, padY<=12) so top/bottom/edge bands stay open.
  assert.ok(calm[0] > 0, `expected positive left margin in field coords, got ${calm[0]}`)
  assert.ok(calm[1] > 0.35, `expected open field below hero copy, got ${calm[1]}`)
  assert.ok(calm[3] < 0.76, `expected open field band above hero copy, got ${calm[3]}`)
  field.destroy()
})

test('the quiet zone unions visible calm elements, skips hidden, inert and empty ones and follows the live target', (t) => {
  const document = new EventTarget()
  document.hidden = false
  let fontsReady
  document.fonts = { ready: new Promise((resolve) => { fontsReady = resolve }) }
  const calm = []
  document.querySelectorAll = (selector) => { assert.equal(selector, '[data-calm]'); return calm }
  const motion = new EventTarget()
  motion.matches = true
  const window = { devicePixelRatio: 1, matchMedia: () => motion }
  // Calm elements are the only observed nodes with a rectangle; the box has none.
  const watched = new Set()
  class ResizeObserver {
    observe(el) { if (el.getBoundingClientRect) watched.add(el) }
    unobserve(el) { watched.delete(el) }
    disconnect() { watched.clear() }
  }
  const frames = []
  for (const [key, value] of Object.entries({ document, window, ResizeObserver, requestAnimationFrame: (fn) => frames.push(fn), cancelAnimationFrame() {} })) {
    Object.defineProperty(globalThis, key, { configurable: true, value })
    t.after(() => delete globalThis[key])
  }
  const uniforms = new Map()
  const gl = new Proxy({
    getShaderParameter: () => true,
    getProgramParameter: () => true,
    getUniformLocation: (_, name) => name,
    uniform4fv: (name, v) => uniforms.set(name, [...v]),
  }, { get: (target, key) => target[key] ?? (() => {}) })
  const canvas = new EventTarget()
  canvas.getContext = () => gl
  canvas.classList = { add() {}, contains: () => true, remove() {} }
  const el = (left, top, right, bottom, { hidden = false, inert = false } = {}) => ({
    isConnected: true,
    closest: (selector) => (selector.includes('hidden') && hidden) || (selector.includes('inert') && inert) ? {} : null,
    getBoundingClientRect: () => ({ left, top, right, bottom, width: right - left, height: bottom - top }),
  })
  const left = el(100, 100, 300, 200)
  const right = el(500, 150, 700, 400)
  calm.push(left, right, el(0, 0, 1000, 800, { hidden: true }), el(0, 0, 1000, 800, { inert: true }), el(50, 50, 50, 900))
  const field = mountField({ clientWidth: 1000, clientHeight: 800 }, canvas, 'light')
  field.tune({ calm: 0 })
  field.measureCalm(true)
  const zone = () => field.inspect().calm
  const [x0, y0, x1, y1] = zone()
  assert.ok(x0 < x1 && y0 < y1, 'two visible elements clear one rectangle')
  assert.deepEqual([...watched], [left, right], 'only visible calm elements are observed')
  // The first panel leaves; the rectangle shrinks to the survivor and the observer rebinds.
  calm.splice(0, 1)
  field.measureCalm(true)
  const [nx0] = zone()
  assert.ok(nx0 > x0, 'the union follows the remaining element')
  assert.deepEqual([...watched], [right])
  // Scrolling and late fonts recalibrate without a caller.
  right.getBoundingClientRect = () => ({ left: 500, top: 50, right: 700, bottom: 300, width: 200, height: 250 })
  document.dispatchEvent(new Event('scroll'))
  assert.notEqual(zone()[1], y0)
  calm.length = 0
  fontsReady()
  return Promise.resolve().then(() => {
    assert.deepEqual(zone(), [-2, -2, -2, -2], 'no visible calm element clears nothing')
    field.destroy()
    assert.equal(watched.size, 0)
  })
})
