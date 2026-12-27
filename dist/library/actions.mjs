import { createIcon } from '../src/icons.mjs'
import { createCadenceMark } from '../src/brand.mjs'

const option = (key, label, ...options) => ({ key, label, options })
const shape = option('shape', 'Shape', 'Pill', 'Rounded', 'Square')
const press = option('press', 'Press depth', 'Standard', 'Deep', 'Flat')
const surface = option('surface', 'Style', 'Primary', 'Secondary', 'Accent', 'Ghost')
const state = option('state', 'State', 'Ready', 'Disabled')
function node(tag, text = '', cls = '') {
  const el = document.createElement(tag)
  el.className = cls
  el.textContent = text
  return el
}

function pressDemo(stage, v) {
  const group = node('div', '', 'action-demo')
  group.dataset.shape = v.shape
  group.dataset.press = v.press
  const button = node('button', '', 'mb-pill' + (v.surface === 'Primary' ? '' : ' mb-pill-' + v.surface.toLowerCase()))
  button.type = 'button'
  button.disabled = v.state === 'Disabled'
  const message = node('span', '', 'mb-meta')
  message.setAttribute('role', 'status')
  group.append(button, message)
  stage.append(group)
  return { button, message }
}

// All four labels contribute to the same grid cell, even after the longest
// label wraps. Only the active one participates in the accessible name.
function button(stage, v, signal) {
  const { button, message } = pressDemo(stage, v)
  const labels = node('span', '', 'mb-action-labels')
  const ready = node('span', v.label === 'Long' ? 'Reserve two rye loaves for Saturday morning' : 'Reserve a loaf')
  if (v.label === 'With icon') ready.prepend(createIcon('plus'))
  const saving = node('span', 'Reserving')
  saving.prepend(createCadenceMark())
  const retry = node('span', 'Try again')
  const undo = node('span', 'Undo')
  labels.append(ready, saving, retry, undo)
  button.append(labels)
  let active, timer
  let fails = v.result === 'Error'
  function show(next, text = '') {
    active = next
    for (const label of labels.children) label.setAttribute('aria-hidden', String(label !== next))
    if (next === saving) {
      button.setAttribute('aria-busy', 'true')
      button.setAttribute('aria-disabled', 'true')
    } else {
      button.removeAttribute('aria-busy')
      button.removeAttribute('aria-disabled')
    }
    message.textContent = text
  }
  show(ready)
  button.onclick = () => {
    if (active === saving) return
    if (active === undo) return show(ready, 'Reservation removed')
    show(saving)
    timer = setTimeout(() => {
      if (fails) {
        fails = false
        show(retry, 'Couldn’t reach the bakery. Try once more.')
      } else {
        show(undo, 'Reserved for Saturday')
      }
    }, 900)
  }
  signal.addEventListener('abort', () => clearTimeout(timer), { once: true })
}

const range = { min: 160, max: 900, step: 20, unit: 'ms' }
const times = ['420']
for (let t = range.min; t <= range.max; t += range.step) {
  if (String(t) !== times[0]) times.push(String(t))
}
const settle = { key: 'settle', label: 'Ink settling time', options: times, range }

// Build once from the same finite set of values that shared links accept.
let timings
function accordion(stage, v) {
  const group = node('div', '', 'mb-accordion')
  if (v.reveal !== 'Plain') {
    if (!timings) {
      timings = new CSSStyleSheet()
      timings.replaceSync(times.map(ms =>
        '.mb-accordion[data-settle="' + ms + '"] { --mb-reveal-time: ' + ms + 'ms; }').join('\n'))
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, timings]
    }
    group.dataset.reveal = v.reveal === 'Dither' ? 'dither' : 'reading'
    group.dataset.settle = v.settle
  }
  const sections = [
    ['Can I bring a bicycle?', 'Yes. Wheel it on after the cars and lean it against the rail on the left. A bicycle travels free on every crossing.'],
    ['Do boats sail in high wind?', 'Most days they do. When the gusts pass forty knots we wait, and we text everyone with a ticket before they leave home.'],
    [v.copy === 'Long' ? 'What should I do if I miss the last boat back from the island this evening?' : 'What if I miss the last boat?', 'Ring the harbour office. Someone is there all night, and the island hostel keeps four beds for exactly this.'],
  ]
  for (const [i, [title, copy]] of sections.entries()) {
    const item = node('details')
    if (v.open === 'One at a time') item.name = 'library-ferry'
    item.open = !i && v.start === 'First open'
    const answer = node('p')
    answer.append(v.reveal === 'Reading order' ? node('span', copy, 'mb-reading') : copy)
    item.append(node('summary', title), answer)
    group.append(item)
  }
  stage.append(group)
}

function playback(stage, v) {
  const { button, message } = pressDemo(stage, v)
  button.classList.add('mb-icon')
  const glyph = node('span', '', 'action-playback')
  glyph.setAttribute('aria-hidden', 'true')
  button.append(glyph)
  function show(playing) {
    const label = playing ? 'Pause' : 'Play'
    button.toggleAttribute('data-playing', playing)
    button.setAttribute('aria-label', label)
    button.title = label
    message.textContent = playing ? 'Playing' : 'Paused'
  }
  show(false)
  button.onclick = () => show(!button.hasAttribute('data-playing'))
}

function toggle(stage, v) {
  const { button, message } = pressDemo(stage, { ...v, surface: 'Secondary' })
  const icon = node('span', '', 'action-pin')
  icon.append(createIcon('plus'), createIcon('check'))
  button.append(icon, 'Follow stop')
  button.setAttribute('aria-pressed', 'false')
  button.onclick = () => {
    const pinned = button.getAttribute('aria-pressed') !== 'true'
    button.setAttribute('aria-pressed', String(pinned))
    button.classList.toggle('mb-pill-secondary', !pinned)
    message.textContent = pinned ? 'Following Quay Street' : 'Not following'
  }
}

export const actions = [
  { id: 'buttons', group: 'Actions', name: 'Buttons', source: '.mb-pill',
    description: 'Hold to feel the press, then release to reserve a loaf. Try undoing it or recovering from an error.',
    controls: [surface, shape, press, option('label', 'Label', 'With icon', 'Short', 'Long'), state, option('result', 'Result', 'Success', 'Error')], mount: button },
  { id: 'accordions', group: 'Actions', name: 'Accordions', source: '.mb-accordion · details',
    description: 'Open an answer to see ink settle along each line. Compare the whole answer at once or change the settling time.',
    controls: [option('open', 'Expansion', 'One at a time', 'Multiple'), option('start', 'Initial state', 'First open', 'Closed'), option('copy', 'Question', 'Short', 'Long'), option('reveal', 'Reveal', 'Reading order', 'Dither', 'Plain'), settle], mount: accordion },
  { id: 'icon-buttons', group: 'Actions', name: 'Icon buttons', source: '.mb-icon',
    description: 'A radio player. Watch the play symbol split into two pause bars. The button announces the next action.',
    controls: [surface, shape, press, state], mount: playback },
  { id: 'toggle-buttons', group: 'Actions', name: 'Toggle buttons', source: 'button[aria-pressed]',
    description: 'Follow a tram stop to hear about delays. The label stays in place as the selection changes.',
    controls: [shape, press, state], mount: toggle },
]
