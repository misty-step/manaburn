// One glyph under the hand, eleven more waiting, and the same ink at work in small places.
import { mountField } from '/src/field.mjs'
import { GLYPH_FORMS, GLYPHS, mountGlyph } from '/src/glyphs.mjs'
import { mountRange } from '/src/range.mjs'
import { createSound, mountSoundToggle } from '/src/sound.mjs'
import { store, theme } from '/shell/shell.mjs'
import { formIn, GRAINS, snippet } from './forms.mjs'

const $ = query => document.querySelector(query)
const sound = createSound({ kind: 'app', key: 'glyphs' })
let form = formIn(location.hash) ?? 'signal'

// ---- The stage ----------------------------------------------------------------
const energy = $('#energy'), canvas = $('#stage'), power = () => energy.valueAsNumber / 100
mountRange(energy)
const stage = mountGlyph(canvas, { form, count: GRAINS.stage, energy: power(), sound })
canvas.removeAttribute('aria-hidden'); canvas.setAttribute('role', 'button'); canvas.tabIndex = 0
canvas.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); if (!event.repeat) stage.poke() } })
mountSoundToggle($('#sound'), sound)
const nameSound = () => { $('#sound-name').textContent = sound.on ? 'Sound on' : 'Sound off' }
sound.subscribe(nameSound)

const choices = GLYPH_FORMS.map(name => {
  const link = document.createElement('a'), small = document.createElement('canvas')
  link.href = `#${name}`; link.dataset.family = GLYPHS[name].family; link.append(small, GLYPHS[name].label); $('#choices').append(link)
  const glyph = mountGlyph(small, { form: name, count: GRAINS.choice, energy: .3, interactive: false })
  for (const [type, level] of [['pointerenter', .9], ['focus', .9], ['pointerleave', .3], ['blur', .3]]) link.addEventListener(type, () => glyph.set({ energy: level }))
  return { name, link, glyph }
})

// ---- The same glyph at work ------------------------------------------------------
const [busy, ear, quiet] = [24, 48, 96].map(size => mountGlyph($(`[data-size='${size}']`), { form, count: GRAINS[size], energy: .3, interactive: size === 96 }))
let job
$('#job').addEventListener('click', () => {
  const stop = Boolean(job); clearTimeout(job); job = 0
  $('#job-text').textContent = stop ? 'Sort the seed drawer' : 'Sorting 412 packets'; busy.set({ energy: stop ? .1 : 1 })
  if (!stop) job = setTimeout(() => { job = 0; busy.set({ energy: .1 }); $('#job-text').textContent = 'Sorted. Go again' }, 4200)
})
let hush
$('#note-text').addEventListener('input', () => { ear.set({ energy: 1 }); clearTimeout(hush); hush = setTimeout(() => ear.set({ energy: .15 }), 500) })
$('#note').addEventListener('submit', event => {
  event.preventDefault()
  const text = $('#note-text').value.trim()
  $('#note-said').textContent = text ? `Kept: “${text}”` : 'Type a note first.'
  if (text) { $('#note-text').value = ''; ear.poke() } else $('#note-text').focus()
})
$('#sight').addEventListener('click', () => {
  const list = $('#birds'), empty = !list.hidden
  if (empty) list.replaceChildren()
  else { const row = document.createElement('li'); row.textContent = `Grey heron, ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`; list.append(row) }
  list.hidden = empty; $('#sightings').hidden = !empty; $('#sight').textContent = empty ? 'Add a heron' : 'Clear the page'
})

// ---- Choosing ----------------------------------------------------------------------
function show() {
  const { label, motion, meaning } = GLYPHS[form]
  for (const glyph of [stage, busy, ear, quiet]) glyph.set({ form })
  canvas.setAttribute('aria-label', `${label}. ${motion}. Press to ripple it.`)
  $('#name').textContent = label; $('#motion').textContent = `${motion}.`; $('#meaning').textContent = `Use it for: ${meaning.toLowerCase()}`
  for (const { name, link, glyph } of choices) { name === form ? link.setAttribute('aria-current', 'true') : link.removeAttribute('aria-current'); glyph.recolor() }
  code()
}
const code = () => { $('#snippet').textContent = snippet(form, power(), sound.on) }
energy.addEventListener('input', () => { stage.set({ energy: power() }); code() })
addEventListener('hashchange', () => { const next = formIn(location.hash); if (next && next !== form) { form = next; show(); sound.play('settle', { v: .6 }) } })
sound.subscribe(code)
$('#copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('#snippet').textContent); $('#copied').textContent = 'Copied.' } catch { getSelection().selectAllChildren($('#snippet')); $('#copied').textContent = 'Your browser would not copy it. The code is selected for you.' }
})
nameSound(); show()

// ---- Page-sized water ------------------------------------------------------------------
const box = $('#field'), water = mountField(box, $('#field canvas'), theme.resolved, () => [])
const dye = () => {
  const palette = store.palette, pair = role => [palette.light[role], palette.dark[role]]
  water.setTheme(theme.resolved); water.setColors(palette ? { canvas: pair('canvas'), ink: pair('ink'), primary: pair('accent'), secondary: pair('accent-secondary') } : undefined)
}
theme.subscribe(dye); store.subscribe(dye); dye()
const inBox = event => { const { left, top } = box.getBoundingClientRect(); return [event.clientX - left, event.clientY - top] }
const pick = (name, from) => { water.setForm(name, from); for (const button of $('#fields').children) button.setAttribute('aria-pressed', button.value === name) }
$('#fields').addEventListener('click', event => { const button = event.target.closest('button'); if (button) { const at = button.getBoundingClientRect(), frame = box.getBoundingClientRect(); pick(button.value, [at.left + at.width / 2 - frame.left, at.top + at.height / 2 - frame.top]) } })
$('#water').addEventListener('pointermove', event => water.pointer(...inBox(event)))
$('#water').addEventListener('pointerleave', () => water.leave())
$('#water').addEventListener('pointerdown', event => { if (!event.target.closest('button')) water.poke(...inBox(event)) })
new IntersectionObserver(([entry]) => water.pause(!entry.isIntersecting)).observe(box)
pick('currents')
