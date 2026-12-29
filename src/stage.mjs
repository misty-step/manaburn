import { pinFrame } from './motion.mjs'
import { createIcon } from './icons.mjs'

/**
 * The stage under everything in Manaburn that draws grains: one clock for the page, one way
 * to follow size, theme and sight, one way to put a grain on paper. glyphs, particles, print,
 * ambient and ink all stand on it, so a page with ten of them still asks for one frame at a time.
 *
 *   const stage = mountStage(canvas, {
 *     resize({ W, H }) {},                        // the canvas has a new size
 *     paint({ dt, still, snap }) { return 60 },   // draw, then say how often: 60, 30 or 0 for "at rest"
 *   })
 *   stage.wake()                                  // something changed, draw again
 *
 * A stage sleeps at rest, off screen, in a hidden tab and once motion is off. Motion is off under
 * prefers-reduced-motion, and inside any element with data-mb-motion="still".
 *
 * The product dresses it in CSS, on the canvas or anything around it:
 *   color, outline-color, text-decoration-color   three inks
 *   --mb-grain-shape: round | square | dash       --mb-grain-size: 1
 *   --mb-grain-density: 1                         --mb-grain-tempo: 1
 */
export const TAU = Math.PI * 2
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v
export const mix = (a, b, t) => a + (b - a) * t
export const fract = v => v - Math.floor(v)
export const ease = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }

/** Repeatable numbers from 0 to 1. The same seed always draws the same picture. */
export function sequence(seed = 1) {
  let s = seed >>> 0
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296
}
/** Six numbers of its own for every grain. */
export function createGrains(count, seed = 11) {
  const next = sequence(seed); for (let i = 0; i < 20; i++) next()
  return Array.from({ length: count }, () => Float64Array.from({ length: 6 }, next))
}

// ---- Paper ---------------------------------------------------------------------
/**
 * Grains straight into pixels, one upload a frame. Thousands of small paths or stamps are the
 * slow part of a canvas; this costs the same on a phone's graphics chip and on none at all.
 */
export function createPaper(canvas) {
  const g = canvas.getContext('2d', { willReadFrequently: true })
  let image = null, data, base = null, key, w = 0, h = 0, k = 1, shape = 'round'
  // What this frame has touched, what the last one did, and what the base holds.
  const none = () => [Infinity, Infinity, 0, 0]
  let now = none(), before = none(), under = none()
  const join = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]
  const touch = (l, t, r, b) => { if (l < now[0]) now[0] = l; if (t < now[1]) now[1] = t; if (r > now[2]) now[2] = r; if (b > now[3]) now[3] = b }

  const paper = {
    g,
    size(W, H, D) { canvas.width = w = Math.round(W * D); canvas.height = h = Math.round(H * D); k = D; image = g.createImageData(w, h); data = image.data; base = null; key = undefined; now = none(); before = none(); under = none() },
    shape(next) { shape = next },
    /** Start a frame on clean paper, or on what `draw` puts there. It is drawn once and kept until `name` changes. */
    start(name, draw) {
      const from = before[1] * w * 4, to = before[3] * w * 4
      if (name !== undefined && name === key) { if (to > from) if (base) data.set(base.subarray(from, to), from); else data.fill(0, from, to) }
      else { if (to > from) data.fill(0, from, to); now = none(); base = null; key = name; if (draw) { draw(); base = data.slice(); under = now } else under = none() }
      now = [...under]
    },
    /** One grain, in CSS pixels. `ink` is [r, g, b, a] from 0 to 255. */
    dot(x, y, r, ink, alpha = 1) {
      const A = alpha * ink[3] / 255; if (!(A > .004 && r > 0)) return
      x *= k; y *= k; r *= k
      const long = shape === 'dash' ? r * 1.5 : 0, square = shape === 'square'; if (long) r *= .7
      const edge = r + .5, left = Math.max(0, Math.floor(x - edge - long)), right = Math.min(w, Math.ceil(x + edge + long)), top = Math.max(0, Math.floor(y - edge)), bottom = Math.min(h, Math.ceil(y + edge))
      if (left >= right || top >= bottom) return
      touch(left, top, right, bottom)
      const R = ink[0], G = ink[1], B = ink[2]
      for (let j = top; j < bottom; j++) {
        const dy = Math.abs(j + .5 - y)
        for (let i = left, o = (j * w + left) * 4; i < right; i++, o += 4) {
          let dx = Math.abs(i + .5 - x) - long; if (dx < 0) dx = 0
          const cover = edge - (square ? dx > dy ? dx : dy : Math.sqrt(dx * dx + dy * dy)); if (cover <= 0) continue
          const a = cover < 1 ? cover * A : A, old = data[o + 3]
          if (!old) { data[o] = R; data[o + 1] = G; data[o + 2] = B; data[o + 3] = a * 255; continue }
          const u = old / 255, out = a + u * (1 - a), q = a / out
          data[o] += (R - data[o]) * q; data[o + 1] += (G - data[o + 1]) * q; data[o + 2] += (B - data[o + 2]) * q; data[o + 3] = out * 255
        }
      }
    },
    /** A hard-edged square cell from its top left corner, for ordered screens. */
    block(x, y, side, ink) {
      const left = Math.max(0, Math.round(x * k)), top = Math.max(0, Math.round(y * k)), right = Math.min(w, Math.round((x + side) * k)), bottom = Math.min(h, Math.round((y + side) * k))
      if (left >= right || top >= bottom) return
      touch(left, top, right, bottom)
      for (let j = top; j < bottom; j++) for (let i = left, o = (j * w + left) * 4; i < right; i++, o += 4) { data[o] = ink[0]; data[o + 1] = ink[1]; data[o + 2] = ink[2]; data[o + 3] = ink[3] }
    },
    /** Take the ink away in a circle, so a sign can stand clear of the grains. */
    wipe(x, y, r) {
      x *= k; y *= k; r *= k
      for (let j = Math.max(0, Math.floor(y - r)); j < Math.min(h, y + r); j++) for (let i = Math.max(0, Math.floor(x - r)); i < Math.min(w, x + r); i++) if ((i + .5 - x) ** 2 + (j + .5 - y) ** 2 < r * r) data[(j * w + i) * 4 + 3] = 0
    },
    /** Somebody drew on the canvas past this paper: the next frame replaces all of it. */
    spoil() { before = [0, 0, w, h] },
    /** Put the frame on the canvas: only the part that changed. */
    show() {
      const [l, t, r, b] = join(now, before); before = now
      if (r > l && b > t) g.putImageData(image, 0, 0, l, t, r - l, b - t)
    },
  }
  return paper
}

// ---- Color -----------------------------------------------------------------------
let chip
/** Any CSS color as [r, g, b, a], each 0 to 255. */
export function readInk(color, doc = document) {
  chip ??= Object.assign(doc.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })
  chip.clearRect(0, 0, 1, 1); chip.fillStyle = color; chip.fillRect(0, 0, 1, 1)
  return [...chip.getImageData(0, 0, 1, 1).data]
}

// ---- The one clock -----------------------------------------------------------------
const awake = new Set(), BUDGET = 9, LEAST = .3
let raf = 0, spent = 0, target = 1, quality = 1
function tick(now) {
  raf = 0
  const from = performance.now()
  let drew = false
  for (const step of awake) drew = step(now) || drew
  // Too slow for this device: fewer grains, everywhere, a little at a time. They come back when there is room.
  if (drew) {
    spent = mix(spent, performance.now() - from, .12)
    if (spent > BUDGET) { target = Math.max(LEAST, target * .94) } else if (spent < BUDGET / 3 && target < 1) target = Math.min(1, target * 1.01)
    quality = mix(quality, target, .2)
  }
  if (awake.size) raf ||= requestAnimationFrame(tick)
}
const start = () => { raf ||= requestAnimationFrame(tick) }
/** What the clock is doing now, for a meter: stages moving, milliseconds a frame, share of grains drawn. */
export const stageLoad = () => ({ moving: awake.size, ms: spent, share: quality })

const WATCHED = ['class', 'data-mb-theme', 'data-theme', 'data-mb-palette', 'data-mb-pair', 'data-register', 'data-manaburn-register', 'data-mb-dye', 'data-mb-motion']
const number = (style, name) => { const v = parseFloat(style.getPropertyValue(name)); return Number.isFinite(v) && v >= 0 ? v : 1 }

/** `paper: false` leaves the context to the caller. `tempo`, `density` and `grain` in what it returns come from CSS. */
export function mountStage(canvas, { paint, resize, recolor, paper: wanted = true, defer = false }) {
  const doc = canvas.ownerDocument, win = doc.defaultView, life = new win.AbortController(), { signal } = life
  const reduced = win.matchMedia('(prefers-reduced-motion: reduce)'), paper = wanted ? createPaper(canvas) : null
  let seen = false, stale = true, last = 0, rate = 60, held = false, frames = 0

  const stage = {
    W: 0, H: 0, D: 1, frames: 0, paper, inks: [[0, 0, 0, 255], [0, 0, 0, 255], [0, 0, 0, 255]], css: {}, tempo: 1, density: 1, grain: 1,
    get still() { return reduced.matches || held },
    /** True while frames are being asked for. */
    get moving() { return awake.has(step) },
    /** The share of its grains to draw now: a grain stays away while its sixth number is above it. */
    get share() { return quality },
    wake() { if (signal.aborted) return; if (seen && !doc.hidden) { awake.add(step); start() } else stale = true },
    /** Draw now, without waiting for the clock. */
    refresh() { if (defer) stage.wake(); else if (!signal.aborted && stage.W) draw(0, true) },
    recolor: colors,
    destroy() { life.abort(); awake.delete(step); sizes.disconnect(); looks.disconnect(); sights.disconnect() },
  }
  function draw(dt, snap) { stale = false; frames++; stage.frames = frames; rate = stage.still ? (paint({ dt: 0, still: true, snap: true }), 0) : paint({ dt, still: false, snap }) || 0; return rate }
  function step(now) {
    if (!seen || doc.hidden || !stage.W) { awake.delete(step); stale = true; last = 0; return false }
    if (last && rate && now - last < 1000 / rate - 3) return false
    const dt = last ? Math.min(.08, (now - last) / 1000) : 1 / 60
    last = now
    if (!draw(dt, false)) { awake.delete(step); last = 0 }
    return true
  }
  function colors() {
    const style = win.getComputedStyle(canvas)
    held = Boolean(canvas.closest('[data-mb-motion="still"]'))
    stage.css = { color: style.color, outlineColor: style.outlineColor, textDecorationColor: style.textDecorationColor, font: style }
    stage.inks = [style.color, style.outlineColor, style.textDecorationColor].map(color => readInk(color, doc))
    stage.tempo = number(style, '--mb-grain-tempo'); stage.density = number(style, '--mb-grain-density'); stage.grain = number(style, '--mb-grain-size')
    paper?.shape(style.getPropertyValue('--mb-grain-shape').trim() || 'round')
    if (stage.W) { recolor?.(stage); stage.wake() }
  }
  function measure() {
    const W = canvas.clientWidth, H = canvas.clientHeight, D = Math.min(2, win.devicePixelRatio || 1)
    if (!W || !H) { stage.W = 0; return }
    if (defer && W === stage.W && H === stage.H && D === stage.D) return
    Object.assign(stage, { W, H, D })
    if (paper) paper.size(stage.W, stage.H, stage.D); else { canvas.width = Math.round(stage.W * stage.D); canvas.height = Math.round(stage.H * stage.D) }
    resize?.(stage); stage.refresh(); stage.wake()
  }
  // Zoom or a change of monitor can change the pixel ratio without resizing the CSS box.
  function watchRatio() {
    win.matchMedia(`(resolution: ${win.devicePixelRatio || 1}dppx)`).addEventListener('change', () => {
      watchRatio()
      measure()
    }, { once: true, signal })
  }
  const sizes = new win.ResizeObserver(measure), looks = new win.MutationObserver(colors)
  // Coming back into sight, a stage shows where things stand. It does not replay what was missed.
  const back = () => { last = 0; if (!seen || doc.hidden) return; if (stale) stage.refresh(); stage.wake() }
  const sights = new win.IntersectionObserver(entries => { seen = entries.at(-1).isIntersecting; back() })
  for (let node = canvas; node; node = node.parentElement) looks.observe(node, { attributes: true, attributeFilter: WATCHED })
  win.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', colors, { signal })
  reduced.addEventListener('change', () => { stage.refresh(); stage.wake() }, { signal })
  doc.addEventListener('visibilitychange', back, { signal })
  /** Call once the caller is ready to paint. */
  stage.open = () => { watchRatio(); colors(); measure(); sizes.observe(canvas); sights.observe(canvas); return stage }
  return stage
}

let splitId = 0
/** Two children: workspace, then [data-stage]. The toggle lives outside
 * the stage; the fullscreen button stays inside it, including on iOS.
 * Fullscreen fills the viewport without requiring browser permissions. */
export function mountStageSplit(root, { share = .6, mobileShare = .5, name = 'Stage' } = {}) {
  const doc = root.ownerDocument
  const stage = root.querySelector(':scope > [data-stage]')
  const full = stage?.querySelector('[data-stage-screen]')
  const toggle = root.querySelector('[data-stage-toggle]')
  if (!full || !toggle || stage.contains(toggle)) throw new TypeError('Expected a Stage with a screen button and an external toggle')
  const grip = doc.createElement('div')
  const mobile = doc.defaultView.matchMedia('(max-width: 700px)')
  const frame = pinFrame(root)
  const life = new AbortController(), options = { signal: life.signal }
  const shares = [share, mobileShare]
  const value = () => shares[+mobile.matches]
  let drag, restore, masked = []
  if (!stage.id) stage.id = 'mb-stage-' + ++splitId
  grip.tabIndex = 0
  grip.setAttribute('role', 'separator')
  grip.setAttribute('aria-label', 'Resize ' + name)
  grip.setAttribute('aria-valuemin', '30')
  grip.setAttribute('aria-valuemax', '70')
  for (const node of [grip, full, toggle]) node.setAttribute('aria-controls', stage.id)
  root.classList.add('mb-split')
  stage.before(grip)
  function resize(next) {
    const fraction = clamp(Number.isFinite(next) ? next : .5, .3, .7)
    shares[+mobile.matches] = fraction
    frame.set({ '--mb-share': String(fraction) })
    grip.setAttribute('aria-valuenow', String(Math.round(fraction * 100)))
    grip.setAttribute('aria-orientation', mobile.matches ? 'horizontal' : 'vertical')
  }
  function label(button, text, icon) {
    button.type = 'button'
    button.setAttribute('aria-label', text)
    button.title = text
    button.replaceChildren(createIcon(icon, { size: 18, doc }))
  }
  function fullscreen(on) {
    if (on && stage.hidden) collapse(false)
    if (on && !stage.hasAttribute('data-stage-full')) {
      restore = doc.activeElement
      for (let el = stage; el.parentElement && el !== doc.body; el = el.parentElement) {
        for (const sibling of el.parentElement.children) if (sibling !== el && !sibling.inert) {
          sibling.inert = true
          masked.push(sibling)
        }
      }
      full.focus({ preventScroll: true })
    } else if (!on) {
      for (const sibling of masked) sibling.inert = false
      masked = []
      restore?.focus({ preventScroll: true })
      restore = null
    }
    stage.toggleAttribute('data-stage-full', on)
    label(full, on ? 'Exit fullscreen' : 'Fullscreen ' + name, on ? 'exit-fullscreen' : 'fullscreen')
  }
  function collapse(on) {
    if (on) fullscreen(false)
    if (on && (stage.contains(doc.activeElement) || doc.activeElement === grip)) toggle.focus()
    stage.hidden = grip.hidden = on
    toggle.setAttribute('aria-expanded', String(!on))
    label(toggle, (on ? 'Expand ' : 'Collapse ') + name, on ? 'expand-stage' : 'collapse-stage')
  }
  toggle.addEventListener('click', () => collapse(!stage.hidden), options)
  full.addEventListener('click', () => fullscreen(!stage.hasAttribute('data-stage-full')), options)
  doc.addEventListener('keydown', event => {
    if (event.key === 'Escape' && stage.hasAttribute('data-stage-full')) fullscreen(false)
  }, options)
  grip.addEventListener('keydown', event => {
    const delta = mobile.matches ? { ArrowUp: .05, ArrowDown: -.05 } : { ArrowLeft: .05, ArrowRight: -.05 }
    const next = { Home: .3, End: .7 }[event.key] ?? value() + delta[event.key]
    if (!Number.isFinite(next)) return
    event.preventDefault()
    resize(next)
  }, options)
  const axis = event => mobile.matches ? event.clientY : event.clientX
  grip.addEventListener('pointerdown', event => {
    if (event.button || !event.isPrimary) return
    const size = mobile.matches ? 'clientHeight' : 'clientWidth'
    drag = { start: axis(event), value: value(), range: root[size] - grip[size] }
    grip.setPointerCapture(event.pointerId)
  }, options)
  grip.addEventListener('pointermove', event => {
    if (drag && grip.hasPointerCapture(event.pointerId)) resize(drag.value + (drag.start - axis(event)) / drag.range)
  }, options)
  grip.addEventListener('lostpointercapture', () => { drag = null }, options)
  mobile.addEventListener('change', () => { drag = null; resize(value()) }, options)
  resize(value())
  fullscreen(false)
  collapse(stage.hidden)
  return {
    resize, collapse: () => collapse(true), expand: () => collapse(false),
    fullscreen: (on = true) => fullscreen(on),
    destroy() {
      fullscreen(false)
      collapse(false)
      life.abort()
      grip.remove()
      frame.clear()
      root.classList.remove('mb-split')
    },
  }
}
