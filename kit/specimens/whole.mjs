// Four small products. Each brings its own four colors and steps aside for a site palette.
import { store, theme } from '/shell/shell.mjs'
import { createPalette, paletteCSS } from '../src/palette.mjs'
import { createIcon, SVG_NS } from '../src/icons.mjs'
import { mountRange } from '../src/range.mjs'

const $ = selector => document.querySelector(selector), clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const COLORS = {
  guide: { paper: '#F3D3C7', ink: '#3B1035', accent: '#C63C1B', second: '#14646B' },
  darkroom: { paper: '#170504', ink: '#FFBCA8', accent: '#FF4A2E', second: '#FF9A5C' },
  reading: { paper: '#FFD83D', ink: '#1B2766', accent: '#E23F3A', second: '#08795A' },
  rota: { paper: '#DDEBF3', ink: '#0A2C3D', accent: '#D93A12', second: '#1766A6' },
}
const sheet = new CSSStyleSheet()
sheet.replaceSync(Object.entries(COLORS).map(([name, seeds]) => paletteCSS(createPalette(seeds), `:root:not([data-mb-dye]) .${name}`)).join('\n'))
document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]

function h(tag, attrs = {}, ...kids) {
  const node = document.createElement(tag)
  for (const [key, value] of Object.entries(attrs)) if (value !== false && value != null) node.setAttribute(key, value)
  node.append(...kids); return node
}
const dab = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
const rgb = color => { dab.clearRect(0, 0, 1, 1); dab.fillStyle = color; dab.fillRect(0, 0, 1, 1); return dab.getImageData(0, 0, 1, 1).data }
/** Size a canvas to its box, then paint in CSS pixels with the colors its styles name. */
function board(canvas, paint) {
  const ctx = canvas.getContext('2d')
  function draw() {
    const w = canvas.clientWidth, tall = canvas.clientHeight, scale = Math.min(2, devicePixelRatio); if (!w || !tall) return
    if (canvas.width !== Math.round(w * scale) || canvas.height !== Math.round(tall * scale)) { canvas.width = Math.round(w * scale); canvas.height = Math.round(tall * scale) }
    const css = getComputedStyle(canvas)
    ctx.setTransform(scale, 0, 0, scale, 0, 0); ctx.clearRect(0, 0, w, tall)
    paint(ctx, w, tall, { ink: css.color, accent: css.outlineColor, second: css.textDecorationColor, card: css.caretColor, line: css.columnRuleColor })
  }
  new ResizeObserver(draw).observe(canvas); theme.subscribe(draw); store.subscribe(draw); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', draw)
  return draw
}
/** Runs only while the thing is on screen and wanted. `step` returns false to stop. */
function ticker(node, step) {
  let raf = 0, last = 0, seen = false, on = false
  const frame = now => { raf = 0; const more = step(Math.max(0, now - last) / 1000); last = now; if (more === false) on = false; go() }
  const go = () => { if (!raf && on && seen && !document.hidden) raf = requestAnimationFrame(frame) }
  const wake = () => { last = performance.now(); go() }
  new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; wake() }).observe(node); document.addEventListener('visibilitychange', wake)
  return { start() { on = true; wake() }, stop() { on = false; cancelAnimationFrame(raf); raf = 0 } }
}

/* ---- A museum guide that weaves the cloth it describes ---- */
{
  const CHAPTERS = [
    ['Wool from the salt marsh', 72, ['The sheep here ate samphire. It left the wool a little grey.', 'It was combed by hand, by a window, in October.']],
    ['Red from a root', 95, ['Madder takes three years to grow. You dig it up to use it.', 'Twenty kilos of root made this one narrow band.', 'Hold your ticket against it. The red is still brighter.']],
    ['Blue from a leaf', 88, ['Woad goes into the vat yellow and comes out green.', 'Then the air turns it blue, while you watch.']],
    ['The mistake', 110, ['Look for the diamond that points the wrong way.', 'She saw it two rows later. You can tell she thought about it.', 'She left it in.']],
    ['Why it stops', 64, ['The last rows were never woven. Nobody knows why.', 'The needle was still tucked into the edge.']],
  ]
  const total = CHAPTERS.reduce((sum, [, length]) => sum + length, 0), starts = CHAPTERS.map((_, i) => CHAPTERS.slice(0, i).reduce((sum, [, length]) => sum + length, 0))
  const play = $('#guide-play'), seek = $('#guide-seek'), pace = $('#guide-pace'), PACES = [1, 1.5, 2]
  let time = 285, playing = false, speed = 1
  const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
  const chapterAt = t => Math.max(0, starts.findLastIndex(start => t >= start))
  // Which yarn sits at a crossing. Each chapter has a band of its own.
  function yarn(x, y, band) {
    const u = Math.abs(x % 12 - 6), v = Math.abs(y % 12 - 6)
    if (band === 0) return (x + y) % 6 < 2 ? 'ink' : (x - y + 600) % 6 === 0 ? 'second' : 'card'
    if (band === 1) return Math.abs(u - y % 6) < 2 ? 'card' : 'accent'
    if (band === 2) return u + v === 6 ? 'card' : u + v < 3 ? 'accent' : 'second'
    if (band === 3) { const wrong = x >= 36 && x < 48, d = wrong ? Math.abs(u - v) : u + v; return d === 5 || d === 0 ? 'accent' : d < 5 ? 'ink' : 'card' }
    return y % 4 === 0 ? 'ink' : (x + (y % 8 < 4 ? 0 : 3)) % 6 < 2 ? 'second' : 'card'
  }
  const draw = board($('#cloth'), (g, w, tall, ink) => {
    const cols = Math.max(48, Math.round(w / 9)), cell = w / cols, rows = Math.ceil(tall / cell), front = time / total * rows * .93, done = Math.floor(front)
    g.fillStyle = ink.line; for (let x = 0; x < cols; x++) g.fillRect((x + .42) * cell, 0, cell * .16, tall)
    for (let y = 0; y <= done && y < rows; y++) {
      const band = chapterAt(y / (rows * .93) * total), end = y === done ? Math.floor((front - done) * cols) : cols
      for (let i = 0; i < end; i++) {
        const x = y % 2 ? cols - 1 - i : i, over = (x + y) % 2
        g.fillStyle = ink[yarn(x, y, band)]
        g.fillRect((x + (over ? .02 : .1)) * cell, tall - (y + 1 - (over ? .14 : .04)) * cell, cell * (over ? .96 : .8), cell * (over ? .74 : .94))
      }
    }
    const along = (front - done) * w, x = done % 2 ? w - along : along, y = tall - (done + .5) * cell
    g.fillStyle = ink.ink; g.beginPath(); g.ellipse(x, y, cell * 3.4, cell * .7, 0, 0, 7); g.fill()
  })
  const range = mountRange(seek); seek.max = total
  const rows = CHAPTERS.map(([name, length], i) => {
    const button = h('button', { type: 'button' }, h('span', {}, String(i + 1)), h('b', {}, name), h('span', {}, clock(length)))
    button.addEventListener('click', () => { time = starts[i]; set(true) }); $('#chapters').append(h('li', {}, button)); return button
  })
  function show() {
    const at = chapterAt(time), [name, length, lines] = CHAPTERS[at], line = lines[Math.min(lines.length - 1, Math.floor((time - starts[at]) / length * lines.length))]
    if ($('#caption').textContent !== line) $('#caption').textContent = line
    seek.value = time; seek.setAttribute('aria-valuetext', `${clock(time)}, ${name}`); range.sync()
    $('#guide-now').textContent = clock(time); $('#guide-left').textContent = `${clock(total - time)} left`
    rows.forEach((row, i) => { if (i === at) row.setAttribute('aria-current', 'true'); else row.removeAttribute('aria-current') })
    draw()
  }
  const run = ticker($('#cloth'), dt => { time = Math.min(total, time + dt * speed); if (time === total) set(false); else show(); return playing })
  function set(on) {
    if (on && time >= total) time = 0
    playing = on; play.replaceChildren(createIcon(on ? 'pause' : 'play', { size: 26 })); play.setAttribute('aria-label', on ? 'Pause' : 'Play'); if (on) run.start(); else run.stop(); show()
  }
  play.addEventListener('click', () => set(!playing))
  seek.addEventListener('input', () => { time = seek.valueAsNumber; show() })
  const paced = () => { pace.textContent = `${speed}×`; pace.setAttribute('aria-label', `Speed, ${speed} times`) }
  pace.addEventListener('click', () => { speed = PACES[(PACES.indexOf(speed) + 1) % PACES.length]; paced() })
  paced(); set(false)
}

/* ---- A darkroom timer, counted in thirds of a stop ---- */
{
  const go = $('#dark-go'), less = $('#dark-less'), more = $('#dark-more'), photo = new Image(), STOPS = [-2, -1, 0, 1, 2]
  let time = 12, left = 0, grade = 2, prints = 0, tones
  const third = by => clamp(time * 2 ** (by / 3), 2, 60), say = s => s.toFixed(1)
  const lamp = board($('#lamp'), (g, w, tall, ink) => {
    const r = Math.min(w, tall) / 2 - 4, lit = left ? left / time : 1
    g.translate(w / 2, tall / 2)
    for (let i = 0; i < 90; i++) {
      const on = i / 90 < lit, a = i / 90 * 2 * Math.PI - Math.PI / 2, long = i % 15 ? 14 : 24
      g.strokeStyle = on ? left ? ink.accent : ink.ink : ink.line; g.lineWidth = on ? 3 : 1.5
      g.beginPath(); g.moveTo(Math.cos(a) * r, Math.sin(a) * r); g.lineTo(Math.cos(a) * (r - long), Math.sin(a) * (r - long)); g.stroke()
    }
  })
  // One photograph across five strips, each given a third of a stop more light.
  const strips = STOPS.map((stop, i) => {
    const canvas = h('canvas', { 'aria-hidden': 'true' }), label = h('span'), button = h('button', { type: 'button' }, canvas, label)
    button.addEventListener('click', () => { time = third(stop); show() }); $('#strip').append(button)
    const draw = board(canvas, (g, w, tall, ink) => {
      if (!tones) return
      const probe = [ink.ink, ink.card].map(rgb), image = g.createImageData(canvas.width, canvas.height)
      const light = 2 ** (stop / 3) * time / 12, hard = .55 + grade * .32
      for (let y = 0; y < image.height; y++) for (let x = 0; x < image.width; x++) {
        const u = Math.floor((i + x / image.width) / 5 * tones.width), v = Math.floor(y / image.height * tones.height), tone = tones.data[(v * tones.width + u) * 4 + 1] / 255
        const depth = clamp(((1 - tone) * light - .5) * hard + .5, 0, 1), k = (y * image.width + x) * 4
        for (let c = 0; c < 3; c++) image.data[k + c] = probe[0][c] + (probe[1][c] - probe[0][c]) * depth
        image.data[k + 3] = 255
      }
      g.putImageData(image, 0, 0)
    })
    return { stop, label, button, draw }
  })
  photo.addEventListener('load', () => {
    const plate = document.createElement('canvas'), g = plate.getContext('2d'); plate.width = 400; plate.height = 120
    g.drawImage(photo, 0, photo.naturalHeight * .22, photo.naturalWidth, photo.naturalWidth * .3, 0, 0, 400, 120); tones = g.getImageData(0, 0, 400, 120); strips.forEach(strip => strip.draw())
  }); photo.src = '../atlas/thumbs/silver-scene.webp'
  const grades = [0, 1, 2, 3, 4, 5].map(value => { const button = h('button', { type: 'button', 'aria-label': `Grade ${value}` }, String(value)); button.addEventListener('click', () => { grade = value; show() }); $('#grades').append(button); return button })
  function face() { $('#dark-time').textContent = say(left || time); lamp() }
  function show() {
    const busy = left > 0; go.textContent = busy ? 'Stop' : 'Expose'; $('.darkroom').toggleAttribute('data-busy', busy)
    for (const button of [less, more, ...grades, ...strips.map(strip => strip.button)]) button.disabled = busy
    grades.forEach((button, i) => button.setAttribute('aria-pressed', String(i === grade)))
    for (const { stop, label, button, draw } of strips) { const s = say(third(stop)); label.textContent = s; button.setAttribute('aria-label', `${s} seconds`); button.setAttribute('aria-pressed', String(stop === 0)); draw() }
    face()
  }
  const run = ticker($('#lamp'), dt => {
    left = Math.max(0, left - dt); if (left) { face(); return true }
    prints++; $('#dark-count').textContent = prints === 1 ? '1 print' : `${prints} prints`; $('#dark-log').textContent = `Print ${prints} done. ${say(time)} s at grade ${grade}.`; show(); return false
  })
  go.addEventListener('click', () => { if (left) { run.stop(); $('#dark-log').textContent = `Stopped with ${say(left)} s to go.`; left = 0 } else { left = time; $('#dark-log').textContent = 'Lamp on. Hold still.'; run.start() } show() })
  less.addEventListener('click', () => { time = third(-1); show() }); more.addEventListener('click', () => { time = third(1); show() })
  show()
}

/* ---- A reading log that grows a worm ---- */
{
  const books = ['Fox Has a Plan', 'Nine Tiny Whales', 'The Loud Library', 'Ada and the Lost Hat', 'How to Hide a Bear', 'Soup Day', 'The Snow Bus', 'My Aunt Is a Knight', 'Goodnight, Digger', 'The Upside-Down Pond', 'Wolf at the Piano', 'Seven Silly Kings', 'A Very Small Dragon']
  const GOAL = 20, worm = $('#worm'), title = $('#read-book'), form = $('#read-form')
  const svg = (tag, attrs) => { const node = document.createElementNS(SVG_NS, tag); for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value); return node }
  const place = i => [44 + i * 21.5, 178 + Math.sin(i * .66) * 58]
  function show(grew) {
    const n = books.length, rings = books.map((_, i) => { const [cx, cy] = place(i); return svg('circle', { cx, cy, r: 25 + (i % 2) * 3, class: `ring ring-${i % 3}` }) })
    const [x, y] = place(n), head = svg('g', { transform: `translate(${x} ${y - 8})`, class: 'head' })
    head.append(svg('path', { d: 'M-12-28Q-22-52-34-50M10-30Q14-56 28-56', class: 'wire' }), svg('circle', { r: 36, class: 'skull' }), svg('circle', { cx: -9, cy: -6, r: 11, class: 'lens' }), svg('circle', { cx: 16, cy: -6, r: 11, class: 'lens' }), svg('circle', { cx: -6, cy: -5, r: 4, class: 'eye' }), svg('circle', { cx: 19, cy: -5, r: 4, class: 'eye' }), svg('path', { d: 'M-8 14Q5 26 18 13', class: 'wire' }))
    worm.replaceChildren(svg('path', { d: 'M0 268Q130 254 260 268T520 266V300H0Z', class: 'grass' }), ...rings, head); worm.setAttribute('aria-label', `A worm with ${n} rings, one for each book`)
    if (grew && !reduced.matches) { rings.at(-1).animate([{ r: 0 }, { r: '34px' }, { r: '26px' }], { duration: 420, easing: 'ease-out' }); head.animate([{ translate: '-22px 0' }, { translate: '0 -14px' }, { translate: '0 0' }], { duration: 420, easing: 'ease-out' }) }
    const full = n >= GOAL; $('#read-count').textContent = n; $('#read-last').textContent = full ? `All ${GOAL}! Last one: ${books.at(-1)}.` : n ? `Last one: ${books.at(-1)}` : 'A brand new worm.'
    title.disabled = form.querySelector('button').disabled = full; $('#read-undo').disabled = !n
  }
  form.addEventListener('submit', event => { event.preventDefault(); if (books.length >= GOAL) return; books.push(title.value.trim() || title.placeholder); title.value = ''; show(true) })
  $('#read-undo').addEventListener('click', () => { books.pop(); show() })
  show()
}

/* ---- A rescue team's week. Take an open shift, or hand it back. ---- */
{
  const ROLES = ['Leader', 'Medic', 'Driver', 'Dog']
  const WEEK = [
    ['Mon', 14, 22, ['Morag', 'Isla', 'Ruaridh', 'Bracken']], ['Tue', 15, 31, ['Morag', 'Dev', '', 'Bracken']], ['Wed', 16, 68, ['Callum', '', 'Ruaridh', 'Skye']], ['Thu', 17, 84, ['Callum', 'Isla', 'Jo', 'Skye']],
    ['Fri', 18, 57, ['Morag', 'Dev', 'Jo', '']], ['Sat', 19, 35, ['', 'Isla', 'Ruaridh', 'Bracken']], ['Sun', 20, 18, ['Callum', '', 'Jo', 'Skye']],
  ].map(([day, date, wind, names]) => ({ day, date, wind, slots: names.map(name => ({ name, mine: false })) }))
  const LONG = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' }
  const hill = h('canvas', { id: 'hill', 'aria-hidden': 'true' }), days = $('#days'); days.append(hill)
  // The week's wind, drawn as the ridge they will be standing on.
  board(hill, (g, w, tall, ink) => {
    const step = w / 7, at = x => { const p = clamp(x / step - .5, 0, 6), i = Math.min(5, Math.floor(p)), k = p - i, e = k * k * (3 - 2 * k); return WEEK[i].wind + (WEEK[i + 1].wind - WEEK[i].wind) * e }
    const top = x => tall - 8 - (at(x) / 90) * (tall - 20) - (Math.sin(x * .19) + Math.sin(x * .071) * 2) * 1.6
    g.fillStyle = ink.second; g.beginPath(); g.moveTo(0, tall); for (let x = 0; x <= w; x += 2) g.lineTo(x, top(x)); g.lineTo(w, tall); g.fill()
    g.fillStyle = ink.card; for (let x = 0; x <= w; x += 5) { const y = top(x), deep = Math.max(0, at(x) - 48) * .9; for (let j = 0; j < deep; j += 5) if ((x * 7 + j * 13) % 11 > j / 5) g.fillRect(x - j * .3, y + 2 + j, 2.6, 2.6) }
  })
  function show() {
    const open = WEEK.flatMap(({ day, slots }) => slots.flatMap(({ name, mine }, i) => name || mine ? [] : [[day, ROLES[i]]])), mine = WEEK.flatMap(({ slots }) => slots).filter(slot => slot.mine).length
    $('#rota-title').textContent = open.length ? `${open.length} ${open.length === 1 ? 'shift needs' : 'shifts need'} someone` : 'Every shift is covered'
    const [first] = open; $('#rota-note').textContent = `${first ? `${LONG[first[0]]} has no ${first[1].toLowerCase()}.` : 'Thank you. Sleep well.'}${mine ? ` You are on ${mine === 1 ? 'one shift' : `${mine} shifts`}.` : ''}`
  }
  for (const { day, date, wind, slots } of WEEK) {
    const column = h('div', { class: 'day', role: 'group', 'aria-label': `${LONG[day]} ${date} December` }, h('p', { class: 'date' }, h('b', {}, day), String(date), h('small', { 'data-hard': wind > 60 ? '' : null }, `${wind} km/h`)))
    slots.forEach((slot, i) => {
      if (slot.name) return column.append(h('p', { class: 'slot' }, h('small', {}, ROLES[i]), slot.name))
      const word = h('span'), button = h('button', { type: 'button', class: 'slot' }, h('small', {}, ROLES[i]), word)
      const paint = () => { word.textContent = slot.mine ? 'You' : 'Open'; button.setAttribute('aria-pressed', String(slot.mine)); button.setAttribute('aria-label', `${LONG[day]} ${ROLES[i].toLowerCase()}, ${slot.mine ? 'you. Hand it back' : 'open. Take it'}`) }
      button.addEventListener('click', () => { slot.mine = !slot.mine; paint(); show() }); paint(); column.append(button)
    })
    days.append(column)
  }
  show()
}
