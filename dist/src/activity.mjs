/**
 * One work state, three readings. Sizes are CSS pixels or 'stage' to fill a sized parent.
 *   const turn = mountActivity(canvas, { variant: 'current', state: 'thinking', size: 24 })
 *   turn.set({ state: 'active', palette: { accent: 'var(--recording)' } })
 *   turn.destroy()
 */
import { clamp, createGrains, ease, fract, mix, mountStage, TAU } from './stage.mjs'

const { sin, cos, min, max, round, PI } = Math
const variants = { ember, current, orbit }
export const ACTIVITY_STATES = Object.freeze(['idle', 'thinking', 'active', 'waiting', 'complete', 'error'])
const speeds = { idle: .18, thinking: 1, active: 1.45 }
const transitions = { waiting: .42, complete: .95, error: .72 }
const colors = {
  waiting: ['light-dark(#516778, #91acbf)', 'light-dark(#98621d, #d6a969)', 'light-dark(#bc822c, #f1d599)'],
  complete: ['light-dark(#066550, #3fb799)', 'light-dark(#008568, #77edc4)', 'light-dark(#c77b05, #ffdb82)'],
  error: ['light-dark(#aa153b, #ff385b)', 'light-dark(#db3228, #ff7851)', 'light-dark(#e56511, #ffbe72)'],
}
const limit = 12200
let grains = []
let serial = 0

// Each grain keeps its identity as the budget or the size changes. Allocate the large
// set only when a large stage actually appears. The studies used this same seed.
function seeds(count) {
  if (grains.length < count) grains = createGrains(count <= 256 ? 256 : limit, 79)
}

function ember({ W, H, state, time, count, scale, dot, small }) {
  const idle = state === 'idle'
  const radius = min(W, H) * (idle ? .23 : .325) * (1 + .043 * sin(time * 2))
  const n = idle ? max(1, round(count * .28)) : count
  for (let i = 0; i < n; i++) {
    const [a, b, c, d, e, k] = grains[i]
    const angle = TAU * (a + .064 * time + .022 * sin(time + e * 5))
    const phase = 3 * angle - time * 1.35 + b * 2.6
    const wave = .145 * sin(phase) + .055 * cos(angle * 5 + time)
    const spark = c ** 8 * (.34 + .13 * sin(time + angle))
    const r = radius * (.92 + wave + .22 * (b - .5) + .12 * (d - .5) + spark)
    const ink = e < .14 || (e < .38 && cos(phase) < -.5) ? 0 : idle ? 2 : 1
    dot(W / 2 + cos(angle) * r * 1.06, H * .51 + sin(angle) * r * .93 - radius * spark * .45,
      (.56 + k * k * .85) * scale, ink, (.36 + .63 * d) * (1 - spark))
  }
  if (idle) return
  const arms = state === 'active' ? 3 : 1
  const steps = small ? 3 : 18
  for (let j = 0; j < arms; j++) for (let i = 0; i < steps; i++) {
    const a = time + TAU * (i / (4 * steps) + j / arms)
    dot(W / 2 + radius * .49 * sin(a), H * .51 - radius * .49 * cos(a), scale * 1.38, 1, (i + 1) / steps)
  }
}

function current({ W, H, state, time, count, scale, dot, small }) {
  const split = state === 'active', idle = state === 'idle'
  const n = idle ? max(1, round(count * .27)) : count
  for (let i = 0; i < n; i++) {
    const [a, b, c, d, e, k] = grains[i], lane = i % 3
    const x = fract(a + time * (.095 + .045 * c))
    const wave = sin(x * 8 - time * .85 + b * 3.6) + .4 * cos(x * 11 + time + b * 2)
    const flow = (split ? .103 : .17) * wave + (d - .5) * (.036 + .48 * e ** 6)
    const spread = split ? (lane - 1) * .32 * ease(.22, .92, x) : 0
    const y = .5 + spread + sin(PI * x) * flow * (idle ? .24 : 1)
    dot((.07 + x * .85) * W, y * H, (.46 + k * .86) * scale,
      idle ? (lane ? 0 : 2) : (lane + 2) % 3, .35 + .6 * c)
  }
  if (!small && !idle) for (let lane = split ? -1 : 0; lane <= (split ? 1 : 0); lane++) {
    dot(.92 * W, (.5 + lane * .32) * H, 4 * scale, 1)
  }
}

function orbit({ W, H, state, time, scale, dot, small, count }) {
  const idle = state === 'idle'
  const rings = small || idle ? 1 : state === 'active' ? 3 : 2
  for (let j = 0; j < rings; j++) {
    const radius = min(W, H) * (idle ? .29 : small ? .39 : .43) * (1 - j * .19)
    const ink = [1, 0, 2][j]
    const head = time * (.92 - j * .17) + .86 - j * 1.28
    function point(angle, offset, r, alpha, color = ink) {
      dot(W / 2 + sin(angle) * (radius + offset), H / 2 - cos(angle) * (radius + offset), r, color, alpha)
    }
    const steps = max(10, round(radius * TAU / (small ? 3.3 : 4 * scale)))
    for (let i = 0; i < steps; i++) {
      const angle = TAU * i / steps
      if (idle) point(angle + time * .35, radius * .07 * sin(angle * 3 + time), scale * 1.26, .62, i % 3 ? 0 : 2)
      else point(angle, 0, scale * 1.18, .32, small ? 0 : ink)
    }
    if (idle) continue
    const tail = min(small ? 24 : 840, round(count * .32))
    for (let i = 0; i < tail; i++) {
      const [a, b, c, d] = grains[i], fall = fract(a + time * .42) ** 2
      point(head - fall * 1.85, (b - .5) * radius * (.035 + .24 * fall),
        scale * (.48 + c * .76), (.36 + d * .56) * (1 - fall))
    }
    point(head, 0, small ? 1.9 : 4.5 * scale, 1)
    if (small && state === 'active') {
      point(head + TAU / 3, 0, 1.5, 1)
      point(head - TAU / 3, 0, 1.5, 1)
    }
  }
}

// The same seed describes a position along a stream or around a rim. Even at
// rest, spacing and silhouette distinguish suspension, resolution and fracture.
function settle({ W, H, variant, state, scale, dot, small, count }) {
  const stream = variant === 'current', path = variant === 'orbit'
  const waiting = state === 'waiting', broken = state === 'error'
  const size = min(W, H)
  const n = min(count, small ? 64 : path ? 2000 : 4800)
  for (let i = 0; i < n; i++) {
    const [a, b, c, d, e, k] = grains[i]
    let u = a, offset, ink
    const dust = (b + c - 1) * (.018 + .095 * e ** 5)
    if (waiting) {
      // Gather at evenly spaced nodes. Leave some grains suspended in between.
      const nodes = small ? (path ? 7 : 5) : path ? 12 : 9
      const cell = a * nodes
      u = (Math.floor(cell) + .5 + (fract(cell) - .5) * (.18 + .82 * e ** 3)) / nodes
      offset = dust + (path ? .005 : .025) * sin(TAU * u * 3)
      ink = e > .66 ? 0 : d < .24 ? 2 : 1
    } else if (broken) {
      // Shear the banks of each break apart. A loose spray follows each shard.
      const pieces = small ? 3 : stream ? 4 : 5
      const part = Math.floor(a * pieces)
      const local = fract(a * pieces) - .5
      const slip = sin(2.6 * part + .6)
      u = (part + .5 + local * (small ? .53 : .72) + (b - .5) * e ** 6 * .46) / pieces
      if (path) {
        const track = i % 2
        u += track * .045
        offset = .038 * slip + .04 - track * .105 + local * slip * .07 + dust * .67
      } else {
        offset = (stream ? .14 : .069) * slip + local * slip * .12 + dust * 1.65
      }
      ink = e > .8 ? 2 : local * slip > .12 ? 1 : 0
    } else {
      // A fine gold leading edge and jade filaments in phase behind it.
      const lane = i % (small ? 2 : 3)
      const wave = sin(TAU * a * (stream ? 1 : 3))
      offset = dust * .54 + (stream ? (.10 - lane * .084) * wave * sin(PI * a)
        : path ? .056 - lane * .064 : .024 * wave + (.033 - lane * .033) * (1 + .68 * wave))
      ink = lane === 0 ? 2 : lane === 1 ? 1 : 0
    }
    const angle = TAU * u - .32
    const r = size * ((path ? .35 : .29) + offset)
    const x = stream ? (.07 + .86 * u) * W : W / 2 + cos(angle) * r
    const y = H / 2 + (stream ? H * (offset + .08 * sin(TAU * u)) : sin(angle) * r)
    dot(x, y, scale * (.52 + .85 * k), ink, (.43 + .56 * d) * (waiting && e > .66 ? .64 : 1))
  }
}

function validate({ variant, state, size }) {
  if (typeof variant !== 'string' || !Object.hasOwn(variants, variant)) throw new RangeError('Unknown activity variant: ' + variant)
  if (!ACTIVITY_STATES.includes(state)) throw new RangeError('Unknown activity state: ' + state)
  if (size !== 'stage' && !(Number.isFinite(size) && size > 0)) throw new RangeError('Expected positive pixels or stage')
}

export function mountActivity(canvas, options = {}) {
  let config = { variant: 'ember', state: 'idle', size: 24, palette: null, ...options }
  validate(config)
  const doc = canvas.ownerDocument, root = canvas.getRootNode()
  const host = root.adoptedStyleSheets ? root : doc
  const sheet = new doc.defaultView.CSSStyleSheet()
  const original = ['role', 'aria-hidden', 'aria-label', 'width', 'height'].map(key => [key, canvas.getAttribute(key)])
  const id = String(++serial)
  canvas.dataset.mbActivity = id
  sheet.replaceSync(`canvas[data-mb-activity="${id}"] { vertical-align: middle; min-width: 0; min-height: 0; }`)
  host.adoptedStyleSheets = [...host.adoptedStyleSheets, sheet]
  // Let CSS resolve inherited tokens, light-dark() and color-mix() before the stage samples them.
  const { style: rule } = sheet.cssRules[0]
  function dress() {
    const { size, palette, state } = config
    const inks = colors[state] ?? ['var(--mb-ink, currentColor)', 'var(--mb-accent, currentColor)', 'var(--mb-accent-secondary, currentColor)']
    rule.width = rule.height = size === 'stage' ? '100%' : size + 'px'
    rule.display = size === 'stage' ? 'block' : 'inline-block'
    rule.color = palette?.ink ?? `var(--mb-particle-ink, ${inks[0]})`
    rule.outlineColor = palette?.accent ?? `var(--mb-particle-accent, ${inks[1]})`
    rule.textDecorationColor = palette?.second ?? `var(--mb-particle-second, ${inks[2]})`
  }
  function describe() {
    const label = config.label ?? config.state
    if (label) {
      canvas.removeAttribute('aria-hidden')
      canvas.setAttribute('role', 'img')
      canvas.setAttribute('aria-label', label)
    } else {
      canvas.removeAttribute('role')
      canvas.removeAttribute('aria-label')
      canvas.setAttribute('aria-hidden', 'true')
    }
  }
  // Keep the last positions so an interrupted transition starts where the
  // grains actually are. Only copy on a state change, never on a clock tick.
  let elapsed = 0, destroyed = false, age = 0, duration = transitions[config.state] ?? 0
  let positions = new Float32Array(512), used = 0, from = null
  let blend = 1, pulse = 0, scatter = 0, tremor = 0, inks
  function dot(x, y, radius, index, alpha = 1) {
    const { W, H } = stage
    if (from) {
      const i = used % from.length
      x = mix(from[i], x, blend)
      y = mix(from[i + 1], y, blend)
    }
    if (pulse) {
      // Let the lightest grains trail the contraction as a halo of sparks.
      const pull = pulse * (1 - .72 * grains[used / 2][5] ** 5)
      x += (x - W / 2) * pull
      y += (y - H / 2) * pull
      radius *= 1 + min(0, pull) * .32
    } else if (scatter || tremor) {
      const seed = grains[used / 2]
      x += W * (scatter * (seed[3] - .5) + tremor * (seed[1] - .5))
      y += H * (scatter * (seed[4] - .5) + tremor * (seed[0] - .5))
    }
    if (used === positions.length) {
      const larger = new Float32Array(used * 2)
      larger.set(positions)
      positions = larger
    }
    positions[used++] = x
    positions[used++] = y
    stage.paper.dot(x, y, radius * stage.grain, inks[index], alpha)
  }

  function paint({ dt, still }) {
    const { W, H, paper, tempo, density } = stage, { state, variant } = config
    const speed = speeds[state] ?? 0
    elapsed += dt * speed * tempo
    age = still || !tempo ? duration : min(duration, age + dt * tempo)
    const t = duration ? age / duration : 1
    if (t === 1) from = null
    blend = ease(0, state === 'error' ? .56 : 1, t)
    inks = stage.inks
    pulse = scatter = tremor = 0
    if (state === 'complete' && t < 1) {
      // Draw in to a bright focus, unfold past the final radius, coast back.
      blend = ease(.12, .48, t)
      pulse = -.86 * ease(0, .28, t) + .94 * ease(.28, .76, t) - .08 * ease(.76, 1, t)
      const glow = .84 * ease(.05, .86, -pulse)
      inks = inks.map(ink => ink.map((v, j) => mix(v, stage.inks[2][j], glow)))
    } else if (state === 'error' && t < 1) {
      scatter = .46 * ease(0, .14, t) * (1 - ease(.14, .72, t))
      tremor = .085 * sin(10 * PI * t) * (1 - t) ** 2
    }
    const small = min(W, H) <= 48
    const area = variant === 'current' ? W * H : min(W, H) ** 2 * 1.8
    const count = clamp(round(max(100, area * .062) * density * (speed && !still ? stage.share : 1)), 1, limit)
    seeds(count)
    const scale = small ? .86 : clamp(min(W, H) / 225, .8, 2)
    const frame = { W, H, state, variant, dot, small, scale, count, time: still ? 0 : elapsed }
    used = 0
    paper.start()
    if (speed) variants[variant](frame)
    else settle(frame)
    paper.show()
    return tempo && (speed || t < 1) ? 60 : 0
  }
  dress()
  describe()
  const stage = mountStage(canvas, { paint })
  stage.open()
  return {
    get moving() { return stage.moving },
    get frames() { return stage.frames },
    set(next = {}) {
      if (destroyed) return
      const updated = { ...config, ...next }
      validate(updated)
      const changed = updated.state !== config.state
      if (changed || updated.variant !== config.variant) {
        duration = changed ? transitions[updated.state] ?? .32 : 0
        age = stage.still ? duration : 0
        from = age < duration && used ? positions.slice(0, used) : null
      }
      const restyle = changed || updated.size !== config.size || Object.hasOwn(next, 'palette')
      config = updated
      describe()
      if (restyle) { dress(); stage.recolor() }
      stage.wake()
      if (stage.still) stage.refresh()
    },
    refresh: stage.recolor,
    destroy() {
      if (destroyed) return
      destroyed = true
      stage.destroy()
      host.adoptedStyleSheets = host.adoptedStyleSheets.filter(item => item !== sheet)
      delete canvas.dataset.mbActivity
      for (const [key, value] of original) {
        if (value === null) canvas.removeAttribute(key)
        else canvas.setAttribute(key, value)
      }
    },
  }
}
