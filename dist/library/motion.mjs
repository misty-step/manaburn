import { createFlowMachine, createSwapper, mountSegment, mountTabs } from '../src/motion.mjs'
import { createCadenceMark, createFieldGlyph } from '../src/brand.mjs'
import { FIELD_BEHAVIORS, FIELD_FORMS, mountField } from '../src/field.mjs'
import { GLYPHS, mountGlyph } from '../src/glyphs.mjs'
import { createSound, mountSoundToggle } from '../src/sound.mjs'
import { dyeField } from './dye.mjs'
import { playExamples } from './showcase.mjs'

const control = (key, label, ...options) => ({ key, label, options })
const study = (id, name, description, source, controls, mount) =>
  ({ id: 'motion-' + id, group: 'Motion', name, description, source, controls, mount })

function node(tag, cls = '', text = '') {
  const el = document.createElement(tag)
  el.className = cls
  el.textContent = text
  return el
}

function button(text, onClick, cls = 'mb-pill') {
  const b = node('button', cls, text)
  b.type = 'button'
  b.onclick = onClick
  return b
}

function frame(stage, ...children) {
  const box = node('div', 'mo-study mb-feedback')
  box.append(...children)
  stage.append(box)
  return box
}

function plate(id, alt) {
  const image = node('img', 'mo-art')
  image.alt = alt
  image.src = '../atlas/thumbs/' + id + '.webp'
  return image
}

const timing = control('pace', 'Timing', 'Standard', 'Fast', 'Slow')
const spring = control('feel', 'Spring', 'Standard', 'Tight', 'Loose')
const springs = {
  Tight: { leadingK: 760, trailingK: 690, dampingRatio: 1 },
  Loose: { leadingK: 285, trailingK: 125, dampingRatio: 0.55 },
}

function selection(segment) {
  return (stage, { feel }, signal) => {
    const bar = node('div', segment ? 'mb-segment' : 'mb-tabs')
    bar.setAttribute('role', 'tablist')
    bar.setAttribute('aria-label', segment ? 'Journeys by period' : 'Journey timeline')
    const prefix = segment ? 'mo-' : 'mo-line-'
    const panel = node('div', 'mo-total')
    panel.id = prefix + 'report'
    panel.setAttribute('role', 'tabpanel')
    const choices = ['Day', 'Week', 'Month']
    const buttons = choices.map((label, i) => {
      const item = button(label, null, '')
      item.id = prefix + i
      item.setAttribute('role', 'tab')
      item.setAttribute('aria-controls', panel.id)
      return item
    })
    function show(i) {
      buttons.forEach((b, j) => {
        b.setAttribute('aria-selected', String(i === j))
        b.tabIndex = i === j ? 0 : -1
        b.removeAttribute('aria-current')
      })
      panel.setAttribute('aria-labelledby', buttons[i].id)
      panel.replaceChildren(node('span', 'mb-title', ['412', '2,908', '12,640'][i] + ' journeys'),
        node('span', 'mb-meta', ['Today', 'This week', 'This month'][i]))
    }
    bar.append(...buttons)
    show(0)
    frame(stage, bar, panel)
    const options = { spring: springs[feel], onSelect: show, manageSelection: true }
    const follower = segment ? mountSegment(bar, options) : mountTabs(bar, options)
    if (!segment) buttons.forEach((b, i) => {
      b.onclick = () => follower.select(i)
      b.onkeydown = e => {
        const next = { ArrowRight: (i + 1) % 3, ArrowLeft: (i + 2) % 3, Home: 0, End: 2 }[e.key]
        if (next == null) return
        e.preventDefault()
        follower.select(next)
        buttons[next].focus()
      }
    })
    signal.addEventListener('abort', follower.destroy)
  }
}

function swap(stage, { pace, axis }, signal) {
  const slides = [
    ['woodblock-scene', 'The crossing', 'A walker crosses a wooden arch between cliffs.'],
    ['cyanotype-scene', 'Night crossing', 'A pale walker on a bridge beneath a crescent moon.'],
    ['halftone-scene', 'Transit', 'A red sun silhouettes a traveller.'],
  ]
  const artwork = node('div', 'mo-slide')
  const caption = node('span', 'mb-meta')
  caption.setAttribute('role', 'status')
  const swapper = createSwapper(artwork)
  const duration = { Standard: 320, Fast: 200, Slow: 560 }[pace]
  const panels = slides.map(([id, title, alt]) => plate(id, alt))
  let i = 0
  let request = 0
  async function move(step) {
    const turn = ++request
    i = (i + step + panels.length) % panels.length
    const next = panels[i]
    if (step) {
      try { await next.decode() } catch { /* Render the alt text if unavailable. */ }
      if (signal.aborted || turn !== request) return
    }
    swapper.reveal(next, { duration, direction: axis === 'Rise' ? 0 : step })
    caption.textContent = slides[i][1]
  }
  const actions = node('div', 'mo-row')
  actions.append(button('Previous', () => move(-1), 'mb-pill mb-pill-secondary'), button('Next', () => move(1)))
  frame(stage, artwork, caption, actions)
  move(0)
  signal.addEventListener('abort', swapper.cancel)
}

function press(stage, { surface, pace }) {
  const btn = button('', () => {
    const saved = btn.getAttribute('aria-pressed') !== 'true'
    btn.setAttribute('aria-pressed', saved)
    status.textContent = saved ? 'Saved to this study' : 'Removed from this study'
  }, { Card: 'mb-card mb-lift mo-print', Pill: 'mb-pill', Plain: 'mo-plain' }[surface])
  btn.setAttribute('aria-pressed', 'false')
  if (surface === 'Card') btn.append(plate('woodblock-ending', 'A fox crossing the snow.'))
  btn.append('Save print')
  const status = node('div', 'mb-meta', 'First snow')
  status.setAttribute('role', 'status')
  frame(stage, btn, status).dataset.pace = pace
}

function disclose(stage, { pace, length }) {
  const details = node('details', 'mo-fold')
  details.append(node('summary', '', 'About this print'), node('p', '', 'Woodblock on mulberry paper.'))
  if (length === 'Long') details.append(plate('woodblock-scene', 'A wooden bridge over a gorge.'),
    node('p', '', 'Layered mountain ridges leave room for mist. A single red coat gives the valley its scale.'))
  frame(stage, details).dataset.pace = pace
}

function overlay(stage, { surface, pace }, signal) {
  const pop = surface === 'Popover' && 'showPopover' in HTMLElement.prototype
  const panel = node(pop ? 'div' : 'dialog', surface === 'Drawer' ? 'mb-dialog' : 'mb-popover mo-panel')
  panel.setAttribute('aria-label', 'First snow')
  const close = button('Close', () => pop ? panel.hidePopover() : panel.close())
  const body = node('div', 'mo-inside')
  body.append(node('p', 'mb-title', 'First snow'), plate('woodblock-ending', 'A fox crosses a snowfield.'), close)
  panel.append(body)
  const open = button('Preview print', pop ? null : () => panel.showModal())
  if (pop) {
    panel.popover = 'auto'
    open.popoverTargetElement = panel
  }
  frame(stage, open, panel).dataset.pace = pace
  signal.addEventListener('abort', () => {
    if (pop && panel.matches(':popover-open')) panel.hidePopover()
    if (panel.open) panel.close()
  })
}

function indicator(style) {
  if (style === 'Cadence') return createCadenceMark()
  if (style === 'Skeleton') {
    const placeholder = node('div', 'mo-skeleton')
    placeholder.append(node('span', 'mb-skeleton'), node('span', 'mb-skeleton'))
    return placeholder
  }
  const bar = node('div', 'mb-progress')
  bar.dataset.indeterminate = ''
  bar.append(node('span'))
  return bar
}

const loader = control('style', 'Indicator', 'Cadence', 'Sweep', 'Skeleton')
function waiting(stage, { style }) {
  const visual = indicator(style)
  const pause = button('Pause', () => {
    visual.classList.toggle('mo-paused')
    pause.textContent = visual.classList.contains('mo-paused') ? 'Play' : 'Pause'
  }, 'mb-pill mb-pill-secondary mo-pause')
  frame(stage, node('div', 'mb-meta', 'Reading the tide gauge'), visual, pause)
}

function recovery(stage, { result, style }, signal) {
  const message = node('div', 'mb-title')
  message.setAttribute('role', 'status')
  const visual = node('div', 'mo-wait')
  const swapper = createSwapper(message)
  const machine = createFlowMachine({ onChange(state) {
    message.textContent = state.message || 'Night trains'
    visual.replaceChildren(...(state.busy ? [indicator(style)] : []))
    action.textContent = { waiting: 'Cancel', idle: 'Find a berth', done: 'Return', error: 'Retry', empty: 'Try another date' }[state.status]
    swapper.play({ direction: state.busy ? 1 : -1 })
  } })
  let timer
  const action = button('Find a berth', () => {
    clearTimeout(timer)
    const { status } = machine.snapshot()
    if (status === 'waiting') return machine.cancel('Search cancelled')
    if (status === 'empty' || status === 'done') return machine.recover()
    const { gen } = machine.begin('Looking for berths…')
    timer = setTimeout(() => {
      if (result === 'Error' && status !== 'error') machine.fail(gen, 'Timetable unavailable')
      else if (result === 'Empty') machine.empty(gen, 'No berths on Friday')
      else machine.succeed(gen, '14 berths free')
    }, 2200)
  })
  message.textContent = 'Night trains'
  frame(stage, message, visual, action)
  signal.addEventListener('abort', () => { clearTimeout(timer); swapper.cancel() })
}

function toggle(stage, { pace }) {
  const input = node('input')
  input.type = 'checkbox'
  input.setAttribute('role', 'switch')
  const label = node('label', 'mb-switch')
  label.append(input, node('span', 'mb-switch-track'), 'Show print titles')
  const caption = node('span', 'mb-meta')
  input.onchange = () => { caption.textContent = input.checked ? 'Mother and calf' : '01 / 08' }
  input.onchange()
  frame(stage, plate('cyanotype-ending', 'Two whales in deep blue water.'), caption, label).dataset.pace = pace
}

function field(stage, { form, effect }, signal, select) {
  const box = button('', null, 'mb-field mo-field')
  box.setAttribute('aria-label', 'Send a ripple through the field')
  const canvas = node('canvas')
  box.append(canvas)
  const controls = node('div', 'mo-row')
  const note = node('span', 'mb-meta')
  const picks = node('div', 'br-picks')
  const cover = node('a', 'br-link', 'Compare the still prints')
  frame(stage, box, picks, controls, note, cover)
  const system = matchMedia('(prefers-color-scheme: dark)')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const theme = () => document.documentElement.dataset.mbTheme || (system.matches ? 'dark' : 'light')
  const field = mountField(box, canvas, theme())
  dyeField(field)
  field.setForm(form.toLowerCase())
  field.tune({ cell: 3, ripple: effect === 'Lens' ? 0 : 1, lens: effect === 'Ripple' ? 0 : 1 })
  if (!field.inspect().ok) {
    box.disabled = picks.hidden = controls.hidden = cover.hidden = true
    note.textContent = 'Static dots. This browser has no WebGL 2.'
    signal.addEventListener('abort', field.destroy)
    return
  }
  const center = () => [box.clientWidth / 2, box.clientHeight / 2]
  function position(e) {
    const rect = box.getBoundingClientRect()
    return [e.clientX - rect.left, e.clientY - rect.top]
  }
  box.onpointermove = e => field.pointer(...position(e))
  box.onpointerleave = field.leave
  box.onclick = e => {
    const point = e.detail ? position(e) : center()
    if (effect === 'Lens') field.pointer(...point)
    else field.poke(...point)
  }
  if (effect === 'Lens') box.setAttribute('aria-label', 'Focus the field lens')
  box.onblur = field.leave
  function choose(id) {
    field.setForm(id, center())
    announce()
  }
  for (const id of FIELD_FORMS) {
    const { label } = FIELD_BEHAVIORS[id]
    const pick = button(label, () => {
      choose(id)
      select?.('form', label)
    }, 'br-pick')
    pick.prepend(createFieldGlyph(id, { size: 30 }))
    picks.append(pick)
  }
  const invert = button('Invert', () => {
    field.setTheme(field.inspect().targetPalette === 'dark' ? 'light' : 'dark', center())
    announce()
  }, 'mb-pill mb-pill-secondary')
  const pause = button('Pause', () => {
    field.pause(!field.inspect().paused)
    announce()
  })
  controls.append(invert, pause)
  note.setAttribute('role', 'status')
  function announce() {
    const { targetForm, targetPalette, paused } = field.inspect()
    pause.hidden = reduced.matches
    pause.textContent = paused ? 'Play' : 'Pause'
    box.disabled = paused || reduced.matches
    const label = FIELD_BEHAVIORS[targetForm].label
    for (const [i, pick] of [...picks.children].entries()) {
      pick.setAttribute('aria-pressed', String(targetForm === FIELD_FORMS[i]))
    }
    note.textContent = label + ' · ' + targetPalette + (reduced.matches ? ' · reduced motion' : '')
    cover.href = '#field-glyphs'
  }
  announce()
  const updateTheme = () => { dyeField(field); field.setTheme(theme(), center()); announce() }
  const observer = new MutationObserver(updateTheme)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-mb-theme', 'data-mb-dye'] })
  system.addEventListener('change', updateTheme, { signal })
  reduced.addEventListener('change', announce, { signal })
  signal.addEventListener('abort', () => { observer.disconnect(); field.destroy() })
  return { form: label => choose(label.toLowerCase()) }
}

const energies = { Calm: .2, Lively: .55, Full: 1 }
const forms = Object.fromEntries(Object.entries(GLYPHS).map(([id, { label }]) => [label, id]))
function glyph(stage, values, signal) {
  const canvas = node('canvas', 'mo-glyph')
  const caption = node('p', 'br-caption')
  caption.setAttribute('role', 'status')
  const speaker = node('button', 'mb-pill mb-pill-secondary mb-icon')
  const spoken = node('span', 'mb-meta')
  const controls = node('div', 'mo-row')
  controls.append(speaker, spoken)
  const gallery = node('a', 'br-link', 'See all twelve glyphs')
  gallery.href = '/glyphs/'
  frame(stage, canvas, caption, controls, gallery)
  // Silent until someone asks. The choice is kept for the next visit.
  const sound = createSound({ kind: 'app', key: 'library' })
  const toggle = mountSoundToggle(speaker, sound)
  const say = () => { spoken.textContent = sound.on ? 'Sound on' : 'Sound off' }
  const describe = label => {
    const { motion, meaning } = GLYPHS[forms[label]]
    canvas.setAttribute('aria-label', label + ' glyph')
    caption.textContent = motion + '. Use it for “' + meaning.toLowerCase() + '”.'
  }
  const live = mountGlyph(canvas, { form: forms[values.form], energy: energies[values.energy], label: values.form + ' glyph', sound })
  sound.subscribe(say)
  say()
  describe(values.form)
  signal.addEventListener('abort', () => { live.destroy(); toggle.destroy(); sound.destroy() }, { once: true })
  return {
    form(label) { live.set({ form: forms[label] }); describe(label) },
    energy(label) { live.set({ energy: energies[label] }) },
  }
}

export const motions = [
  study('press', 'Press and lift', 'Press and hold the print, then release to feel the return at different speeds.',
    'primitives.css · mb-lift', [control('surface', 'Surface', 'Card', 'Pill', 'Plain'), timing], press),
  study('switch', 'Switch travel', 'Toggle the title twice quickly to reverse the thumb while the track changes tint.',
    'primitives.css · mb-switch-track', [timing], toggle),
  study('capsule', 'Selection spring', 'Jump from Day to Month and back to watch the trailing edge catch up.',
    'motion.mjs · mountSegment', [spring], selection(true)),
  study('underline', 'Sliding underline', 'Choose another period before the underline settles to redirect it.',
    'motion.mjs · mountTabs', [spring], selection(false)),
  study('swap', 'Panel transition', 'Step through three prints of a crossing. Only one is ever on screen. Press Next twice quickly to interrupt the settle. Try 200, 320 or 560 ms.',
    'motion.mjs · createSwapper', [timing, control('axis', 'Direction', 'Sideways', 'Rise')], swap),
  study('disclosure', 'Disclosure', 'Expand the print notes and close them halfway to reverse the reveal.',
    'feedback.css · details', [control('length', 'Content', 'Long', 'Short'), timing], disclose),
  study('overlay', 'Overlay entrance', 'Open the preview, dismiss it with Escape and compare how each surface arrives.',
    'feedback.css · dialog, popover', [control('surface', 'Surface', 'Dialog', 'Popover', 'Drawer'), timing], overlay),
  study('loading', 'Loading rhythm', 'Compare three ways to signal a wait when the completion time is unknown.',
    'primitives.css · mb-pulse, mb-progress, mb-skeleton', [loader], waiting),
  study('recovery', 'Wait and recovery', 'Start a search, interrupt it or follow the first error through a successful retry.',
    'motion.mjs · createFlowMachine', [control('result', 'First result', 'Error', 'Empty', 'Success'), loader], recovery),
  study('field', 'Field and ripple', 'Pick a pattern, then move across the print or tap it. Each of the three fields responds in its own way.',
    'field.mjs · mountField', [control('form', 'Form', ...FIELD_FORMS.map(id => FIELD_BEHAVIORS[id].label)), control('effect', 'Response', 'Both', 'Lens', 'Ripple')], field),
  study('glyph', 'Living glyphs', 'Move through the grains or press them. Change the form and every grain finds its new place. Sound stays off until you turn it on.',
    'glyphs.mjs · mountGlyph', [control('form', 'Form', ...Object.keys(forms)), control('energy', 'Energy', ...Object.keys(energies))], glyph),
  ...playExamples,
]
