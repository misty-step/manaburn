import { store } from '/shell/shell.mjs'
import { mountGlyph } from '/src/glyphs.mjs'
import { createSound } from '/src/sound.mjs'
import { createPalette, paletteCSS } from '/src/palette.mjs'
import { pop } from '/src/tactile.mjs'
import { clock, depth, town } from './town.mjs'

const $ = (sel, root = document) => root.querySelector(sel), $$ = (sel, root = document) => [...root.querySelectorAll(sel)]
const el = (tag, props = {}, ...kids) => { const node = Object.assign(document.createElement(tag), props); node.append(...kids); return node }
const live = new CSSStyleSheet(); document.adoptedStyleSheets = [...document.adoptedStyleSheets, live]
const sound = createSound({ kind: 'app', key: 'quay' }), calm = matchMedia('(prefers-reduced-motion: reduce)')

for (const sign of $$('.roof canvas')) mountGlyph(sign, { form: sign.dataset.form, count: 900, sound })
const wave = mountGlyph($('.wave canvas'), { form: 'signal', count: 1100, energy: .25, sound })
const sea = mountGlyph($('.sea > canvas'), { form: 'caustic', count: 2600, tempo: .7, interactive: false })

// ---- The evening ------------------------------------------------------------
const slider = $('#late'), lamps = $('#lamps'), told = {}
let now, line = ''
const say = (name, text) => { for (const node of $$(`[data-say="${name}"]`)) if (node.textContent !== text) { node.textContent = text; if (line) { const place = node.closest('.place'); if (place) changed.add(place) } } }
let changed = new Set()

function draw() {
  now = town(Number(slider.value), Number(lamps.value)); changed = new Set()
  live.replaceSync(`:root{--late:${now.late};--lamps:${lamps.value};--sailed:${now.ticket.sailed.toFixed(3)}}`)
  say('docks', clock(now.docks)); say('status', now.status)
  $$('#arrivals li').forEach((row, i) => {
    const { due, now: at, berth } = now.office.rows[i]
    say(`due${i}`, at === due ? '' : clock(due)); say(`at${i}`, clock(at)); say(`berth${i}`, String(berth)); row.toggleAttribute('data-late', at !== due)
  })
  say('water', now.office.note)
  say('oven', clock(now.bakery.ovenAt)); say('rolls', `${now.bakery.rolls} rolls, ${now.bakery.waiting} for people waiting on the pier`)
  const trays = $('.trays'); if (trays.childElementCount !== now.bakery.rolls) trays.replaceChildren(...Array.from({ length: now.bakery.rolls }, (_, i) => el('i', { className: i < 48 ? '' : 'extra' })))
  $('#patients').replaceChildren(...now.clinic.list.map(({ who, why, at, boat }) => { const row = el('li', {}, el('b', { className: 'num', textContent: clock(at) }), el('span', {}, el('b', { textContent: who }), el('small', { textContent: boat ? `${why}, on the boat` : why }))); if (boat) row.dataset.boat = ''; return row }))
  say('stays', now.clinic.stays ? 'Nurse stays past 20:00' : now.clinic.moved ? 'Ada moves, the others come first' : 'Everyone as booked')
  const { songs, report } = now.radio, shown = songs.slice(0, songs.length > 3 ? 2 : 3)
  $('#songs').replaceChildren(...(shown.length ? shown : [{ name: 'No gap to fill', at: now.docks }]).map(({ name, at }) => el('li', {}, el('span', { textContent: name }), el('span', { className: 'num', textContent: clock(at) }))), ...(songs.length > 3 ? [el('li', {}, el('span', { textContent: `and ${songs.length - 2} more songs` }))] : []))
  say('report', `Harbour report at ${clock(report)}`)
  const X = m => (m - 1020) / 200 * 300, Y = d => 100 - (d - 2.6) / 2 * 92
  $('.p-tide .mark').setAttribute('cx', X(now.docks)); $('.p-tide .mark').setAttribute('cy', Y(now.tide.water)); $('.p-tide .curve').setAttribute('d', Array.from({ length: 41 }, (_, i) => `${i ? 'L' : 'M'}${(i * 7.5).toFixed(1)} ${Y(depth(1020 + i * 5)).toFixed(1)}`).join(''))
  say('depth', `${now.tide.water.toFixed(1)} m`); say('deep', now.tide.deep ? 'Deep enough for berth 1' : 'Too shallow. Use berth 2')
  say('desk', now.library.dropBox ? 'Use the drop box' : `Open until ${clock(now.library.closes)}`); say('fine', now.library.dropBox ? 'The desk shuts at 18:30. No fine tonight.' : now.library.closes > 1110 ? 'Staying late for one book.' : 'Closing on time.')
  say('soup', clock(now.inn.soup)); say('keys', now.inn.box ? 'Leave the keys in the lamp box' : 'Hand over the keys at the door')
  say('off', clock(now.power.off)); say('energy', `${now.power.energy.toFixed(1)} kWh, £${now.power.cost.toFixed(2)}`)
  say('bus', `Bus 4 leaves at ${clock(now.ticket.bus)}`); say('spare', `${now.ticket.spare} minutes to walk to the stop`)
  for (const button of $$('[data-tell]')) { const done = told[button.dataset.tell] === now.docks; button.toggleAttribute('data-done', done); button.textContent = done ? button.dataset.sent : told[button.dataset.tell] ? button.dataset.again : button.dataset.first }
  line = `${now.status === 'On time' ? 'The boat is on time' : `The boat is ${now.status}`}. It docks at ${clock(now.docks)}.`
  $('#log').value = line; slider.setAttribute('aria-valuetext', line)
}
draw()
let heard = now.late
slider.addEventListener('input', () => {
  $('.sea').classList.add('moved'); draw()
  if (now.late === heard) return
  const box = $('.sea').getBoundingClientRect(); sea.poke(box.width * (.12 + now.late / 90 * .74), box.height * .55, .7)
  sound.play('tap', { i: 9 - Math.round(now.late / 10), v: .4, tick: true }); heard = now.late
  // News travels along the quay, one roof at a time.
  if (!calm.matches) $$('.place').forEach((place, i) => { if (changed.has(place)) for (const node of $$('[data-pulse]', place)) node.animate([{ translate: '0 -7px', color: 'var(--mb-accent-text)' }, {}], { duration: 420, delay: i * 45, easing: 'cubic-bezier(.23,1,.32,1)', fill: 'backwards' }) })
})
lamps.addEventListener('input', draw)
for (const button of $$('[data-tell]')) button.addEventListener('click', () => { told[button.dataset.tell] = now.docks; draw(); pop(button); sound.play('confirm', { v: .5 }) })
const row = $('.row'), walk = way => row.scrollBy({ left: way * innerWidth * .6, behavior: calm.matches ? 'auto' : 'smooth' })
$('#left').addEventListener('click', () => walk(-1)); $('#right').addEventListener('click', () => walk(1))

// ---- The radio is the only thing on the quay that makes a noise by itself ---
const air = $('#air'); let playing = 0, beat = 0
const TUNE = [0, 4, 7, 4, 9, 7, 5, 2, 0, 4, 5, 9, 7, 4, 2, 4]
function onAir(on) {
  clearInterval(playing); playing = 0; air.setAttribute('aria-pressed', String(on)); air.textContent = on ? 'Turn it down' : 'Listen in'
  wave.set({ energy: on ? .95 : .25 }); sound.set(on, { remember: false })
  if (on) playing = setInterval(() => { if (document.hidden) return; const i = TUNE[beat % TUNE.length]; if (beat % 8 !== 5) sound.play('tap', { i, v: beat % 4 ? .32 : .5, pan: beat % 2 ? .3 : -.3 }); if (beat % 8 === 0) sound.play('settle', { v: .4 }); beat++ }, 290)
}
air.addEventListener('click', () => onAir(!playing))

// ---- Paint the town -----------------------------------------------------------
const POTS = { sorrel: ['#F6DFD3', '#3A1420', '#B4233C', '#2E6B5B'], brass: ['#F3E3A6', '#1D2A22', '#8A5A00', '#1F5E8C'], fjord: ['#D3E6EE', '#0E2A3B', '#0F6E93', '#B4472C'], ink: ['#2A1B52', '#F5E8FF', '#FF9C5B', '#7DE0D0'], moss: ['#DDE5C8', '#1E2B16', '#4B6B12', '#9A3B62'] }
const seeds = ([paper, ink, accent, second]) => ({ paper, ink, accent, second }), pots = new CSSStyleSheet()
pots.replaceSync(Object.entries(POTS).map(([name, four]) => paletteCSS(createPalette(seeds(four)), `:root .pot-${name}`)).join('\n')); document.adoptedStyleSheets = [...document.adoptedStyleSheets, pots]
const buttons = $$('.pots button'), codes = Object.fromEntries(Object.entries(POTS).map(([name, four]) => [name, createPalette(seeds(four)).code]))
const press = () => { for (const button of buttons) button.setAttribute('aria-pressed', String(button.value ? store.palette?.code === codes[button.value] : !store.palette)) }
for (const button of buttons) {
  mountGlyph($('canvas', button), { form: button.dataset.form, count: 700, interactive: false })
  button.addEventListener('click', () => { button.value ? store.set(seeds(POTS[button.value])) : store.clear(); sound.play('confirm', { v: .5 }) })
}
store.subscribe(press); press()
for (const sign of $$('.signs canvas')) mountGlyph(sign, { form: sign.dataset.form, count: 900, sound })
