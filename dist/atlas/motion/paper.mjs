// Paper theatre · The pass. Draw in a 1200 × 675 coordinate system.
// Supply t in [0, 1) over eight seconds. Use t = 0 as a still.
const tau = 2 * Math.PI
const { sin, cos } = Math
let plates

function sheet(w, h) {
  const c = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(w, h) : document.createElement('canvas')
  c.width = w
  c.height = h
  return c.getContext('2d')
}

function cut(c, path, color, depth = 0, outline = true) {
  const shape = typeof path === 'string' ? new Path2D(path) : path
  c.save()
  if (depth) {
    c.shadowColor = '#32190fb3'
    c.shadowOffsetX = -depth * .6
    c.shadowOffsetY = depth
    c.shadowBlur = 1.55 * depth
  }
  c.fillStyle = color
  c.fill(shape)
  c.restore()
  if (!outline) return
  c.strokeStyle = '#fff1cd77'
  c.lineWidth = .85
  c.stroke(shape)
}

function furnish() {
  let seed = 799
  const r = () => (seed = seed * 16807 % 2147483647) / 2147483647
  // Dark pulp inclusions, raised fibers and the tooth of the sheet.
  const grain = sheet(400, 225)
  const pixels = grain.createImageData(400, 225)
  for (let i = 0; i < pixels.data.length; i += 4) {
    const v = r() - .5
    pixels.data.fill(v > 0 ? 255 : 0, i, i + 3)
    pixels.data[i + 3] = Math.abs(v) * 51
  }
  grain.putImageData(pixels, 0, 0)
  for (let i = 0; i < 1750; i++) {
    const x = r() * 400, y = r() * 225
    grain.beginPath()
    grain.moveTo(x, y)
    grain.quadraticCurveTo(x + 1, y - r(), x + 6 * r(), y + 5 * r() - 2.5)
    grain.strokeStyle = r() > .45 ? '#fffde935' : '#24160f27'
    grain.lineWidth = r() * 1.25
    grain.stroke()
  }
  const sky = sheet(1200, 675)
  const amber = sky.createLinearGradient(0, 0, 0, 560)
  amber.addColorStop(0, '#bd612d')
  amber.addColorStop(.62, '#e9a346')
  amber.addColorStop(1, '#f9cd7c')
  sky.fillStyle = amber
  sky.fillRect(0, 0, 1200, 675)
  const sun = new Path2D()
  sun.arc(884, 214, 104, 0, tau)
  cut(sky, sun, '#ffebae', 6)

  // The two banks have different die lines and paper thicknesses.
  const clouds = sheet(1400, 675)
  clouds.translate(100, 0)
  cut(clouds, 'M-100 70Q-4 43 94 102Q153 92 206 157Q261 139 311 183L426 194Q329 203 236 200L178 212L-100 205Z', '#edbf80', 11)
  cut(clouds, 'M-100 99Q-18 55 80 143Q129 129 172 184Q218 171 257 198L353 208L238 215L274 221L-100 231Z', '#fff0ca', 7)
  cut(clouds, 'M1300 102Q1145 70 1084 183Q1006 142 971 232Q920 213 884 257L753 267L865 273L838 281L1300 294Z', '#efcf97', 10)
  cut(clouds, 'M1300 151Q1199 123 1147 208Q1075 182 1033 252Q975 241 951 268L835 281L983 287L1300 300Z', '#fff0ce', 8)
  cut(clouds, 'M718 315L769 309Q789 290 817 303Q842 286 884 307L957 315Z', '#ffedc4', 4)

  const ridge = sheet(1200, 675)
  cut(ridge, 'M-20 291L107 344L239 280L416 419L518 373L662 443L913 326L1031 387L1220 273V720H-20Z', '#b66438', 6)
  cut(ridge, 'M239 280L416 419L518 373L464 433L518 444L377 467L317 372L298 390Z', '#d58946')
  cut(ridge, 'M-20 311L138 357L271 448L330 432L569 521L723 473L771 480L988 350L1041 373L1220 232V690H-20Z', '#668078', 10)
  cut(ridge, 'M771 480L988 350L930 400L951 396L881 445L898 447L805 483Z', '#aead86')
  cut(ridge, 'M-20 259L104 346L161 394L213 404L308 471L586 569L800 496L856 493L1061 413L1220 319V710H-20Z', '#345858', 12)
  cut(ridge, 'M104 346L161 394L213 404L308 471L264 451L285 480L155 410L168 431Z', '#57766b')
  // Strips of valley fog slide behind the gondola.
  const mist = sheet(1400, 675)
  mist.translate(100, 0)
  cut(mist, 'M-100 403Q45 347 180 469Q250 422 319 483Q380 470 406 503L571 521L434 525L479 535L-100 547Z', '#efd69f', 10)
  cut(mist, 'M1300 335Q1147 348 1105 460Q1019 415 949 485Q896 472 842 512L666 531L794 535L759 546L1300 590Z', '#f8deb1', 12)
  const pines = sheet(1200, 675)
  for (const [level, color, height] of [[565, '#28504c', 88], [618, '#173936', 107], [683, '#102829', 148]]) {
    const trees = new Path2D()
    trees.moveTo(-40, 700)
    for (let x = -25; x <= 1240;) {
      const f = Math.abs(x - 572) / 600
      const y = level - f ** 1.9 * 140 + 12 * sin(x / 81)
      const h = (r() ** 2 + .3) * height * (.4 + f)
      trees.lineTo(x - h * .24, y)
      for (const s of [-1, 1]) {
        for (let j = 0; j < 6; j++) {
          const a = s === -1 ? 6 - j : j + 1
          const w = a * h * .038, base = y - h + a * h / 6
          const outer = [x + s * w, base], inner = [x + s * w * .55, base - h * .032]
          trees.lineTo(...(s < 0 ? outer : inner))
          trees.lineTo(...(s < 0 ? inner : outer))
        }
        if (s < 0) trees.lineTo(x, y - h)
      }
      x += h * .25
    }
    trees.lineTo(1260, 700)
    trees.closePath()
    // Only the outside of the joined silhouettes gets a lit edge.
    pines.save()
    pines.translate(1, -1)
    cut(pines, trees, '#9e9e75', 10, false)
    pines.restore()
    cut(pines, trees, color, 0, false)
  }

  const balloon = sheet(360, 380)
  balloon.translate(180, 24)
  // Each gore runs from a shared crown into the narrow neck.
  const left = x => `M0 0 C${x * 1.16} 0 ${x * 1.29} 90 ${x} 158 Q${x * .89} 184 ${x * .23} 259`
  const right = x => `L${x * .23} 259 Q${x * .89} 184 ${x} 158 C${x * 1.29} 90 ${x * 1.16} 0 0 0Z`
  cut(balloon, left(-113) + right(113), '#8f331e', 17)
  const gores = [-113, -98, -61, -12, 42, 88, 113]
  const inks = ['#982e1b', '#e8b877', '#c64222', '#ffedc3', '#e65325', '#ffcf84']
  inks.forEach((ink, i) => {
    const a = gores[i], b = gores[i + 1]
    cut(balloon, left(a) + right(b), ink)
    cut(balloon, left(a) + right(a * .74 + b * .26), '#40261028')
  })
  cut(balloon, 'M-30 250Q0 255 30 250L23 266H-23Z', '#772d22', 3)
  return { sky, clouds, ridge, mist, pines, balloon, grain }
}

export function draw(ctx, t) {
  const a = tau * t
  const { sky, clouds, ridge, mist, pines, balloon, grain } = plates ??= furnish()
  ctx.drawImage(sky.canvas, 0, 0)
  ctx.drawImage(clouds.canvas, -100 + 33 * sin(a + 1), 0)
  ctx.drawImage(ridge.canvas, 0, 0)
  ctx.drawImage(mist.canvas, -100 + 46 * sin(a - .4), 0)
  ctx.save()
  ctx.translate(555 + 48 * sin(a), 121 + 31 * cos(a) + 6 * sin(2 * a))
  ctx.rotate(.045 * sin(a + 1))
  ctx.drawImage(balloon.canvas, -180, -24)
  ctx.translate(0, 262)
  ctx.rotate(.12 * sin(2 * a - 1))
  ctx.strokeStyle = '#462d24'
  ctx.lineWidth = 2
  ctx.stroke(new Path2D('M-22 0L-16 40 M-9 0L-6 40 M9 0L6 40 M22 0L16 40'))
  cut(ctx, 'M-21 39H21L17 65H-17Z', '#603824', 6)
  cut(ctx, 'M-22 37H22V44H-22Z', '#c58a49')
  cut(ctx, 'M-17 46H4V63H-15Z', '#9c5d31')
  // Pennants follow the same length of twine with a traveling gust.
  const knot = i => [-17 - i * 20, 40 + 6 * sin(3 * a - i) * i / 6 + i * 3]
  for (let i = 0; i < 7; i++) {
    const [x, y] = knot(i), [u, v] = knot(i + 1)
    ctx.stroke(new Path2D(`M${x} ${y}L${u} ${v}`))
    cut(ctx, `M${x - 2} ${y}L${u + 3} ${v}L${u + 2 * sin(5 * a - i)} ${v + 16}Z`, i % 2 ? '#f9e5b2' : '#d84b24')
  }
  ctx.restore()
  ctx.drawImage(pines.canvas, 0, 0)
  ctx.fillStyle = ctx.createPattern(grain.canvas, 'repeat')
  ctx.fillRect(0, 0, 1200, 675)
}
