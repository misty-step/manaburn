import { createIcon, SVG_NS } from '../src/icons.mjs'
import { CRAFT_CHECKS, checkCraft, contrast } from '../src/craft.mjs'
import { MOTION_PARAMETERS, SALT_MURMUR } from '../src/ink.mjs'
import { pinFrame } from '../src/motion.mjs'
import { mountRange } from '../src/range.mjs'
import { createSound, mountSoundToggle, renderSound } from '../src/sound.mjs'
import { runSprings, snapSpring, spring, stepSpring } from '../src/springs.mjs'
import { encodePalette, SEEDS } from '../src/palette.mjs'
import { store, theme } from '/shell/shell.mjs'
import { LETTERS } from './letters.mjs'
import { mountPress, SHEETS } from './press.mjs'

const $ = selector => document.querySelector(selector), clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const reduced = matchMedia('(prefers-reduced-motion: reduce)'), system = matchMedia('(prefers-color-scheme: dark)')
function h(tag, attrs = {}, ...kids) {
  const node = document.createElement(tag)
  for (const [key, value] of Object.entries(attrs)) {
    if (value === false || value == null) continue
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value)
    else if (key === 'text') node.textContent = value
    else node.setAttribute(key, value === true ? '' : value)
  }
  node.append(...kids.flat().filter(Boolean)); return node
}
const svg = (tag, attrs, ...kids) => { const node = document.createElementNS(SVG_NS, tag); for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value); node.append(...kids); return node }
const chip = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
const rgb = color => { chip.clearRect(0, 0, 1, 1); chip.fillStyle = color; chip.fillRect(0, 0, 1, 1); return [...chip.getImageData(0, 0, 1, 1).data].slice(0, 3) }

// `site` is the palette you made for the whole site. It joins the choices while one is active.
const OWN = ['Yours', 'Your palette', 'Your palette after dark']
const PALETTES = { slate: ['Slate', 'Cool paper, vermilion', 'Near black, coral'], volt: ['Volt', 'Electric yellow, violet', 'Black, electric yellow'], claret: ['Claret', 'White, oxblood', 'Wine, rose'], moss: ['Moss', 'Sage, forest', 'Night forest, lichen'], signal: ['Signal', 'Steel, safety orange', 'Graphite, orange'], cobalt: ['Cobalt', 'Ice blue, plotter ink', 'Deep navy, gold'] }
const sound = createSound({ kind: 'app', key: 'craft' })
mountSoundToggle($('#sound'), sound)

/* ---- The word: each letter flips to the next palette on that palette's own spring ---- */
{
  const FEEL = { volt: [260, 11], claret: [218, 28], moss: [46, 10.5], signal: [588, 32], cobalt: [80, 9.3], slate: [260, 21] }, START = [0, 1, 2, 3, 4, 5, 0, 1], host = $('#cells')
  const probes = Object.fromEntries(SHEETS.map(id => [id, h('i', { class: 'probe', 'data-mb-palette': id, hidden: true })])); host.after(h('div', { class: 'probes', hidden: true }, Object.values(probes)))
  let inks = {}
  const read = () => { inks = Object.fromEntries(SHEETS.map(id => { const now = getComputedStyle(probes[id]); return [id, [now.backgroundColor, now.color, now.outlineColor].map(color => rgb(color).map(v => v / 255))] })) }
  const cells = [...'manaburn'].map((letter, i) => {
    const canvas = h('canvas', { 'aria-hidden': 'true' }), ghost = svg('path', { class: 'ghost' }), path = svg('path', {})
    const face = h('span', { class: 'face' }, canvas, svg('svg', { viewBox: '-97.5 -160 195 230', 'aria-hidden': 'true' }, ghost, path)), pin = pinFrame(face), angle = spring(80, 9), at = n => SHEETS[((START[i] + n) % 6 + 6) % 6]
    const cell = { canvas, mirror: i > 4, id: at(0) }; let step = 0
    const wear = id => { cell.id = face.dataset.mbPalette = id; for (const shape of [ghost, path]) shape.setAttribute('d', LETTERS[id][letter]) }
    const name = () => cell.button.setAttribute('aria-label', `${letter}, ${PALETTES[at(step)][0]}`)
    function show() {
      const half = Math.round(angle.x / 180), id = at(half); if (cell.id !== id) { wear(id); redraw() }
      const tilt = angle.x - half * 180; if (Math.abs(tilt) < .05) pin.clear(); else pin.set({ transform: `rotateX(${tilt.toFixed(2)}deg)` })
    }
    const run = dt => { const rest = stepSpring(angle, dt); if (rest) snapSpring(angle, angle.t); show(); return rest }
    cell.turn = (by, loud) => {
      step += by; [angle.k, angle.c] = FEEL[at(step)]; if (reduced.matches) { snapSpring(angle, step * 180); show() } else { angle.t = step * 180; runSprings(run) }
      name(); if (loud) sound.play('tap', { i, pan: (i - 3.5) / 5 })
    }
    cell.start = () => { snapSpring(angle, -180); show(); angle.t = 0; [angle.k, angle.c] = FEEL[at(0)]; runSprings(run) }
    cell.button = h('button', { class: 'cell', type: 'button', tabindex: i ? '-1' : '0', onclick: () => cell.turn(1, true) }, face); wear(at(0)); name(); host.append(cell.button); return cell
  })
  host.addEventListener('keydown', event => {
    const i = cells.findIndex(cell => cell.button === document.activeElement), across = { ArrowRight: 1, ArrowLeft: -1 }[event.key], down = { ArrowDown: 1, ArrowUp: -1 }[event.key]; if (i < 0 || !across && !down) return
    event.preventDefault(); if (down) return cells[i].turn(down, true)
    const next = cells[(i + across + 8) % 8]; cells[i].button.tabIndex = -1; next.button.tabIndex = 0; next.button.focus()
  })
  read(); const redraw = mountPress(host, { inks: id => inks[id], cells: () => cells }), repaint = () => { read(); redraw() }
  theme.subscribe(repaint); store.subscribe(repaint); if (!reduced.matches) cells.forEach((cell, i) => setTimeout(cell.start, 120 + i * 75))
}

/* ---- One frame, shared by the playground and the checks ---- */
const SIZES = { desktop: [1440, 900], phone: [390, 844] }, query = new URLSearchParams(location.search), small = matchMedia('(max-width: 760px)')
const state = { kind: query.get('kind') === 'app' ? 'app' : 'game', view: small.matches ? 'phone' : 'desktop', palette: store.palette && [null, 'site'].includes(query.get('palette')) ? 'site' : PALETTES[query.get('palette')] ? query.get('palette') : 'cobalt', motion: { ...SALT_MURMUR } }
const stage = $('#stage'), frame = $('#frame'), sheet = new CSSStyleSheet(); document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
const page = () => frame.contentWindow?.specimen
function size() {
  const [w, tall] = SIZES[state.view], room = stage.clientWidth, desk = Math.round(room * 900 / 1440), high = small.matches ? (state.view === 'phone' ? Math.min(844, Math.round(room * 844 / 390)) : desk) : desk, k = Math.min(room / w, high / tall)
  sheet.replaceSync(`#stage { height: ${high}px; } #frame { width: ${w}px; height: ${tall}px; transform: translateX(${((room - w * k) / 2).toFixed(2)}px) scale(${k.toFixed(5)}); }`)
}
const paged = () => `specimen/?${state.kind}&palette=${state.palette}`
let ready
function load() {
  $('#full').href = paged(); $('#sound-note').textContent = state.kind === 'app' ? 'Apps start silent.' : reduced.matches ? 'Games start silent when your device asks for less motion.' : 'Games start with sound on, or silent if your device asks for less motion.'
  sound.kind = state.kind
  ready = new Promise(done => frame.addEventListener('load', () => {
    page().tune(state.motion); page().flatten(flat.getAttribute('aria-pressed') === 'true'); agree()
    // The speaker in the frame sets the same choice. A craft check's trial press does not.
    frame.contentDocument.querySelector('#sound').addEventListener('click', event => { if (!('craftTrial' in event.currentTarget.dataset)) sound.set(page().sound.on) })
    done()
  }, { once: true }))
  frame.contentWindow.location.replace(new URL(paged(), location.href))
}
// One speaker for the whole page: the frame always follows the page.
const agree = () => page()?.sound.set(sound.chosen ? sound.on : null, { remember: false })
sound.subscribe(agree)
const press = (group, value) => { for (const button of group.children) button.setAttribute('aria-pressed', String(button.dataset.value === value)) }
function remember() { const next = new URLSearchParams({ kind: state.kind, palette: state.palette }); history.replaceState(null, '', `?${next}${location.hash}`) }
function setView(view) { state.view = view; press($('#views'), view); size() }
const flat = $('#flat')
function choose(group, act) { group.addEventListener('click', event => { const button = event.target.closest('button'); if (!button) return; sound.play('tap', { i: [...group.children].indexOf(button) }); act(button.dataset.value) }) }
choose($('#kinds'), kind => { if (kind === state.kind) return; state.kind = kind; press($('#kinds'), kind); clearResults(); load(); remember() })
choose($('#views'), setView)
$('#swatches').append(...[['site', OWN], ...Object.entries(PALETTES)].map(([id, [name]]) => h('button', { type: 'button', 'data-value': id, 'data-mb-palette': id !== 'site' && id, hidden: id === 'site' && !store.palette, 'aria-label': name, title: name }, h('i'))))
choose($('#swatches'), setPalette)
function setPalette(id) {
  state.palette = id; press($('#swatches'), id); pick(id); $('#full').href = paged(); drawTokens(); clearResults(); remember()
  page()?.wear(id)
}
// Your palette is chosen the moment you make one, and steps aside when you clear it.
let dyed = Boolean(store.palette)
store.subscribe(palette => {
  const was = dyed; dyed = Boolean(palette); $('#swatches').firstElementChild.hidden = !dyed
  if (dyed !== was) setPalette(dyed ? 'site' : 'cobalt'); else if (state.palette === 'site') drawTokens()
})

/* ---- Nine ways to change the feel ---- */
const SPOKEN = { px: 'pixels', 'px/s': 'pixels per second', '/s': 'per second' }
const sliders = MOTION_PARAMETERS.map(({ key, label, min, max, step, unit, hint }) => {
  const input = h('input', { type: 'range', id: 'm-' + key, min, max, step, value: SALT_MURMUR[key], 'aria-describedby': 'h-' + key }), output = h('output', { for: 'm-' + key })
  $('#sliders').append(h('div', { class: 'slider', title: hint }, h('label', { for: 'm-' + key, text: label }), output, h('span', { class: 'mb-range' }, input), h('span', { class: 'mb-sr', id: 'h-' + key, text: hint })))
  const range = mountRange(input), draw = () => { output.textContent = `${input.valueAsNumber}${unit && ' ' + unit}`; input.setAttribute('aria-valuetext', unit ? `${input.valueAsNumber} ${SPOKEN[unit]}` : `${input.valueAsNumber} on a scale of ${min} to ${max}`); range.sync() }
  let shown = 0
  input.addEventListener('input', () => {
    draw(); state.motion[key] = input.valueAsNumber; const now = performance.now(), show = now - shown > 420 && (key === 'swell' ? 'swell' : 'ripple'); if (show) shown = now
    page()?.tune({ [key]: input.valueAsNumber }, show); sound.play('tap', { i: Math.round((input.valueAsNumber - min) / (max - min) * 9), v: .3, tick: true })
  })
  draw(); return { key, input, draw }
})
$('#tuner').addEventListener('reset', event => { event.preventDefault(); state.motion = { ...SALT_MURMUR }; for (const { key, input, draw } of sliders) { input.value = SALT_MURMUR[key]; draw() } page()?.tune(state.motion, 'ripple'); sound.play('settle') })
$('#tuner').addEventListener('submit', event => event.preventDefault())
const calm = () => { $('#still').hidden = !reduced.matches }; reduced.addEventListener('change', calm); calm()

/* ---- Five sounds, drawn from their own samples ---- */
// A muted card says so on its face and becomes the way to turn sound on.
let asking = null
function ask(card) {
  if (asking) { asking.classList.remove('ask'); asking.querySelector('b').textContent = asking.dataset.title; asking.querySelector('span span').textContent = asking.dataset.when }
  asking = card; $('#hear').classList.toggle('ask', Boolean(card)); if (!card) return
  card.classList.add('ask'); card.querySelector('b').textContent = 'Turn sound on'; card.querySelector('span span').textContent = `Press again to hear ${card.dataset.title}`
  $('#heard').textContent = 'Sound is off. Press the card again to turn it on.'
}
const hearing = () => { ask(null); $('#hear').textContent = sound.on ? 'Turn sound off' : 'Turn sound on'; $('#heard').textContent = sound.on ? 'Sound is on.' : 'Sound is off.' }
$('#hear').addEventListener('click', () => { sound.set(!sound.on); sound.play('confirm', { v: .8 }) }); sound.subscribe(hearing); hearing()
for (const [name, title, when] of [['tap', 'Press', 'You touch something'], ['settle', 'Settle', 'It comes to rest'], ['confirm', 'Confirm', 'Your choice is in'], ['chime', 'Chime', 'Good news arrives'], ['error', 'Error', 'That didn’t work']]) {
  const wave = svg('svg', { viewBox: '0 0 160 64', preserveAspectRatio: 'none', 'aria-hidden': 'true' })
  // A first press never changes the person's setting. Only pressing "Turn sound on" does.
  $('#sounds').append(h('button', { type: 'button', 'data-title': title, 'data-when': when, onclick: event => {
    const card = event.currentTarget
    if (!sound.on && card !== asking) return ask(card)
    if (!sound.on) sound.set(true)
    sound.play(name)
  } }, wave, h('span', {}, h('b', { text: title }), h('span', { text: when }))))
  renderSound(name).then(buffer => {
    const data = buffer.getChannelData(0); let end = data.length; while (end > 1 && Math.abs(data[end - 1]) < .004) end--
    const bars = Array.from({ length: 40 }, (_, i) => data.subarray(Math.floor(i / 40 * end), Math.floor((i + 1) / 40 * end)).reduce((top, v) => Math.max(top, Math.abs(v)), 0)), top = Math.max(...bars)
    wave.append(svg('path', { d: bars.map((v, i) => { const tall = Math.max(2, Math.sqrt(v / top) * 60); return `M${i * 4} ${(32 - tall / 2).toFixed(1)}h2.6v${tall.toFixed(1)}h-2.6z` }).join('') }))
  }, () => {})
}

/* ---- Checks: the same frame, at both sizes ---- */
const cells = {}
$('#results tbody').append(...CRAFT_CHECKS.map(({ id, name, promise }) => {
  const make = (view, label) => cells[`${id}-${view}`] = h('td', { 'data-size': label })
  return h('tr', {}, h('th', { scope: 'row' }, h('b', { text: name }), h('span', { text: promise })), make('desktop', 'Desktop'), make('phone', 'Phone'))
}))
let running = false
function clearResults() { if (running) return; for (const cell of Object.values(cells)) cell.replaceChildren(h('span', { 'data-pass': 'none', text: 'Not checked yet' })); $('#verdict').textContent = '' }
function setFlat(on) { flat.setAttribute('aria-pressed', String(on)); flat.textContent = on ? 'Put it back' : 'Flatten it'; page()?.flatten(on) }
clearResults()
const pause = ms => new Promise(done => setTimeout(done, ms))
async function run() {
  if (running) return
  clearResults(); running = true; const was = state.view, buttons = [$('#run'), flat, ...$('#kinds').children, ...$('#views').children, ...$('#swatches').children]
  for (const button of buttons) button.disabled = true
  stage.scrollIntoView({ block: 'center', behavior: reduced.matches ? 'auto' : 'smooth' })
  const all = []
  try {
    await ready
    for (const view of ['desktop', 'phone']) {
      $('#verdict').textContent = `Checking ${view}…`; setView(view); await pause(700); await frame.contentDocument.fonts.ready
      all.push(...await checkCraft(frame.contentWindow, { onResult({ id, pass, detail }) {
        cells[`${id}-${view}`].replaceChildren(h('span', { class: 'found', 'data-pass': pass === null ? 'none' : String(pass) }, createIcon(pass === null ? 'minus' : pass ? 'check' : 'x', { size: 24, label: pass === null ? 'Does not apply' : pass ? 'Pass' : 'Fail' }), h('span', { text: detail })))
      } }))
    }
    const counted = all.filter(result => result.pass !== null), good = counted.filter(result => result.pass).length
    $('#verdict').textContent = good === counted.length ? `All ${good} checks pass.` : `${counted.length - good} of ${counted.length} checks fail.`; sound.play(good === counted.length ? 'chime' : 'error')
  } catch (error) { $('#verdict').textContent = 'The check stopped. Try again.'; throw error } finally {
    running = false; setView(was); for (const button of buttons) button.disabled = false
    $('#check').scrollIntoView({ block: 'start', behavior: reduced.matches ? 'auto' : 'smooth' })
  }
}
$('#run').addEventListener('click', run)
flat.addEventListener('click', () => { const on = flat.getAttribute('aria-pressed') !== 'true'; setFlat(on); if (on) run(); else clearResults() })

/* ---- Palettes, read back from the page rather than typed twice ---- */
const ROLES = [['canvas', 'Background'], ['surface', 'Raised surface'], ['ink', 'Text', 'canvas'], ['muted', 'Quiet text', 'canvas'], ['line', 'Rule'], ['line-strong', 'Control edge', 'canvas'], ['accent', 'Accent', 'canvas'], ['accent-text', 'Accent text', 'canvas'], ['accent-secondary', 'Second accent', 'canvas'], ['cta-bg', 'Main button'], ['cta-fg', 'Main button text', 'cta-bg']]
const hex = color => '#' + color.map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase()
/** A ready-made family as the four colors the palette page starts from, for both themes. */
function seedsOf(id) {
  const [light, dark] = ['light', 'dark'].map(scheme => {
    const probe = h('i', { class: `seed is-${scheme}`, 'data-mb-palette': id, hidden: true }); document.body.append(probe)
    const now = getComputedStyle(probe), found = [now.backgroundColor, now.color, now.outlineColor, now.textDecorationColor].map(color => hex(rgb(color)))
    probe.remove(); return Object.fromEntries(SEEDS.map((seed, i) => [seed, found[i]]))
  })
  return { ...light, dark }
}
const side = (id, scheme, name, line) => h('span', { class: 'side ' + scheme, 'data-mb-palette': id }, h('strong', { text: name }), h('small', { text: line }), h('span', { class: 'plank' }, h('b', { text: 'Button' }), h('span', {}, h('i'), h('i'))))
$('#families').append(...Object.entries(PALETTES).map(([id, [name, line, night]]) => h('div', { class: 'kin' },
  h('button', { type: 'button', class: 'family', 'data-value': id, 'aria-label': `${name}: ${line}` }, side(id, 'light', name, line), side(id, 'dark', 'Dark', night)),
  h('a', { href: `/palettes/#p=${encodePalette(seedsOf(id))}`, text: `Change ${name}` }))))
function pick(id) { for (const button of document.querySelectorAll('.family')) button.setAttribute('aria-pressed', String(button.dataset.value === id)) }
$('#families').addEventListener('click', event => { const button = event.target.closest('.family'); if (button) { sound.play('tap', { i: 2 }); setPalette(button.dataset.value) } })
const colors = new CSSStyleSheet(); document.adoptedStyleSheets = [...document.adoptedStyleSheets, colors]
function drawTokens() {
  $('#tokens caption').textContent = (PALETTES[state.palette] ?? OWN)[0]
  const value = {}, holder = h('div', { hidden: true }); $('#tokens').after(holder)
  for (const scheme of ['light', 'dark']) {
    const probe = h('i', { class: 'is-' + scheme, 'data-mb-palette': state.palette !== 'site' && state.palette }); holder.append(probe)
    for (const [role] of ROLES) { colors.replaceSync(`#tokens + div i { border-left-color: var(--mb-${role}) !important; }`); value[`${role}-${scheme}`] = rgb(getComputedStyle(probe).borderLeftColor) }
  }
  holder.remove()
  colors.replaceSync(ROLES.flatMap(([role]) => ['light', 'dark'].map(scheme => `#tokens .${role}-${scheme} { --c: ${hex(value[`${role}-${scheme}`])}; }`)).join('\n'))
  $('#tokens tbody').replaceChildren(...ROLES.map(([role, name, on]) => h('tr', {}, h('th', { scope: 'row' }, h('span', { text: name }), h('code', { text: '--mb-' + role })), ['light', 'dark'].map(scheme => {
    const color = value[`${role}-${scheme}`]
    return h('td', { 'data-side': scheme === 'light' ? 'Light' : 'Dark' }, h('span', { class: `color ${role}-${scheme}` }, h('i'), h('span', { text: hex(color) }), on && h('small', { text: `${contrast(color, value[`${on}-${scheme}`]).toFixed(1)}:1 on ${on === 'canvas' ? 'background' : 'button'}` })))
  }))))
}

for (const button of document.querySelectorAll('.codes button')) button.addEventListener('click', async () => {
  const code = button.previousElementSibling, name = button.parentElement.querySelector('b').textContent
  try { await navigator.clipboard.writeText(code.textContent); button.textContent = 'Copied'; $('#copied').textContent = `${name} code copied.`; sound.play('confirm') } catch { getSelection().selectAllChildren(code); button.textContent = 'Selected' }
  setTimeout(() => { button.textContent = 'Copy' }, 1600)
})

// A desktop screen shrunk onto a phone has 12px targets, so phones only offer the phone view.
small.addEventListener('change', () => { if (small.matches && !running) setView('phone') })
new ResizeObserver(size).observe(stage)
press($('#kinds'), state.kind); press($('#views'), state.view); press($('#swatches'), state.palette); pick(state.palette); size(); drawTokens(); load()
