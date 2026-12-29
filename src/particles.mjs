/**
 * Six data forms, each with one job. A form is told what is true and shows exactly that:
 * grains stand for a rate, an open question, a moment, a reading, a break or a word. Without
 * data nothing moves and the picture says so. All six stand on stage.mjs, one clock and one budget.
 *
 * For an expressive field rather than measured data, use a composition:
 *   const cloud = mountParticles(canvas, 'wave', { amplitude: .85, speed: 1 })
 *   cloud.set({ shape: 'sphere' })
 *
 *   const picture = mountParticles(canvas, 'quorum', { noun: 'decisions', items: [{ name: 'Lease', open: true }] })
 *   picture.set({ items })      // new facts, at any moment, even halfway through the last change
 *   picture.words               // the same facts in a sentence; a screen reader hears it
 *
 * `onPick` hears the value under a finger or the pointer: a moment in Signal, a reading in Distribution.
 * `output` is an element that shows the words. `say(data, words)` replaces them, for another language or voice.
 * Color, grain and tempo come from the product's CSS; see stage.mjs.
 */
import { FIELD_COMPOSITIONS, projectField } from './field.mjs'
import { springFromRatio, snapSpring, stepSpring } from './springs.mjs'
import { clamp, createGrains, ease, fract, mix, mountStage, TAU } from './stage.mjs'

const { PI, abs, cos, exp, floor, log2, max, min, round, sin, sqrt } = Math

/** Which one to take. `purpose` is what it says, `avoid` is what it must not be used for, `instead` settles the near miss. */
export const PARTICLES = Object.freeze(Object.fromEntries([
  ['confluence', 'Confluence', 'How much is passing between real things right now, and from where.',
    'A single number, a finished total or a link that merely exists.',
    'For how much passes over a link, take Confluence. For whether the link works at all, take Fracture.'],
  ['quorum', 'Quorum', 'Which few things are still open before something can close.',
    'More than twelve things, or progress nobody is waiting for.',
    'If a number has to reach zero, take Quorum. If it only changes, take Imprint.'],
  ['signal', 'Signal', 'Where in a recording something was said.',
    'Decorating a player, or showing that something is listening.',
    'While a microphone listens, take the Signal glyph. Once there is a recording to look through, take this one.'],
  ['distribution', 'Distribution', 'How single readings are spread, and which ones pass a line.',
    'Fewer than about twenty readings, or a trend over time.',
    'For many readings on one scale, take Distribution. For up to twelve things with names, take Quorum.'],
  ['fracture', 'Fracture', 'Whether a chain holds, and exactly where it broke.',
    'Errors in general, a slow answer or how far a task has got.',
    'For whether a link works, take Fracture. For how much passes over it, take Confluence.'],
  ['imprint', 'Imprint', 'Which one of a series is open, at the moment it changes.',
    'Words somebody has to read to act, or anything longer than eight characters.',
    'If a number only changes, take Imprint. If it has to reach zero, take Quorum.'],
].map(([id, name, purpose, avoid, instead]) => [id, Object.freeze({ name, purpose, avoid, instead })])))

// ---- Small tools the forms share --------------------------------------------------
const known = v => typeof v === 'number' && Number.isFinite(v)
const list = v => Array.isArray(v) ? v : []
const say = v => v.toLocaleString(undefined, { maximumFractionDigits: v < 10 ? 1 : 0 })
const join = names => names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names.at(-1)
const clock = seconds => `${floor(seconds / 60)}:${String(floor(seconds % 60)).padStart(2, '0')}`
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
// These two are compositions, not counters: no invented measurements. Move
// between projections on a single damped spring without re-seeding the cloud.
function composition(initial) {
  return {
    grains: 16000,
    read({ shape = initial, amplitude = .85, speed = 1 }) {
      if (!FIELD_COMPOSITIONS.includes(shape)) throw new RangeError('Expected wave or sphere')
      return { shape, amplitude: known(amplitude) ? clamp(amplitude) : .85, speed: known(speed) ? clamp(speed, 0, 3) : 1 }
    },
    words: ({ shape }) => shape === 'sphere' ? 'Rotating particle sphere.' : 'Travelling particle wave.',
    draw(s, { shape, amplitude, speed }) {
      const { W, H, keep } = s
      const goal = Number(shape === 'sphere')
      const morph = keep.morph ??= springFromRatio(135, .95, goal)
      morph.t = goal
      const settled = s.snap || stepSpring(morph, s.dt)
      if (settled) snapSpring(morph, goal)
      const rising = glide(keep, 'lift', amplitude, s, .12)
      const t = keep.phase = (keep.phase ?? 1.6) + s.dt * speed * s.tempo
      const wave = keep.wave ??= [0, 0, 0], ball = keep.ball ??= [0, 0, 0]
      const radius = min(W, H) * .49, m = morph.x
      const scale = clamp(sqrt(W * H / 300000), .74, 1.35)
      s.clean()
      for (let i = 0, n = s.count(12500 * scale); i < n; i++) {
        const grain = s.grains[i]
        if (s.away(grain)) continue
        if (!settled || !goal) projectField(wave, grain, t, keep.lift, false)
        if (!settled || goal) projectField(ball, grain, t, keep.lift, true)
        const x = W / 2 + mix(wave[0] * W / 2, ball[0] * radius, m)
        const y = H / 2 + mix(wave[1] * H / 2, ball[1] * radius, m)
        const focus = clamp(.5 + .5 * mix(wave[2], ball[2], m))
        const glint = grain[4] ** 8
        const r = scale * (.43 + .55 * focus + glint * .86)
        const ink = focus < .35 ? 2 : focus < .78 ? 1 : 0
        const opacity = (.34 + .66 * focus) * (.84 + .16 * sin(t + grain[0] * TAU + grain[3]))
        if (glint > .75) s.dot(x, y, r * 3, ink, opacity * .09)
        s.dot(x, y, r, ink, opacity)
      }
      return !settled || rising || speed * s.tempo ? 60 : 0
    },
  }
}

export { FIELD_COMPOSITIONS as COMPOSITIONS }

const FORMS = {
  wave: composition('wave'),
  sphere: composition('sphere'),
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

  signal: {
    grains: 7000,
    read({ levels, length, at = null, name = '' }) {
      const heard = list(levels).filter(known).map(v => clamp(v)); if (!heard.length) return null
      const long = known(length) && length > 0 ? length : heard.length
      return { heard, length: long, name, at: at === null ? null : [at].flat().filter(v => known(v) && v >= 0 && v <= long).sort((a, b) => a - b) }
    },
    words({ length, at, name }) {
      const what = name && `“${name}”`
      if (!at) return `A recording of ${clock(length)}.`
      if (!at.length) return `${what || 'What you look for'} is not in this recording.`
      if (at.length === 1) return `${what || 'Found'} at ${clock(at[0])} of ${clock(length)}.`
      return `${what || 'Found'} ${say(at.length)} times in ${clock(length)}: ${join(at.slice(0, 6).map(clock))}${at.length > 6 ? ' and later' : ''}.`
    },
    draw(s, { heard, length, at }) {
      const { W, H, keep, t } = s, x0 = 10, wide = W - 20, cy = H / 2, C = 120
      s.clean()
      // Loudness in 120 steps, each as loud as its loudest moment. It eases, so a recording may grow while it is shown.
      const env = keep.env ??= []
      let going = 0, moving = false
      for (let c = 0; c < C; c++) {
        const from = floor(c / C * heard.length), to = max(from + 1, floor((c + 1) / C * heard.length))
        let top = 0; for (let i = from; i < to; i++) top = max(top, heard[i])
        moving = glide(env, c, top, s, .08) || moving
      }
      const marks = keep.marks ??= [], places = (at ?? []).map(v => v / length)
      for (const u of places) if (!marks.some(mark => mark.u === u)) marks.push({ u, a: s.snap ? 1 : 0 })
      for (const mark of marks) { const to = +places.includes(mark.u); glide(mark, 'a', to, s, .19); going = max(going, abs(to - mark.a)) }
      keep.marks = marks.filter(mark => mark.a > 0)
      const calm = max(0, ...marks.map(mark => mark.a)), near = max(12, wide * .03)
      for (let i = 0, n = s.count(5200 * clamp(W / 560, .5, 1.35)); i < n; i++) {
        const grain = s.grains[i], [p, b, c, d, e, k] = grain; if (s.away(grain)) continue
        const f = p * (C - 1), loud = mix(env[floor(f)], env[min(C - 1, floor(f) + 1)], fract(f)); if (e > .3 + loud * 1.4) continue
        let x = x0 + p * wide, close = 0, home = x
        for (const { u, a } of marks) { const far = (x - x0 - u * wide) / near, q = a * exp(-far * far); if (q > close) { close = q; home = x0 + u * wide } }
        const hush = calm * (1 - close), shake = going * sin(b * TAU + t * 7) * 5
        const y = cy + (b + c + d - 1.5) * (.02 + loud) * H * .36 * (1 - .88 * hush)
        s.dot(mix(x, home, .55 * close) + shake, y + shake, .7 + 1.35 * k * k, close > .4 ? 1 : k < .16 && !calm ? 2 : 0, .84 - .56 * hush)
      }
      for (const { u, a } of marks) dots(s, x0 + u * wide, H * .06, x0 + u * wide, H * .94, 1, a, 5, 1.1)
      return going || moving ? 60 : 0
    },
    pick: (s, { length }, x) => clamp((x - 10) / (s.W - 20)) * length,
    blank(s) { dots(s, 10, s.H / 2, s.W - 10, s.H / 2, 0, .5) },
    unknown: 'There is no recording yet.',
  },

  distribution: {
    grains: 1,
    read({ values, min: low, max: high, from = null, to = null, unit = '', noun = 'readings' }) {
      const all = list(values).filter(known); if (!all.length) return null
      const lo = known(low) ? low : all.reduce((a, b) => min(a, b)), hi = known(high) && high > lo ? high : max(lo + 1e-9, all.reduce((a, b) => max(a, b)))
      return { values: all.sort((a, b) => a - b), lo, hi: hi > lo ? hi : lo + 1, from: known(from) ? from : null, to: known(to) ? to : null, unit: unit && ` ${unit}`, noun }
    },
    words({ values, from, to, unit, noun }) {
      const n = values.length, picked = values.filter(v => (from === null || v >= from) && (to === null || v <= to)).length, of = `${say(picked)} of ${say(n)} ${noun}`
      if (from !== null && to !== null) return `${of} between ${say(from)} and ${say(to)}${unit}.`
      if (from !== null) return `${of} at ${say(from)}${unit} or more.`
      if (to !== null) return `${of} at ${say(to)}${unit} or less.`
      return `${say(n)} ${noun} from ${say(values[0])} to ${say(values.at(-1))}${unit}. Half are at ${say(values[floor(n / 2)])}${unit} or less.`
    },
    draw(s, { values, lo, hi, from, to }) {
      const { W, H, keep } = s, inset = 16, wide = W - 2 * inset, foot = H - 18, X = v => inset + clamp((v - lo) / (hi - lo)) * wide
      s.clean()
      // One grain is one reading and keeps its place. Too many for the height: one grain is five, ten, twenty, and `each` says so.
      const name = [W, H, lo, hi, values.length, values.reduce((a, b) => a * .7 + b, 0)].join()
      if (keep.name !== name) Object.assign(keep, stack(values, lo, hi, wide, foot - 26), { name })
      const { piles, each, step } = keep, dx = wide / piles.length, place = keep.place ??= []
      let i = 0, moving = false
      piles.forEach((pile, c) => {
        for (let k = 0; k < pile.length; k += each, i++) {
          const v = pile[min(pile.length - 1, k + (each >> 1))], on = (from !== null || to !== null) && (from === null || v >= from) && (to === null || v <= to)
          const grain = place[i] ??= { a: s.snap ? 1 : 0 }
          for (const [key, goal, tau] of [['a', 1, .15], ['on', +on, .06], ['x', inset + (c + .5) * dx, .16], ['y', foot - 8 - (k / each + .5) * step, .16], ['r', step * .4, .16]]) moving = glide(grain, key, goal, s, tau) || moving
          s.dot(grain.x, grain.y - 12 * grain.on, min(9, grain.r) * (1 + .16 * grain.on), on ? 1 : 0, grain.a * (from === null && to === null ? .85 : .5 + .5 * grain.on))
        }
      })
      place.length = i
      dots(s, inset, foot, W - inset, foot, 0, .45, 6, .9)
      for (const line of [from, to]) if (line !== null) { const x = X(line); dots(s, x, 8, x, foot, 0, 1, 1.4, .9); s.dot(x, foot, 5.5, 0) }
      return moving ? 60 : 0
    },
    pick: (s, { lo, hi }, x) => lo + clamp((x - 16) / (s.W - 32)) * (hi - lo),
    blank(s) { dots(s, 16, s.H - 18, s.W - 16, s.H - 18, 0, .5) },
    unknown: 'There are no readings yet.',
  },

  fracture: {
    grains: 3000,
    read({ stops, links }) {
      const names = list(stops).map(String); if (names.length < 2) return null
      // true holds, false is broken, a share between them is on its way back. Anything else is not known.
      return { names, links: names.slice(1).map((_, i) => { const v = list(links)[i]; return typeof v === 'boolean' ? +v : known(v) ? clamp(v) : null }) }
    },
    words({ names, links }) {
      const where = test => links.flatMap((v, i) => test(v) ? [`between ${names[i]} and ${names[i + 1]}`] : [])
      const broken = where(v => v === 0), back = links.flatMap((v, i) => v > 0 && v < 1 ? [`between ${names[i]} and ${names[i + 1]}, ${round(v * 100)}%`] : []), unknown = where(v => v === null)
      if (!broken.length && !back.length && !unknown.length) return `Connected from ${names[0]} to ${names.at(-1)}.`
      return [broken.length && `Broken ${join(broken)}.`, back.length && `Coming back ${join(back)}.`, unknown.length && `Not known ${join(unknown)}.`].filter(Boolean).join(' ')
    },
    draw(s, { names, links }) {
      const { W, H, keep, t } = s, n = links.length, x0 = 16, reach = (W - 32) / n, cy = H / 2, long = reach / 2, high = min(cy * .92, long * 1.15)
      s.clean()
      const gaps = keep.gaps ??= []; gaps.length = n
      let going = 0
      for (let j = 0; j < n; j++) { if (links[j] === null) continue; glide(gaps, j, 1 - links[j], s, .17); going = max(going, abs(1 - links[j] - gaps[j])) }
      for (let i = 0, all = s.count(2700 * clamp(W / 520, .5, 1.3)); i < all; i++) {
        const j = i % n; if (links[j] === null) continue
        const grain = s.grains[i]; if (s.away(grain)) continue
        // Each half holds on to its own end. Only the middle lets go.
        const [a, b, c, d, e, k] = grain, side = floor(i / n) % 2 ? 1 : -1, gap = gaps[j], u = 1 - a, spread = gap * u * u, bend = sin(a * TAU + TAU * (i % 3) / 3)
        const tear = spread * (.12 + .36 * k + .16 * sin(12 * b)), x = x0 + (j + .5) * reach + side * long * min(1, a + tear)
        const y = cy + (b + c + d - 1.5) * (7 + spread * high * .8) + side * (bend * 9 * sin(a * PI) + spread * high * .26) + going * 3 * sin(t * 9 + a * 20)
        s.dot(x, y, .62 + 1.25 * e ** 3, gap > .3 && u > .55 ? 1 : i % 5 ? 0 : 2, .38 + .62 * b)
      }
      for (let j = 0; j < n; j++) if (links[j] === null) dots(s, x0 + j * reach + 12, cy, x0 + (j + 1) * reach - 12, cy, 0, .6)
      names.forEach((_, j) => { s.wipe(x0 + j * reach, cy, 10); s.dot(x0 + j * reach, cy, 6, 0) })
      return going ? 60 : 0
    },
    blank(s) { dots(s, 16, s.H / 2, s.W - 16, s.H / 2, 0, .5); for (const x of [16, s.W - 16]) s.dot(x, s.H / 2, 4, 0, .5) },
    unknown: 'Nobody has checked this yet.',
  },

  imprint: {
    grains: 5200,
    read({ text, name = '' }) { const shown = String(text ?? '').trim(); return shown ? { text: shown, name } : null },
    words: ({ text, name }) => name ? `${name}: ${text}.` : `${text}.`,
    draw(s, { text }) {
      const { W, H, keep } = s, name = [text, W, H].join('|')
      s.clean()
      if (keep.dirty || keep.name !== name) {
        // Leave from where the grains are now, even in the middle of the last change.
        if (keep.at && keep.rise) for (let i = 0; i < keep.at.length; i += 2) { const g = s.grains[i / 2]; keep.at[i] += keep.rise * (g[4] - .5) * W * .16; keep.at[i + 1] += keep.rise * (g[2] - .5) * H * .42 }
        if (keep.name !== name) keep.phase = keep.at && !s.snap ? 0 : 1
        const all = s.count(4000 * clamp(W * H / 150000, .4, 1.3)), { points, area } = printed(text, W, H, s.css)
        keep.goal = new Float32Array(all * 2)
        for (let i = 0; i < all; i++) { const p = 2 * floor((i + s.grains[i][0]) / all * points.length / 2); keep.goal[2 * i] = points[p]; keep.goal[2 * i + 1] = points[p + 1] }
        if (keep.at?.length !== all * 2) keep.at = keep.goal.slice()
        Object.assign(keep, { name, dirty: false, size: clamp(sqrt(area / all) * .62, .6, 3.4) })
      }
      keep.phase = s.snap ? 1 : min(1, keep.phase + s.dt * s.tempo / .8)
      const { at, goal, size, phase } = keep, rise = keep.rise = phase < 1 ? sin(PI * phase) : 0
      for (let i = 0; i < goal.length; i += 2) {
        const grain = s.grains[i / 2], [, b, c, d, e, k] = grain, step = phase >= 1 ? 1 : 1 - exp(-s.dt * s.tempo / (.06 + .1 * b))
        const x = at[i] = mix(at[i], goal[i], step), y = at[i + 1] = mix(at[i + 1], goal[i + 1], step); if (s.away(grain)) continue
        s.dot(x + rise * (e - .5) * W * .16, y + rise * (c - .5) * H * .42, size * (.72 + .56 * d), k < .07 ? 1 : k < .14 ? 2 : 0, .7 + .3 * c)
      }
      return phase < 1 ? 60 : 0
    },
    blank(s) { dots(s, s.W * .3, s.H * .72, s.W * .7, s.H * .72, 0, .5) },
    unknown: 'Nothing is open yet.',
    /** Print again once the product's own letters have arrived. */
    load(stage, again) { const { font } = stage.css, doc = stage.paper.g.canvas.ownerDocument; doc.fonts?.load(`${font.fontStyle} ${font.fontWeight} 40px ${font.fontFamily}`, '0123456789Aa').then(again, () => {}) },
  },
}

/** Every pixel inside the letters, as large as they fit. The letters come from the canvas's own font. */
function printed(text, W, H, { fontStyle, fontWeight, fontFamily }) {
  const plate = Object.assign(document.createElement('canvas'), { width: Math.ceil(W), height: Math.ceil(H) }), g = plate.getContext('2d', { willReadFrequently: true }), points = []
  const font = size => { g.font = `${fontStyle} ${fontWeight} ${size}px ${fontFamily}`; const m = g.measureText(text); return { left: m.actualBoundingBoxLeft, wide: m.actualBoundingBoxLeft + m.actualBoundingBoxRight, up: m.actualBoundingBoxAscent, tall: m.actualBoundingBoxAscent + m.actualBoundingBoxDescent } }
  const trial = font(100), size = 100 * min(W * .9 / trial.wide, H * .84 / trial.tall), box = font(size)
  g.fillText(text, (W - box.wide) / 2 + box.left, (H - box.tall) / 2 + box.up)
  const { data, width } = g.getImageData(0, 0, plate.width, plate.height)
  for (let i = 3; i < data.length; i += 4) if (data[i] > 127) { const p = (i - 3) / 4; points.push(p % width + .5, floor(p / width) + .5) }
  return { points: points.length ? points : [W / 2, H / 2], area: points.length / 2 }
}

/** Piles of single grains, as wide as they are high, so a pile reads as grains and not as a bar. */
function stack(values, lo, hi, wide, room) {
  let best
  for (let cols = 8, most = clamp(floor(wide / 5), 8, 72); cols <= most; cols += 2) {
    const count = Array(cols).fill(0); for (const v of values) count[min(cols - 1, floor(clamp((v - lo) / (hi - lo)) * cols))]++
    const tall = max(...count), each = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 5000].find(k => tall / k * 4 <= room) ?? 10000
    const step = min(wide / cols, room / Math.ceil(tall / each)), area = step * step * (1 / each)
    if (!best || area >= best.area) best = { cols, each, step, area }
  }
  const piles = Array.from({ length: best.cols }, () => []); for (const v of values) piles[min(best.cols - 1, floor(clamp((v - lo) / (hi - lo)) * best.cols))].push(v)
  return { piles, each: best.each, step: best.step }
}

/** Put one form on a canvas. The canvas takes the size its CSS gives it. */
export function mountParticles(canvas, form, data = {}, { output = null, say: speak, onPick } = {}) {
  if (!Object.hasOwn(FORMS, form)) throw new RangeError(`Unknown Manaburn particle form: ${form}`)
  const { read, words, draw, blank, unknown, pick, grains: many, load } = FORMS[form]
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
  const life = new AbortController(), { signal } = life
  if (onPick && pick) {
    canvas.classList.add('mb-particles-pick')
    const at = event => { if (facts && stage.W) onPick(pick(stage, facts, event.clientX - canvas.getBoundingClientRect().left)) }
    canvas.addEventListener('pointerdown', event => { if (event.button) return; canvas.setPointerCapture(event.pointerId); at(event) }, { signal })
    canvas.addEventListener('pointermove', event => { if (canvas.hasPointerCapture(event.pointerId)) at(event) }, { signal })
  }
  tell(); stage.open()
  load?.(stage, () => { s.keep.dirty = true; stage.refresh() })
  return {
    get words() { return sentence },
    get moving() { return stage.moving },
    /** How many frames this picture has drawn since it was mounted. */
    get frames() { return stage.frames },
    /** How many readings one grain of a Distribution stands for. */
    get each() { return s.keep.each ?? 1 },
    /** Change some of the data, or all of it. */
    set(next = {}) { data = { ...data, ...next }; tell(); stage.wake(); if (stage.still) stage.refresh() },
    refresh: stage.recolor,
    destroy() { life.abort(); stage.destroy(); canvas.classList.remove('mb-particles', 'mb-particles-pick') },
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
