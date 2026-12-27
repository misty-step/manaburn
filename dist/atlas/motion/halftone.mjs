// Murmuration • a two-ink print. Draw in 1200 × 675 coordinates.
// t is the fraction of one eight-second loop. A still frame works at t = 0.
const tau = Math.PI * 2
const { cos, sin } = Math
const black = '#191917'
const red = '#ef3e1e'
const paper = '#f4ead4'
const clamp = x => Math.max(0, Math.min(1, x))
const smooth = x => clamp(x) ** 2 * (3 - 2 * clamp(x))

function random(seed) {
  return () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296)
}

function dot(ctx, x, y, r) {
  ctx.moveTo(x + r, y)
  ctx.arc(x, y, r, 0, tau)
}

// Fixed paper tooth and squeegee skips. Reuse the same impression across frames.
let tooth
function grain() {
  if (tooth) return tooth
  tooth = document.createElement('canvas')
  tooth.width = 1200
  tooth.height = 675
  // Keep the cached grain on one raster path even on a reduced first frame.
  const g = tooth.getContext('2d', { willReadFrequently: true })
  const noise = g.createImageData(1200, 675)
  const rand = random(25)
  for (let i = 0; i < noise.data.length; i += 4) {
    const pigment = rand() < 0.64
    noise.data[i] = pigment ? 255 : 93
    noise.data[i+1] = pigment ? 247 : 67
    noise.data[i+2] = pigment ? 221 : 35
    noise.data[i+3] = rand() ** 3 * 39 + (rand() < 0.009 ? 97 : 0)
  }
  g.putImageData(noise, 0, 0)
  g.strokeStyle = '#fff9de54'
  g.beginPath()
  for (let i = 0; i < 1800; i++) {
    const x = rand() * 1200
    const y = rand() * 675
    const a = tau * rand()
    g.moveTo(x, y)
    g.lineTo(x + 3 * cos(a), y + 2 * sin(a))
  }
  g.stroke()
  return tooth
}

const rand = random(1519)
const flock = Array.from({ length: 128 }, (_, i) => ({
  start: (i + rand()) / 128,
  spread: rand() + rand() - 1,
  depth: rand() ** 3,
  wing: rand() * tau,
  beats: 12 + Math.floor(4 * rand()),
  flights: rand() < 0.45 ? 2 : 1,
}))

function current(x, phase) {
  const a = (x - 175) * 0.0042
  return 321 + 159 * cos(a + 0.22 * sin(phase)) +
    41 * sin(2.6 * a - phase) + 16 * cos(4.1 * a - 2 * phase)
}

// A banked swift, from the short fork in the tail to the swept primary feathers.
// At the turn of the wing, the body remains visible as the wings foreshorten.
function swift(ctx, size, beat, bank) {
  ctx.scale(size, size)
  ctx.beginPath()
  ctx.moveTo(-0.18, 0)
  for (const s of [-1, 1]) {
    const reach = s * (0.58 + 0.37 * cos(beat) + s * 0.15 * sin(bank))
    const tip = -0.53 + 0.28 * sin(beat + 0.5)
    ctx.lineTo(-0.53, s * 0.16)
    ctx.quadraticCurveTo(-0.24, s * 0.04, -0.04, s * 0.08)
    ctx.bezierCurveTo(0.02, reach * 0.43, -0.12, reach * 0.71, tip, reach)
    ctx.bezierCurveTo(0.21, reach * 0.82, 0.33, reach * 0.48, 0.17, s * 0.07)
    ctx.quadraticCurveTo(0.33, s * 0.08, 0.4, 0)
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(-0.18, 0)
  }
}

export function draw(ctx, t) {
  const phase = tau * t
  ctx.fillStyle = paper
  ctx.fillRect(0, 0, 1200, 675)
  ctx.fillStyle = red
  ctx.beginPath()
  dot(ctx, 604, 333, 235)
  ctx.fill()

  // A soft second impression of the sun breaks into a coarse screen at its foot.
  ctx.beginPath()
  for (let j = 0; j < 24; j++) {
    const y = 395 + j * 7.4
    const half = Math.sqrt(252 ** 2 - (y - 324) ** 2)
    for (let x = 604 - half; x < 604 + half; x += 7.4) {
      if ((x-604) ** 2 + (y-333) ** 2 > 235 ** 2) dot(ctx, x, y, 1 + j / 18)
    }
  }
  ctx.fill()

  // Bend the rows of the screen with the airflow. The two faces of the fold
  // pass through one another and print denser where they meet.
  ctx.fillStyle = black
  ctx.beginPath()
  for (let i = -20; i < 118; i++) {
    const x = i * 7.6
    const mid = current(x, phase)
    const fade = smooth((898 - x) / 450)
    const curl = x * 0.0088 - phase
    const rise = x * 0.016 - 2 * phase
    for (let j = -29; j <= 29; j++) {
      const v = j / 29
      const bend = sin(curl + 3.3 * v)
      const px = x + v * 69 + 30 * bend
      const py = mid + v * (169 + 34 * cos(curl)) +
        54 * bend + 15 * cos(rise + 8 * v)
      const density = 1 - Math.abs(v) ** 1.65
      const pulse = 0.77 + 0.23 * cos(14 * v - curl + 1.15 * bend)
      const r = 5.1 * density * pulse * fade
      if (r > 0.24) dot(ctx, px, py, r)
    }
  }
  ctx.fill()

  for (const bird of flock) {
    const u = (bird.start + t * bird.flights) % 1
    const x = 433 + 850 * u
    const spread = bird.spread * (81 + 183 * u)
    const bank = bird.wing + phase + x * 0.007
    const y = current(x, phase) + spread + 24 * sin(bank)
    const size = (5.5 + bird.depth * 28) * smooth(u * 4.5)
    if (size < 0.6) continue
    const slope = (current(x + 10, phase) - current(x - 10, phase)) / 20
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(Math.atan(0.62 * slope) + 0.22 * cos(bank))
    swift(ctx, size, bird.beats * phase + bird.wing, bank)
    ctx.restore()
  }
  ctx.drawImage(grain(), 0, 0)
}
