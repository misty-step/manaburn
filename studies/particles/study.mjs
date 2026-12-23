import { createGrains, placeGrain } from '../../src/glyphs.mjs'
import { makeBoard, notes } from './board.mjs'

const $ = (selector) => document.querySelector(selector)
const all = (selector) => [...document.querySelectorAll(selector)]
const { sin, cos, PI, abs, sqrt, min, max } = Math
const tau = PI * 2
const mix = (x, y, t) => x + (y - x) * t
const unit = (x) => max(0, min(1, x))
const smooth = (x) => unit(x) ** 2 * (3 - 2 * unit(x))
const small = matchMedia('(max-width: 735px)')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const dark = matchMedia('(prefers-color-scheme: dark)')
let paused = false
const still = () => paused || reduced.matches
const scenes = []
const seeds = createGrains(6600, 42)

// Ink stamps reuse antialiased edges at the backing resolution. No per-grain paths.
function stamp(color) {
  const tile = document.createElement('canvas')
  tile.width = tile.height = 10
  const g = tile.getContext('2d')
  g.fillStyle = color
  g.arc(5, 5, 4.7, 0, tau)
  g.fill()
  return tile
}

function setup(id, init) {
  const root = $('#' + id)
  const canvas = root.querySelector('canvas'),
    g = canvas.getContext('2d', { willReadFrequently: true })
  const s = {
    g,
    root,
    canvas,
    t: 0,
    seen: false,
    dirty: true,
    remaining: 0,
    slow: navigator.hardwareConcurrency <= 4,
    output: root.querySelector('output'),
    button: root.querySelector('.action'),
    dot(x, y, r, ink, alpha = 1) {
      if (alpha <= 0 || r <= 0) return
      g.globalAlpha = min(1, alpha)
      g.drawImage(s.dots[ink], x - r, y - r, 2 * r, 2 * r)
    },
    wake(ms = 0) {
      s.remaining = still() ? 0 : ms
      s.dirty = true
      request()
    },
    resize() {
      const w = canvas.clientWidth,
        h = canvas.clientHeight
      if (!w || !h) return
      const d = min(2, max(1.5, devicePixelRatio))
      canvas.width = Math.round(w * d)
      canvas.height = Math.round(h * d)
      g.setTransform(d, 0, 0, d, 0, 0)
      s.w = w
      s.h = h
      s.cx = w / 2
      s.cy = h / 2
      s.scale = min(1, w / 480)
      s.density = s.slow ? 0.36 : small.matches ? 0.56 : 1
      s.dirty = true
      request()
    },
    recolor() {
      // Resolve light-dark() and inherited Manaburn roles through real color properties.
      const probe = document.createElement('span')
      probe.hidden = true
      root.append(probe)
      s.colors = ['a', 'b', 'c', 'fg', 'ground'].map((name) => {
        probe.className = 'probe-' + name
        return getComputedStyle(probe).color
      })
      probe.remove()
      s.dots = s.colors.map(stamp)
      s.dirty = true
      request()
    },
  }
  s.paint = init(s)
  scenes.push(s)
  s.recolor()
  s.resize()
  new ResizeObserver(s.resize).observe(canvas)
  new IntersectionObserver(([entry]) => {
    if (s.seen && !entry.isIntersecting && s.remaining) {
      s.remaining = 0
      s.dirty = true
    }
    s.seen = entry.isIntersecting
    s.last = 0
    if (s.seen) request()
  }).observe(canvas)
}

let frame = 0
function request() {
  if (!frame && !document.hidden) frame = requestAnimationFrame(draw)
}
function draw(now) {
  frame = 0
  if (document.hidden) return
  for (const s of scenes) {
    if (!s.seen || !s.w || $('#plates').hidden) continue
    const freeze = still()
    const active = () => !freeze && (s.loop || s.remaining > 0)
    if (!s.dirty && !active()) {
      s.last = 0
      continue
    }
    const interval = 1000 / 30
    if (s.dirty || !s.last || now - s.last >= interval - 1.2) {
      const start = performance.now()
      const elapsed = s.last ? min(80, now - s.last) : 0
      s.last = now
      s.dirty = false
      s.t += freeze ? 0 : elapsed / 1000
      s.remaining = freeze ? 0 : max(0, s.remaining - elapsed)
      s.g.clearRect(0, 0, s.w, s.h)
      s.paint(freeze, elapsed)
      if (!s.slow && performance.now() - start > 14 && (s.over = (s.over || 0) + 1) >= 3) {
        s.slow = true
        s.density = 0.36
      }
    }
    if (active()) request()
    else s.last = 0
  }
}
document.addEventListener('visibilitychange', () => {
  scenes.forEach((s) => (s.last = 0))
  request()
})

function flow(s) {
  const buttons = all('.routes button')
  const rates = [12, 48, 6],
    strengths = [1, 1, 1]
  // Keep the faint rails underneath traffic. They cost nothing on a normal frame.
  const rail = document.createElement('canvas')
  rail.setAttribute('aria-hidden', 'true')
  s.canvas.before(rail)
  const ink = rail.getContext('2d')
  let selected = -1,
    factor = 1,
    power = 1,
    previous
  s.loop = true
  function update() {
    buttons.forEach((b, i) => {
      b.setAttribute('aria-pressed', selected === i)
      b.querySelector('b').textContent = rates[i] * factor
    })
    s.output.textContent = (selected < 0 ? 66 : rates[selected]) * factor + ' arrivals / min'
    s.button.textContent = factor === 1 ? 'Double traffic' : 'Halve traffic'
    s.wake()
  }
  buttons.forEach(
    (b, i) =>
      (b.onclick = () => {
        selected = selected === i ? -1 : i
        update()
      }),
  )
  s.button.onclick = () => {
    factor = 3 - factor
    update()
  }
  return (freeze, dt) => {
    const { w, h, cy, dot, t, g, colors } = s
    const start = buttons[0].offsetWidth + buttons[0].parentElement.offsetLeft + 9
    const end = $('.target').offsetLeft - 12
    const length = end - start
    power = mix(power, factor, freeze ? 1 : 1 - Math.exp(-dt / 150))
    const key = [w, h, start, end, selected, factor, ...colors].join()
    if (key !== previous) {
      rail.width = s.canvas.width
      rail.height = s.canvas.height
      ink.setTransform(rail.width / w, 0, 0, rail.height / h, 0, 0)
    }
    for (const lane of [2, 0, 1]) {
      const target = selected < 0 || lane === selected ? 1 : 0.12
      const light = (strengths[lane] = mix(strengths[lane], target, freeze ? 1 : 1 - Math.exp(-dt / 100)))
      const rate = rates[lane] * power
      const spread = (5 + Math.log2(1 + rate) * 2.5) * s.scale
      const n = (48 + Math.log2(1 + rate) * 40 + rate * 5.3) * s.density * min(1.45, length / 280)
      const path = (u) =>
        cy + (((lane - 1) * h) / 3) * (1 - smooth(u)) + sin(PI * u) * sin(tau * u + lane * 2) * h * 0.07
      if (key !== previous) {
        ink.fillStyle = colors[lane]
        for (let band = 0; band < 3; band++) {
          ink.globalAlpha = target * (0.13 + band * 0.12)
          ink.beginPath()
          const count = length * (0.45 + rates[lane] * factor * 0.018)
          for (let i = 0; i < count; i++) {
            const [u, a, b, c, k] = seeds[i + band * 1300]
            const x = start + u * length
            const y =
              path(u) +
              sin(PI * u) * spread * ((a + b + c - 1.5) * (1.55 - band * 0.47) + 0.52 * cos(u * 9 + band))
            const r = 0.42 + k * 0.68
            ink.moveTo(x + r, y)
            ink.arc(x, y, r, 0, tau)
          }
          ink.fill()
        }
      }
      for (let i = 0; i < n; i++) {
        const [p, v, a, b, c, k] = seeds[i + lane * 2200]
        const u = (p + (freeze ? 0 : (t * (44 + v * 34)) / length)) % 1
        const ribbon = sin(PI * u)
        const y =
          path(u) + ribbon * spread * (sin(u * 8 + a * 3 + t * 0.9) * 0.78 + (b + c - 1) * (0.64 + 3 * k ** 5))
        dot(start + u * length, y, 0.84 + 1.39 * a ** 3, k < 0.1 ? 3 : lane, light * (0.44 + 0.55 * v))
      }
      dot(start, path(0), 7, lane, 0.23 * light)
      dot(start, path(0), 3.7, lane, light)
      if (freeze) {
        const x = start + length * 0.43,
          y = path(0.43)
        g.globalAlpha = light
        g.fillStyle = colors[4]
        g.beginPath()
        g.arc(x, y, 10, 0, tau)
        g.fill()
        g.strokeStyle = colors[lane]
        g.lineWidth = 2
        g.beginPath()
        g.moveTo(x - 3, y - 5)
        g.lineTo(x + 3, y)
        g.lineTo(x - 3, y + 5)
        g.stroke()
      }
    }
    previous = key
    dot(end, cy, 12, 3, 0.13)
    dot(end, cy, 6, 3)
  }
}

function quorum(s) {
  let open = 3
  const amount = [1, 1, 1],
    label = $('.count')
  s.wake(1250)
  s.button.onclick = () => {
    open = open === 0 ? 3 : open - 1
    s.output.textContent = open ? open + ' waiting' : '3 resolved'
    s.button.textContent = open ? 'Resolve one' : 'Reset queue'
    label.textContent = open || 'All clear'
    label.classList.toggle('done', !open)
    s.wake(920)
  }
  return (freeze, dt) => {
    const { dot, cx, cy, density } = s
    const r = cy * 0.7,
      n = Math.floor(3000 * density)
    for (let j = 0; j < 3; j++) {
      const target = Number(j < open)
      amount[j] = freeze || !s.remaining ? target : mix(amount[j], target, 1 - Math.exp(-dt / 200))
    }
    for (let i = 0; i < n; i++) {
      const [a, b, c, d, e, k] = seeds[i]
      const j = i % 3,
        left = amount[j]
      const phase = (tau * (j + 0.035 + 0.93 * a)) / 3 - PI / 2
      const fray = (1 - left) ** 1.6
      const u = phase + 0.32 * fray * (b - 0.5)
      const edge = sin(a * PI)
      const breathe = s.remaining ? 0.06 * sin(s.t * 5 - 3 * u) * min(1, s.remaining / 400) : 0
      const rad =
        r *
        (1 +
          edge * (breathe + 0.09 * sin(u * 6 + 5 * b) + (0.12 + 0.6 * c ** 4) * (d + e - 1)) +
          fray * (0.1 + k * 0.62))
      dot(
        cx + rad * cos(u),
        cy + rad * sin(u),
        0.66 + 1.4 * k * k,
        k < 0.16 ? 2 : i % 5 === 0 ? 1 : 0,
        left * (0.28 + 0.72 * b),
      )
    }
    if (open === 0 || amount[0] < 1) {
      for (let i = 0; i < 120; i++)
        dot(
          cx + r * 0.73 * cos((tau * i) / 120),
          cy + r * 0.73 * sin((tau * i) / 120),
          0.94,
          2,
          0.48 * (1 - amount[0]),
        )
    }
  }
}

function signal(s) {
  let found = false,
    amount = 0
  const out = []
  s.button.onclick = () => {
    found = !found
    s.output.textContent = found ? '“At first light” · 0:18' : '“At first light”'
    s.button.textContent = found ? 'Clear' : 'Find match'
    s.wake(1150)
  }
  return (freeze, dt) => {
    const { w, h, dot, density, cy } = s
    amount = freeze || !s.remaining ? +found : mix(amount, +found, 1 - Math.exp(-dt / 210))
    const x0 = w * 0.6
    for (let i = 0; i < 3200 * density; i++) {
      const data = seeds[i]
      placeGrain('signal', i, data, 2.1, 0.84, 1, out)
      const x = ((1 + out[0]) * w) / 2
      const u = (x - x0) / w
      const near = Math.exp(-150 * u * u)
      const z = amount * (1 - near)
      const drift = sin(data[1] * tau + s.t * 7) * sin(PI * amount)
      const y = cy + out[1] * h * 0.34 * (1 - 0.94 * z) + drift * 20
      dot(mix(x, x0, amount * near * 0.63) + drift * 8, y, 0.74 + out[2], out[3], 0.82 - 0.54 * z)
    }
    for (let i = 0; i < 37; i++) dot(x0, h * (0.12 + (i * 0.76) / 36), 1.2, 0, amount)
  }
}

// Each observation keeps its column and stack position. Only membership changes.
function distribution(s) {
  const slider = $('#distribution input')
  const rows = Array(30).fill(0)
  const observations = seeds.slice(0, 240).map(([a, b, c, d]) => {
    const col = min(29, Math.floor((a + b + c) * 6 + 10 * d ** 5))
    return { col, row: rows[col]++, ms: col * 20 + 10, selected: 0 }
  })
  let cutoff
  function update() {
    cutoff = Number(slider.value)
    const count = observations.filter((o) => o.ms >= cutoff).length
    s.output.textContent = count + ' of 240 requests'
    $('#threshold').textContent = '≥ ' + cutoff + ' ms'
    slider.setAttribute('aria-valuetext', cutoff + ' milliseconds or slower')
    s.wake(360)
  }
  slider.oninput = update
  update()
  return (freeze, dt) => {
    const { dot, w, h, g, colors } = s
    const dx = (w - 48) / 30,
      dy = min(dx, (h - 51) / max(...rows))
    const x = 24 + ((w - 48) * cutoff) / 600
    for (const o of observations) {
      const on = +(o.ms >= cutoff)
      o.selected = freeze || !s.remaining ? on : mix(o.selected, on, 1 - Math.exp(-dt / 68))
      dot(
        24 + (o.col + 0.5) * dx,
        h - 25 - o.row * dy - 16 * o.selected,
        dy * (0.38 + 0.09 * o.selected),
        on ? 1 : 0,
        0.63 + o.selected * 0.37,
      )
    }
    g.globalAlpha = 1
    g.fillStyle = colors[3]
    g.fillRect(x - 1, 12, 2, h - 24)
    dot(x, h - 12, 7, 3)
    dot(x, 12, 4, 3)
  }
}

function fracture(s) {
  let broken = true,
    gap = 1
  s.button.onclick = () => {
    broken = !broken
    s.output.textContent = broken ? 'Sync interrupted' : 'Connected'
    s.button.textContent = broken ? 'Reconnect' : 'Disconnect'
    s.wake(820)
  }
  return (freeze, dt) => {
    const { dot, w, cy, cx, density } = s
    gap = freeze || !s.remaining ? +broken : mix(gap, +broken, 1 - Math.exp(-dt / 145))
    const length = cx - 74
    for (let i = 0; i < 2650 * density; i++) {
      const [a, b, c, d, e, k] = seeds[i]
      const side = i % 2 ? 1 : -1
      const u = 1 - a
      const spread = gap * u ** 2
      const tear = spread * (0.1 + 0.36 * k + 0.18 * sin(12 * b))
      const bend = sin(a * PI * 2 + (tau * (i % 3)) / 3)
      const x = cx + side * length * (a + tear)
      const y =
        cy + (b + c + d - 1.5) * (8 + spread * cy * 0.9) + side * (bend * 10 * sin(a * PI) + spread * cy * 0.26)
      dot(x, y, 0.58 + 1.18 * e ** 3, gap > 0.35 && u > 0.7 ? 0 : i % 5 ? 1 : 2, 0.35 + 0.65 * b)
    }
  }
}

function imprint(s) {
  const pages = ['18 · Salt flats', '19 · The estuary', '20 · High water', '21 · The narrows']
  const positions = new Float32Array(2 * seeds.length)
  const cache = []
  let index = 0,
    init = true,
    lift = 0
  function targets() {
    if (cache[index]) return cache[index]
    const mask = document.createElement('canvas')
    mask.width = 360
    mask.height = 220
    const g = mask.getContext('2d')
    g.font = '600 262px "IBM Plex Sans"'
    g.textAlign = 'center'
    g.fillText(pages[index].slice(0, 2), 180, 202)
    const pixels = g.getImageData(0, 0, 360, 220).data,
      points = []
    for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 128) points.push((i - 3) / 4)
    return (cache[index] = points)
  }
  s.output.textContent = pages[0]
  all('.pager button').forEach(
    (b, i) =>
      (b.onclick = () => {
        if (lift) {
          for (let j = 0; j < 3700; j++) {
            positions[2 * j] += lift * (seeds[j][4] - 0.5) * 68
            positions[2 * j + 1] += lift * (seeds[j][2] - 0.5) * 104
          }
          lift = 0
        }
        index = (index + (i ? 1 : -1) + pages.length) % pages.length
        s.output.textContent = pages[index]
        s.wake(860)
      }),
  )
  return (freeze, dt) => {
    const { dot, cx, cy, w, h, density } = s
    const points = targets(),
      size = min(w / 385, h / 228)
    lift = sin((PI * s.remaining) / 860)
    for (let i = 0; i < 3700 * density; i++) {
      const [a, b, c, d, e] = seeds[i]
      const p = points[Math.floor(a * points.length)]
      const step = freeze || init || !s.remaining ? 1 : 1 - Math.exp(-dt / (75 + 115 * b))
      const x = (positions[2 * i] = mix(positions[2 * i], (p % 360) - 180, step))
      const y = (positions[2 * i + 1] = mix(positions[2 * i + 1], Math.floor(p / 360) - 110, step))
      dot(
        cx + size * (x + lift * (e - 0.5) * 68),
        cy + size * (y + lift * (c - 0.5) * 104),
        (size * (0.84 + 1.36 * d)) / sqrt(density),
        i % 9 ? 0 : i % 2 ? 2 : 1,
        0.6 + 0.4 * c,
      )
    }
    init = false
  }
}

function appearance() {
  const night = document.documentElement.dataset.mbTheme
    ? document.documentElement.dataset.mbTheme === 'dark'
    : dark.matches
  $('.brand img').src = night ? '../../src/mark-dark.svg' : '../../src/mark.svg'
  scenes.forEach((s) => s.recolor())
}
$('#theme').onclick = () => {
  const html = document.documentElement
  const current = html.dataset.mbTheme || (dark.matches ? 'dark' : 'light')
  html.dataset.mbTheme = current === 'dark' ? 'light' : 'dark'
  appearance()
}
dark.onchange = appearance
$('#ink').onclick = () => {
  $('#ink').setAttribute('aria-pressed', document.body.classList.toggle('house'))
  appearance()
}
function motion() {
  const b = $('#still')
  b.disabled = reduced.matches
  b.setAttribute('aria-pressed', still())
  b.querySelector('span').textContent = reduced.matches ? 'Motion off' : paused ? 'Play motion' : 'Pause motion'
  b.querySelector('path').setAttribute('d', still() ? 'M4 3L12 8L4 13Z' : 'M5 2v12M11 2v12')
  scenes.forEach((s) => {
    if (still()) s.remaining = 0
    s.dirty = true
    s.last = 0
  })
  request()
}
$('#still').onclick = () => {
  paused = !paused
  motion()
}
reduced.onchange = motion

const picks = new Set()
for (const h of all('article h2')) {
  const name = h.textContent,
    b = document.createElement('button')
  b.className = 'keep'
  b.setAttribute('aria-label', 'Shortlist ' + name)
  b.setAttribute('aria-pressed', 'false')
  b.append($('#bookmark').content.cloneNode(true))
  b.onclick = () => {
    if (picks.has(name)) picks.delete(name)
    else picks.add(name)
    b.setAttribute('aria-pressed', picks.has(name))
    b.querySelector('span').textContent = picks.has(name) ? 'Kept' : 'Keep'
    $('#picks').textContent = [...picks].join(' · ') || 'None yet'
  }
  h.append(b)
}
const views = all('[data-view]')
for (const b of views)
  b.onclick = () => {
    for (const v of views) {
      $('#' + v.dataset.view).hidden = v !== b
      v.setAttribute('aria-pressed', v === b)
    }
    $('#ink').hidden = b.dataset.view !== 'plates'
    if (b.dataset.view === 'board') makeBoard(seeds)
    if (b.dataset.view === 'plates') scenes.forEach((s) => s.resize())
  }
notes()
motion()
appearance()
document.fonts.load('600 262px "IBM Plex Sans"').finally(() => {
  for (const init of [flow, quorum, signal, distribution, fracture, imprint]) setup(init.name, init)
})
