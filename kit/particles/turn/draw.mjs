import { createGrains, clamp, fract, TAU, mountStage, ease } from '/src/stage.mjs'
import { springFromRatio, snapSpring, stepSpring } from '/src/springs.mjs'
import { seconds, stamp, end, steps } from './turn.mjs'

const { sin, cos, min, max, exp, abs, PI, pow } = Math
const grains = createGrains(12200, 79)
const live = (row) => ['retry', 'running'].includes(row.status)
const mark = (row) => ({ error: '×', success: '✓', retry: '↻' })[row.status] || ''
const portion = (row) => row.elapsed / (row.stop - row.start)
const families = [
  ['Ember', 'Each active call feeds a fire. Finished calls leave a coal.'],
  ['Current', 'Follow each stream to its tool. A broken stream marks the failed call.'],
  ['Orbit', 'Read clockwise from noon. Parallel rings run from tag to assets to page, outside in.'],
  ['Ledger', 'Each bead records half a second of work. Aligned starts mean parallel calls.'],
  ['Pulse', 'Height counts simultaneous calls. The red break marks the error.'],
  ['Script', 'The stroke follows time. It lifts at the error and resumes on retry.'],
]
export const directions = families.map(([name, key], id) => ({ name, key, id }))

// Parallel tools occupy the same lanes through the error and recovery.
// The new attempt takes over the failed page lane while the log retains both.
function lanes(f) {
  if (f.t >= 120 && f.t < 316) return [f.rows[2], f.rows[3], f.rows[f.t < 235 ? 4 : 5]]
  return [f.active[0] || f.rows.at(-1)]
}

// A torus of rising sparks. A thin advancing inner rim records elapsed time.
function ember({ w, h, n, time, dot, ink, hot, cool, label, small, rows, scale }) {
  const size = min(h * 0.325, (w * 0.315) / rows.length)
  rows.forEach((row, j) => {
    const moving = live(row),
      broken = row.status === 'error'
    const cx = w * ((j + 0.5) / rows.length),
      cy = h * (rows.length === 1 ? 0.51 : 0.45)
    const a = moving ? time + 1.1 * j : row.stop / 10
    const R = size * (moving ? 1 : 0.62) * (1 + 0.043 * sin(a * 2))
    const color = broken || moving ? hot : cool
    for (let i = j; i < n; i += rows.length) {
      const [u, v, b, c, e, k] = grains[i]
      const phase = TAU * (u + 0.064 * a + 0.022 * sin(a + e * 5))
      const curl = 3 * phase - a * 1.35 + v * 2.6
      const wave = sin(curl) * 0.145 + 0.055 * cos(phase * 5 + a)
      const spray = pow(b, 8) * (0.34 + 0.13 * sin(a + phase))
      const radius = R * (0.92 + wave + 0.22 * (v - 0.5) + 0.12 * (c - 0.5) + spray)
      const x = cx + cos(phase) * radius * 1.06
      const y = cy + sin(phase) * radius * 0.93 - R * spray * 0.45
      const dark = e < 0.14 || (e < 0.38 && cos(curl) < -0.5)
      dot(x, y, (0.56 + k * k * 0.85) * scale, dark ? ink : color, (0.36 + 0.63 * c) * (1 - spray))
    }
    if (small) return
    for (let i = 0; i <= 72 * portion(row); i++) {
      const p = (i * TAU) / 72
      dot(cx + R * 0.49 * sin(p), cy - R * 0.49 * cos(p), 1.24, color, 0.92)
    }
    if (rows.length > 1)
      label(cx, h * 0.91, w < 290 ? mark(row) + row.short : mark(row) + ' ' + row.short + ' ' + seconds(row.elapsed))
  })
}

// One braided source. Each fork has its own destination and velocity.
function current({ w, h, n, time, dot, ink, hot, cool, label, small, rows, scale }) {
  const right = small ? 0.9 : rows.length > 1 ? 1 - (w < 300 ? 48 : w > 460 ? 124 : 94) / w : 0.92
  for (let i = 0; i < n; i++) {
    const [u, v, b, c, e, k] = grains[i],
      j = i % rows.length,
      row = rows[j]
    const a = live(row) ? time : row.stop / 10
    const x = fract(u + a * (0.095 + 0.045 * b))
    if (row.status === 'error' && x > 0.67 && x < 0.88) continue
    const split = ease(0.22, 0.92, x)
    const swell = sin(PI * x)
    const wave = sin(x * 8 - a * 0.85 + v * 3.6) + 0.4 * cos(x * 11 + a + v * 2)
    const y =
      0.5 +
      (j - (rows.length - 1) / 2) * 0.32 * split +
      swell * ((rows.length > 1 ? 0.103 : 0.17) * wave + (c - 0.5) * (0.036 + 0.48 * pow(e, 6)))
    const color = live(row) ? [cool, ink, hot][rows.length > 1 ? j : i % 3] : row.status === 'error' ? hot : ink
    dot((0.07 + x * (right - 0.07)) * w, y * h, (0.46 + k * 0.86) * scale, color, live(row) ? 0.35 + 0.6 * b : 0.29)
  }
  if (!small)
    rows.forEach((row, j) => {
      const y = (0.5 + (j - (rows.length - 1) / 2) * 0.32) * h
      dot(right * w, y, 4, live(row) ? hot : ink)
      if (rows.length > 1)
        label(right * w + 6, y, mark(row) + row.short + (w < 300 ? '' : ' ' + seconds(row.elapsed)), 'left')
      else if (w > 240) label(0.5 * w, 0.94 * h, row.name + '   ' + seconds(row.elapsed))
    })
}

// Equal time per revolution for simultaneous tracks, with a comet at the head.
function orbit({ w, h, time, dot, ink, hot, cool, label, small, rows, f, scale }) {
  const legend = rows.length > 1 && w > 290
  const R = min(w, h) * (legend ? 0.38 : 0.43),
    cx = w / 2,
    cy = h * (legend ? 0.43 : 0.5)
  const tracks = rows.length > 1 || small ? rows : [rows[0], null]
  for (let j = 0; j < tracks.length; j++) {
    const row = tracks[j],
      radius = R * (1 - j * 0.19)
    const progress = !row ? f.t / end : rows.length > 1 ? row.elapsed / 196 : portion(row)
    const color = !row ? ink : row.status === 'error' ? hot : [hot, cool, ink][j]
    const count = Math.ceil((radius * TAU) / 4)
    function point(angle, offset, r, alpha) {
      dot(cx + sin(angle) * (radius + offset), cy - cos(angle) * (radius + offset), r, color, alpha)
    }
    for (let i = 0; i < count; i++) point((TAU * i) / count, 0, 1.18 * scale, i / count <= progress ? 0.98 : 0.2)
    for (let i = 0; i < (small ? 24 : 840); i++) {
      const [u, v, b, c] = grains[i]
      const trail = fract(u + (row && live(row) ? time * 0.42 : 0)) ** 2
      point(
        TAU * progress - trail * 1.85,
        (v - 0.5) * R * (0.035 + 0.24 * trail),
        scale * (0.48 + b * 0.76),
        (0.36 + c * 0.56) * (1 - trail),
      )
    }
    point(progress * TAU, 0, small ? 2 : 4.5, 1)
    if (legend) {
      const x = (w * (j + 0.5)) / 3,
        y = h * 0.93
      dot(x - (w > 460 ? 56 : 43), y, 3.5, color)
      label(x + 4, y, mark(row) + ' ' + row.short + ' ' + seconds(row.elapsed))
    }
  }
  if (!small) label(cx, cy, seconds(f.t), 'center', min(R * 0.26, 32))
}

// A time ledger. Every row starts on the same absolute scale.
function ledger({ w, h, time, dot, ink, hot, cool, label, small, f }) {
  if (small) {
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        dot(4 + 5 * j, 4 + 5 * i, 1.66, i === Math.floor(time * 2) % 4 ? hot : ink, 0.85)
      }
    return
  }
  const start = w > 450 ? 92 : w > 260 ? 62 : 42,
    length = w - start - 14,
    pitch = (length * 5) / end
  const dy = h / 9
  f.rows.forEach((row, i) => {
    const y = dy * (i + 1),
      running = live(row)
    label(6, y, row.short, 'left', min(13, dy * 0.77), row.status === 'waiting' ? 0.55 : 1)
    const x = start + (row.start / end) * length
    for (let j = 0; j < (row.stop - row.start) / 5; j++) {
      const amount = clamp((row.elapsed - j * 5) / 5)
      const lift = running ? 1 - cos(3 * time - j * 0.85) : 0
      dot(
        x + (j + 0.5) * pitch,
        y - lift * dy * 0.08,
        max(0.94, min(pitch * 0.39, dy * 0.22, 4.6)),
        running || row.status === 'error' ? hot : cool,
        0.14 + 0.86 * amount,
      )
    }
    if (row.status !== 'waiting') dot(x + (row.elapsed / end) * length, y, 2, ink)
  })
}

// Record concurrency through the playhead. Every sample is reconstructed
// from the fixture, so skipping ahead leaves exactly the same history.
function pulse({ w, h, time, dot, ink, hot, cool, label, small, f, scale }) {
  const bars = small ? 7 : Math.floor(w / 5)
  for (let i = 0; i < bars; i++) {
    const t = (i * end) / bars,
      x = (w * (i + 0.5)) / bars
    const count = steps.filter((r) => r.start <= t && t < r.stop).length
    const close = exp(-abs(t - f.t) / 32)
    const amp = small
      ? 0.16 + 0.23 * sin(i * 2 + time) ** 2
      : (0.075 + 0.097 * (count - 1)) * (0.83 + 0.25 * sin(i * 3.6) ** 2) +
        0.075 * close * sin(time * 3 + i * 0.4) ** 2
    const color = t >= 220 && t < 235 && f.t >= 220 ? hot : t <= f.t ? cool : ink
    for (let k = 0; k <= (amp * h) / 3.6; k++)
      for (const sign of [-1, 1]) {
        dot(x, h * 0.5 + k * 3.6 * sign, 1.32 * scale, color, t <= f.t || small ? 0.96 : 0.18)
      }
  }
  if (!small) {
    const x = clamp((f.t / end) * w, 3, w - 3)
    for (let i = 0; i < 31; i++) dot(x, h * (0.1 + (0.76 * i) / 30), 1.35, hot)
    label(clamp(x, 49, w - 49), h * 0.95, stamp(f.t))
  }
}

// A pen made of loose filaments. Time bends around the two loops.
// The failed request lifts the nib until the second attempt begins.
function script({ w, h, n, time, dot, ink, hot, label, small, f, scale }) {
  for (let i = 0; i < n; i++) {
    const [u, v, b, c, e, k] = grains[i]
    const t = fract(u + 0.022 * time * (0.6 + v)),
      p = t * PI * 4
    if (!small && t * end >= 220 && t * end < 235 && f.t >= 220) continue
    const curl = 0.26 * sin(time * 0.78 + v * 0.75)
    const weight = 0.01 + 0.09 * sin(p + 0.5) ** 2
    const spray = (b - 0.5) * (weight + 0.25 * pow(e, 9))
    const x = 0.092 + 0.842 * t + 0.147 * sin(p + curl) - 0.053 * cos(p + curl) + spray * 0.43
    const y = 0.45 + 0.25 * cos(p + curl) + 0.092 * sin(p * 0.5 + 0.6 * time) + spray - 0.08 * t
    const distance = t - f.t / end
    const written = distance <= 0 || small
    dot(
      w * x,
      h * y,
      (0.46 + k * 0.64) * scale,
      abs(distance) < 0.04 || c < 0.08 ? hot : ink,
      written ? 0.37 + 0.57 * c : 0.1,
    )
  }
  if (!small) label(w * 0.5, h * 0.94, w < 230 ? stamp(f.t) : '+ ' + seconds(f.t) + '   ·   ' + stamp(f.t))
}

const forms = [ember, current, orbit, ledger, pulse, script]
export function mountDrawing(canvas, read, small = false) {
  const pull = springFromRatio(120, 0.76)
  let px = 0,
    py = 0
  const stage = mountStage(canvas, {
    paint({ dt, still }) {
      const {
        W: w,
        H: h,
        paper,
        inks: [hot, ink, cool],
      } = stage
      const { id, f, time } = read()
      if (still) snapSpring(pull, 0)
      const moving = !still && !stepSpring(pull, dt)
      if (!moving) snapSpring(pull, pull.t)
      const zone = min(w, h) * 0.34
      function dot(x, y, r, color, alpha = 1) {
        if (pull.x) {
          const dx = x - px,
            dy = y - py
          const push = pull.x * max(0, 1 - (dx * dx + dy * dy) / (zone * zone)) ** 2
          x += dx * push
          y += dy * push
        }
        paper.dot(x, y, r, color, alpha)
      }
      const labels = []
      const label = (...args) => labels.push(args)
      paper.start()
      forms[id]({
        w,
        h,
        hot,
        ink,
        cool,
        dot,
        label,
        small,
        f,
        rows: small ? [f.active[0] || f.rows.at(-1)] : lanes(f),
        time: still ? 0 : time,
        scale: small ? 0.88 : clamp(w / 480, 0.84, 1.2),
        n: small ? 110 : min(grains.length, Math.floor(w * h * 0.105)),
      })
      paper.show()
      if (labels.length) {
        const g = paper.g
        g.save()
        g.scale(stage.D, stage.D)
        g.fillStyle = stage.css.outlineColor
        g.textBaseline = 'middle'
        for (const [x, y, text, align = 'center', size = w > 460 ? 13 : 10, alpha = 1] of labels) {
          g.textAlign = align
          g.globalAlpha = alpha
          g.font = '500 ' + size + 'px "IBM Plex Mono", monospace'
          g.fillText(text, x, y)
        }
        g.restore()
        paper.spoil()
      }
      return moving ? 60 : 0
    },
  })
  if (!small) {
    canvas.addEventListener('pointermove', (e) => {
      if (stage.still) return
      px = e.offsetX
      py = e.offsetY
      pull.t = 1.45
      stage.wake()
    })
    canvas.addEventListener('pointerleave', () => {
      pull.t = 0
      stage.wake()
    })
  }
  return stage.open()
}
