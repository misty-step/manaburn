/**
 * Six particle forms, each with one job. A form is told what is true and shows exactly that:
 * grains stand for a rate, an open question, a moment, a reading, a break or a word. Without
 * data nothing moves and the picture says so. All six stand on stage.mjs, one clock and one budget.
 *
 *   const picture = mountParticles(canvas, 'quorum', { noun: 'decisions', items: [{ name: 'Lease', open: true }] })
 *   picture.set({ items })      // new facts, at any moment, even halfway through the last change
 *   picture.words               // the same facts in a sentence; a screen reader hears it
 *
 * `output` is an element that shows the words. `say(data, words)` replaces them, for another language or voice.
 * Color, grain and tempo come from the product's CSS; see stage.mjs.
 */
import { clamp, createGrains, ease, fract, mix, mountStage, TAU } from './stage.mjs'

const { PI, abs, cos, exp, floor, log2, max, min, round, sin, sqrt } = Math

/** Which one to take. `purpose` is what it says, `avoid` is what it must not be used for, `instead` settles the near miss. */
export const PARTICLES = Object.freeze(Object.fromEntries([
  ['confluence', 'Confluence', 'How much is passing between real things right now, and from where.',
    'A single number, a finished total or a link that merely exists.',
    'With no number behind it, take the Confluence glyph. With a number, take this one.'],
  ['quorum', 'Quorum', 'Which few things are still open before something can close.',
    'More than twelve things, or progress nobody is waiting for.',
    'If the total matters more than the names, plain text says it faster. If somebody is waiting for the last one, take Quorum.'],
].map(([id, name, purpose, avoid, instead]) => [id, Object.freeze({ name, purpose, avoid, instead })])))

// ---- Small tools the forms share --------------------------------------------------
const known = v => typeof v === 'number' && Number.isFinite(v)
const list = v => Array.isArray(v) ? v : []
const say = v => v.toLocaleString(undefined, { maximumFractionDigits: v < 10 ? 1 : 0 })
const join = names => names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names.at(-1)
const upper = text => text.charAt(0).toUpperCase() + text.slice(1)
/** Move `box[key]` toward `to` and say whether it is still on its way. */
function glide(box, key, to, s, tau) {
  const at = box[key] ?? to
  if (s.snap || abs(to - at) < .003) { box[key] = to; return false }
  box[key] = mix(at, to, 1 - exp(-s.dt * s.tempo / tau)); return true
}
/** A row of fine dots: the sign for "not known", an edge, a boundary. */
function dots(s, x0, y0, x1, y1, ink, alpha, gap = 7, r = 1.05) {
  const n = max(1, round(Math.hypot(x1 - x0, y1 - y0) / gap))
  for (let i = 0; i <= n; i++) s.dot(mix(x0, x1, i / n), mix(y0, y1, i / n), r, ink, alpha)
}
function arrow(s, x, y, ink, alpha) {
  s.wipe(x, y, 11)
  for (const side of [-1, 1]) dots(s, x - 3, y + side * 5.5, x + 3, y, ink, alpha, 1, 1.05)
}

// ---- The forms ---------------------------------------------------------------------
/* read(data) turns the caller's data into facts, or null for "nobody knows".
   words(facts) says them. draw(s, facts) draws them and returns how often it wants to: 0 is at rest.
   s has W, H, dt, t, tempo, still, snap, dot(x, y, r, ink, alpha), grains and a `keep` of its own. */
const FORMS = {
  confluence: {
    grains: 3400,
    read({ lanes, to = '', unit = '', focus = null, full }) {
      const read = list(lanes).slice(0, 12).map(({ name = '', rate }) => ({ name, rate: known(rate) && rate >= 0 ? rate : null }))
      if (!read.length) return null
      const at = typeof focus === 'string' ? read.findIndex(lane => lane.name === focus) : focus
      return { lanes: read, to, unit, focus: read[at] ? at : -1, full: known(full) && full > 0 ? full : 0 }
    },
    words({ lanes, to, unit, focus }) {
      const into = to && ` into ${to}`, u = unit && ` ${unit}`, counted = lanes.filter(lane => lane.rate !== null), sum = counted.reduce((n, lane) => n + lane.rate, 0)
      const blind = lanes.filter(lane => lane.rate === null).map(lane => lane.name), unknown = blind.length ? ` ${join(blind)} ${blind.length > 1 ? 'are' : 'is'} not measured.` : ''
      if (focus >= 0) return lanes[focus].rate === null ? unknown.trim() : `${lanes[focus].name}: ${say(lanes[focus].rate)} of ${say(sum)}${u}${into}.`
      if (!counted.length) return `Nobody has measured what passes${into}.`
      if (!sum) return `Nothing is passing${into}.${unknown}`
      return `${say(sum)}${u}${into}: ${[...counted].sort((a, b) => b.rate - a.rate).map(lane => `${lane.name} ${say(lane.rate)}`).join(', ')}.${unknown}`
    },
    draw(s, { lanes, focus, full }) {
      const { W, H, keep, t, still } = s, n = lanes.length, cy = H / 2, x0 = 10, x1 = W - 16, length = x1 - x0, scale = clamp(min(length / 420, H / n / 74), .45, 1.25)
      // A lane is as dense as it gets at `full`, or at the busiest rate this picture has seen.
      keep.top = max(keep.top || 0, ...lanes.map(lane => lane.rate || 0)); const top = full || keep.top || 1
      const flow = keep.flow ??= [], light = keep.light ??= []; flow.length = light.length = n
      let moving = false, passing = false
      const path = (i, u) => cy + ((i + .5) / n - .5) * H * (1 - ease(0, 1, u)) + sin(PI * u) * sin(TAU * u + i * 2) * H * .06
      const wide = v => (4 + 13 * sqrt(v)) * scale
      s.under([W, H, n, focus, top, lanes.map(lane => lane.rate)].join(), () => {
        for (let i = 0; i < n; i++) {
          const { rate } = lanes[i], a = focus < 0 || focus === i ? 1 : .22, ink = i % 3
          if (rate === null) { for (let x = 0; x <= length; x += 7) s.dot(x0 + x, path(i, x / length), 1.05, ink, .6 * a); continue }
          const v = min(1, rate / top)
          for (let g = 0; g < length * (.9 + 1.5 * v); g++) {
            const [u, b, c, d, , k] = s.grains[g + i * 80], y = path(i, u) + sin(PI * u) * wide(v) * (b + c + d - 1.5) * 1.25
            s.dot(x0 + u * length, y, .42 + k * .62, ink, .3 * a)
          }
          s.dot(x0, path(i, 0), 3.6, ink, a)
        }
        s.dot(x1, cy, 11, 0, .13); s.dot(x1, cy, 5.5, 0)
      })
      for (let i = 0; i < n; i++) {
        const { rate } = lanes[i]
        moving = glide(flow, i, rate === null ? 0 : min(1, rate / top), s, .16) || moving
        moving = glide(light, i, focus < 0 || focus === i ? 1 : .16, s, .1) || moving
        if (!(flow[i] > 0)) continue
        passing = true
        const many = s.count((44 + 640 * flow[i]) * min(1, 4 / n) * clamp(length / 330, .5, 1.6)), spread = wide(flow[i]), speed = 46 * s.tempo / length
        for (let g = 0; g < many; g++) {
          const grain = s.grains[(g + i * 780) % s.grains.length], [p, v, a, b, c, k] = grain; if (s.away(grain)) continue
          const u = fract(p + t * speed * (.82 + .5 * v)), ribbon = sin(PI * u), end = min(1, u * 14, (1 - u) * 14)
          const y = path(i, u) + ribbon * spread * (sin(u * 8 + a * 3 + t * .9) * .62 + (b + c - 1) * (.64 + 2.6 * k ** 5))
          s.dot(x0 + u * length, y, .95 + 1.45 * a ** 3, i % 3, light[i] * (.46 + .54 * v) * end)
        }
        // At rest the direction still has to show.
        if (still) arrow(s, x0 + length * .4, path(i, .4), i % 3, light[i])
      }
      return moving ? 60 : passing ? 30 : 0
    },
    blank(s) { for (const y of [.2, .5, .8]) for (let x = 0; x <= 1; x += 7 / s.W) s.dot(10 + x * (s.W - 26), mix(s.H * y, s.H / 2, ease(0, 1, x)), 1.05, 0, .5) },
    unknown: 'Nobody has measured this yet.',
  },

  quorum: {
    grains: 3000,
    read({ items, open, of, noun = 'things', done = '' }) {
      if (Array.isArray(items)) return { all: items.length, open: items.filter(item => item.open !== false).length, items: items.map(({ name = '', open: is = true }) => ({ name, open: is !== false })), noun, done }
      return known(open) && known(of) && of >= 0 ? { all: round(of), open: clamp(round(open), 0, round(of)), items: null, noun, done } : null
    },
    words({ all, open, items, noun, done }) {
      if (!all) return `No ${noun} to settle.`
      if (!open) return done || `All ${say(all)} ${noun} are settled.`
      const names = items?.filter(item => item.open && item.name).map(item => item.name) ?? []
      return `${say(open)} of ${say(all)} ${noun} still open${names.length && names.length <= 12 ? ': ' + join(names) : ''}.`
    },
    draw(s, { all, open, items }) {
      const { W, H, keep, t } = s, cx = W / 2, cy = H / 2, R = min(W, H) / 2 * .72, arcs = min(all, 12), size = clamp(R / 105, .55, 1.35)
      const left = keep.arcs === arcs ? keep.left : (keep.left = Array(arcs).fill(s.snap ? undefined : 0)); keep.arcs = arcs
      // Up to twelve, an arc is one named thing. Beyond that the ring is a share and the words keep the count.
      let going = 0
      for (let j = 0; j < arcs; j++) { const to = items && all <= 12 ? +items[j].open : clamp(open / all * arcs - j); glide(left, j, to, s, .2); going = max(going, abs(to - left[j])) }
      s.clean()
      const gap = .09 + .014 * arcs, shut = 1 - max(0, ...left)
      for (let i = 0, n = s.count(2700); i < n && arcs; i++) {
        const j = i % arcs, a = left[j], grain = s.grains[i]; if (a < .004 || s.away(grain)) continue
        const [p, b, c, d, e, k] = grain, fray = (1 - a) ** 1.6, u = TAU * (j + gap / 2 + (1 - gap) * p) / arcs - PI / 2 + .32 * fray * (b - .5)
        const swell = going * .06 * sin(t * 5 - 3 * u), rad = R * (1 + sin(p * PI) * (swell + .09 * sin(u * 6 + 5 * b) + (.12 + .6 * c ** 4) * (d + e - 1)) + fray * (.1 + k * .5))
        s.dot(cx + rad * cos(u), cy + rad * sin(u), (.66 + 1.4 * k * k) * size, k < .16 ? 2 : i % 5 ? 0 : 1, a * (.3 + .7 * b))
      }
      // Nothing left to wait for: the ring closes to one fine, unbroken line.
      if (shut > 0) for (let i = 0, n = round(R * 1.6); i < n; i++) s.dot(cx + R * .8 * cos(TAU * i / n), cy + R * .8 * sin(TAU * i / n), 1.05, 1, .75 * shut)
      return going ? 60 : 0
    },
    blank(s) { const R = min(s.W, s.H) / 2 * .72, n = round(R * TAU / 9); for (let i = 0; i < n; i++) s.dot(s.W / 2 + R * cos(TAU * i / n), s.H / 2 + R * sin(TAU * i / n), 1.05, 0, .5) },
    unknown: 'Not known yet.',
  },
}

/** Put one form on a canvas. The canvas takes the size its CSS gives it. */
export function mountParticles(canvas, form, data = {}, { output = null, say: speak } = {}) {
  if (!Object.hasOwn(FORMS, form)) throw new RangeError(`Unknown Manaburn particle form: ${form}`)
  const { read, words, draw, blank, unknown, grains: many, load } = FORMS[form]
  let facts, sentence = '', time = 7
  const s = {
    keep: {}, grains: seeds(many),
    dot(x, y, r, ink, alpha = 1) { stage.paper.dot(x, y, r * stage.grain, stage.inks[ink], alpha) },
    wipe(x, y, r) { stage.paper.wipe(x, y, r) },
    /** What lies still beneath the moving grains, drawn once for each `name`. */
    under(name, paint) { stage.paper.start(name + looks, paint) },
    clean() { stage.paper.start() },
    count: n => min(many, round(n * stage.density)),
    /** On a slow device some grains stay away. The same ones each time, so nothing flickers. */
    away: grain => grain[5] > stage.share,
    get css() { return stage.css.font },
  }
  let looks = 0
  function paint({ dt, still, snap }) {
    time += dt
    Object.assign(s, { W: stage.W, H: stage.H, dt, still, snap, t: still ? 7.3 : time, tempo: stage.tempo })
    const again = facts ? draw(s, facts) : (s.keep = {}, s.clean(), blank(s), 0)
    stage.paper.show()
    if (!facts && !output) note(stage, sentence)
    return again
  }
  function tell() {
    facts = read(data); sentence = facts ? words(facts) : data.empty ?? unknown
    if (speak) sentence = String(speak(data, sentence) ?? sentence)
    if (output) output.textContent = sentence; else canvas.setAttribute('aria-label', sentence)
  }
  const stage = mountStage(canvas, { paint, recolor() { looks++; s.keep.dirty = true }, resize() { s.keep.dirty = true } })
  canvas.classList.add('mb-particles')
  // Words that already stand on the page are not read out twice.
  if (output) canvas.setAttribute('aria-hidden', 'true'); else canvas.setAttribute('role', 'img')
  tell(); stage.open()
  load?.(stage, () => { s.keep.dirty = true; stage.refresh() })
  return {
    get words() { return sentence },
    get moving() { return stage.moving },
    /** Change some of the data, or all of it. */
    set(next = {}) { data = { ...data, ...next }; tell(); stage.wake(); if (stage.still) stage.refresh() },
    refresh: stage.recolor,
    destroy() { stage.destroy(); canvas.classList.remove('mb-particles') },
  }
}

let shared = []
function seeds(n) { if (shared.length < n) shared = createGrains(n, 42); return shared }
/** An empty picture says why it is empty, in the type of the page around it. */
function note({ paper, W, H, D, css }, text) {
  const { g } = paper; paper.spoil()
  g.save(); g.setTransform(D, 0, 0, D, 0, 0)
  const size = clamp(W / 24, 13, 16)
  g.font = `500 ${size}px ${css.font.fontFamily}`; g.textAlign = 'center'; g.textBaseline = 'middle'
  const wide = min(W, g.measureText(text).width + 24); g.clearRect((W - wide) / 2, H / 2 - size, wide, size * 2)
  g.fillStyle = css.color; g.fillText(text, W / 2, H / 2, W - 16); g.restore()
}

/** The pure half, for tests and for drawing somewhere else: what a form reads, says and puts where. */
export const readParticles = (form, data) => { const f = FORMS[form], facts = f.read(data); return { facts, words: facts ? f.words(facts) : data.empty ?? f.unknown } }
