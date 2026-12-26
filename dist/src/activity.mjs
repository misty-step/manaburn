/**
 * One work state, three readings. Sizes are CSS pixels or 'stage' to fill a sized parent.
 *   const turn = mountActivity(canvas, { variant: 'current', state: 'thinking', size: 24 })
 *   turn.set({ state: 'active', palette: { accent: 'var(--recording)' } })
 *   turn.destroy()
 */
import { clamp, createGrains, ease, fract, mountStage, TAU } from './stage.mjs'

const { sin, cos, min, max, round, PI } = Math
const variants = { ember, current, orbit }
export const ACTIVITY_STATES = Object.freeze(['idle', 'thinking', 'active', 'waiting', 'complete', 'error'])
const speeds = { thinking: 1, active: 1.45 }
const limit = 12200
let grains = []
let serial = 0

// Each grain keeps its identity as the budget or the size changes. Allocate the large
// set only when a large stage actually appears. The studies used this same seed.
function seeds(count) {
  if (grains.length < count) grains = createGrains(count <= 256 ? 256 : limit, 79)
}

function ember({ W, H, state, time, count, scale, dot, small }) {
  const cooled = state === 'complete', idle = state === 'idle'
  const radius = min(W, H) * (idle ? .21 : cooled ? .26 : .325) * (1 + .043 * sin(time * 2))
  const n = idle ? round(count * .28) : count
  for (let i = 0; i < n; i++) {
    const [a, b, c, d, e, k] = grains[i]
    const angle = TAU * (a + .064 * time + .022 * sin(time + e * 5))
    if (state === 'error' && cos(angle) > .84) continue
    const phase = 3 * angle - time * 1.35 + b * 2.6
    const wave = .145 * sin(phase) + .055 * cos(angle * 5 + time)
    const spark = c ** 8 * (.34 + .13 * sin(time + angle))
    const r = radius * (.92 + wave + .22 * (b - .5) + .12 * (d - .5) + spark)
    const ink = e < .14 || (e < .38 && cos(phase) < -.5) ? 0 : cooled || idle ? 2 : 1
    dot(W / 2 + cos(angle) * r * 1.06, H * .51 + sin(angle) * r * .93 - radius * spark * .45,
      (.56 + k * k * .85) * scale, ink, (.36 + .63 * d) * (1 - spark))
  }
  // An indeterminate arc, with three sparks at work. Never imply elapsed time.
  if (small && state === 'active') {
    dot(W / 2, H / 2, 1.65, 1)
  } else if (!small && (state === 'thinking' || state === 'active')) {
    const arms = state === 'active' ? 3 : 1
    for (let j = 0; j < arms; j++) for (let i = 0; i < 18; i++) {
      const a = time + TAU * (i / 72 + j / arms)
      dot(W / 2 + radius * .49 * sin(a), H * .51 - radius * .49 * cos(a), scale * 1.38, 1, (i + 2) / 20)
    }
  }
}

function current({ W, H, state, time, count, scale, dot, small }) {
  const split = state === 'active', idle = state === 'idle', cooled = state === 'complete'
  const n = idle ? round(count * .27) : count
  for (let i = 0; i < n; i++) {
    const [a, b, c, d, e, k] = grains[i], lane = i % 3
    const x = fract(a + time * (.095 + .045 * c))
    if (state === 'error' && x > .67 && x < .88) continue
    const wave = sin(x * 8 - time * .85 + b * 3.6) + .4 * cos(x * 11 + time + b * 2)
    const flow = (split ? .103 : .17) * wave + (d - .5) * (.036 + .48 * e ** 6)
    const spread = split ? (lane - 1) * .32 * ease(.22, .92, x) : 0
    const y = .5 + spread + sin(PI * x) * flow * (idle ? .15 : cooled ? .38 : 1)
    dot((.07 + x * .85) * W, y * H, (.46 + k * .86) * scale,
      idle ? 0 : cooled ? 2 : state === 'error' ? 1 : (lane + 2) % 3, .35 + .6 * c)
  }
  if (!small && !idle) for (let lane = split ? -1 : 0; lane <= (split ? 1 : 0); lane++) {
    dot(.92 * W, (.5 + lane * .32) * H, 4 * scale, cooled ? 2 : 1)
  }
}

function orbit({ W, H, state, time, scale, dot, small, count }) {
  const idle = state === 'idle', cooled = state === 'complete'
  const rings = small || idle || cooled ? 1 : state === 'active' ? 3 : 2
  for (let j = 0; j < rings; j++) {
    const radius = min(W, H) * (small ? .39 : .43) * (1 - j * .19)
    const ink = cooled ? 2 : idle ? 0 : [1, 0, 2][j]
    const head = time * (.92 - j * .17) + .86 - j * 1.28
    function point(angle, offset, r, alpha) {
      dot(W / 2 + sin(angle) * (radius + offset), H / 2 - cos(angle) * (radius + offset), r, ink, alpha)
    }
    const steps = max(10, round(radius * TAU / (small ? 3.3 : 4 * scale)))
    for (let i = 0; i < steps; i++) {
      const angle = TAU * i / steps
      if (state === 'error' && sin(angle) > .72) continue
      point(angle, 0, scale * 1.18, cooled ? .94 : idle ? .5 : .25)
    }
    if (idle || cooled || state === 'error') continue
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

// A fixed sign survives a monochrome palette and a preference for stillness.
const signs = {
  waiting: [[-.32, -.6, -.32, .6], [.32, -.6, .32, .6]],
  complete: [[-.76, 0, -.26, .5], [-.26, .5, .76, -.55]],
  error: [[-.55, -.55, .55, .55], [-.55, .55, .55, -.55]],
}
function sign({ W, H, state, variant, dot, paper }) {
  const r = clamp(min(W, H) * (variant === 'ember' ? .115 : .14), 4, 44)
  const weight = max(1, r * .12)
  if (variant === 'current' || variant === 'ember') paper.wipe(W / 2, H / 2, r + weight)
  for (const [x, y, endX, endY] of signs[state]) {
    const steps = Math.ceil(1.5 * r / weight)
    for (let i = 0; i <= steps; i++) {
      dot(W / 2 + r * (x + (endX - x) * i / steps), H / 2 + r * (y + (endY - y) * i / steps), weight, 0, 1)
    }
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
    const { size, palette } = config
    rule.width = rule.height = size === 'stage' ? '100%' : size + 'px'
    rule.display = size === 'stage' ? 'block' : 'inline-block'
    rule.color = palette?.ink ?? 'var(--mb-particle-ink, var(--mb-ink, currentColor))'
    rule.outlineColor = palette?.accent ?? 'var(--mb-particle-accent, var(--mb-accent, currentColor))'
    rule.textDecorationColor = palette?.second ?? 'var(--mb-particle-second, var(--mb-accent-secondary, currentColor))'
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
  let elapsed = 0, destroyed = false
  function dot(x, y, radius, index, alpha = 1) {
    stage.paper.dot(x, y, radius * stage.grain, stage.inks[index], alpha)
  }
  function paint({ dt, still }) {
    const { W, H, paper, tempo, density } = stage, { state, variant } = config
    const speed = still ? 0 : (speeds[state] ?? 0) * tempo
    elapsed += dt * speed
    const small = min(W, H) <= 48
    const area = variant === 'current' ? W * H : min(W, H) ** 2 * 1.8
    const count = clamp(round(max(100, area * .105) * density * (speed ? stage.share : 1)), 1, limit)
    seeds(count)
    const scale = small ? .86 : clamp(min(W, H) / 250, .8, 2)
    const frame = { W, H, state, variant, dot, paper, small, scale, count, time: speed ? elapsed : 0 }
    paper.start()
    variants[variant](frame)
    if (signs[state]) sign(frame)
    paper.show()
    return speed ? 30 : 0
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
      const restyle = updated.size !== config.size || Object.hasOwn(next, 'palette')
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
