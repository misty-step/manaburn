// Moon jelly · one breath travels from the crown through the trailing arms.
// Call draw(context, elapsedSeconds % 8 / 8) in a 1200 × 675 coordinate space.
const { sin, cos, PI } = Math
const turn = 2 * PI
let bath, emulsion

function expose() {
  let seed = 712
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647
  bath = new OffscreenCanvas(1200, 675)
  const c = bath.getContext('2d')
  const wash = c.createRadialGradient(816, 30, 0, 687, 182, 720)
  wash.addColorStop(0, '#116fa2')
  wash.addColorStop(.52, '#044181')
  wash.addColorStop(1, '#041d53')
  c.fillStyle = wash
  c.fillRect(0, 0, 1200, 675)
  for (let i = 0; i < 220; i++) {
    const x = rand() * 1200, y = rand() * 675, r = 50 + 190 * rand()
    const stain = c.createRadialGradient(x, y, 0, x, y, r)
    stain.addColorStop(0, i % 3 ? '#00216519' : '#8fdcea0e')
    stain.addColorStop(1, '#043d8100')
    c.fillStyle = stain
    c.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  emulsion = new OffscreenCanvas(1200, 675)
  const plate = emulsion.getContext('2d')
  const grain = plate.createImageData(1200, 675)
  for (let i = 0; i < grain.data.length; i += 4) {
    const n = rand() - .58
    grain.data[i] = grain.data[i + 1] = grain.data[i + 2] = n > 0 ? 255 : 0
    grain.data[i + 3] = n > 0 ? 78 * n * n : 120 * n * n
  }
  plate.putImageData(grain, 0, 0)
  for (let i = 0; i < 4000; i++) {
    plate.fillStyle = i % 24 ? '#ceeff344' : '#f6f5dca3'
    plate.fillRect(1200 * rand(), 675 * rand(), .3 + rand(), .3 + rand())
  }
}

// A folded ribbon tapers into a thread. Strokes cross where the edge turns.
function oralArm(c, i, phase) {
  const length = [367, 535, 416, 324][i]
  for (let j = -6; j <= 6; j++) {
    c.beginPath()
    for (let k = 0; k <= 128; k++) {
      const u = k / 128
      const flow = phase - u * 10 + i * 1.8
      const edge = j / 6
      const wave = sin(71 * u - phase + 2 * i) + .48 * sin(139 * u + 3 * i)
      const width = (1 - u) ** .7 * (18 + 9 * wave)
      const x = (i - 1.5) * (29 + u * 48) + u * (48 * sin(flow) - 92 * u)
      const twist = u * 16 + 2 * i - phase + .36 * wave
      c.lineTo(x + width * edge * cos(twist), u * length - 30 + width * edge * .6 * sin(twist))
    }
    c.strokeStyle = Math.abs(j) === 6 ? '#f5f6ddba' : '#b5f7ff55'
    c.lineWidth = Math.abs(j) === 6 ? 1.4 : .95
    c.stroke()
  }
}

export function draw(c, t) {
  if (!bath) expose()
  c.drawImage(bath, 0, 0)
  const q = t * turn, pulse = q * 2
  const squeeze = (.5 + .5 * sin(pulse)) ** 2
  c.fillStyle = '#f2ffe0'
  for (let i = 1; i <= 154; i++) {
    const x = (i * 617) % 1260 - 30 + 13 * cos(q + i)
    const y = (i * 103) % 730 - 32 + 14 * sin(q + i * 36)
    c.globalAlpha = .23 + .18 * cos(i + 2 * q)
    c.beginPath()
    c.arc(x, y, .6 + (i % 6) * .22, 0, turn)
    c.fill()
  }
  c.globalAlpha = 1
  c.save()
  c.translate(672 + 34 * sin(q), 281 + 26 * cos(pulse) - 12 * sin(q))
  c.rotate(.46 + .09 * sin(q))
  const r = 209 - 32 * squeeze, h = 162 + 24 * squeeze
  const point = (a, u) => {
    const b = u * PI / 2
    const edge = sin(b) * (1 - .05 * u ** 12)
    const scallop = sin(24 * a + .2 * sin(3 * pulse)) * u ** 12
    return [(r * edge + 3 * scallop) * cos(a), 43 * edge * sin(a) - h * cos(b) + 6 * scallop]
  }
  // Long tactile filaments follow the moving rim with increasing delay.
  for (let i = 0; i < 49; i++) {
    const a = turn * i / 49
    const [x0, y0] = point(a, 1)
    const len = 315 + 160 * sin(i * 31) + 87 * cos(i * 5)
    c.beginPath()
    for (let k = 0; k <= 48; k++) {
      const u = k / 48
      const lag = pulse - 7 * u
      const x = x0 * (1 - .38 * u) + u * (51 * sin(lag + a) - 139 * u + 7 * cos(4 * lag + i))
      c.lineTo(x, y0 + len * u + 4 * sin(lag + i))
    }
    c.strokeStyle = i % 5 ? '#b1f8ff78' : '#f1ffe4d4'
    c.lineWidth = i % 5 ? .7 : 1.25
    c.stroke()
  }
  for (let i = 0; i < 4; i++) oralArm(c, i, pulse)
  const dome = c.createLinearGradient(0, -h, 0, 44)
  dome.addColorStop(0, '#f7f5d9ef')
  dome.addColorStop(.21, '#a8edeeaf')
  dome.addColorStop(.65, '#65d7f17a')
  dome.addColorStop(1, '#bae7ef28')
  c.fillStyle = dome
  c.beginPath()
  c.ellipse(0, 0, r, h, 0, PI, turn)
  c.ellipse(0, 0, r, 44, 0, 0, PI)
  c.fill()
  // Radiating canals and the fine branching capillaries of the bell.
  for (let i = 0; i < 144; i++) {
    const a = i * turn / 144
    c.beginPath()
    for (let k = 0; k <= 28; k++) {
      const u = k / 28
      c.lineTo(...point(a + .024 * sin(16 * u + a * 6 - pulse), u))
    }
    c.lineWidth = i % 6 ? .65 : 1.8
    c.strokeStyle = i % 6 ? '#defaf944' : '#fff9d9cc'
    c.stroke()
  }
  for (let i = 0; i <= 11; i++) {
    c.beginPath()
    for (let k = 0; k <= 384; k++) {
      c.lineTo(...point(turn * k / 384, 1 - .007 * i))
    }
    c.strokeStyle = i % 5 ? '#d9f9fa61' : '#f3ffe4df'
    c.lineWidth = i ? .75 : 2
    c.stroke()
  }
  c.fillStyle = '#ffffe6aa'
  for (let i = 1; i <= 1850; i++) {
    const [x, y] = point(2.39996 * i, .98 * (i * 117 % 1850) / 1850)
    c.fillRect(x, y, 1.1, 1.1)
  }
  c.restore()
  c.drawImage(emulsion, 0, 0)
}
