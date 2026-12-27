import { mountInk, mountPress, SALT_MURMUR } from '../../src/ink.mjs'
import { createSound, mountSoundToggle } from '../../src/sound.mjs'
import { createIcon } from '../../src/icons.mjs'
import { pinFrame } from '../../src/motion.mjs'
import { createPaletteStore } from '../../src/palette.mjs'
import { createTheme } from '../../src/theme.mjs'
import { runSprings, snapSpring, spring, stepSpring } from '../../src/springs.mjs'

const query = new URLSearchParams(location.search), kind = query.has('app') ? 'app' : 'game', root = document.documentElement
const $ = selector => document.querySelector(selector), clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
createPaletteStore()
/** One of the six, or `site`: the palette you made for the whole site. */
function wear(id) {
  document.mbPaletteSheet.disabled = id !== 'site'
  if (id === 'site') delete root.dataset.mbPalette; else root.dataset.mbPalette = id
}
wear(/^[a-z]+$/.test(query.get('palette') ?? '') ? query.get('palette') : 'cobalt')
// Only the craft page's frame shows this. Its own address leads there.
if (window.top === window) location.replace('../#play')
document.body.dataset.kind = kind
createTheme()

function h(tag, attrs = {}, ...kids) {
  const node = document.createElement(tag)
  for (const [key, value] of Object.entries(attrs)) {
    if (value === false || value == null) continue
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value)
    else if (key === 'text') node.textContent = value
    else node.setAttribute(key, value === true ? '' : value)
  }
  node.append(...kids.filter(Boolean)); return node
}
const box = node => { const r = node.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, cx: r.x + r.width / 2, cy: r.y + r.height / 2 } }
const pan = x => clamp(x / innerWidth * 2 - 1, -1, 1) * .7

let flat = false, paint = () => [], waiting = false, demo = 0
// The same remembered choice as the craft page, so a mute there holds here too.
const speaker = createSound({ kind, key: 'craft', semis: kind === 'game' ? 0 : -5 })
const play = (name, options) => { if (!flat) speaker.play(name, options) }
mountSoundToggle($('#sound'), speaker)
const ink = mountInk($('#ink'), {
  paint: g => paint(g), waiting: () => waiting || performance.now() < demo,
  quiet: () => [...document.querySelectorAll('[data-quiet]')].filter(node => node.offsetWidth).map(node => { const b = box(node); return { x: b.x - 4, y: b.y - 2, w: b.w + 8, h: b.h + 4 } }),
})
$('header p').dataset.quiet = $('#sound').dataset.quiet = ''

/** A button that sinks, ripples the ink under it and sounds its own note. */
function button(text, { step, act, name = 'mb-pill', label, primary }) {
  const node = h('button', { type: 'button', class: name, text, 'aria-label': label, 'data-craft-primary': primary, onclick: act })
  mountPress(node, () => ink.motion)
  node.addEventListener('pointerdown', event => { ink.touch(event.clientX, event.clientY, .8); play('tap', { i: step, v: .85, pan: pan(event.clientX) }) })
  node.addEventListener('keydown', event => { if (event.key === 'Enter' && event.repeat) event.preventDefault(); else if (event.key === 'Enter') { const b = box(node); ink.touch(b.cx, b.cy, .8); play('tap', { i: step, v: .85 }) } })
  return node
}
const say = text => { if ($('#live').textContent !== text) $('#live').textContent = text }

/* ---- Guess the year ---- */
const ROUNDS = [
  { year: 1889, clues: ['A playing-card maker called Nintendo opens in Kyoto.', 'North and South Dakota become states.', 'The Wall Street Journal prints its first issue.', 'Van Gogh paints The Starry Night.', 'The Eiffel Tower opens in Paris.'] },
  { year: 1922, clues: ['Insulin is first given to a patient.', 'Ulysses is published in Paris.', 'The BBC is founded.', 'The Soviet Union is formed.', 'Tutankhamun’s tomb is found.'] },
  { year: 1969, clues: ['The first message crosses ARPANET.', 'Concorde makes its first flight.', 'Sesame Street goes on air.', 'Half a million people reach Woodstock.', 'Two people walk on the Moon.'] },
]
function game() {
  $('#name').textContent = 'Guess the year'; $('#line').textContent = 'Five clues'
  let round = 0, s
  const deal = () => { s = { ...ROUNDS[round % ROUNDS.length], lo: 1800, hi: 2000, value: 1900, shown: 1, tries: 0, over: false, note: '' } }
  const clue = h('h1'), older = h('ul'), lead = h('div', { class: 'clues' }, h('div', { 'data-quiet': true }, clue, older)), scrub = h('div', { class: 'scrub', role: 'slider', tabindex: '0', 'aria-label': 'Year' })
  const note = h('p', { 'data-quiet': true }), range = h('span', { class: 'range', 'data-quiet': true })
  const go = button('', { step: 4, name: 'mb-pill go', primary: true, act: () => s.over ? (round++, deal(), play('settle'), draw()) : guess() })
  const less = button('−1', { step: 0, name: 'mb-pill quiet step', label: 'One year earlier', act: () => move(-1) }), more = button('+1', { step: 2, name: 'mb-pill quiet step', label: 'One year later', act: () => move(1) })
  $('main').append(lead, scrub, h('div', { class: 'foot' }, note, h('div', { class: 'acts' }, less, go, more), range))

  function move(by, x = innerWidth / 2) {
    const next = clamp(s.value + by, s.lo, s.hi); if (waiting || s.over || next === s.value) return
    s.value = next; s.note = ''; play('tap', { i: Math.round((next - s.lo) / Math.max(1, s.hi - s.lo) * 9), v: .3, pan: pan(x), tick: true }); draw()
  }
  function guess() {
    if (waiting) return
    waiting = true; s.tries++; s.note = `Checking ${s.value}`; play('confirm', { v: .7 }); draw()
    setTimeout(() => {
      waiting = false; const b = box(scrub), { value, year } = s
      if (value === year) { s.over = true; s.note = `${year}! You got it in ${s.tries}.`; play('chime'); for (const x of [.2, .5, .8]) ink.touch(b.x + b.w * x, b.cy, 1.5) } else {
        const later = value < year; play('error'); ink.touch(later ? b.x : b.x + b.w, b.cy, 1.6)
        if (later) s.lo = value + 1; else s.hi = value - 1
        if (s.tries === s.clues.length) { s.over = true; s.value = year; s.note = `It was ${year}.` } else { s.shown++; s.value = clamp(value + (later ? 1 : -1), s.lo, s.hi); s.note = `${later ? 'Later' : 'Earlier'} than ${value}.` }
      }
      draw()
    }, 900)
  }
  scrub.addEventListener('pointerdown', event => {
    if (waiting || s.over || !event.isTrusted) return
    scrub.setPointerCapture(event.pointerId); ink.touch(event.clientX, event.clientY); play('tap', { i: 2, v: .85, pan: pan(event.clientX) })
    let last = event.clientX, store = 0; const pixels = clamp(scrub.clientWidth * .8 / (s.hi - s.lo + 1), 2.2, 26), life = new AbortController(), { signal } = life
    scrub.addEventListener('pointermove', next => { store += next.clientX - last; last = next.clientX; const by = Math.trunc(store / pixels); if (by) { store -= by * pixels; move(by, last); ink.touch(next.clientX, next.clientY, .16) } }, { signal })
    for (const type of ['pointerup', 'pointercancel']) scrub.addEventListener(type, () => { life.abort(); play('settle', { v: .5, pan: pan(last) }) }, { signal })
  })
  scrub.addEventListener('keydown', event => { const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10, Home: -999, End: 999 }[event.key]; if (by) { event.preventDefault(); move(by) } })
  paint = g => {
    const b = box(scrub), text = String(s.value), room = Math.min(b.h - 24, 460); let size = room * 1.34
    const face = () => { g.font = `600 ${size}px 'IBM Plex Sans', sans-serif` }
    face(); const wide = g.measureText(text).width; if (wide > b.w - 20) { size *= (b.w - 20) / wide; face() }
    g.textAlign = 'center'; const m = g.measureText(text); g.fillText(text, b.cx, b.cy + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); return []
  }
  function draw() {
    const [now, ...before] = s.clues.slice(0, s.shown).reverse()
    clue.textContent = now; older.replaceChildren(...before.map(text => h('li', { text })))
    go.textContent = s.over ? 'Next year' : `Guess ${s.value}`; go.setAttribute('aria-disabled', waiting); less.disabled = more.disabled = s.over; for (const step of [less, more]) step.setAttribute('aria-disabled', waiting)
    range.textContent = `${s.lo} to ${s.hi}`; note.textContent = s.note || 'Drag the number'; note.dataset.tone = /than|was/.test(s.note) ? 'bad' : ''
    for (const [key, value] of [['valuemin', s.lo], ['valuemax', s.hi], ['valuenow', s.value]]) scrub.setAttribute('aria-' + key, value)
    if (s.note) say(s.note); ink.retarget()
  }
  deal(); draw()
}

/* ---- Release queue ---- */
function app() {
  document.title = 'Release queue · Manaburn'; $('#name').textContent = 'Release queue'; $('#line').textContent = 'Example data'
  const title = h('h1', { 'data-quiet': true }), note = h('p', { 'data-quiet': true, tabindex: '-1' }), rows = h('div', { class: 'rows' }), done = { shipping: 'Shipping', live: 'Live', held: 'On hold' }
  const again = button('Start again', { step: 2, name: 'mb-pill quiet', act: () => { const held = document.activeElement === again; play('settle'); deal(); if (held) list[0].ship.focus() } }); $('main').append(h('div', { class: 'lead' }, title, note), rows)
  let list = [], message = ''
  
  function deal() {
    message = ''
    list = [['Faster answer review', 'Reader', true], ['Larger year picker', 'Quiz', true], ['Friendlier room names', 'Parlor', false], ['Quieter record button', 'Recorder', true]].map(([change, name, ok], i) => {
      const item = { change, name, ok, i, status: 'open', x: spring(300, 25) }
      item.ship = button('Ship', { step: 4, act: () => ship(item), label: `Ship ${name}`, primary: i === 0 }); item.hold = button('Hold', { step: 1, name: 'mb-pill quiet', act: () => hold(item), label: `Hold ${name}` })
      item.end = h('div', { class: 'end' }); item.word = h('div', { class: 'end' }); item.over = h('div', { class: 'face over', 'aria-hidden': 'true' }, h('p', {}, h('strong', { text: name }), change), item.word)
      item.node = h('div', { class: 'row' }, h('div', { class: 'face' }, h('p', { 'data-quiet': true }, h('strong', { text: name }), change, !ok && h('em', {}, createIcon('alert', { size: 18 }), 'Check failed')), item.end), item.over)
      item.mask = pinFrame(item.over); item.node.addEventListener('pointerdown', event => drag(item, event)); return item
    })
    rows.replaceChildren(...list.map(item => item.node)); draw(); list.forEach(cut)
  }
  const cut = item => item.mask.set({ clipPath: `inset(0 ${100 - clamp(item.x.x, 0, 100)}% 0 0)` })
  function run(item, to) {
    item.x.t = to; const { stiffness, damping } = ink.motion; item.x.k = stiffness; item.x.c = damping
    if (reduced.matches) { snapSpring(item.x, to); cut(item); return ink.retarget() }
    item.task ??= dt => { if (item.dragging) return true; const rest = stepSpring(item.x, dt); if (rest) snapSpring(item.x, item.x.t); cut(item); ink.retarget(); return rest }
    runSprings(item.task)
  }
  // Ink follows the finger. Let go early and it runs back.
  function drag(item, event) {
    if (event.target.closest('button') || item.status !== 'open' || !event.isTrusted) return
    item.node.setPointerCapture(event.pointerId); ink.touch(event.clientX, event.clientY); play('tap', { i: item.i, v: .85, pan: pan(event.clientX) })
    const start = event.clientX, life = new AbortController(), { signal } = life; let mark = 0; item.dragging = true
    item.node.addEventListener('pointermove', next => {
      snapSpring(item.x, clamp((next.clientX - start) / item.node.clientWidth * 170, -45, 100)); const tick = Math.round(item.x.x / 9)
      if (tick !== mark) { mark = tick; play('tap', { i: tick, v: .28, pan: pan(next.clientX), tick: true }) } cut(item); ink.retarget()
    }, { signal })
    for (const type of ['pointerup', 'pointercancel']) item.node.addEventListener(type, () => { life.abort(); item.dragging = false; const at = item.x.x; if (type === 'pointerup' && at > 55) ship(item); else if (type === 'pointerup' && at < -26) hold(item); else run(item, 0) }, { signal })
  }
  // Each row decides for itself, so one still shipping never blocks the next.
  function ship(item) {
    if (item.status !== 'open') return
    if (!item.ok) { message = `${item.name} failed a check, so it can’t ship. Hold it for now.`; play('error'); if (item.x.x < 30 && !reduced.matches) item.x.x = 34; run(item, 0); return draw() }
    const held = item.node.contains(document.activeElement)
    item.status = 'shipping'; message = `Shipping ${item.name}`; play('confirm', { v: .7 }); run(item, 100); draw(); if (held) follow(item, 'ship')
    setTimeout(() => {
      // The last row has nowhere to go but the message, then Start again.
      const waited = document.activeElement === note
      const news = `${item.name} is live.`; item.status = 'live'; if (!/failed/.test(message)) message = news
      play('chime'); const b = box(item.node); ink.touch(b.cx, b.cy, 1.8); draw(); say(news); if (waited) follow(item, 'ship')
    }, 1100)
  }
  function hold(item) { if (item.status !== 'open') return; const held = item.node.contains(document.activeElement); item.status = 'held'; message = `${item.name} is on hold.`; play('settle'); run(item, 0); draw(); if (held) follow(item, 'hold') }
  /** Keyboard focus goes to the same action on the next open row. */
  function follow(from, action) {
    const next = [...list.slice(from.i + 1), ...list.slice(0, from.i)].find(item => item.status === 'open')
    ;(next ? next[action] : again.isConnected ? again : note).focus()
  }
  paint = () => list.flatMap(item => {
    const b = box(item.node), x = item.x.x
    return x > .5 ? [{ ...b, w: b.w * Math.min(1, x / 100), tint: item.status === 'live' ? 1 : 0 }] : x < -.5 ? [{ ...b, x: b.x + b.w * (1 + x / 100), w: -b.w * x / 100, v: .5 }] : []
  })
  function draw() {
    const left = list.filter(item => item.status === 'open').length, busy = list.filter(item => item.status === 'shipping').length; waiting = busy > 0
    title.textContent = left ? `${left} to decide` : busy ? `Last ${busy > 1 ? busy : 'one'}` : 'All decided'; note.textContent = message || 'Drag a row right to ship, left to hold.'; note.dataset.tone = /failed/.test(message) ? 'bad' : ''
    for (const item of list) {
      item.node.dataset.status = item.status; const open = item.status === 'open', last = !left && !waiting && item.i === 3
      // Putting a button back where it already is would still drop its focus.
      if (!open) item.end.replaceChildren(last ? again : h('span', { 'data-quiet': true, text: done[item.status] })); else if (!item.ship.isConnected) item.end.replaceChildren(item.ship, item.hold)
      item.word.textContent = last ? '' : done[item.status] ?? 'Ship'
    }
    if (message) say(message); ink.retarget()
  }
  deal()
}
kind === 'app' ? app() : game()

/** What the craft page can change while this specimen runs. */
window.specimen = {
  kind, ink, wear, sound: speaker, defaults: SALT_MURMUR,
  /** Retune and show it: a ripple from the middle, or a moment of waiting. */
  tune(change, show) { ink.set(change); if (show === 'swell') { demo = performance.now() + 2600; ink.wake() } else if (show) ink.touch(innerWidth / 2, innerHeight * .55, 1.4) },
  flatten(on) { flat = on; root.classList.toggle('flat', on) },
}
