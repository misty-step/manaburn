// Evening wind · an eight-second loop. Draw on a 1200 × 675 coordinate plane.
const { sin, cos, PI } = Math
const turn = PI * 2
let painting, paper, wheat

function paint() {
  let seed = 7831
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647
  painting = new OffscreenCanvas(1200, 675)
  const c = painting.getContext('2d')
  function dab(x, y, radius, thickness, tilt, ink) {
    c.fillStyle = ink
    c.beginPath()
    c.ellipse(x, y, radius, thickness, tilt, 0, turn)
    c.fill()
  }
  const sky = c.createLinearGradient(240, 0, 310, 500)
  for (const [stop, ink] of [[0, '#9087be'], [.36, '#e3afbf'], [.65, '#ffbf89'], [.81, '#ffdd99'], [1, '#fff2b3']]) sky.addColorStop(stop, ink)
  c.fillStyle = sky
  c.fillRect(0, 0, 1200, 675)
  // Scumbled clouds, dragged diagonally across the wet ground.
  for (let j = 0; j < 28; j++) {
    const x = 1400 * rand(), y = 335 * rand()
    const tilt = -.21 + rand() * .16
    const size = .4 + (340 - y) / 190
    for (let i = 0; i < 135; i++) {
      const dx = (rand() - .5) * size * 260
      const dy = size * (16 * sin(dx * .028) + (rand() + rand() - 1) * 35)
      const col = dy > 12 ? '#ffe1ac22' : i % 3 ? '#fdd4c21d' : '#fff5df33'
      dab(x + dx, y + dx * tilt + dy, size * (rand() * 34 + 3), size * rand() * 4 + .3, tilt, col)
    }
  }
  const sun = c.createRadialGradient(656, 345, 45, 656, 345, 190)
  sun.addColorStop(0, '#ffe89ea6')
  sun.addColorStop(1, '#ffdb8500')
  c.fillStyle = sun
  c.fillRect(450, 145, 410, 380)
  dab(656, 345, 47, 47, 0, '#fff6ca')
  for (let i = 0; i < 150; i++) {
    dab(545 + rand() * 215, 332 + rand() * 38, rand() * 39, rand() * 1.5, -.015, '#ffcf8550')
  }

  // Several tones of violet mixed with increasing quantities of white.
  const ridges = ['#cc96a4', '#ab83a1', '#80739a', '#625e81']
  ridges.forEach((ink, k) => {
    const hill = x => 358 + 23 * k - (.17 + .035 * k) * Math.abs(x - 611)
      + 20 * sin(x * .012 + 4 * k) + 7 * sin(x * .035 - 3 * k) + 2.5 * cos(.067 * x)
    c.beginPath()
    for (let x = -3; x <= 1204; x += 3) c.lineTo(x, hill(x) + rand() * 3)
    c.lineTo(1204, 690)
    c.lineTo(-3, 690)
    c.fillStyle = ink
    c.fill()
    for (let i = 0; i < 2150; i++) {
      const x = rand() * 1210
      dab(x, hill(x) + 4 + 87 * rand(), 2 + rand() * 12, .6 + rand(), .23 * cos(x * .031), i % 3 ? '#ffdba820' : '#43346522')
    }
    if (k < 2) return
    for (let i = 0; i < 1800; i++) {
      const x = rand() * 1200
      const h = (1 + 8 * rand()) * Math.abs(611 - x) / 400
      dab(x, hill(x) - .3 * h, 1.6, h, 0, ink)
    }
  })
  const haze = c.createLinearGradient(0, 300, 0, 421)
  haze.addColorStop(0, '#ffbd9200')
  haze.addColorStop(1, '#ffb87b92')
  c.fillStyle = haze
  c.fillRect(0, 300, 1200, 121)

  // The winding river opens out into the cooler reflected sky.
  const reflection = c.createLinearGradient(0, 410, 0, 675)
  reflection.addColorStop(0, '#f9d29b')
  reflection.addColorStop(.33, '#e7b8aa')
  reflection.addColorStop(1, '#9485a9')
  c.fillStyle = reflection
  c.fillRect(0, 405, 1200, 275)
  for (let i = 0; i < 2900; i++) {
    const x = 175 + 885 * rand(), y = 405 + 270 * rand()
    const bright = Math.abs(x - 650) < 19 + (y - 405) * rand() * .62
    dab(x, y, 1 + rand() * 26, .2 + rand() * .93, .012, bright ? '#fff8bf77' : i % 2 ? '#ffd69e4c' : '#77548435')
  }
  const bank = (y, side) => {
    const u = (y - 405) / 270
    return 633 + sin(12 * u - .52) * 96 + side * (17 + 292 * u)
  }
  for (const side of [-1, 1]) {
    const grass = c.createLinearGradient(0, 406, 0, 660)
    grass.addColorStop(0, '#f0ba60')
    grass.addColorStop(.25, '#d38c45')
    grass.addColorStop(.69, '#ae593a')
    grass.addColorStop(1, '#643444')
    c.beginPath()
    for (let y = 405; y < 680; y++) c.lineTo(bank(y, side) + rand() * 4, y)
    c.lineTo(600 + 620 * side, 690)
    c.lineTo(600 + 620 * side, 393)
    c.fillStyle = grass
    c.fill()
    for (let i = 0; i < 10500; i++) {
      const y = 405 + rand() * 275
      const x = bank(y, side) + side * (rand() ** 1.45 * 680)
      if (x < -20 || x > 1220) continue
      const k = .46 + (y - 405) / 160
      const ink = ['#ffe38566', '#fda03c64', '#612f3f40', '#f5c55d59'][i % 4]
      dab(x, y, k * (1 + 10 * rand()), .3 + k * rand(), -.06 - k * rand() * .66, ink)
    }
    // A narrow line of wet earth beneath the lip of the grasses.
    for (let j = 0; j < 720; j++) {
      const y = 410 + rand() * 271, x = bank(y, side)
      const k = .35 + (y - 410) / 105
      dab(x + 1, y, (rand() + .5) * 3 * k, .35 * k, 0, '#76444c45')
      dab(x + side * 3 * k, y - 2, 3 * k * rand(), .46 * k, -.82, '#ffdd7070')
    }
    // Broken, backlit clumps in the orchard. Leave some sky between the leaves.
    for (let tree = 0; tree < 38; tree++) {
      const x = side < 0 ? rand() * 532 : 754 + rand() * 449
      const y = 399 + 15 * rand(), size = 4 + Math.abs(x - 623) * .051 * rand()
      dab(x + 4 * side, y + .5, size * 1.4, size * .1, 0, '#7d4a428c')
      dab(x, y - size * .51, .07 * size, size * .54, .08, '#5d4349')
      for (let k = 0; k < 11; k++) {
        const u = 2 * rand() - 1
        const cx = x + u * size * .84
        const cy = y - size * (.28 + .52 * rand() + .5 * (1 - u * u))
        const r = (.16 + .22 * rand()) * size
        const ink = ['#654755', '#655161', '#7c5459', '#534756'][k % 4]
        dab(cx, cy, r, r * .78, -.47, ink)
        for (let mark = 0; mark < 21; mark++) {
          const a = turn * rand(), d = r * (.62 + .84 * rand())
          const lit = cos(a) * side < -.54 && sin(a) < 0
          dab(cx + d * cos(a), cy + d * sin(a) * .74, r * .35, r * .18, -.83,
            lit ? '#ffbb5e88' : ink)
        }
      }
    }
  }
  paper = new OffscreenCanvas(1200, 675)
  const g = paper.getContext('2d')
  const tooth = g.createImageData(1200, 675)
  for (let i = 0; i < tooth.data.length; i += 4) {
    const v = rand() - .49
    tooth.data[i] = tooth.data[i + 1] = tooth.data[i + 2] = v > 0 ? 255 : 0
    tooth.data[i + 3] = Math.abs(v) * 48
  }
  g.putImageData(tooth, 0, 0)
  wheat = Array.from({ length: 540 }, (_, i) => {
    const side = i % 2 ? -1 : 1
    const x = 600 + side * (275 + rand() * 436)
    const depth = i / 540
    const l = 23 + (Math.abs(x - 600) - 240) * (rand() * .55 + .1) * (.3 + depth)
    return { x, y: 649 + rand() * 73, l, bend: rand() * .6, seed: i % 4 === 1 || i % 4 === 2, depth }
  })
}

export function draw(c, t) {
  if (!painting) paint()
  c.drawImage(painting, 0, 0)
  const phase = turn * t
  // Small broken strokes in the path of the sun.
  for (let i = 0; i < 76; i++) {
    const u = i / 76, y = 466 + 196 * u
    const x = 651 + 57 * sin(i * 19) + 7 * sin(phase + i)
    const radiance = .5 + .5 * cos(phase * 3 + i)
    c.fillStyle = '#fff7cf'
    c.globalAlpha = radiance ** 3
    c.fillRect(x, y, 2 + radiance * u * 17, .7 + u * 1.25)
  }
  c.globalAlpha = 1
  for (const { x, y, l, bend, seed, depth } of wheat) {
    const gust = phase * 2 - x * .012
    const slope = .08 + bend + .19 * sin(gust) + .08 * sin(gust * 2 - l * .06)
    const topX = x + l * slope * .63
    const topY = y - l * (1 - .25 * slope * slope)
    c.beginPath()
    c.moveTo(x, y)
    c.quadraticCurveTo(x, y - l * .51, topX, topY)
    c.quadraticCurveTo(x + 8 * depth, y - l * .51, x + 2, y)
    c.fillStyle = ['#f5be5b', '#d88142', '#924640', '#592d40'][Math.floor(depth * 4)]
    c.fill()
    if (!seed) continue
    const a = Math.atan2(topY - y + l * .5, topX - x)
    for (let j = 0; j < 8; j++) {
      const s = 1 - j / 18
      c.beginPath()
      c.ellipse(topX + j * 3 * cos(a), topY + j * 3 * sin(a), 6 * s, 1.65 * s, a + (j % 2 ? .45 : -.45), 0, turn)
      c.fillStyle = j % 2 ? '#ffd476' : '#d88b43'
      c.fill()
    }
  }
  c.drawImage(paper, 0, 0)
}
