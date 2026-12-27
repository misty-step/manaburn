// Switchyard. Two inks and paper. Draw at 1344 × 756, phase 0…1 over eight seconds.
export function createSwitchyard() {
  const W = 1344,
    H = 756,
    pi = Math.PI,
    { sin, cos, atan2, hypot } = Math
  const stock = '#f3e7cc',
    black = '#191a19',
    red = '#e54121'
  let seed = 816
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  function surface() {
    const c = document.createElement('canvas')
    c.width = W
    c.height = H
    return c.getContext('2d')
  }
  const base = surface(),
    grain = surface()
  const dust = grain.createImageData(W, H)
  for (let i = 0; i < dust.data.length; i += 4) {
    const paper = rand() > 0.4
    dust.data[i] = paper ? 255 : 50
    dust.data[i + 1] = paper ? 245 : 28
    dust.data[i + 2] = paper ? 216 : 15
    dust.data[i + 3] = rand() ** 3 * 70 + (rand() < 0.023 ? 147 : 0)
  }
  grain.putImageData(dust, 0, 0)
  for (let i = 0; i < 3500; i++) {
    const x = rand() * W,
      y = rand() * H,
      angle = rand() * pi
    grain.beginPath()
    grain.strokeStyle = rand() < 0.58 ? '#fff3cf55' : '#4c383034'
    grain.moveTo(x, y)
    grain.lineTo(x + cos(angle) * rand() * 9, y + sin(angle) * rand() * 6)
    grain.stroke()
  }
  base.fillStyle = stock
  base.fillRect(0, 0, W, H)
  const circle = (c, x, y, r) => {
    c.moveTo(x + r, y)
    c.arc(x, y, r, 0, 2 * pi)
  }
  function margin(ctx) {
    ctx.beginPath()
    ctx.rect(36, 36, W - 72, H - 72)
    ctx.clip()
  }
  base.save()
  margin(base)
  base.fillStyle = black
  base.fillRect(0, 0, W, H)
  base.fillStyle = stock
  for (let j = 0; j < 160; j++) {
    const y = j * 5
    base.beginPath()
    for (let x = (j % 2) * 2.5; x < W; x += 5) {
      const a = 0.5 + 0.26 * sin(0.011 * x + 0.013 * y) + 0.15 * cos(0.027 * y + 0.003 * x) + 0.09 * sin(0.043 * x)
      circle(base, x, y, 0.17 + 2.07 * a * a + rand() * 0.46)
    }
    base.fill()
  }

  function route(points, scale = 1) {
    const p = new Path2D()
    p.moveTo(...points[0])
    for (const c of points.slice(1)) p.bezierCurveTo(...c)
    function stripe(w, color, dash = []) {
      base.strokeStyle = color
      base.lineWidth = w * scale
      base.setLineDash(dash)
      base.stroke(p)
    }
    stripe(67, black)
    stripe(60, stock)
    stripe(53, black, [2.2, 2.15])
    stripe(49, stock)
    stripe(34, black, [4.6 * scale, 5.3 * scale])
    stripe(24, black)
    stripe(20, stock)
    stripe(14, black, [4.6 * scale, 5.3 * scale])
    base.setLineDash([])
  }
  route(
    [
      [-100, -180],
      [400, -100, 375, 528, 1490, 283],
    ],
    0.85,
  )
  for (let i = 1; i >= 0; i--) {
    const r = i * 70
    route([
      [-75, 181 + r],
      [452, 214 + r, 859, 143 + r, 1460, 665 + r],
    ])
  }
  for (let i = 0; i < 2; i++) {
    const r = 70 * i
    route(
      [
        [-100, -35 + r],
        [397, 190 + r, 660, 260 + r, 1140, -100 + r],
      ],
      0.96,
    )
    if (i === 1)
      route(
        [
          [132, -100],
          [565, 380, 63, 417, -65, 697],
        ],
        0.91,
      )
  }
  for (let i = 1; i >= 0; i--) {
    const r = 67 * i
    route(
      [
        [209, 910 + r],
        [431, 549 + r, 919, 413 + r, 1478, 609 + r],
      ],
      0.92,
    )
  }
  // Sample the same cubic by distance for the sleepers and the wheelsets.
  const path = [
    [-650, 985],
    [3, 651, 397, 628, 664, 404],
    [1000, 122, 1278, 208, 1920, -280],
  ]
  const table = []
  let total = 0
  for (let i = 1; i < path.length; i++) {
    const [x0, y0] = path[i - 1].slice(-2)
    const [x1, y1, x2, y2, x3, y3] = path[i]
    for (let j = i === 1 ? 0 : 1; j <= 2048; j++) {
      const t = j / 2048,
        u = 1 - t
      const f = (a, b, c, d) => u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d
      const x = f(x0, x1, x2, x3),
        y = f(y0, y1, y2, y3),
        prev = table[table.length - 1]
      if (prev) total += hypot(x - prev.x, y - prev.y)
      table.push({ x, y, s: total })
    }
  }
  function point(s) {
    let lo = 0,
      hi = table.length - 1
    while (hi - lo > 1) {
      const k = (lo + hi) >> 1
      if (table[k].s < s) lo = k
      else hi = k
    }
    const a = table[lo],
      b = table[hi],
      k = (s - a.s) / (b.s - a.s)
    return { x: a.x + k * (b.x - a.x), y: a.y + k * (b.y - a.y) }
  }
  const middle = table[2048].s

  route(
    [
      [-250, 642],
      [490, 474, 536, 391, 899, -128],
    ],
    0.98,
  )
  route(
    [
      [18, 790],
      [452, 557, 976, 442, 1550, 66],
    ],
    0.89,
  )
  route(path, 1.18)
  base.restore()
  function carriage(c, s, lead) {
    const a = point(s - 52),
      b = point(s + 52)
    c.save()
    c.translate((a.x + b.x) / 2, (a.y + b.y) / 2)
    c.rotate(atan2(b.y - a.y, b.x - a.x))
    c.fillStyle = '#1b1917d9'
    c.fillRect(-70, -5, 139, 12)
    function body(x, y, w, h, r, fill) {
      c.beginPath()
      c.roundRect(x, y, w, h, r)
      c.fillStyle = fill
      c.fill()
    }
    const nose = lead ? [5, 19, 19, 5] : 5
    body(-62, -21, 133, 54, nose, '#131416c9')
    body(-64, -25, 128, 50, nose, black)
    body(-62, -23, 124, 46, nose, red)
    c.fillStyle = '#8f2015'
    c.fillRect(-59, 15, lead ? 102 : 118, 6)
    c.fillStyle = '#ff9562'
    c.fillRect(-57, -22, lead ? 105 : 114, 1.8)
    c.fillStyle = black
    for (let i = -52; i < (lead ? 24 : 52); i += 13) {
      c.fillRect(i, -19, 8, 2.5)
      c.fillRect(i, 17, 8, 2.5)
    }
    body(-26, -10, 38, 20, 2, black)
    body(-24, -9, 34, 16, 1, '#f0582e')
    if (lead) {
      c.beginPath()
      c.moveTo(34, -18)
      c.lineTo(44, -17)
      c.quadraticCurveTo(53, 0, 44, 17)
      c.lineTo(34, 18)
      c.closePath()
      c.fillStyle = black
      c.fill()
      c.fillStyle = stock
      c.fillRect(56, -8, 3, 5)
      c.fillRect(56, 3, 3, 5)
      c.fillStyle = black
      for (let i = -23; i < 9; i += 4) c.fillRect(i, -7, 2, 13)
    }
    c.restore()
  }

  function passage(ctx, t) {
    const head = middle + 295 + 1860 * (t - 0.5)
    ctx.save()
    margin(ctx)
    for (let i = 4; i >= 0; i--) carriage(ctx, head - i * 133, i === 0)
    ctx.restore()
  }
  function draw(ctx, t) {
    ctx.drawImage(base.canvas, 0, 0)
    if (t < 0.15) passage(ctx, t + 1)
    passage(ctx, t)
    if (t > 0.8) passage(ctx, t - 1)
    ctx.drawImage(grain.canvas, 0, 0)
  }
  return draw
}
