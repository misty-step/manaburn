// Millefleurs · The hart. Draw in 1200 × 675 coordinates, t in [0,1) over
// eight seconds. At t = 0 the stag is in flight, suitable for a still.
const { PI, sin, cos } = Math
const black = '#102326', ground = '#113338', fir = '#206057', leaf = '#80a276'
const red = '#c14730', rose = '#eb7950', gold = '#dfad52', cream = '#f5e6c1'
let loom

function thread(c, path, ink, width = 1.75) {
  c.lineWidth = width
  c.strokeStyle = ink
  c.stroke(typeof path === 'string' ? new Path2D(path) : path)
}

function fill(c, path, ink, edge = null, width) {
  const p = typeof path === 'string' ? new Path2D(path) : path
  c.fillStyle = ink
  c.fill(p)
  if (edge) thread(c, p, edge, width)
}

function bead(c, x, y, rx, ry, ink, angle = 0) {
  const p = new Path2D()
  p.ellipse(x, y, rx, ry, angle, 0, PI * 2)
  fill(c, p, ink)
}

function flower(c, x, y, radius, ink) {
  for (let i = 0; i < 5; i++) {
    const angle = i * PI * .4
    bead(c, x + radius * .56 * sin(angle), y - radius * .56 * cos(angle),
      radius * .31, radius * .49, ink, angle)
  }
  bead(c, x, y, radius * .37, radius * .37, gold)
  bead(c, x, y, radius * .18, radius * .18, black)
}

function sprig(c, x, y, h, slope, ink) {
  c.save()
  c.translate(x, y)
  c.rotate(slope)
  const f = h / 70
  c.scale(f, f)
  thread(c, 'M0 0Q-9 -30 0 -60', gold, 1.3)
  for (let i = 0; i < 3; i++) {
    const y = -10 - i * 12
    for (const s of [-1, 1]) {
      c.save()
      c.translate(-4, y)
      c.scale(s * (1 - i * .19), 1)
      fill(c, 'M0 0Q1 -14 22 -17Q17 -3 0 0', s === 1 ? leaf : fir)
      thread(c, 'M0 0L13 -10', gold, 1)
      c.restore()
    }
  }
  flower(c, 0, -62, 10, ink)
  c.restore()
}

function orchard(c, x, reversed) {
  c.save()
  c.translate(x, 0)
  c.scale(reversed ? -1 : 1, 1)
  const bough = 'M-60 675Q56 534 -7 399C-64 277 74 246 30 94L15 -15 M-4 416Q1 363 72 307Q170 240 162 148 M16 330Q-117 258 -98 157 M26 209Q106 156 115 75'
  thread(c, bough, black, 30)
  thread(c, bough, '#976039', 24)
  thread(c, bough, gold, 4)
  c.setLineDash([4, 6])
  thread(c, bough, cream, 2)
  c.setLineDash([])
  for (const [px, py, scale] of [[-60, 39, .9], [103, 31, .81], [214, 117, 1], [-84, 187, .9], [54, 135, .78], [142, 230, .73], [4, 291, .9], [-90, 364, .75], [64, 386, .78]]) {
    c.save()
    c.translate(px, py)
    c.scale(scale, scale)
    for (let i = 0; i < 13; i++) {
      c.rotate(2 * PI / 13)
      fill(c, 'M0 -21Q-33 -50 0 -99Q33 -55 0 -21Z', i % 2 ? fir : '#376d57', black)
      thread(c, 'M0 -27L0 -86 M0 -56L-8 -69 M0 -45L9 -61', leaf, 2.4)
    }
    fill(c, 'M-10 -28L-17 -46L-2 -39L11 -51L14 -31C50 -23 48 31 0 40C-45 33 -50 -17 -10 -28Z', red, gold, 3.2)
    fill(c, 'M1 -27Q-27 9 0 33Q28 12 1 -27Z', '#7a2923', rose, 3.1)
    for (let j = -1; j < 2; j++) for (let k = 0; k < 4 - Math.abs(j); k++) {
      bead(c, j * 7, -12 + k * 10 + Math.abs(j) * 5, 2.5, 3.3, gold)
    }
    c.restore()
  }
  c.restore()
}

function cloth(w, h) {
  const canvas = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(w, h) : document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const c = canvas.getContext('2d')
  c.lineJoin = c.lineCap = 'round'
  return c
}

function weaveCloth() {
  let seed = 9201
  const roll = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const garden = cloth(1200, 675)
  garden.fillStyle = ground
  garden.fillRect(0, 0, 1200, 675)
  for (let i = 0; i < 840; i++) {
    const x = roll() * 1200, y = roll() * 675
    const inside = ((x - 599) / 340) ** 2 + ((y - 317) / 265) ** 2 < 1
    if (!inside && i % 4 === 0) sprig(garden, x, y, 22 + 30 * roll(), roll() - .5, i % 8 ? red : gold)
    else bead(garden, x, y, 1.7, 3, inside ? '#24534a' : leaf, x)
  }
  for (const [x, y, s] of [[309,145,9],[430,63,14],[509,191,8],[309,353,12],[220,471,10],[922,393,11],[600,133,11],[836,74,13],[913,258,7],[542,489,9],[414,479,8],[779,495,8]]) {
    garden.save()
    garden.translate(x, y)
    garden.scale(s / 10, s / 10)
    fill(garden, 'M0 -16L3 -5L10 -11L5 -2L14 0L5 2L10 11L3 5L0 16L-3 5L-10 11L-5 2L-14 0L-5 -2L-10 -11L-3 -5Z', gold)
    garden.restore()
  }
  orchard(garden, 87, false)
  orchard(garden, 1115, true)
  // One repeat of a foreground runner. Its edge motif crosses the seam.
  const runner = cloth(600, 238)
  fill(runner, 'M0 135Q150 72 300 135T600 135V238H0Z', black)
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 18; i++) {
      const x = i * 33 + 13 * roll(), y = row * 40 + 127 + 20 * roll()
      const size = 51 + roll() * 44
      const slope = roll() * 1.3 - .65
      const ink = [red, gold, cream, rose][(i + row * 3) % 4]
      for (const shift of [-600, 0, 600]) sprig(runner, x + shift, y, size, slope, ink)
    }
  }
  // Stagger warp and weft so each course catches the light on a different side.
  const weave = cloth(192, 192)
  for (let y = -1; y < 193; y += 3) {
    for (let x = (y % 2) * 2 - 4; x < 196; x += 4) {
      const r = roll()
      weave.fillStyle = 'rgba(7,12,22,' + (.13 + r * .19) + ')'
      weave.fillRect(x, y, 4, 1)
      weave.fillRect(x, y, .9, 3)
      weave.fillStyle = 'rgba(255,242,178,' + (.06 + r * .16) + ')'
      weave.fillRect(x + 1.2, y + 1.1, 2.2, 1)
    }
  }
  return { garden, runner, weave }
}

// Joint angles are measured from the downward vertical. Each bone takes
// its own phase of a stride, with a delayed flick at the fetlock.
function leg(c, rear, far, a) {
  c.save()
  const phase = a + (far ? .53 : -.18)
  const ink = far ? '#bd954e' : cream
  const angle = rear ? [.71 * cos(phase) - .19, .78 + .46 * cos(phase + .31), .43 + 1.04 * cos(phase - .45)] :
    [.08 - .82 * cos(phase), -.83 - .68 * cos(phase + .23), -.19 - 1.29 * cos(phase - .4)]
  c.translate(rear ? -108 : 107, rear ? -8 : 1)
  c.rotate(angle[0])
  fill(c, rear ? 'M-50 -22Q-50 39 -15 91Q0 108 16 88Q27 57 45 16L33 -30Z' :
    'M-31 -12Q-49 35 -11 68Q0 79 13 67L29 -8Z', ink, black, 3)
  c.translate(0, rear ? 86 : 61)
  c.rotate(angle[1] - angle[0])
  fill(c, 'M-14 -7Q-14 32 -9 76Q1 88 10 76Q8 43 14 -2Q5 -16 -14 -7Z', ink, black, 2.5)
  bead(c, 0, 0, 12, 11, ink)
  c.translate(0, 74)
  c.rotate(angle[2] - angle[1])
  fill(c, 'M-8 -6Q-4 25 -9 58L-4 69L10 67L6 43L8 -5Z', ink, black)
  bead(c, 0, 0, 7.5, 6.5, ink)
  fill(c, 'M-9 57L9 56L16 73L-6 69Z', gold, black, 2.5)
  thread(c, 'M-6 51L7 49 M-5 46L7 44', red, 3)
  c.restore()
}

function hart(c, a) {
  c.save()
  c.translate(573 + 22 * sin(a), 360 - 38 * cos(a))
  c.rotate(-.074 * sin(a))
  c.lineCap = c.lineJoin = 'round'
  leg(c, true, true, a)
  leg(c, false, true, a)
  c.save()
  c.translate(-154, -25)
  c.rotate(.1 * sin(a * 2))
  fill(c, 'M15 -8Q-25 -52 -78 -32Q-58 -29 -46 -9L-56 -10Q-36 15 0 8Z', cream, black, 3)
  thread(c, 'M-54 -28Q-18 -22 0 0', gold, 4)
  c.restore()
  fill(c, 'M-163 7C-179 -71 -99 -64 -45 -57Q24 -45 77 -74C123 -95 110 -138 151 -167L185 -133C160 -91 184 -1 134 31Q83 71 -8 31Q-55 10 -89 38Q-148 74 -163 7Z', cream, black, 4)
  leg(c, true, false, a)
  leg(c, false, false, a)
  // Cover the roots of the near legs, then embroider the shoulder and haunch.
  fill(c, 'M-155 7C-169 -60 -106 -60 -44 -51Q35 -37 90 -72L132 -59L146 6Q104 43 32 37Q-34 10 -77 25Q-133 55 -155 7Z', cream)
  thread(c, 'M-124 61Q-156 0 -129 -19 M-102 -5Q-67 10 -65 35 M81 -45Q67 -7 100 29 M129 -48Q149 -26 128 7', '#a4703e', 3)
  for (let i = 0; i < 13; i++) for (let j = 0; j < 2; j++) {
    const x = i * 14 - 115 + j * 6
    bead(c, x, -38 + 7 * sin(.02 * x + 2) + j * 15, 3.4, 5.7, gold, .4)
  }
  flower(c, 2, 1, 16, red)
  thread(c, 'M-41 -6Q-25 -4 -23 8Q-36 6 -41 -6 M26 4Q37 0 47 -10Q44 4 26 4', gold, 3)
  c.translate(157, -146)
  c.rotate(.069 * sin(a + 1))
  const antler = 'M12 -12Q-57 -27 -98 -46Q-143 -65 -145 -125 M-97 -46Q-120 -78 -102 -115 M-59 -33Q-81 -64 -55 -104 M-29 -25Q-44 -65 -10 -85 M-126 -66Q-160 -72 -181 -107'
  thread(c, antler, black, 10)
  thread(c, antler, gold, 6)
  for (const [x, y] of [[-145,-125],[-102,-115],[-55,-104],[-10,-85],[-181,-107]]) {
    bead(c, x, y, 4, 8, cream, .1)
  }
  fill(c, 'M-10 1Q-43 5 -67 -19Q-24 -27 -7 -12L15 -14Q24 -48 53 -52Q50 -30 32 -15Z', cream, black, 3)
  fill(c, 'M-4 -20Q23 -29 44 -12L95 5Q98 22 81 25L41 23Q24 31 -6 15Z', cream, black, 3)
  fill(c, 'M-23 -2L3 -6L18 23L-23 7Z', cream)
  fill(c, 'M-36 15Q-7 29 19 32L18 43Q-15 39 -40 25Z', red, gold, 2)
  bead(c, 8, 46, 7, 8, gold)
  thread(c, 'M5 49L11 49', black, 2)
  bead(c, 88, 9, 10, 7, black)
  bead(c, 27, -4, 7, 5, black, -.21)
  bead(c, 29, -5, 1.6, 1.6, cream)
  thread(c, 'M84 17L63 17 M-47 -15L-22 -10 M25 -13L38 -9', '#81442a', 2.3)
  c.restore()
}

export function draw(ctx, t) {
  const { garden, runner, weave } = loom ??= weaveCloth()
  ctx.drawImage(garden.canvas, 0, 0)
  hart(ctx, 6 * PI * t)
  for (let x = -600 * t; x < 1200; x += 600) ctx.drawImage(runner.canvas, x, 437)
  ctx.fillStyle = ctx.createPattern(weave.canvas, 'repeat')
  ctx.fillRect(0, 0, 1200, 675)
}
