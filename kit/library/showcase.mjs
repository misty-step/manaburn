import { createProductMark } from '../src/brand.mjs'
import { createSwatch, mountFlipbook } from '../src/flipbook.mjs'
import { createIcon } from '../src/icons.mjs'
import { mountPillBar, mountRail } from '../src/navigation.mjs'
import { mountAmbient } from '../src/ambient.mjs'
import { pop, shake, spark, stagger } from '../src/tactile.mjs'

const make = (tag, attrs = {}, ...children) => {
  const node = document.createElement(tag)
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value)
  node.append(...children)
  return node
}
const choice = (key, label, ...options) => ({ key, label, options })
const item = (group, id, name, source, description, controls, mount) => ({ group, id, name, source, description, controls, mount })
const label = text => make('span', { class: 'mb-rail-label' }, text)
const icon = name => createIcon(name, { size: 20 })

// One clinic's desk, shared by the rail and the tab examples.
const sections = [
  ['home', 'Today', 'Fourteen visits, two home calls and a flu clinic from three.'],
  ['calendar', 'Bookings', 'The next free visit is Thursday at 10:20 with Dr Okafor.'],
  ['user', 'Patients', 'Find a patient by name, birthday or phone number.'],
  ['mail', 'Messages', 'Three questions are waiting for a nurse.'],
  ['refresh', 'Repeats', 'Nine repeat prescriptions are ready to sign.', 'New'],
]

function pane(meta, heading, body) {
  return make('section', { class: 'sc-pane', 'aria-live': 'polite' },
    ...(meta ? [make('p', { class: 'mb-meta' }, meta)] : []), make('h3', { class: 'sc-heading' }, heading), make('p', {}, body))
}

// A rail is a column of icon + label rows plus a toggle; mountRail does the rest.
// The toggle is the rail's last row in both states; anything else at the foot
// sits above it in .mb-rail-foot, so the toggle never moves.
function toggleRow(parent) {
  const toggle = make('button', { type: 'button', class: 'mb-rail-item mb-rail-toggle' }, icon('back'),
    make('span', { class: 'mb-rail-label' }, make('span', { class: 'mb-rail-wide' }, 'Collapse'), make('span', { class: 'mb-rail-narrow' }, 'Expand')))
  parent.append(toggle)
  return toggle
}

// On a phone the open rail covers the reading pane; choosing a row folds it away to show the choice.
const reveal = (view, controller) => { if (getComputedStyle(view).display === 'none') controller?.collapse() }

function primaryRail(stage, values, signal) {
  let controller
  const frame = make('div', { class: 'sc-app' })
  const rail = make('nav', { class: 'mb-rail sc-rail', id: 'sc-rail', 'aria-label': 'Clinic desk' })
  const view = make('div', { class: 'sc-view' })
  const home = make('a', { class: 'mb-rail-item sc-logo', href: '#rail' },
    createProductMark('fernhill', { size: 20, className: 'mb-rail-icon' }), label('Fernhill'))
  const links = sections.map(([glyph, name, , tag], i) => {
    const text = label(name)
    if (tag) text.append(' ', make('span', { class: 'mb-badge mb-badge-new' }, tag))
    const row = make('button', { type: 'button', class: 'mb-rail-item' }, icon(glyph), text)
    row.onclick = () => { show(i); reveal(view, controller) }
    return row
  })
  // The theme row shows its current value and steps System, Light, Dark inside this frame.
  const theme = make('button', { type: 'button', class: 'mb-rail-item sc-theme' })
  const modes = ['System', 'Light', 'Dark']
  let mode = 0
  const paint = () => theme.replaceChildren(icon(modes[mode].toLowerCase()),
    make('span', { class: 'mb-rail-label' }, 'Theme', make('span', { class: 'sc-value' }, modes[mode])))
  theme.onclick = () => {
    mode = (mode + 1) % modes.length
    if (mode) frame.dataset.scheme = modes[mode].toLowerCase()
    else delete frame.dataset.scheme
    paint()
  }
  paint()
  function show(i) {
    links.forEach((row, n) => n === i ? row.setAttribute('aria-current', 'page') : row.removeAttribute('aria-current'))
    view.replaceChildren(pane('', sections[i][1], sections[i][2]))
  }
  const foot = make('div', { class: 'mb-rail-foot' }, theme)
  rail.append(home, make('div', { class: 'sc-group' }, ...links), foot)
  const toggle = toggleRow(foot)
  show(0)
  frame.append(rail, view)
  stage.append(frame)
  controller = mountRail(rail, toggle, { storageKey: 'manaburn.library.rail.product' })
  signal.addEventListener('abort', () => controller.destroy(), { once: true })
}

const places = [
  ['oxbow', 'Oxbow Bakery', 'Open', 'Rye and seeded loaves until they run out, usually by two.'],
  ['saltholm', 'Saltholm Ferries', 'Open', 'Next boat to Grey Skerry at 11:20 from the north quay.'],
  ['commonseed', 'Common Seed', 'Open', 'Borrow a packet in spring. Bring seed back in autumn.'],
  ['fernhill', 'Fernhill Clinic', 'Closed', 'Opens Monday at eight. The night line is always staffed.'],
  ['longwave', 'Long Wave', 'Open', 'Harbour news on the hour and a sea story at ten.'],
  ['vesper', 'Vesper Line', 'Closed', 'The ticket window opens an hour before the night train.'],
]
const placeMark = id => createProductMark(id, { size: 20, className: 'mb-brand-mark mb-rail-icon' })

function directoryRail(stage, values, signal) {
  let controller
  const frame = make('div', { class: 'sc-app' })
  const rail = make('nav', { class: 'mb-rail sc-rail sc-directory', id: 'sc-directory', 'aria-label': 'Places in town' })
  const view = make('div', { class: 'sc-view' })
  const input = make('input', { class: 'mb-input', type: 'search', placeholder: 'Find a place', 'aria-label': 'Find a place', autocomplete: 'off' })
  const find = make('label', { class: 'sc-find mb-rail-wide' }, icon('search'), input)
  const search = make('button', { type: 'button', class: 'mb-rail-item mb-rail-narrow sc-search' }, icon('search'), label('Search places'))
  const filter = make('button', { type: 'button', class: 'mb-rail-item', 'aria-pressed': 'false' }, icon('filter'), label('Open now'))
  const list = make('div', { class: 'sc-group' })
  const empty = make('p', { class: 'sc-empty mb-rail-wide', hidden: '' }, 'No places match.')
  let current = 0
  const rows = places.map(([mark, name, state, about], i) => {
    const row = make('button', { type: 'button', class: 'mb-rail-item' }, placeMark(mark), label(name))
    row.onclick = () => { select(i); reveal(view, controller) }
    return row
  })
  function select(i) {
    current = i
    rows.forEach((row, n) => n === i ? row.setAttribute('aria-current', 'true') : row.removeAttribute('aria-current'))
    const [, name, state, about] = places[i]
    view.replaceChildren(pane(state, name, about))
  }
  function refresh() {
    const term = input.value.trim().toLowerCase()
    const open = filter.getAttribute('aria-pressed') === 'true'
    let shown = 0
    rows.forEach((row, i) => {
      const [, name, state] = places[i]
      row.hidden = (term && !name.toLowerCase().includes(term)) || (open && state !== 'Open')
      if (!row.hidden) shown++
    })
    empty.hidden = !!shown
  }
  input.oninput = refresh
  filter.onclick = () => {
    filter.setAttribute('aria-pressed', String(filter.getAttribute('aria-pressed') !== 'true'))
    refresh()
  }
  list.append(...rows)
  rail.append(find, search, filter, list, empty)
  const toggle = toggleRow(rail)
  controller = mountRail(rail, toggle, { storageKey: 'manaburn.library.rail.projects' })
  // Searching from the collapsed rail opens it straight into the field.
  search.onclick = () => {
    controller.expand()
    input.focus()
  }
  select(current)
  frame.append(rail, view)
  stage.append(frame)
  signal.addEventListener('abort', () => controller.destroy(), { once: true })
}

// A repair shop's bench.
const repairs = [
  ['Bicycle wheel', 'On the bench'], ['Mantel clock', 'Needs a part'], ['Walnut chair', 'Ready'],
  ['Desk radio', 'Ready'], ['Enamel kettle', 'Needs a part'], ['Rain jacket', 'Ready'],
]
const filters = ['All', 'On the bench', 'Needs a part', 'Ready']

// Section tabs and filters are the same mountPillBar spring; only content differs.
function sectionTabs(stage, values, signal) {
  const withIcons = values.icons === 'Show'
  const bar = (name, labels, glyphs, show) => {
    const row = make('div', { class: 'mb-segment sc-segment', role: 'tablist', 'aria-label': name })
    const panel = make('div', { class: 'sc-panel', role: 'tabpanel', tabindex: '0' })
    const tabs = labels.map((text, i) => make('button', { type: 'button', role: 'tab', id: 'sc-' + name.toLowerCase() + '-' + i,
      'aria-selected': String(!i), tabindex: i ? '-1' : '0' }, ...(glyphs ? [createIcon(glyphs[i])] : []), text))
    row.append(...tabs)
    const pick = i => {
      panel.setAttribute('aria-labelledby', tabs[i].id)
      panel.replaceChildren(...show(i))
    }
    pick(0)
    return { row, panel, pick }
  }
  const sectionBar = bar('Sections', sections.map(s => s[1]), withIcons ? sections.map(s => s[0]) : null,
    i => [make('p', { class: 'sc-heading' }, sections[i][1]), make('p', {}, sections[i][2])])
  const counts = filters.map(f => f === 'All' ? repairs.length : repairs.filter(r => r[1] === f).length)
  const filterBar = bar('Filters', filters.map((f, i) => f + ' ' + counts[i]), withIcons ? ['list', 'st-running', 'st-review', 'st-passed'] : null,
    i => [make('ul', { class: 'sc-runs' }, ...repairs.filter(r => !i || r[1] === filters[i])
      .map(([name, state]) => make('li', {}, make('span', {}, name), make('span', { class: 'mb-meta' }, state))))])
  const wrap = row => make('div', { class: 'mb-segment-scroll' }, row)
  stage.append(make('div', { class: 'sc-tabs' },
    make('p', { class: 'mb-meta' }, 'Clinic sections'), wrap(sectionBar.row), sectionBar.panel,
    make('p', { class: 'mb-meta' }, 'Repair filters'), wrap(filterBar.row), filterBar.panel))
  const pills = [mountPillBar(sectionBar.row, sectionBar.pick), mountPillBar(filterBar.row, filterBar.pick)]
  signal.addEventListener('abort', () => pills.forEach(p => p.destroy()), { once: true })
}

// The app owns its data: the brand book of an invented night-train company.
// It hands the flipbook finished spread nodes and plain source text.
const vesper = {
  $description: 'Vesper Line, night trains between the coast and the mountains',
  color: {
    day: { Linen: '#F2EAD8', Pillow: '#FBF6EA', Midnight: '#17213F', Slate: '#56607C', Signal: '#C8441B', Brass: '#8A6414' },
    night: { Midnight: '#101831', Berth: '#1B2546', Linen: '#F2EAD8', Mist: '#AEB8D4', Lamp: '#FFB454', Signal: '#FF8A5C' },
  },
  type: { titles: 'Instrument Serif', reading: 'IBM Plex Sans', times: 'IBM Plex Mono' },
  voice: {
    promise: 'Go to sleep by the sea. Wake up in the mountains.',
    rules: ['Say the time first, then the platform.', 'If a train is late, say how late and what we are doing.', 'Speak softly. Half the carriage is asleep.'],
  },
}

const page = (cls, ...children) => make('div', { class: 'mb-spread ' + cls }, ...children)
const mark = caption => make('figure', { class: 'mb-plate-mark' },
  createProductMark('vesper', { size: 148, label: 'Vesper Line mark' }), make('p', { class: 'sc-wordmark' }, 'Vesper Line'), make('figcaption', {}, caption))
const swatches = colors => make('div', { class: 'mb-plate-swatches' },
  ...Object.entries(colors).map(([name, value]) => createSwatch({ name, value })))
const face = (cls, sample, note) => make('div', { class: 'mb-plate-face' }, make('p', { class: cls }, sample), make('p', {}, note))
const texture = (file, alt, caption) => make('figure', { class: 'mb-plate-texture sc-texture' },
  make('img', { src: '../atlas/art/' + file + '.webp', alt, loading: 'lazy' }), make('figcaption', {}, caption))

const chapters = () => [
  { label: 'Marks', icon: createIcon('star'), render: () => make('div', { class: 'mb-spread-pair' },
    page('mb-plate-paper', mark('By day, on linen')),
    page('mb-plate-slate', mark('By night, on midnight'))) },
  { label: 'Palette', icon: createIcon('brush'), render: () => make('div', { class: 'mb-spread-pair' },
    page('mb-plate-paper', make('p', { class: 'mb-spread-meta' }, 'Day'), swatches(vesper.color.day)),
    page('mb-plate-slate', make('p', { class: 'mb-spread-meta' }, 'Night'), swatches(vesper.color.night))) },
  { label: 'Type', icon: createIcon('edit'), render: () => page('mb-plate-paper mb-plate-type',
    make('p', { class: 'mb-spread-meta' }, 'Three faces, three jobs'),
    face('sc-serif', 'The 22:40 to Hallin', vesper.type.titles + ' · titles and tickets'),
    face('sc-sans', 'Your berth is made up from ten. Breakfast comes at seven.', vesper.type.reading + ' · everything you read'),
    face('sc-mono', '22:40  Coach 7  Berth 31', vesper.type.times + ' · times and numbers')) },
  { label: 'Pictures', icon: createIcon('image'), render: () => make('div', { class: 'mb-spread-pair' },
    texture('halftone-product', 'A red train cuts across a mesh of black tracks.', 'Leaving the coast, 22:40'),
    texture('gouache-scene', 'A walker in a sunset valley above a winding river.', 'The valley below Hallin')) },
  { label: 'Voice', icon: createIcon('mail'), render: () => page('mb-plate-slate mb-plate-voice',
    make('p', { class: 'mb-spread-meta' }, 'How we speak'), make('blockquote', {}, vesper.voice.promise),
    make('ul', {}, ...vesper.voice.rules.map(rule => make('li', {}, rule)))) },
]

function flipbook(stage, values, signal) {
  const root = make('section', { class: 'sc-book', 'aria-label': 'Vesper Line brand book' })
  stage.append(root)
  const spreads = chapters()
  const book = mountFlipbook(root, {
    label: 'Brand chapters',
    spreads,
    start: Math.max(0, spreads.findIndex(c => c.label === values.start)),
    source: () => JSON.stringify(vesper, null, 2),
    sourceTitle: 'Vesper Line values',
  })
  signal.addEventListener('abort', () => book.destroy(), { once: true })
}

export const railExamples = [
  item('Navigation', 'rail', 'Collapsible rail', 'mountRail · .mb-rail',
    'Collapse the clinic’s rail to its icons and back. The collapse button stays in the same spot either way. Hover or tab to an icon for its name. Your choice is remembered.', [], primaryRail),
  item('Navigation', 'directory-rail', 'Directory rail', 'mountRail · .mb-rail',
    'Find a place in town, see what is open, then collapse the list to its marks. Search from the collapsed rail to open it again.', [], directoryRail),
  item('Navigation', 'section-tabs', 'Section tabs', 'mountPillBar · .mb-segment',
    'Move between sections and filters. Both bars use the same spring pill, with labels of any width and an icon in each choice.',
    [choice('icons', 'Icons', 'Show', 'Hide')], sectionTabs),
]
export const flipbookExample = item('Brand', 'flipbook', 'Brand flipbook', 'mountFlipbook · flipbook.css',
  'Turn through the brand book of a night-train company. Use the chapters, the buttons or the arrow keys, then open the values behind it.',
  [choice('start', 'Open at', 'Marks', 'Palette', 'Type', 'Pictures', 'Voice')], flipbook)

// A game's title screen over the ambient field: the dots are the backdrop, the
// words and the button stay on top and fully readable.
function ambient(stage, values, signal) {
  const pitch = { Fine: 16, Regular: 22, Loose: 30 }[values.density] ?? 22
  const canvas = make('canvas', { class: 'mb-ambient', 'aria-hidden': 'true' })
  const start = make('button', { type: 'button', class: 'mb-pill mb-squish' }, 'Start a round')
  const note = make('p', { class: 'sc-arcade-note', 'aria-live': 'polite' })
  const card = make('div', { class: 'sc-arcade' }, canvas,
    make('div', { class: 'sc-arcade-copy' },
      make('h3', { class: 'sc-heading' }, 'Ready when you are'),
      make('p', {}, 'Move across the board to light the dots. Tap anywhere to send a ring of light.'),
      start, note))
  stage.append(card)
  const field = mountAmbient(canvas, { pitch, glow: values.glow === 'Bright' ? 1 : .7 })
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  const say = () => note.textContent = still.matches ? 'Reduced motion is on, so the dots hold still.' : ''
  say()
  still.addEventListener('change', say, { signal })
  start.onclick = () => { pop(start); note.textContent = 'Round one. Good luck.' }
  signal.addEventListener('abort', () => field.destroy(), { once: true })
}

// One quiz question that answers every tap: a pop and sparks for a right
// answer, a shake for a wrong one, and a new hand dealt in one card at a time.
const rounds = [
  ['Which bird can sleep while it flies?', ['Swift', 'Heron', 'Wren', 'Barn owl'], 0],
  ['What turns a cyanotype blue?', ['Sea salt', 'Iron and sunlight', 'Indigo leaves', 'Cold water'], 1],
  ['Where is the Sea of Tranquility?', ['Off Norway', 'Under Antarctica', 'On the Moon', 'East of Japan'], 2],
]
function tactile(stage, values, signal) {
  let round = 0, score = 0
  const scoreText = make('span', { class: 'sc-score-value' }, '0')
  const tally = make('p', { class: 'sc-score' }, 'Score ', scoreText)
  const question = make('h3', { class: 'sc-heading sc-question' })
  const answers = make('div', { class: 'sc-answers' })
  const status = make('p', { class: 'sc-status', 'aria-live': 'polite' })
  const next = make('button', { type: 'button', class: 'mb-pill mb-pill-secondary mb-squish' }, 'Next question')
  stage.append(make('div', { class: 'sc-quiz' }, tally, question, answers, status, next))
  function deal() {
    const [ask, options, right] = rounds[round % rounds.length]
    question.textContent = ask
    status.textContent = ''
    const cards = options.map((text, i) => {
      const b = make('button', { type: 'button', class: 'sc-answer mb-squish' }, text)
      b.onclick = () => {
        if (i === right) {
          score++
          scoreText.textContent = String(score)
          b.setAttribute('data-state', 'right')
          answers.querySelectorAll('button').forEach(other => { other.disabled = true })
          status.textContent = 'Right. ' + text + '.'
          pop(b)
          pop(tally, { scale: 1.2 })
          if (values.sparks !== 'Off') spark(b)
        } else {
          b.setAttribute('data-state', 'wrong')
          status.textContent = 'Not ' + text + '. Try another.'
          shake(b)
        }
      }
      return b
    })
    answers.replaceChildren(...cards)
    stagger(cards)
  }
  next.onclick = () => { round++; deal() }
  deal()
  signal.addEventListener('abort', () => answers.replaceChildren(), { once: true })
}

export const playExamples = [
  item('Motion', 'ambient', 'Ambient dot field', 'mountAmbient · .mb-ambient',
    'A quiet field of dots behind a game or app. Dots catch a little light now and then, lean away from the pointer and ripple where you tap. With reduced motion on, they hold still.',
    [choice('density', 'Density', 'Regular', 'Fine', 'Loose'), choice('glow', 'Glow', 'Soft', 'Bright')], ambient),
  item('Motion', 'tactile', 'Tactile feedback', 'pop · shake · spark · stagger · .mb-squish',
    'Answer the question. Buttons squash when pressed, a right answer pops and sparks, a wrong one shakes, and each new question deals its answers in one at a time.',
    [choice('sparks', 'Sparks', 'On', 'Off')], tactile),
]
