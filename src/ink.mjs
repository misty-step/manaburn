/**
 * Tactile ink: a halftone where every dot is a small spring. Dots gather into
 * whatever you paint, a touch sends a ripple through them, and the canvas
 * sleeps once they all rest. Nine numbers decide how it feels.
 *
 *   const ink = mountInk(canvas, { paint(g) { g.fillText('1969', 40, 300) } })
 *   ink.touch(x, y)            // ripple from a press
 *   ink.set({ stiffness: 400 }) // retune while it moves
 */
import { pinFrame } from './motion.mjs'
import { TIMING, tween } from './kinetic.mjs'
import { clamp, mountStage } from './stage.mjs'
import { cancelSpringTask, runSprings, snapSpring, spring, stepSpring } from './springs.mjs'

/** The house feel, taken from the Salt Murmur study. */
export const SALT_MURMUR = Object.freeze({
  spacing: 9, stiffness: 260, damping: 21, speed: 620, width: 30, fade: 2.6, push: 9, kick: 260, swell: .34,
})

/** The same nine as people tune them: a name, a range and what it changes. */
export const MOTION_PARAMETERS = Object.freeze([
  ['spacing', 'Dot spacing', 6, 18, .5, 'px', 'Fine print or bold print'],
  ['stiffness', 'Stiffness', 40, 900, 10, '', 'How hard dots and buttons pull back'],
  ['damping', 'Damping', 4, 60, 1, '', 'Low bounces, high glides'],
  ['speed', 'Ripple speed', 150, 1600, 10, 'px/s', 'How fast a touch travels'],
  ['width', 'Ripple width', 8, 90, 1, 'px', 'A thin ring or a broad wave'],
  ['fade', 'Ripple fade', .6, 8, .1, '/s', 'How soon the ripple dies'],
  ['push', 'Push', 0, 28, 1, 'px', 'How far dots and buttons move'],
  ['kick', 'Kick', 0, 900, 10, '', 'How much dots swell as it passes'],
  ['swell', 'Waiting swell', 0, .9, .01, '', 'The slow wave while you wait'],
].map(([key, label, min, max, step, unit, hint]) => Object.freeze({ key, label, min, max, step, unit, hint })))

const RIPPLE_LIFE = 1.3

/** Keep known, finite values inside their ranges; ignore the rest. */
export function tuneMotion(motion, change = {}) {
  const next = { ...motion }
  for (const { key, min, max } of MOTION_PARAMETERS) {
    const value = change[key]
    if (typeof value === 'number' && Number.isFinite(value)) next[key] = clamp(value, min, max)
  }
  return next
}

/** A grid of resting dots. `aim` is where each wants to be, from 0 to about 1. */
export function createInk(width, height, cell) {
  const cols = Math.ceil(width / cell), rows = Math.ceil(height / cell), n = cols * rows
  const make = () => new Float32Array(n)
  return { cell, cols, rows, n, aim: make(), size: make(), vel: make(), tint: make(), tintAim: make(), dx: make(), dy: make(), waves: [], clock: 0 }
}

/** Advance the dots. Returns true at rest. `still` jumps straight to the result. */
export function stepInk(ink, dt, motion, { waiting = false, still = false } = {}) {
  const { cell, cols, rows, aim, size, vel, tint, tintAim, dx, dy } = ink
  const { stiffness, damping, speed, width, fade, push, kick, swell } = motion
  if (still) {
    size.set(aim); tint.set(tintAim); vel.fill(0); dx.fill(0); dy.fill(0); ink.waves.length = 0
    return true
  }
  ink.clock += dt
  for (const wave of ink.waves) wave.t += dt
  ink.waves = ink.waves.filter(wave => wave.t < RIPPLE_LIFE)
  const breathe = waiting && swell > 0
  let busy = ink.waves.length > 0 || breathe
  // Stiff tunings need smaller steps to stay stable.
  const parts = Math.max(1, Math.ceil(dt * Math.max(60, Math.sqrt(stiffness) * 4, damping * 2)))
  const h = dt / parts, span = width * width
  for (let y = 0, i = 0; y < rows; y++) for (let x = 0; x < cols; x++, i++) {
    const X = (x + .5) * cell, Y = (y + .5) * cell
    let goal = aim[i], ox = 0, oy = 0
    // Waiting: one slow swell crosses the page.
    if (breathe && goal > 0) goal *= 1 + (goal > 1 ? .3 : 1) * swell * Math.sin(X * .012 - ink.clock * 2.1 + Math.sin(Y * .01) * 1.2)
    for (const wave of ink.waves) {
      const ax = X - wave.x, ay = Y - wave.y, far = Math.hypot(ax, ay) || 1, q = far - wave.t * speed
      if (q < -3 * width || q > 2 * width) continue
      const force = Math.exp(-q * q / span) * wave.power * Math.exp(-wave.t * fade)
      if (aim[i] > 0) vel[i] += force * kick * dt
      ox += ax / far * force * push; oy += ay / far * force * push
    }
    dx[i] = ox; dy[i] = oy
    for (let k = 0; k < parts; k++) { vel[i] += ((goal - size[i]) * stiffness - vel[i] * damping) * h; size[i] += vel[i] * h }
    tint[i] += (tintAim[i] - tint[i]) * Math.min(1, dt * 14)
    if (!busy && (Math.abs(vel[i]) > .03 || Math.abs(goal - size[i]) > .006 || Math.abs(tintAim[i] - tint[i]) > .01)) busy = true
  }
  return !busy
}

const VERTEX = 'attribute vec3 p;attribute float m;uniform vec2 s;uniform float d;varying float v;varying float r;void main(){v=m;r=p.z*d;gl_Position=vec4(p.x/s.x*2.-1.,1.-p.y/s.y*2.,0,1);gl_PointSize=p.z*2.*d+1.5;}'
const FRAGMENT = 'precision mediump float;uniform vec3 a,b;varying float v;varying float r;void main(){float q=length(gl_PointCoord-.5)*(r*2.+1.5);float o=clamp(r-q+.5,0.,1.);gl_FragColor=vec4(mix(a,b,v)*o,o);}'

/** Draw dots with WebGL, or with 2D where there is none. */
function createPrinter(canvas) {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false })
  if (!gl) {
    const g = canvas.getContext('2d')
    return {
      draw(buffer, n, W, H, D, inks) {
        g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, W, H)
        for (const second of [false, true]) {
          g.fillStyle = `rgb(${inks[Number(second)].map(v => v * 255)})`; g.beginPath()
          for (let i = 0; i < n * 4; i += 4) if (buffer[i + 3] > .5 === second && buffer[i + 2] > .15) {
            g.moveTo(buffer[i] + buffer[i + 2], buffer[i + 1]); g.arc(buffer[i], buffer[i + 1], buffer[i + 2], 0, 7)
          }
          g.fill()
        }
      },
      destroy() {},
    }
  }
  let at
  const init = () => {
    const program = gl.createProgram()
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
      const shader = gl.createShader(type); gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(program, shader)
    }
    gl.linkProgram(program); gl.useProgram(program)
    at = Object.fromEntries(['s', 'd', 'a', 'b'].map(name => [name, gl.getUniformLocation(program, name)]))
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    for (const [name, count, offset] of [['p', 3, 0], ['m', 1, 12]]) {
      const slot = gl.getAttribLocation(program, name); gl.enableVertexAttribArray(slot); gl.vertexAttribPointer(slot, count, gl.FLOAT, false, 16, offset)
    }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0)
  }
  init()
  return {
    gl, init,
    draw(buffer, n, W, H, D, inks) {
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.COLOR_BUFFER_BIT)
      gl.uniform2f(at.s, W, H); gl.uniform1f(at.d, D); gl.uniform3fv(at.a, inks[0]); gl.uniform3fv(at.b, inks[1])
      gl.bufferData(gl.ARRAY_BUFFER, buffer, gl.DYNAMIC_DRAW); gl.drawArrays(gl.POINTS, 0, n)
    },
    destroy() { gl.getExtension('WEBGL_lose_context')?.loseContext() },
  }
}

/**
 * Print living ink on a canvas behind your content.
 *  paint(g)   draw white shapes or text in CSS pixels; dots gather there. Return
 *             [{ x, y, w, h, v, tint }] to flood boxes, `tint` 1 for the second ink.
 *  quiet()    boxes to keep clear for reading.
 *  waiting()  true while the person waits, so the page breathes.
 * The first ink is the canvas `color`, the second its `outline-color`; both are
 * reread whenever the theme or palette changes.
 */
export function mountInk(canvas, { paint, quiet, waiting, motion = SALT_MURMUR } = {}) {
  const doc = canvas.ownerDocument, life = new AbortController(), { signal } = life
  const printer = createPrinter(canvas), plate = doc.createElement('canvas'), pg = plate.getContext('2d', { willReadFrequently: true })
  let feel = tuneMotion(SALT_MURMUR, motion), ink = createInk(0, 0, 9), buffer, W = 0, H = 0
  function resize() {
    ({ W, H } = stage)
    // Small screens print finer, so letters keep their shape.
    ink = createInk(W, H, feel.spacing * (W < 761 ? .71 : 1)); buffer = new Float32Array(ink.n * 4)
    plate.width = ink.cols * 3; plate.height = ink.rows * 3
    retarget(); stepInk(ink, 0, feel, { still: true })
  }
  /** Repaint the plate and let the dots move to it. */
  function retarget() {
    if (!ink.n) return
    const { cell, cols, rows, aim, tintAim } = ink, k = 3 / cell
    pg.setTransform(1, 0, 0, 1, 0, 0); pg.fillStyle = '#000'; pg.fillRect(0, 0, plate.width, plate.height)
    pg.setTransform(k, 0, 0, k, 0, 0); pg.fillStyle = '#fff'
    const floods = paint?.(pg, W, H) ?? [], calm = quiet?.() ?? [], px = pg.getImageData(0, 0, plate.width, plate.height).data
    for (let y = 0, i = 0; y < rows; y++) for (let x = 0; x < cols; x++, i++) {
      const X = (x + .5) * cell, Y = (y + .5) * cell
      let sum = 0
      for (let b = 0; b < 3; b++) for (let a = 0; a < 3; a++) sum += px[((y * 3 + b) * plate.width + x * 3 + a) * 4]
      const cover = sum / 2295
      let v = .13 + .07 * Math.sin(X * .011 + Y * .017) * Math.cos(Y * .013 - X * .006), m = 0
      if (cover > .02) v = Math.max(v, .2 + cover * .74)
      for (const q of calm) { const far = Math.hypot(Math.max(q.x - X, 0, X - q.x - q.w), Math.max(q.y - Y, 0, Y - q.y - q.h)); if (far < 30) v *= clamp((far - 4) / 26, 0, 1) }
      for (const q of floods) if (X > q.x && X < q.x + q.w && Y > q.y + 3 && Y < q.y + q.h) { v = q.v ?? 1.12; m = q.tint || 0 }
      aim[i] = v; tintAim[i] = m
    }
    wake()
  }
  function draw({ dt, still }) {
    const rest = stepInk(ink, Math.min(.034, dt), feel, { waiting: waiting?.(), still })
    for (let i = 0, o = 0; i < ink.n; i++, o += 4) {
      buffer[o] = (i % ink.cols + .5) * ink.cell + ink.dx[i]; buffer[o + 1] = (Math.floor(i / ink.cols) + .5) * ink.cell + ink.dy[i]
      buffer[o + 2] = clamp(ink.size[i], 0, 1.15) * ink.cell * .74; buffer[o + 3] = ink.tint[i]
    }
    printer.draw(buffer, ink.n, W, H, stage.D, stage.inks.map(color => color.slice(0, 3).map(v => v / 255)))
    return rest ? 0 : 60
  }
  const stage = mountStage(canvas, { paint: draw, resize, paper: false }), { wake } = stage
  canvas.addEventListener('webglcontextlost', event => event.preventDefault(), { signal })
  canvas.addEventListener('webglcontextrestored', () => { printer.init(); wake() }, { signal })
  doc.fonts?.ready.then(retarget)
  stage.open()
  return {
    get motion() { return { ...feel } },
    get resting() { return !stage.moving },
    /** Send a ripple from a point inside the canvas. Reduced motion skips it. */
    touch(x, y, power = 1) {
      if (stage.still) return
      ink.waves.push({ x, y, power, t: 0 }); if (ink.waves.length > 6) ink.waves.shift(); wake()
    },
    set(change) { const was = feel.spacing; feel = tuneMotion(feel, change); if (feel.spacing !== was && stage.W) resize(); wake() },
    retarget, recolor: stage.recolor, wake,
    destroy() { life.abort(); stage.destroy(); printer.destroy() },
  }
}

/**
 * Follow the hand, even on a quick tap or a reversal. The default press uses
 * the same ease-out as CSS. Only an explicit ink study supplies a spring.
 */
export function mountPress(button, motion) {
  const face = pinFrame(button), depth = spring(1, 1), life = new AbortController(), { signal } = life
  const reduced = button.ownerDocument.defaultView.matchMedia('(prefers-reduced-motion: reduce)')
  const idle = () => button.disabled || button.getAttribute('aria-disabled') === 'true'
  let sink = 1.5, shrink = .03, held = false, letGo = false
  let from = 0, elapsed = 0, seconds = TIMING.press / 1000
  const aim = target => {
    from = depth.x
    elapsed = 0
    depth.t = target
  }
  const step = dt => {
    if (motion) return stepSpring(depth, dt)
    elapsed += dt
    depth.x = tween(elapsed, { from, to: depth.t, seconds })
    return elapsed >= seconds
  }
  const run = dt => {
    let rest = step(dt)
    // Paint at least one pressed frame, even when a tap ends between frames.
    if (letGo && depth.x > .6) { letGo = false; aim(0); rest = false }
    if (rest && !depth.t) { snapSpring(depth, 0); face.clear(); return true }
    face.set({ translate: `0 ${(depth.x * sink).toFixed(2)}px`, scale: (1 - depth.x * shrink).toFixed(4) })
    return rest && !letGo
  }
  const to = target => {
    if (reduced.matches) return
    if (motion) {
      // A button is lighter than a page of ink: six times the pull, the same bounce.
      const { stiffness, damping, push } = motion(); depth.k = stiffness * 6; depth.c = damping * Math.sqrt(6); sink = push * .45
    } else if (target) {
      const css = getComputedStyle(button)
      // A full row answers with its wash, even when marked data-mb-press.
      if (css.getPropertyValue('--mb-row-press')) return
      const scale = parseFloat(css.getPropertyValue('--mb-press-scale'))
      const time = css.getPropertyValue('--mb-press-time').trim()
      const ms = parseFloat(time) * (time.endsWith('ms') ? 1 : 1000)
      seconds = (Number.isFinite(ms) ? ms : TIMING.press) / 1000
      // Three percent of a key is a press. Three percent of a card is a lurch.
      shrink = Math.min(Number.isFinite(scale) ? 1 - scale : .03, 8 / (button.offsetWidth || 1))
    }
    letGo = !target && depth.t === 1 && depth.x < .6
    if (!letGo) aim(target)
    runSprings(run)
  }
  const up = () => { if (depth.t) to(0) }, release = () => { held = false; up() }
  // A preference change must also stop a key already on its way back.
  reduced.addEventListener('change', () => {
    cancelSpringTask(run)
    held = letGo = false
    snapSpring(depth, 0)
    face.clear()
  }, { signal })
  const key = event => event.key === ' ' || event.key === 'Enter'
  // A control inside a pressable card answers for itself.
  const mine = event => { const nearest = event.target.closest('a,button,input,select,textarea,summary,label'); return !nearest || nearest === button || !button.contains(nearest) }
  button.addEventListener('pointerdown', event => { if (!idle() && !event.button && mine(event)) { held = true; to(1) } }, { signal })
  button.addEventListener('pointerenter', event => { if (held && event.buttons & 1) to(1); else held = false }, { signal })
  button.addEventListener('pointerleave', up, { signal })
  for (const type of ['pointerup', 'pointercancel', 'blur']) button.addEventListener(type, release, { signal })
  // Return on a link opens it at once, and no keyup ever comes back.
  button.addEventListener('keydown', event => { if (key(event) && event.target === button && !event.repeat && !idle() && !button.matches('a')) to(1) }, { signal })
  button.addEventListener('keyup', event => { if (key(event)) up() }, { signal })
  return { destroy() { life.abort(); cancelSpringTask(run); face.clear() } }
}
