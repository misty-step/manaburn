import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mountCanvasViz } from '@misty-step/manaburn/canvas-viz.mjs'

// A controllable frame clock makes "no more frames" a deterministic assertion.
function fixture(t, { gpu = true } = {}) {
  let tick, now = 0
  globalThis.requestAnimationFrame = fn => { tick = fn; return 1 }
  const advance = () => { const next = tick; tick = undefined; next?.(now += 50) }
  const observers = [], media = new Map(), children = new Set(), contexts = new Set()
  class Watch {
    constructor(callback) { observers.push(this); this.fire = callback }
    observe() { this.closed = false }
    disconnect() { this.closed = true }
  }
  class Sizes extends Watch {}
  const win = {
    AbortController, ResizeObserver: Sizes, IntersectionObserver: Watch, MutationObserver: Watch,
    devicePixelRatio: 1.5,
    getComputedStyle: () => ({ color: 'black', getPropertyValue: () => '' }),
    matchMedia(query) {
      if (!media.has(query)) media.set(query, Object.assign(new EventTarget(), { matches: false }))
      return media.get(query)
    },
  }
  const doc = Object.assign(new EventTarget(), {
    defaultView: win,
    createElement() {
      const canvas = Object.assign(new EventTarget(), {
        clientWidth: 200, clientHeight: 125, ownerDocument: doc, className: '',
        setAttribute(name, value) { this[name] = value },
        closest: () => null, remove: () => children.delete(canvas),
        getBoundingClientRect: () => ({ left: 10, top: 5, width: 200, height: 125 }),
        getContext(type) {
          if (type !== 'webgl2') return { canvas, clearRect() {}, fillRect() {}, getImageData: () => ({ data: [0, 0, 0, 255] }) }
          if (!gpu) return null
          contexts.add(canvas)
          return {
            canvas, isContextLost: () => !contexts.has(canvas),
            getExtension: () => ({ loseContext: () => contexts.delete(canvas) }),
          }
        },
      })
      return canvas
    },
  })
  const host = { ownerDocument: doc, append: node => children.add(node) }
  const visible = value => observers.at(-1).fire([{ isIntersecting: value }])
  const change = query => { const m = media.get(query); m.matches = true; m.dispatchEvent(new Event('change')) }
  const frames = [], sizes = [], released = []
  const make = ({ canvas }) => ({
    draw: frame => frames.push(frame), resize: frame => sizes.push(frame), destroy: () => released.push(canvas),
  })
  const mount = options => {
    const viz = mountCanvasViz(host, { label: 'test', webgl2: make, fallback: make, ...options })
    t.after(() => { viz.destroy(); advance(); delete globalThis.requestAnimationFrame })
    return viz
  }
  const resize = () => observers.findLast(o => o instanceof Sizes).fire()
  return { mount, doc, win, visible, resize, observers, children, contexts, advance, change, frames, sizes, released }
}

test('Canvas Viz sleeps out of view, redraws at the current DPR and cleans up', t => {
  const f = fixture(t), viz = f.mount()
  assert.equal(viz.canvas['aria-label'], 'test')
  f.advance()
  assert.equal(viz.frames, 0)
  f.visible(true); f.advance()
  assert.equal(f.sizes.length, 1)
  assert.deepEqual([viz.canvas.width, viz.canvas.height], [300, 188])
  f.win.devicePixelRatio = 3
  f.change('(resolution: 1.5dppx)'); f.advance()
  assert.deepEqual([viz.canvas.width, viz.canvas.height], [400, 250])
  f.visible(false); f.advance()
  viz.canvas.clientWidth = 100
  f.resize()
  viz.set('latest'); f.advance()
  assert.equal(viz.frames, 2)
  f.visible(true); f.advance()
  assert.equal(f.frames.at(-1).data, 'latest')
  assert.equal(f.sizes.at(-1).pixelWidth, 200)
  f.doc.hidden = true; f.doc.dispatchEvent(new Event('visibilitychange')); f.advance()
  assert.equal(viz.frames, 3)
  f.doc.hidden = false; f.doc.dispatchEvent(new Event('visibilitychange')); f.advance()
  assert.equal(viz.frames, 4)
  viz.destroy(); viz.destroy(); viz.refresh(); f.advance()
  assert.equal(viz.frames, 4)
  assert.equal(f.children.size, 0)
  assert.equal(f.contexts.size, 0)
  assert.equal(f.released.length, 1)
  assert.ok(f.observers.every(o => o.closed))
})

test('paused and reduced motion frames respond to input without advancing time', t => {
  const f = fixture(t), viz = f.mount()
  f.visible(true); f.advance()
  const time = f.frames[0].time
  viz.pause(); f.advance(); f.advance()
  assert.equal(viz.frames, 2)
  viz.canvas.dispatchEvent(Object.assign(new Event('pointerdown'), { clientX: 60, clientY: 105, buttons: 1 }))
  f.advance()
  assert.deepEqual(f.frames.at(-1).pointer, { x: .25, y: .8, down: true })
  assert.equal(f.frames.at(-1).time, time)
  f.change('(prefers-reduced-motion: reduce)')
  viz.pause(false); f.advance(); f.advance()
  assert.equal(viz.frames, 4)
  assert.equal(f.frames.at(-1).dt, 0)
})

for (const reason of ['unavailable', 'setup error', 'lost']) {
  test('Canvas Viz replaces the canvas on WebGL2 failure (' + reason + ')', t => {
    const f = fixture(t, { gpu: reason !== 'unavailable' }), errors = []
    const viz = f.mount({ data: 7, onError: error => errors.push(error.message),
      ...reason === 'setup error' && { webgl2() { throw new Error('shader') } } })
    const first = viz.canvas
    f.visible(true); f.advance()
    if (reason === 'lost') first.dispatchEvent(new Event('webglcontextlost'))
    assert.equal(viz.backend, '2d')
    assert.notEqual(viz.canvas, first)
    assert.equal(f.children.size, 1)
    f.visible(true); f.advance()
    assert.equal(f.frames.at(-1).data, 7)
    assert.deepEqual(errors, reason === 'setup error' ? ['shader'] : [])
    assert.equal(f.released.length, reason === 'lost' ? 1 : 0)
  })
}
