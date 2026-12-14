// Short passage · a looping seascape. Use an 8 s period and 1200 × 675 space.
const { sin, cos, PI } = Math
const turn = PI * 2
const ivory = '#fbefd2', ink = '#102c42'
let sky, paper

function print() {
  let seed = 5717
  const rand = () => (seed = seed * 48271 % 2147483647) / 2147483647
  sky = new OffscreenCanvas(1200, 675)
  const c = sky.getContext('2d')
  const wash = c.createLinearGradient(0, 0, 0, 415)
  wash.addColorStop(0, '#dacbb3')
  wash.addColorStop(.38, '#f0e3c9')
  wash.addColorStop(1, '#ffc996')
  c.fillStyle = wash
  c.fillRect(0, 0, 1200, 675)
  c.fillStyle = '#d74626'
  c.beginPath()
  c.arc(816, 216, 117, 0, turn)
  c.fill()
  for (let i = 0; i < 145; i++) {
    const x = rand() * 1300
    const y = 209 + rand() * 109 + 15 * sin(x / 74)
    c.fillStyle = i % 2 ? '#ffe5ba4d' : '#f7e9ca69'
    c.fillRect(x, y, 16 + rand() * 139, .2 + rand() * 3.5)
  }
  for (let i = 0; i < 3; i++) {
    c.beginPath()
    const coast = x => 345 + i * 27 - Math.max(0, x - 879) * .39
      - 62 * Math.exp(-(((x - 627) / 68) ** 2))
      + 9 * sin(x / 27 + i) + 6 * sin(x / 13 + i) + 2 * cos(x / 6)
    for (let x = 0; x < 1203; x += 2) c.lineTo(x, coast(x) + rand() * 3)
    c.lineTo(1200, 460)
    c.lineTo(0, 460)
    c.fillStyle = ['#c09981', '#928b7e', '#52727b'][i]
    c.fill()
    c.strokeStyle = '#ffdeae59'
    c.lineWidth = .8
    c.beginPath()
    for (let j = 0; j < 630; j++) {
      const x = rand() * 1200, y = coast(x) + rand() * 12
      const l = rand() * 36
      c.moveTo(x, y)
      c.lineTo(x - l * .75, y + l)
    }
    c.stroke()
  }
  c.fillStyle = '#658e97'
  c.fillRect(0, 360, 1200, 315)
  for (let i = 0; i < 940; i++) {
    c.fillStyle = i % 3 ? '#fff0c874' : '#0c455964'
    c.fillRect(1200 * rand(), 360 + 121 * rand(), 2 + rand() * 47, rand() * 1.9)
  }

  paper = new OffscreenCanvas(1200, 675)
  const g = paper.getContext('2d')
  const grain = g.createImageData(1200, 675)
  for (let i = 0; i < grain.data.length; i += 4) {
    const n = rand() - .55
    grain.data[i] = grain.data[i + 1] = grain.data[i + 2] = n > 0 ? 255 : 0
    grain.data[i + 3] = Math.abs(n) ** 3 * 369
  }
  g.putImageData(grain, 0, 0)
  for (let i = 0; i < 2550; i++) {
    g.fillStyle = i % 2 ? '#081c310c' : '#fcf4d81b'
    g.fillRect(1200 * rand(), 675 * rand(), 2 + rand() * 42, rand() * 1.5)
  }
}

function swell(x, q, layer) {
  return 415 + 36 * layer + (16 + 6 * layer) * sin(x * .014 - q * 2 + 2 * layer)
    + (7 + layer * 2) * sin(x * .026 - q * 3 + layer)
}

function sail(c, q) {
  const x = 904 + 24 * cos(q)
  const y = swell(x, q, 1) + 8
  c.save()
  c.translate(x, y)
  c.rotate(.12 * sin(q * 2))
  c.fillStyle = ink
  c.beginPath()
  c.moveTo(-103, -27)
  c.quadraticCurveTo(-67, -12, 42, -21)
  c.lineTo(104, -33)
  c.quadraticCurveTo(82, -4, 61, 4)
  c.lineTo(-68, 6)
  c.closePath()
  c.fill()
  c.fillRect(-8, -156, 4, 140)
  c.lineWidth = 1.6
  c.strokeStyle = ink
  c.beginPath()
  c.moveTo(-93, -20)
  c.lineTo(-6, -147)
  c.lineTo(89, -24)
  c.stroke()
  const bulge = 24 + 8 * cos(3 * q)
  c.fillStyle = ivory
  c.beginPath()
  c.moveTo(-12, -144)
  c.lineTo(-12, -35)
  c.lineTo(-84, -39)
  c.quadraticCurveTo(-50 - bulge, -102, -12, -144)
  c.fill()
  c.stroke()
  c.fillStyle = '#ce4327'
  c.beginPath()
  c.moveTo(1, -133)
  c.lineTo(1, -35)
  c.lineTo(67, -41)
  c.quadraticCurveTo(28 + bulge, -105, 1, -133)
  c.fill()
  c.stroke()
  for (let j = 1; j <= 6; j++) {
    const k = j / 7
    c.beginPath()
    c.moveTo(-12, -144 + k * 109)
    c.lineTo(-12 - 72 * k - 8 * sin(k * PI), -149 + k * 109)
    c.strokeStyle = '#123d527a'
    c.stroke()
  }
  c.fillStyle = '#d74626'
  c.beginPath()
  c.moveTo(-6, -155)
  c.lineTo(-39, -149 + 4 * sin(5 * q))
  c.lineTo(-6, -145)
  c.fill()
  c.restore()
}

// One curving profile cut repeatedly into the face of the swell.
function breaker(c, q) {
  const x = 368 + 23 * sin(q), y = 154 + 20 * cos(q)
  const curl = 18 * sin(2 * q + .4)
  const cut = (d) => {
    c.beginPath()
    c.moveTo(-48, 385 + d)
    if (d === 0) {
      c.bezierCurveTo(151, 330, x - 174, y - 48, x, y)
      c.bezierCurveTo(x + 61, y + 17, x + 76, y + 57 + curl, x + 98, y + 78 + curl)
      c.bezierCurveTo(x - 47, y + 1, x - 29, 420, 571, 493)
    } else {
      // Roll up to the lip, then follow the face without recutting the hook.
      const a = x - 28 - d * .53, b = y + 1.25 * d
      c.bezierCurveTo(133, 332 + d, a - 133, b - 53, a, b)
      c.bezierCurveTo(a + 56, b + 22, a - 28, 419 + d * .88, 571, 493 + d * .71)
    }
    c.bezierCurveTo(771, 565 + d * .7, 992, 478 + d + 41 * cos(q), 1230, 485 + d)
  }
  c.save()
  cut(0)
  c.lineTo(1230, 690)
  c.lineTo(-48, 690)
  c.closePath()
  const tint = c.createLinearGradient(0, y, 0, 617)
  tint.addColorStop(0, '#84b6b1')
  tint.addColorStop(.41, '#276c7f')
  tint.addColorStop(.88, '#133a58')
  tint.addColorStop(1, ink)
  c.fillStyle = tint
  c.fill()
  c.clip()
  for (let i = 1; i <= 48; i++) {
    cut(i * 8 + 2 * sin(.32 * i + q))
    c.lineWidth = i % 4 ? 1.2 : 4
    c.strokeStyle = [ivory, '#95c3c1', '#d6d6b7', '#093c5a', '#14536a'][i % 5]
    c.stroke()
  }
  c.restore()
  cut(0)
  c.strokeStyle = ivory
  c.lineWidth = 11
  c.stroke()
  // The froth along the crown separates into small streaks and falling foam.
  for (let i = 0; i < 48; i++) {
    const u = i / 48, v = 1 - u
    const px = -48 * v ** 3 + 453 * v * v * u + 3 * (x - 174) * v * u * u + x * u ** 3
    const py = 385 * v ** 3 + 990 * v * v * u + 3 * (y - 48) * v * u * u + y * u ** 3
    const r = 4 + 10 * u + 4 * sin(8 * i + 2 * q)
    c.fillStyle = ivory
    c.beginPath()
    c.ellipse(px, py - 4, r * 1.6, r, -.56, 0, turn)
    c.fill()
  }
  for (let i = 0; i < 270; i++) {
    const u = (q / turn * 3 + i * .617) % 1
    const x0 = x - 86 + 89 * cos(40 * i)
    const height = 33 + 29 * sin(i * 23)
    const dx = 172 + 55 * cos(i * 73)
    const dy = 208 + 72 * sin(i * 9)
    const size = (i % 6 + 1) * Math.sin(u * PI) * .92
    c.beginPath()
    c.ellipse(x0 + dx * u, y - 15 - 4 * height * u * (1 - u) + dy * u ** 3,
      size * 1.65, size, -1 + 2.3 * u, 0, turn)
    c.fill()
  }
}

export function draw(c, t) {
  if (!sky) print()
  const q = turn * t
  c.drawImage(sky, 0, 0)
  c.lineCap = 'round'
  c.lineJoin = 'round'
  for (let layer = 0; layer <= 5; layer++) {
    if (layer === 1) sail(c, q)
    if (layer === 3) breaker(c, q)
    const front = layer >= 3
    for (let cut = 0; cut <= 8; cut++) {
      c.beginPath()
      for (let x = -5; x <= 1205; x += 5) {
        const y = swell(x + cut * 1.6, q, layer)
        c.lineTo(x, y + (front ? 85 : 0) + cut * 5.1)
      }
      c.strokeStyle = cut === 0 ? ivory : cut % 3 ? '#8ab0b0' : '#25627a'
      c.lineWidth = cut === 0 ? 5 : cut % 2 ? 1 : 2.4
      c.stroke()
      if (cut) continue
      c.lineTo(1210, 700)
      c.lineTo(-10, 700)
      c.fillStyle = ['#3b7986', '#27657a', '#194963', '#1a5268', '#114258', ink][layer]
      c.fill()
    }
  }
  c.drawImage(paper, 0, 0)
}
