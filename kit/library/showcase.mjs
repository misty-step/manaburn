import { createProductMark } from '../src/brand.mjs'
import { createSwatch, mountFlipbook } from '../src/flipbook.mjs'
import { createIcon } from '../src/icons.mjs'
import { mountPillBar, mountRail } from '../src/navigation.mjs'
import { mountAmbient } from '../src/ambient.mjs'
import { pop, shake, spark, stagger } from '../src/tactile.mjs'
import brand from '../brand/brand.json' with { type: 'json' }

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

// Sections of one working product, shared by the rail and the tab examples.
const sections = [
  ['home', 'Overview', 'Today’s runs, what needs a decision and what shipped.'],
  ['book', 'Intents', 'The outcomes each product promises, in plain language.'],
  ['user', 'Simulacra', 'Stand-in readers who try every change before people do.'],
  ['brush', 'Brand', 'Marks, colour, type and voice for every surface.'],
  ['refresh', 'Automations', 'Checks that run on a schedule or after each release.', 'New'],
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
  const rail = make('nav', { class: 'mb-rail sc-rail', id: 'sc-rail', 'aria-label': 'Product' })
  const view = make('div', { class: 'sc-view' })
  const home = make('a', { class: 'mb-rail-item sc-logo', href: '../' },
    make('img', { class: 'mb-rail-icon', src: '../src/manaburn.svg', width: 20, height: 20, alt: '' }), label('Manaburn'))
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

const projects = [
  ['spellbook', 'Spellbook', 'Active', 'Skills for agents, searchable by method.'],
  ['overmind', 'Overmind', 'Active', 'The factory that builds, checks and ships each change.'],
  ['S', 'Scry', 'Active', 'Reading lists that follow what you actually finish.'],
  ['C', 'Cantrip', 'Paused', 'Small spells for the command line.'],
  ['L', 'Linejam', 'Active', 'A word game for two, one line at a time.'],
  ['H', 'Chrondle', 'Paused', 'Guess the year from five clues.'],
]
function projectMark(id) {
  if (id.length > 1) return createProductMark(id, { size: 20, className: 'mb-brand-mark mb-rail-icon' })
  return make('span', { class: 'mb-rail-icon sc-tile', 'aria-hidden': 'true' }, id)
}

function directoryRail(stage, values, signal) {
  let controller
  const frame = make('div', { class: 'sc-app' })
  const rail = make('nav', { class: 'mb-rail sc-rail sc-directory', id: 'sc-directory', 'aria-label': 'Projects' })
  const view = make('div', { class: 'sc-view' })
  const input = make('input', { class: 'mb-input', type: 'search', placeholder: 'Find a project', 'aria-label': 'Find a project', autocomplete: 'off' })
  const find = make('label', { class: 'sc-find mb-rail-wide' }, icon('search'), input)
  const search = make('button', { type: 'button', class: 'mb-rail-item mb-rail-narrow sc-search' }, icon('search'), label('Search projects'))
  const filter = make('button', { type: 'button', class: 'mb-rail-item', 'aria-pressed': 'false' }, icon('filter'), label('Active only'))
  const list = make('div', { class: 'sc-group' })
  const empty = make('p', { class: 'sc-empty mb-rail-wide', hidden: '' }, 'No projects match.')
  let current = 0
  const rows = projects.map(([mark, name, state, about], i) => {
    const row = make('button', { type: 'button', class: 'mb-rail-item' }, projectMark(mark), label(name))
    row.onclick = () => { select(i); reveal(view, controller) }
    return row
  })
  function select(i) {
    current = i
    rows.forEach((row, n) => n === i ? row.setAttribute('aria-current', 'true') : row.removeAttribute('aria-current'))
    const [, name, state, about] = projects[i]
    view.replaceChildren(pane(state, name, about))
  }
  function refresh() {
    const term = input.value.trim().toLowerCase()
    const active = filter.getAttribute('aria-pressed') === 'true'
    let shown = 0
    rows.forEach((row, i) => {
      const [, name, state] = projects[i]
      row.hidden = (term && !name.toLowerCase().includes(term)) || (active && state !== 'Active')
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

const runs = [
  ['Collapsible rails', 'Running'], ['Brand flipbook', 'Needs review'], ['Spring tabs', 'Shipped'],
  ['Footer art', 'Shipped'], ['Search results', 'Needs review'], ['Theme switch', 'Shipped'],
]
const filters = ['All', 'Running', 'Needs review', 'Shipped']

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
  const counts = filters.map(f => f === 'All' ? runs.length : runs.filter(r => r[1] === f).length)
  const filterBar = bar('Filters', filters.map((f, i) => f + ' ' + counts[i]), withIcons ? ['list', 'st-running', 'st-review', 'st-passed'] : null,
    i => [make('ul', { class: 'sc-runs' }, ...runs.filter(r => !i || r[1] === filters[i])
      .map(([name, state]) => make('li', {}, make('span', {}, name), make('span', { class: 'mb-meta' }, state))))])
  const wrap = row => make('div', { class: 'mb-segment-scroll' }, row)
  stage.append(make('div', { class: 'sc-tabs' },
    make('p', { class: 'mb-meta' }, 'Sections'), wrap(sectionBar.row), sectionBar.panel,
    make('p', { class: 'mb-meta' }, 'Filters'), wrap(filterBar.row), filterBar.panel))
  const pills = [mountPillBar(sectionBar.row, sectionBar.pick), mountPillBar(filterBar.row, filterBar.pick)]
  signal.addEventListener('abort', () => pills.forEach(p => p.destroy()), { once: true })
}

// The app owns its data: it reads brand.json and hands the flipbook finished
// spread nodes and plain source text. The voice lines quote brand/BRAND.md.
const hex = (scheme, role) => brand.color[scheme][role]?.$value?.hex
const roles = [['canvas', 'Paper'], ['surface', 'Surface'], ['ink', 'Ink'], ['muted', 'Muted'], ['accent', 'Accent'], ['accent-text', 'Accent text']]
const voice = {
  quote: 'We saved the draft. The upload stopped at page four. Retry the upload.',
  rules: ['Write as the person responsible for the result.', 'Name the thing that changed, the evidence and what the reader can do.',
    'A failure should tell people what survived and how to recover.'],
}

const page = (cls, ...children) => make('div', { class: 'mb-spread ' + cls }, ...children)
const mark = (file, caption) => make('figure', { class: 'mb-plate-mark' },
  make('img', { src: '../src/' + file, width: 148, height: 148, alt: caption }), make('figcaption', {}, caption))
const swatches = scheme => make('div', { class: 'mb-plate-swatches' },
  ...roles.map(([role, name]) => createSwatch({ name, value: hex(scheme, role) })))
const face = (cls, sample, note) => make('div', { class: 'mb-plate-face' }, make('p', { class: cls }, sample), make('p', {}, note))
const texture = (file, caption) => make('figure', { class: 'mb-plate-texture sc-texture' },
  make('img', { src: '../atlas/art/' + file + '.webp', alt: caption, loading: 'lazy' }), make('figcaption', {}, caption))

const chapters = () => [
  { label: 'Marks', icon: createIcon('star'), render: () => make('div', { class: 'mb-spread-pair' },
    page('mb-plate-paper', mark('mark.svg', 'Studio mark on paper')),
    page('mb-plate-slate', mark('mark-dark.svg', 'Studio mark on slate'))) },
  { label: 'Palette', icon: createIcon('brush'), render: () => make('div', { class: 'mb-spread-pair' },
    page('mb-plate-paper', make('p', { class: 'mb-spread-meta' }, 'Light'), swatches('light')),
    page('mb-plate-slate', make('p', { class: 'mb-spread-meta' }, 'Dark'), swatches('dark'))) },
  { label: 'Type', icon: createIcon('edit'), render: () => page('mb-plate-paper mb-plate-type',
    make('p', { class: 'mb-spread-meta' }, 'Three faces, three jobs'),
    face('sc-serif', 'Tools and games we run every day.', 'Instrument Serif · titles'),
    face('sc-sans', 'Name what changed, the evidence and the next step.', 'IBM Plex Sans · working text'),
    face('sc-mono', '1440 × 900 · 0 px overflow · 4.5:1', 'IBM Plex Mono · measurements')) },
  { label: 'Texture', icon: createIcon('image'), render: () => make('div', { class: 'mb-spread-pair' },
    texture('halftone-specimen', 'Halftone · a moth with patterned wings'),
    texture('woodblock-scene', 'Woodblock · a walker crossing a high bridge')) },
  { label: 'Voice', icon: createIcon('mail'), render: () => page('mb-plate-slate mb-plate-voice',
    make('p', { class: 'mb-spread-meta' }, 'Voice'), make('blockquote', {}, voice.quote),
    make('ul', {}, ...voice.rules.map(rule => make('li', {}, rule)))) },
]

function flipbook(stage, values, signal) {
  const root = make('section', { class: 'sc-book', 'aria-label': 'Misty Step brand book' })
  stage.append(root)
  const spreads = chapters()
  const book = mountFlipbook(root, {
    label: 'Brand chapters',
    spreads,
    start: Math.max(0, spreads.findIndex(c => c.label === values.start)),
    source: () => JSON.stringify(brand, null, 2),
    sourceTitle: 'Design tokens',
  })
  signal.addEventListener('abort', () => book.destroy(), { once: true })
}

export const railExamples = [
  item('Navigation', 'rail', 'Collapsible rail', 'mountRail · .mb-rail',
    'Collapse the product rail to its icons and back. The collapse button stays in the same spot either way. Hover or tab to an icon for its name. Your choice is remembered.', [], primaryRail),
  item('Navigation', 'directory-rail', 'Directory rail', 'mountRail · .mb-rail',
    'Find a project, filter to active work, then collapse the list to its marks. Search from the collapsed rail to open it again.', [], directoryRail),
  item('Navigation', 'section-tabs', 'Section tabs', 'mountPillBar · .mb-segment',
    'Move between sections and filters. Both bars use the same spring pill, with labels of any width and an icon in each choice.',
    [choice('icons', 'Icons', 'Show', 'Hide')], sectionTabs),
]
export const flipbookExample = item('Brand', 'flipbook', 'Brand flipbook', 'mountFlipbook · flipbook.css',
  'Turn through the brand book: marks on paper and slate, colour, type, texture and voice. Use the chapters, the arrows or the arrow keys, then open the design tokens behind it.',
  [choice('start', 'Open at', 'Marks', 'Palette', 'Type', 'Texture', 'Voice')], flipbook)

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
  ['Which ink is Manaburn’s accent?', ['Vermilion', 'Cobalt', 'Moss', 'Slate'], 0],
  ['Which face sets Manaburn titles?', ['IBM Plex Mono', 'Instrument Serif', 'IBM Plex Sans', 'A system font'], 1],
  ['What does a reduced-motion reader see?', ['Every animation', 'A blank page', 'The same answers, held still', 'Nothing changes'], 2],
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
