import { HOUSE } from '../shell/colors.mjs'
// Four pots of color on the left, a printed page on the right, and the whole site in between.
import { contrast, hex } from '/src/color.mjs'
import { mountGlyph } from '/src/glyphs.mjs'
import { auditPalette, createPalette, decodePalette, paletteCSS, SEEDS } from '/src/palette.mjs'
import { SVG_NS } from '/src/icons.mjs'
import { pinFrame } from '/src/motion.mjs'
import { mountRange } from '/src/range.mjs'
import { runSprings, spring, stepSpring } from '/src/springs.mjs'
import { createSparkline } from '/src/table.mjs'
import { store } from '/shell/shell.mjs'
import { FLOOR, hold, LIGHT, linkFor, pour, readLink, sayColor, sayMoves, STARTS, stir, surprise } from './mix.mjs'

const $ = (query, from = document) => from.querySelector(query)
const make = (tag, props = {}, ...children) => {
  const node = document.createElement(tag)
  for (const [key, value] of Object.entries(props)) key in node && key !== 'role' ? node[key] = value : node.setAttribute(key, value)
  node.append(...children)
  return node
}
const sheet = () => { const made = new CSSStyleSheet(); document.adoptedStyleSheets = [...document.adoptedStyleSheets, made]; return made }
const over = color => contrast(color, '#FFFFFF') >= contrast(color, '#000000') ? '#FFFFFF' : '#000000'
const still = matchMedia('(prefers-reduced-motion: reduce)')
// Room kept clear inside a pot, in px: rim and name, then the sides.
const DOWN = [36, 58], ACROSS = [16, 16], inside = (share, [start, end]) => `calc(${start}px + ${share.toFixed(4)} * (100% - ${start + end}px))`
const NAMES = { paper: 'Paper', ink: 'Ink', accent: 'Accent', second: 'Second' }

// ---- What is in the pots, and how it got there -------------------------------
const past = []
let palette = createPalette(HOUSE), before, timer
const now = () => store.palette?.code ?? null
const put = (code, options) => code ? store.set(decodePalette(code), options) : store.clear()
/** Show a change at once. Nothing is remembered until the hand lets go. */
function live(seeds) { if (before === undefined) before = now(); store.set(seeds, { remember: false }) }
function keep() {
  clearTimeout(timer)
  if (before === undefined) return
  const from = before; before = undefined
  if (now() !== from) past.push(from)
  put(now())
}
const keepSoon = () => { clearTimeout(timer); timer = setTimeout(keep, 600) }
function go(code, words = '') { keep(); const from = now(); if (from !== code) past.push(from); put(code); say(words) }
function say(words, bad = false) { $('#said').textContent = words; $('#said').toggleAttribute('data-bad', bad) }
addEventListener('pagehide', keep)

const mixed = (side, name, color) => {
  const { dark, ...day } = palette.seeds
  return side === 'day' ? { ...day, [name]: color, ...(dark && { dark }) } : { ...day, dark: { ...palette.night, [name]: color } }
}

// ---- Pots -------------------------------------------------------------------
const paint = sheet(), pots = []
function createPot(side, name) {
  const id = `${side}-${name}`, title = side === 'day' ? NAMES[name] : `${NAMES[name]} at night`
  const map = make('canvas', { width: 36, height: 48 }), jar = make('div', { className: 'jar', role: 'slider', tabIndex: 0, 'aria-orientation': 'vertical', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': title },
    map, make('i', { className: 'ring' }), make('span', { className: 'jar-name' }, NAMES[name]), make('i', { className: 'prints' }))
  const code = make('input', { className: 'mb-input', type: 'text', spellcheck: false, autocomplete: 'off', maxLength: 7, 'aria-label': `${title} as a hex code` })
  const well = make('input', { type: 'color', 'aria-label': `${title} in your device’s color picker` })
  const mouth = make('i', { className: 'mouth' }), node = make('div', { className: 'pot', id: `pot-${id}` }, mouth, jar, make('div', { className: 'pot-codes' }, code, well))
  $(`#${side}`).append(node)

  const surface = pinFrame(mouth), tilt = spring(210, 9)
  const rock = dt => { const done = stepSpring(tilt, dt); surface.set({ rotate: `${done ? 0 : tilt.x.toFixed(2)}deg` }); tilt.t *= .8; return done && Math.abs(tilt.t) < .02 }

  let held = hold('#000000'), grab = null, frame = 0
  const change = next => { held = { ...next, hex: pour(next) }; live(mixed(side, name, held.hex)) }
  function drawMap() {
    const g = map.getContext('2d'), C = Math.max(held.C, FLOOR[name])
    // The map is laid out like the ring: clear of the rim, the name and the sides.
    const share = (at, count, size, [start, end]) => Math.min(1, Math.max(0, ((at + .5) / count * size - start) / (size - start - end)))
    for (let y = 0; y < 48; y++) for (let x = 0; x < 36; x++) {
      g.fillStyle = pour({ L: LIGHT[1] - share(y, 48, jar.clientHeight, DOWN) * (LIGHT[1] - LIGHT[0]), C, h: share(x, 36, jar.clientWidth, ACROSS) * Math.PI * 2 }); g.fillRect(x, y, 1, 1)
    }
  }
  const open = () => { drawMap(); jar.dataset.open = '' }, close = () => { delete jar.dataset.open }
  jar.addEventListener('pointerdown', event => {
    if (event.button) return
    keep(); jar.setPointerCapture(event.pointerId); open()
    grab = { x: event.clientX, y: event.clientY, last: event.clientX, from: held, box: jar.getBoundingClientRect() }
  })
  jar.addEventListener('pointermove', event => {
    if (!grab) return
    grab.to = [(event.clientX - grab.x) / (grab.box.width - ACROSS[0] - ACROSS[1]), (grab.y - event.clientY) / (grab.box.height - DOWN[0] - DOWN[1])]
    if (!still.matches) { tilt.t = Math.max(-9, Math.min(9, (event.clientX - grab.last) * 1.4)); runSprings(rock) }
    grab.last = event.clientX
    frame ||= requestAnimationFrame(() => { frame = 0; if (grab?.to) change(stir(grab.from, ...grab.to, FLOOR[name])) })
  })
  const drop = () => {
    if (!grab) return
    cancelAnimationFrame(frame); frame = 0
    if (grab.to) change(stir(grab.from, ...grab.to, FLOOR[name]))
    grab = null; close(); keep()
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) jar.addEventListener(type, drop)
  jar.addEventListener('keydown', event => {
    const by = event.shiftKey ? 4 : 1, [turn, lift] = { ArrowLeft: [-by / 72, 0], ArrowRight: [by / 72, 0], ArrowUp: [0, by / 72], ArrowDown: [0, -by / 72], Home: [0, -1], End: [0, 1] }[event.key] ?? []
    if (turn === undefined) return
    event.preventDefault(); if (!('open' in jar.dataset)) open()
    change(stir(held, turn, lift, FLOOR[name])); keepSoon()
  })
  jar.addEventListener('blur', () => { close(); keep() })

  code.addEventListener('input', () => { const color = hex(code.value); code.removeAttribute('aria-invalid'); if (color) live(mixed(side, name, color)) })
  code.addEventListener('change', () => {
    if (hex(code.value)) { say(''); keep(); draw() } else { code.setAttribute('aria-invalid', 'true'); say('That is not a color yet. Use six letters or digits, like #E0457B.', true) }
  })
  well.addEventListener('input', () => live(mixed(side, name, hex(well.value))))
  well.addEventListener('change', keep)

  return {
    draw() {
      const color = (side === 'day' ? palette.seeds : palette.night)[name], role = { paper: 'canvas', second: 'accent-secondary' }[name] ?? name
      if (held.hex !== color) held = hold(color)
      const printed = palette[side === 'day' ? 'light' : 'dark'][role]
      jar.setAttribute('aria-valuenow', Math.round(held.L * 100)); jar.setAttribute('aria-valuetext', `${sayColor(color)}, ${color}`)
      jar.toggleAttribute('data-moved', printed !== color)
      if (document.activeElement !== code || hex(code.value) !== color) { code.value = color; code.removeAttribute('aria-invalid') }
      well.value = color.toLowerCase()
      const y = 1 - (held.L - LIGHT[0]) / (LIGHT[1] - LIGHT[0])
      return `#pot-${id} { --paint: ${color}; --on: ${over(color)}; --prints: ${printed}; --x: ${inside(held.h / Math.PI / 2, ACROSS)}; --y: ${inside(Math.min(1, Math.max(0, y)), DOWN)}; }`
    },
  }
}
for (const side of ['day', 'night']) for (const name of SEEDS) pots.push(createPot(side, name))

// ---- Starting points ----------------------------------------------------------
sheet().replaceSync(STARTS.map(({ code, seeds }) => `.start[value='${code}'] { background: ${seeds.paper}; color: ${seeds.ink}; --one: ${seeds.accent}; --two: ${seeds.second}; }`).join('\n'))
for (const { name, code } of STARTS) $('#starts').append(make('button', { className: 'start', type: 'button', value: code }, make('span', {}, name)))
$('#starts').addEventListener('click', ({ target }) => { const start = target.closest('.start'); if (start) go(start.value) })
$('#surprise').addEventListener('click', () => go(createPalette(surprise()).code))
$('#undo').addEventListener('click', () => { keep(); if (past.length) { put(past.pop()); say('') } })
$('#house').addEventListener('click', () => go(null, 'Back to the house colors.'))
$('#own-night').addEventListener('click', () => {
  const { dark, ...day } = palette.seeds
  go(createPalette(dark ? day : { ...day, dark: palette.night }).code)
})

// ---- One concert listing, printed twice -------------------------------------------
const PLACES = { stalls: ['Stalls', 24], balcony: ['Balcony', 18], standing: ['Standing', 12] }
const LATER = [['Salt Choir', [4, 9, 11, 18, 26, 31, 44], '41'], ['Tin Roof Radio', [2, 3, 9, 8, 15, 32, 60], '8'], ['The Long Ferry', [20, 38, 52, 61, 70, 74, 76], 'None']]
const order = { place: 'stalls', seats: 2, name: '', step: true, held: false, saved: false, said: '' }
const halves = ['light', 'dark'].map(mode => {
  const half = $('#listing').content.cloneNode(true).firstElementChild, form = $('form', half), { place, seats, name, step, hold: button, save } = form.elements
  half.dataset.mode = mode; $('.half-mode', half).textContent = mode === 'light' ? 'Light' : 'Dark'
  place.append(...Object.entries(PLACES).map(([value, [label, price]]) => make('option', { value }, `${label}, £${price}`)))
  $('tbody', half).append(...LATER.map(([act, sales, left]) => make('tr', { className: 'mb-table-row' }, make('th', { scope: 'row' }, act), make('td', {}, createSparkline(sales, { label: `Sales climbing to ${sales.at(-1)} a day` })), make('td', {}, left))))
  $('#sheet').append(half)
  seats.value = order.seats
  const range = mountRange(seats)
  mountGlyph($('canvas', half), { form: 'signal', count: 700, energy: .4 })
  const set = change => { Object.assign(order, { held: false, said: '' }, change); halves.forEach(({ draw }) => draw()) }
  form.addEventListener('input', () => set({ place: place.value, seats: seats.valueAsNumber, name: name.value, step: step.checked }))
  save.addEventListener('click', () => set({ held: order.held, said: order.said, saved: !order.saved }))
  form.addEventListener('submit', event => {
    event.preventDefault()
    if (order.held) return set({})
    if (!order.name.trim()) { set({ said: 'Add a name so the door can find you.' }); name.focus(); return }
    set({ held: true, said: `Held until 18:00 for ${order.name.trim()}${order.step ? ', by the step-free entrance' : ''}.` })
  })
  return {
    draw() {
      place.value = order.place; step.checked = order.step; if (name.value !== order.name) name.value = order.name
      if (seats.valueAsNumber !== order.seats) seats.value = order.seats
      range.sync()
      $('output', half).textContent = order.seats
      button.textContent = order.held ? 'Let them go' : `Hold ${order.seats === 1 ? 'a seat' : `${order.seats} seats`}, £${order.seats * PLACES[order.place][1]}`
      save.textContent = order.saved ? 'Saved' : 'Save'; save.setAttribute('aria-pressed', order.saved)
      $('.half-said', half).textContent = order.said
      name.toggleAttribute('aria-invalid', false); if (order.said && !order.held) name.setAttribute('aria-invalid', 'true')
    },
  }
})

// ---- Is it readable, said plainly ---------------------------------------------------
const ROLES = { ink: 'Headings and text', muted: 'Quiet text', 'cta-fg': 'Words on buttons', 'accent-text': 'Accent in small text', 'accent-secondary': 'Second in small text', accent: 'Accent in large shapes', 'line-strong': 'Edges of fields' }
const swatch = color => { const svg = document.createElementNS(SVG_NS, 'svg'), dot = document.createElementNS(SVG_NS, 'rect'); svg.setAttribute('viewBox', '0 0 1 1'); svg.setAttribute('aria-hidden', 'true'); dot.setAttribute('width', 1); dot.setAttribute('height', 1); dot.setAttribute('fill', color); svg.append(dot); return svg }
const floor = ratio => (Math.floor(ratio * 10) / 10).toFixed(1)
function drawReadout() {
  const rows = auditPalette(palette), failed = rows.filter(({ ok }) => !ok), close = rows.reduce((a, b) => b.ratio / b.target < a.ratio / a.target ? b : a), moves = sayMoves(palette)
  $('#verdict').textContent = failed.length
    ? `${failed.length} of ${rows.length} pairs are too close to read. Try a lighter or darker paper.`
    : `Yes. All ${rows.length} pairs are clear, in Light and in Dark. ${moves.length ? '' : 'Every color prints exactly as picked.'}`
  $('#verdict').dataset.ok = !failed.length
  $('#moves').replaceChildren(...moves.map(({ from, to, text }) => make('li', {}, make('span', { className: 'swap' }, swatch(from), '→', swatch(to)), make('span', {}, text, make('small', {}, `You picked ${from}. It prints as ${to}.`)))))
  $('#ratios').replaceChildren(...Object.entries(ROLES).map(([role, label]) => {
    const pair = ['light', 'dark'].map(theme => rows.find(row => row.role === role && row.theme === theme))
    return make('tr', {}, make('th', { scope: 'row' }, label), make('td', {}, String(pair[0].target)), ...pair.map(row => make('td', { className: 'ratio', 'data-mode': row.theme, 'data-role': role, 'data-closest': row === close }, floor(row.ratio))))
  }))
}

// ---- Copying --------------------------------------------------------------------------
const plain = () => { const side = set => `{ ${SEEDS.map(name => `${name}: '${set[name]}'`).join(', ')} }`, { dark } = palette.seeds; return dark ? `${side(palette.seeds).slice(0, -2)},\n  dark: ${side(dark)} }` : side(palette.seeds) }
const COPY = {
  css: () => ['CSS copied. For product use, copy JavaScript instead.', `${paletteCSS(palette)}\n`],
  js: () => ['JavaScript copied.', `import { createPaletteStore } from ${"'@misty-step/manaburn'"}\n\ncreatePaletteStore().set(${plain()})\n`],
  link: () => ['Link copied. It opens with these colors.', linkFor(palette.code, location.origin)],
}
document.querySelectorAll('[data-copy]').forEach(button => button.addEventListener('click', async () => {
  const [words, text] = COPY[button.dataset.copy](), box = $('#by-hand')
  try { await navigator.clipboard.writeText(text); box.hidden = true; $('#copied').textContent = words } catch { box.hidden = false; box.value = text; box.select(); $('#copied').textContent = 'Your browser would not copy it. The text is selected for you.' }
}))

// ---- Everything that follows the pots -------------------------------------------------------
function draw() {
  palette = store.palette ?? createPalette(HOUSE)
  paint.replaceSync(`${paletteCSS(palette, '.sheet, .ratio')}\n${pots.map(pot => pot.draw()).join('\n')}`)
  document.querySelectorAll('.start').forEach(start => start.setAttribute('aria-pressed', start.value === now()))
  const at = document.activeElement
  $('#undo').disabled = !past.length; $('#house').disabled = !store.palette
  if (at?.disabled) $('#surprise').focus() // a spent button must not drop the keyboard
  $('#night-how').textContent = palette.seeds.dark ? 'Chosen by you.' : palette.light.canvas === palette.dark.canvas ? 'Your paper is already dark, so night keeps it.' : 'Worked out for you.'
  $('#own-night').textContent = palette.seeds.dark ? 'Work it out for me' : 'Choose it yourself'
  $('#css').textContent = paletteCSS(palette)
  drawReadout()
}
store.subscribe(draw)
function follow() {
  const { state, seeds } = readLink(location.hash)
  if (state === 'none') return
  // The link has done its work. Left in place, a reload would undo whatever came after it.
  history.replaceState(null, '', location.pathname)
  if (state === 'good') go(createPalette(seeds).code, 'These colors came with the link. Undo brings yours back.')
  else say('That link has no complete palette in it, so nothing changed. Ask for it again, or start from a pot.', true)
}
addEventListener('hashchange', follow)
draw(); halves.forEach(half => half.draw()); follow()
