import { studies } from '../atlas/studies.mjs'
import { createIcon } from '../src/icons.mjs'
import { mountTabs } from '../src/motion.mjs'
import { mountCapsule, mountDrawer, mountPillBar, mountRouteShell } from '../src/navigation.mjs'
import { createPopoverGroup, mountPopover } from '../src/popover.mjs'
import { mountRange } from '../src/range.mjs'
import { mountSelect } from '../src/select.mjs'
import { mountTable } from '../src/table.mjs'
import { railExamples } from './showcase.mjs'

const make = (tag, attrs, ...children) => {
  const node = document.createElement(tag)
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value)
  node.append(...children)
  return node
}
const box = (cls, ...children) => make('div', { class: cls }, ...children)
const button = (text, cls = 'mb-pill') => make('button', { type: 'button', class: cls }, text)
const link = (name, href, cls = 'cp-link') => make('a', { href, class: cls }, name)
const meta = text => make('span', { class: 'mb-meta' }, text)
const status = () => make('span', { class: 'mb-meta', role: 'status' })
const title = text => make('p', { class: 'mb-title' }, text)
const stack = (...items) => box('cp-stack', ...items)
const line = (...items) => box('cp-line', ...items)
const choice = (key, label, ...options) => ({ key, label, options })
const specimen = group => (id, name, source, description, controls, mount) =>
  ({ group, id, name, source, description, controls, mount })
const nav = specimen('Navigation')
const form = specimen('Forms')
const content = specimen('Content')
const feedback = specimen('Feedback')
const overlay = specimen('Overlays')
const availability = choice('state', 'State', 'Enabled', 'Disabled')
const length = choice('length', 'Label', 'Short', 'Long')
const prints = studies.flatMap(medium => Object.entries(medium.plates)
  .filter(([kind]) => kind !== 'motion')
  .map(([kind, p]) => ({ slug: medium.id + '/' + kind, medium: medium.name, name: p.title, alt: p.alt })))
const plate = slug => prints.find(p => p.slug === slug)
const editions = [
  { ...plate('woodblock/scene'), copies: 32 },
  { ...plate('cyanotype/product'), copies: 18 },
  { ...plate('halftone/product'), copies: 24 },
]
const atlas = plate => '../atlas/#' + plate.slug
const art = (slug, alt, cls = 'cp-art') =>
  make('img', { src: '../atlas/art/' + slug.replace('/', '-') + '.webp', class: cls, alt })

// The spring segment manages its own roving focus. Tabs supply the same
// keyboard contract to the package's underlined rail.
function selection(stage, signal, segmented, labels, values) {
  const row = make('div', {
    role: 'tablist', 'aria-label': segmented ? 'Print run' : 'Edition details',
    class: segmented ? 'mb-segment cp-segment' : 'mb-tabs cp-tabs',
  })
  const prefix = segmented ? 'cp-segment-' : 'cp-'
  const panel = make('div', { id: prefix + 'panel', role: 'tabpanel', class: 'cp-panel', tabindex: '0' })
  const tabs = labels.map((label, i) => make('button', {
    role: 'tab', type: 'button', id: prefix + 'tab-' + i, 'aria-controls': panel.id,
  }, label))
  const show = index => {
    tabs.forEach((tab, i) => {
      tab.removeAttribute('aria-current')
      tab.setAttribute('aria-selected', String(index === i))
      tab.tabIndex = index === i ? 0 : -1
    })
    panel.setAttribute('aria-labelledby', tabs[index].id)
    panel.replaceChildren(title(values[index][0]), meta(values[index][1]))
  }
  row.append(...tabs)
  show(0)
  stage.append(stack(row, panel))
  const controller = segmented
    ? mountPillBar(row, show)
    : mountTabs(row, { onSelect: show })
  signal.addEventListener('abort', () => controller.destroy(), { once: true })
  if (!segmented) tabs.forEach((tab, i) => {
    tab.onclick = () => controller.select(i)
    tab.onkeydown = event => {
      const to = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: tabs.length - 1 }[event.key]
      if (to === undefined) return
      event.preventDefault()
      const n = (to + tabs.length) % tabs.length
      controller.select(n, { snap: true })
      tabs[n].focus()
    }
  })
}

function options(type, labels, state) {
  const group = make('fieldset', { class: 'mb-options cp-options' },
    make('legend', {}, type === 'radio' ? 'Paper stock' : 'Include with the print'))
  labels.forEach((text, i) => {
    const input = make('input', { type, name: 'cp-' + type })
    input.checked = !i
    input.disabled = state === 'Disabled'
    group.append(make('label', { class: 'mb-option' }, input, text))
  })
  return group
}

const emblem = () => make('img', { width: 28, height: 28, alt: '', src: '../src/manaburn.svg' })

function linkedPrints(stage, { length }) {
  const views = [editions[0], plate('halftone/scene')]
  const labels = length === 'Long' ? ['a woodblock print of the gorge', 'a two-ink halftone of the same crossing']
    : ['woodblock', 'halftone']
  const pictures = views.map(p => art(p.slug, p.alt))
  const links = views.map((p, i) => {
    const anchor = link(labels[i], atlas(p))
    anchor.onfocus = anchor.onpointerenter = () => show(i)
    return anchor
  })
  function show(i) {
    pictures.forEach((image, n) => image.setAttribute('aria-hidden', String(n !== i)))
  }
  show(0)
  stage.append(stack(box('cp-pair', ...pictures), make('p', { class: 'cp-prose' },
    'Cross the bridge in ', links[0], ' or ', links[1], '.')))
}

function stickyHeader(stage, { position }) {
  const header = make('header', { class: 'mb-chrome cp-chrome' },
    link('Atlas', '../atlas/'), emblem(), link('Guide', '../atlas/guide.html'))
  const preview = make('div', { class: 'cp-scroll', role: 'region', 'aria-label': 'Scrollable print journal', tabindex: 0 },
    header, ...editions.map(p => make('article', {}, meta(p.medium), title(p.name), art(p.slug, p.alt))))
  const sync = () => header.toggleAttribute('data-scrolled', preview.scrollTop > 1)
  stage.append(preview)
  if (position === 'Scrolled') preview.scrollTop = 36
  preview.onscroll = sync
  sync()
}

// The classic Misty Step footer is CSS-only in the package. The page carries
// the studio credit (with its inline mark) in a template, so the mark follows
// the theme without an image request.
export function studioFooter(links, { printed = true, label = 'Site' } = {}) {
  const imprint = box('mb-studio-imprint', document.getElementById('studio-credit').content.firstElementChild.cloneNode(true))
  if (printed) imprint.append(make('a', { class: 'mb-studio-printed', href: './' }, 'Printed with Manaburn'))
  return make('footer', { class: 'mb-studio-footer' }, box('mb-studio-row', imprint,
    make('nav', { 'aria-label': label }, ...links.map(([name, href, icon]) => {
      const a = make('a', { href }, name)
      if (icon) a.prepend(createIcon(icon))
      return a
    }))))
}
function studioPage(stage, v, signal) {
  const frame = make('div', { class: 'cp-viewport', role: 'region', 'aria-label': 'Scrollable page preview', tabindex: '0' })
  const copy = v.page === 'Short'
    ? [make('p', {}, 'One paragraph. The page is shorter than the window, and the footer still waits below the fold.')]
    : ['Survey the harbor at low tide and mark each mooring.', 'Compare this week’s soundings with the last chart.', 'File the run and share the evidence with the harbor master.']
      .map(text => make('p', {}, text))
  const page = box('mb mb-page cp-page',
    make('div', { class: 'mb-page-main' }, make('header', { class: 'cp-page-head' }, title('Harbor survey'), meta('Tide tables · run 0412')), ...copy),
    studioFooter([['Components', '#buttons', 'grid'], ['Motion', '#motion-press', 'play'], ['Artwork', '../atlas/', 'image'], ['Page examples', '../#kit', 'layers']], { printed: v.imprint === 'With Manaburn' }))
  frame.append(page)
  const where = status()
  const foot = page.lastElementChild
  // Count the footer as reached only once some of it is inside the window.
  const sync = () => {
    const seen = foot.getBoundingClientRect().top < frame.getBoundingClientRect().bottom - 2
    where.textContent = seen ? 'The footer is in view.' : 'Below the fold. Scroll the preview to reach the footer.'
  }
  frame.addEventListener('scroll', sync, { passive: true, signal })
  requestAnimationFrame(sync)
  stage.append(stack(frame, where))
}

// Registers swap the stylistic skin (palette, display lettering, corners,
// press) while structure, spacing and motion stay the same.
const REGISTERS = { 'Editorial ink': 'editorial-ink', Instrument: 'instrument' }
function registerSheet(name) {
  const id = REGISTERS[name]
  const field = make('input', { class: 'mb-input', id: 'rg-depth-' + id, value: '12.4 m', autocomplete: 'off' })
  const done = status()
  const open = button('File run')
  open.onclick = () => { done.textContent = 'Filed.' }
  return make('section', { class: 'mb rg-sheet', 'data-register': id, 'aria-label': name + ' register' },
    make('code', { class: 'rg-code' }, 'data-register="' + id + '"'),
    make('h3', { class: 'mb-title' }, 'Harbor survey'),
    make('p', {}, 'Soundings for the north mooring field, taken at low tide.'),
    line(make('span', { class: 'mb-badge mb-badge-ok' }, createIcon('st-passed'), 'Passed'), meta('Run 0412')),
    make('label', { class: 'rg-field', for: field.id }, make('span', { class: 'mb-meta' }, 'Depth'), field),
    line(open, button('Compare', 'mb-pill mb-pill-secondary'), done))
}
// "Whole library" dresses every example and survives reloads until Editorial
// ink is chosen again. register-init.js applies it before the first paint.
const WORN = 'manaburn.library.register'
function registers(stage, v) {
  const root = document.documentElement
  if (v.scope === 'Whole library') {
    const id = REGISTERS[v.register]
    try { id === 'editorial-ink' ? localStorage.removeItem(WORN) : localStorage.setItem(WORN, id) } catch {}
    id === 'editorial-ink' ? root.removeAttribute('data-register') : root.setAttribute('data-register', id)
  }
  const names = v.view === 'Side by side' ? Object.keys(REGISTERS) : [v.register]
  const worn = Object.keys(REGISTERS).find(name => REGISTERS[name] === (root.dataset.register ?? 'editorial-ink'))
  const note = make('p', { class: 'mb-meta rg-note', role: 'status' }, worn === 'Editorial ink'
    ? 'The library wears Editorial ink.'
    : 'The whole library wears ' + worn + ' until you choose Editorial ink here.')
  stage.append(box('rg-wrap', box('rg-pair', ...names.map(registerSheet)), note))
}

const credit = choice('credit', 'Studio credit', 'Show', 'Hide')
const scenes = ['woodblock', 'gouache', 'cyanotype', 'halftone', 'silver', 'tapestry'].map(id => plate(id + '/ending'))
function footer(stage, { credit, scene, layout }) {
  const compact = layout === 'Compact'
  const rail = make(compact ? 'footer' : 'div', { class: 'mb-footer cp-footer' })
  if (credit === 'Show') rail.append(document.getElementById('credit').content.cloneNode(true))
  if (compact) {
    rail.prepend(make('nav', { 'aria-label': 'Print resources' },
      link('Atlas', '../atlas/'), link('Field guide', '../atlas/guide.html')))
    stage.append(rail)
    return
  }
  const picture = scene ? scenes.find(p => p.name === scene) : plate('cyanotype/ending')
  const identity = link(scene ? 'Visual atlas' : 'Manaburn', scene ? '../atlas/' : '../', 'cp-signature')
  identity.prepend(emblem())
  const paths = scene
    ? [link('Field guide', '../atlas/guide.html'), link('Print studies', '../press/')]
    : [link('Components', '#buttons'), link('Motion', '#motion-press')]
  rail.prepend(link(picture.name, atlas(picture)))
  stage.append(make('footer', { class: 'mb-footer-illustrated cp-ending', 'data-medium': picture.slug.split('/')[0] },
    make('header', {}, identity, make('nav', { 'aria-label': 'Explore ' + identity.textContent }, ...paths)),
    rail, art(picture.slug, picture.alt, 'mb-footer-art')))
}

function search(stage, { start }) {
  const input = make('input', { class: 'mb-input', id: 'cp-query', type: 'search',
    placeholder: 'Title, subject or medium', autocomplete: 'off', 'aria-controls': 'cp-results' })
  const clear = button(createIcon('x'), 'cp-clear')
  clear.setAttribute('aria-label', 'Clear search')
  const results = make('ul', { class: 'cp-results', id: 'cp-results' })
  const count = status()
  input.value = { All: '', 'One match': 'Switchyard', 'No matches': 'mosaic' }[start]
  function refresh() {
    const query = input.value.trim().toLowerCase()
    const matches = prints.filter(p => [p.name, p.medium, p.alt].join(' ').toLowerCase().includes(query))
    count.textContent = matches.length === 1 ? '1 print' : matches.length + ' prints'
    clear.hidden = !input.value
    results.replaceChildren(...matches.map(p => {
      const thumb = make('img', { loading: 'lazy', src: '../atlas/thumbs/' + p.slug.replace('/', '-') + '.webp', alt: '' })
      const item = link('', atlas(p), 'cp-result')
      item.append(thumb, box('cp-result-copy', p.name, meta(p.medium)))
      return make('li', {}, item)
    }))
    if (!matches.length) results.append(make('li', { class: 'cp-no-results' }, 'No prints found. Try “fox” or “gouache”.'))
    results.scrollTop = 0
  }
  input.oninput = refresh
  clear.onclick = () => { input.value = ''; refresh(); input.focus() }
  refresh()
  stage.append(stack(line(make('label', { for: input.id }, 'Search prints'), count),
    box('cp-search', createIcon('search'), input, clear), results))
}

// The native input owns focus, touch, keys and announcements. Paint its
// value directly so the tick fill stays aligned with the native thumb.
export function rangeControl({ id, label, min, max, step, value, unit, disabled, track: pattern }, onChange) {
  const input = make('input', { id, type: 'range', min, max, step, value })
  const amount = make('output', { for: id, 'aria-live': 'off' })
  const track = box('mb-range', input)
  if (pattern === 'Plain') track.dataset.track = 'plain'
  mountRange(input)
  input.disabled = !!disabled
  input.oninput = () => {
    amount.value = input.value + ' ' + unit
    input.setAttribute('aria-valuetext', amount.value)
  }
  input.oninput()
  if (onChange) input.onchange = () => onChange(input.value)
  return box('cp-range', make('label', { for: id }, label), amount, track)
}

function range(stage, { step, track }) {
  stage.append(stack(rangeControl({
    id: 'cp-copies', track, label: 'Print run', min: 10, max: 100, step, value: 40, unit: 'copies',
  })))
}

// Floating and modal navigation layers from navigation.mjs, each with real destinations.
function capsule(stage, v, signal) {
  const trigger = button('Resources')
  trigger.classList.add('cp-capsule-trigger')
  const menu = make('nav', { class: 'mb-capsule cp-capsule', id: 'cp-capsule', 'aria-label': 'Resources' },
    link('Imagery and print', '#print', ''), link('Artwork atlas', '../atlas/', ''), link('Page examples', '../#kit/inbox', ''),
    make('button', { type: 'button', class: 'mb-pill', 'data-mb-close': '' }, 'Close'))
  const layer = mountCapsule(trigger, menu)
  signal.addEventListener('abort', () => layer.destroy(), { once: true })
  const area = stack(line(meta('Optional destinations'), trigger), menu)
  area.classList.add('cp-capsule-area')
  stage.append(area)
}
function drawer(stage, v, signal) {
  const trigger = button('Index')
  const dialog = make('dialog', { class: 'mb-drawer', id: 'cp-drawer', 'aria-label': 'Navigation examples' },
    make('button', { type: 'button', class: 'mb-pill', 'data-mb-close': '' }, 'Close'),
    make('nav', { 'aria-label': 'Navigation examples' },
      ...components.filter(item => item.group === 'Navigation').map(item => link(item.name, '#' + item.id, ''))))
  const layer = mountDrawer(trigger, dialog)
  signal.addEventListener('abort', () => layer.destroy(), { once: true })
  stage.append(stack(line(meta(components.filter(item => item.group === 'Navigation').length + ' examples'), trigger), dialog))
}
function routeShell(stage, v, signal) {
  const panel = box('cp-route')
  const shell = mountRouteShell(panel)
  const back = button('Previous', 'mb-pill mb-pill-secondary')
  const next = button('Next')
  let index = 0
  const render = () => {
    const p = editions[index]
    panel.replaceChildren(art(p.slug, p.alt), line(title(p.name), meta(p.medium + ' · ' + (index + 1) + ' of ' + editions.length)))
  }
  const go = step => {
    index = (index + step + editions.length) % editions.length
    shell.show(render, step)
  }
  back.onclick = () => go(-1)
  next.onclick = () => go(1)
  render()
  signal.addEventListener('abort', () => shell.destroy(), { once: true })
  stage.append(stack(panel, line(back, next)))
}

// A long list with groups shows scrolling, typeahead and skipped options.
const longList = [
  ['Woodblock', ['Lantern wake', 'First snow', 'River cliffs', 'Night ferry']],
  ['Halftone', ['Switchyard', 'Air mail', 'The bridge', 'Harbour lights']],
  ['Cyanotype', ['Fern study', 'Moth wing', 'Tide table (sold out)', 'Kelp forest']],
]
function selectField(stage, v, signal) {
  const native = v.field === 'Native'
  const select = make('select', { class: 'mb-select', id: 'cp-edition' })
  if (v.list === 'Editions') select.append(...editions.map(p => make('option', {}, p.name)))
  else for (const [medium, names] of longList) {
    select.append(make('optgroup', { label: medium }, ...names.map(name => {
      const option = make('option', {}, name)
      option.disabled = name.includes('sold out')
      return option
    })))
  }
  select.disabled = v.state === 'Disabled'
  const preview = box('cp-preview')
  const said = status()
  select.onchange = () => {
    const name = select.value
    const p = editions.find(e => e.name === name) || prints.find(e => e.name === name)
    if (p) preview.replaceChildren(art(p.slug, p.alt), line(meta(p.medium), link('View print', atlas(p))))
    else preview.replaceChildren(line(meta(select.selectedOptions[0]?.parentElement?.label || 'Edition'), title(name)))
    said.textContent = 'Edition: ' + name
  }
  select.onchange()
  said.textContent = ''
  const field = make('label', { class: 'mb-field-group' }, 'Edition', select)
  stage.append(stack(field, said, preview))
  if (native) return
  const control = mountSelect(select)
  signal.addEventListener('abort', () => control.destroy(), { once: true })
}

// Three menus share one open slot. Submenus open on hover intent; the safe
// triangle keeps one open while the pointer crosses the rows beneath it.
function menus(stage, v, signal) {
  const pace = () => v.pace === 'Slow' ? 4 : 1
  const said = status()
  said.textContent = 'Nothing chosen yet.'
  const top = createPopoverGroup()
  const controllers = []
  let corridor, shape
  if (v.corridor === 'Shown') {
    corridor = make('div', { class: 'cp-corridor', 'aria-hidden': 'true' })
    corridor.popover = 'manual'
    const ns = createIcon('plus').namespaceURI
    const svg = document.createElementNS(ns, 'svg')
    shape = document.createElementNS(ns, 'polygon')
    svg.append(shape)
    corridor.append(svg)
  }
  const drawn = area => {
    if (!corridor) return
    if (!area) return corridor.matches(':popover-open') && corridor.hidePopover()
    svg(area)
  }
  function svg(area) {
    corridor.firstChild.setAttribute('viewBox', `0 0 ${innerWidth} ${innerHeight}`)
    shape.setAttribute('points', area.map(p => p.join(',')).join(' '))
    // Re-raise above the newest panel in the top layer.
    if (!corridor.matches(':popover-open')) corridor.showPopover()
  }
  const item = (label, icon) => {
    const node = make('button', { type: 'button', class: 'mb-menu-item', role: 'menuitem', tabindex: '-1' })
    if (icon) node.append(createIcon(icon))
    node.append(make('span', {}, label))
    return node
  }
  const chosen = path => () => { said.textContent = 'Chose ' + path.join(' › ') + '.' }
  function panel(name, entries, path, sub) {
    const menu = make('div', { class: 'mb-menu', role: 'menu', 'aria-label': name })
    const siblings = createPopoverGroup({ window: 300 })
    for (const entry of entries) {
      if (entry === '-') { menu.append(make('hr', { class: 'mb-menu-sep' })); continue }
      const [label, icon, children] = entry
      const node = item(label, icon)
      if (!children) {
        node.onclick = chosen([...path, label])
        menu.append(node)
        continue
      }
      node.setAttribute('aria-haspopup', 'menu')
      node.append(createIcon('chevron'))
      const child = panel(label, children, [...path, label], true)
      menu.append(node, child)
      controllers.push(mountPopover(node, child, {
        placement: 'right-start', offset: 6, hover: true, group: siblings, pace,
        safeArea: v.grace === 'Forgiving', onGrace: drawn,
      }))
    }
    return menu
  }
  const bar = make('div', { class: 'cp-menubar', role: 'group', 'aria-label': 'Print studio' })
  const spec = [
    ['Print', [['Pull a proof', 'image'], ['Number the edition', 'list'], '-', ['Sign', 'edit', [['Pencil'], ['Ink stamp'], ['Blind emboss']]]]],
    ['Export', [['Save as', 'download', [['PNG'], ['WebP'], ['SVG outline']]], ['Copy link', 'link'], ['Send to', 'share', [['Studio inbox'], ['Spellbook'], ['Overmind run']]], '-', ['Archive', 'archive']]],
    ['Paper', [['Mulberry'], ['Cotton rag'], ['Recycled linen']]],
  ]
  for (const [name, entries] of spec) {
    const trigger = button(name, 'mb-pill mb-pill-ghost cp-menu-trigger')
    trigger.append(createIcon('chevron'))
    const menu = panel(name, entries, [name])
    bar.append(trigger, menu)
    controllers.push(mountPopover(trigger, menu, {
      placement: 'bottom-start', hover: v.open === 'Hover', group: top, pace,
      safeArea: v.grace === 'Forgiving', onGrace: drawn,
    }))
  }
  signal.addEventListener('abort', () => {
    for (const c of controllers) c.destroy()
    corridor?.remove()
  }, { once: true })
  // Words above the bar, room below it: an open menu never covers the hint.
  const hint = make('p', { class: 'cp-prose cp-menu-hint' }, v.open === 'Hover' ? 'Rest on a name to open it. Move along the bar and each menu follows.' : 'Click a name, then move along the bar. The next menu opens with no delay.')
  const area = stack(hint, said, bar)
  area.classList.add('cp-menus')
  stage.append(area)
  if (corridor) stage.append(corridor)
}

export const components = [
  nav('tabs', 'Tabs', 'mountTabs', 'Move between sections with the arrow keys. Home and End jump to the edges.', [length],
    (stage, v, signal) => selection(stage, signal, false,
      ['Edition', 'Paper', v.length === 'Long' ? 'Collection history' : 'History'],
      [['Lantern wake', '18 signed prints'], ['Mulberry', 'Handmade · 85 g/m²'], ['First impression', 'Numbered in pencil']])),
  nav('segment', 'Pill bar', 'mountPillBar · .mb-segment', 'Switch the reporting period. The pill bounces to each choice and reverses while it is still moving.',
    [choice('count', 'Choices', 'Three', 'Two')], (stage, v, signal) =>
      selection(stage, signal, true, ['Day', 'Week', 'Month'].slice(0, v.count === 'Three' ? 3 : 2),
        [['8 prints', '2 editions'], ['46 prints', '5 editions'], ['156 prints', '11 editions']])),
  ...railExamples,
  nav('capsule', 'Capsule menu', 'mountCapsule · nav.mb-capsule', 'Open Resources. The pill expands into a menu of destinations. Click outside or press Escape to fold it away.',
    [], capsule),
  nav('drawer', 'Drawer index', 'mountDrawer · dialog.mb-drawer', 'Open the index. A serif drawer slides in from the edge. Tab stays inside and Escape returns focus to the button.',
    [], drawer),
  nav('route', 'Route shell', 'mountRouteShell', 'Step through the editions. The reading surface departs one way and the next arrives from the other. Reduced motion swaps at once.',
    [], routeShell),
  nav('links', 'Links', '.mb-feedback a', 'Hover or focus a printing method to preview it. Follow the link to inspect the print.', [length], linkedPrints),
  nav('chrome', 'Page header', '.mb-chrome', 'Scroll inside the journal. The header stays put and picks up a paper backing as the prints pass under it.',
    [choice('position', 'Start', 'Scrolled', 'Top')], stickyHeader),
  nav('footer', 'Footer', '.mb-footer', 'End a public page with the product and a painting. Compare the compact ending for a working tool.',
    [choice('layout', 'Layout', 'Public', 'Compact'), credit], footer),
  nav('illustrated-footer', 'Illustrated footer', '.mb-footer-illustrated', 'Choose a landscape for the atlas. Follow its title to the full print.',
    [choice('scene', 'Print', ...scenes.map(p => p.name)), credit], footer),

  nav('studio-footer', 'Misty Step footer', '.mb-page · .mb-studio-footer', 'The page fills one window before its footer begins, so the studio imprint never shows above the fold. Scroll the preview to reach it.',
    [choice('page', 'Page', 'Short', 'Long'), choice('imprint', 'Imprint', 'With Manaburn', 'Studio only')], studioPage),

  form('text-field', 'Text input', '.mb-input', 'Edit the address to clear an error or compare a locked field.',
    [choice('state', 'State', 'Empty', 'Filled', 'Error', 'Disabled')], (stage, v) => {
      const input = make('input', { class: 'mb-input', type: 'email', autocomplete: 'off', required: '',
        placeholder: 'name@example.com', 'aria-describedby': 'cp-hint' })
      const message = status()
      message.id = 'cp-hint'
      message.classList.add('cp-hint')
      input.value = v.state === 'Error' ? 'studio@' : v.state === 'Empty' ? '' : 'studio@example.com'
      input.disabled = v.state === 'Disabled'
      const check = () => {
        const invalid = !input.validity.valid
        if (input.getAttribute('aria-invalid') === String(invalid)) return
        input.setAttribute('aria-invalid', String(invalid))
        message.replaceChildren(createIcon(invalid ? 'alert' : 'check'),
          invalid ? 'Enter a complete email address.' : 'Address looks good.')
      }
      message.textContent = input.disabled ? 'Set by the publisher.' : 'Used only for this preview.'
      if (v.state === 'Error' || v.state === 'Filled') check()
      input.onblur = check
      input.oninput = check
      stage.append(stack(make('label', { class: 'mb-field-group' }, 'Email address', input), message))
    }),
  form('search', 'Search', '.mb-input', 'Find a print in the atlas. Try “whale” for a subject or “woodblock” for a medium.',
    [choice('start', 'Query', 'All', 'One match', 'No matches')], search),
  form('select', 'Select', 'mountSelect · .mb-select', 'Choose an edition by pointer or keyboard. Type a few letters to jump, use the arrows, Home and End, and press Escape to leave it unchanged.',
    [availability, choice('list', 'Options', 'Editions', 'Long, grouped'), choice('field', 'Field', 'Manaburn', 'Native')], selectField),
  form('range', 'Range slider', 'mountRange', 'Set the print run by dragging the thumb or pressing the arrow keys.',
    [choice('step', 'Step', '1', '10'), choice('track', 'Track', 'Ticks', 'Plain')], range),
  form('checkbox', 'Checkboxes', '.mb-option', 'Select any combination of extras with a click or the space bar.', [availability, length],
    (stage, v) => stage.append(options('checkbox', ['Protective sleeve',
      v.length === 'Long' ? 'Certificate of authenticity with the artist’s signature and edition number' : 'Certificate', 'Gift note'], v.state))),
  form('radio', 'Radio buttons', '.mb-options', 'Choose one stock. Arrow keys move the selection within the group.', [availability],
    (stage, v) => stage.append(options('radio', ['Mulberry', 'Cotton rag', 'Recycled linen'], v.state))),
  form('switch', 'Switch', '.mb-switch', 'Toggle the caption below the print. The full label is a touch target.', [availability],
    (stage, v) => {
      const input = make('input', { type: 'checkbox', role: 'switch' })
      input.checked = true
      input.disabled = v.state === 'Disabled'
      const label = meta('Lantern wake · Woodblock and halftone')
      input.onchange = () => { label.hidden = !input.checked }
      stage.append(stack(make('label', { class: 'mb-switch' }, input, make('span', { class: 'mb-switch-track' }), 'Show caption'),
        art('lantern-wake', 'A single red lantern on a ferry.'), label))
    }),

  content('typography', 'Typography', '.mb-display · .mb-title · .mb-meta', 'See how display type, running text and metadata divide the work.',
    [choice('size', 'Heading', 'Display', 'Title'), choice('accent', 'Emphasis', 'Italic', 'Roman')], (stage, v) =>
      stage.append(stack(meta('PLATE 04   /   WOODBLOCK'),
        make('p', { class: v.size === 'Display' ? 'mb-display' : 'mb-title' }, 'First ',
          v.accent === 'Italic' ? make('em', {}, 'snow') : 'snow'),
        make('p', { class: 'cp-prose' }, 'Leave the paper bare where the light falls. A single red fox gives the hillside its scale.')))),
  content('cards', 'Cards', '.mb-card · .mb-lift', 'Choose a layout and open the print. Compare the resting and pressed edges.',
    [choice('media', 'Image', 'Show', 'Hide'), choice('response', 'Hover', 'Lift', 'Still')], (stage, v) => {
      const card = link('', atlas(editions[0]), 'cp-card mb-card' + (v.response === 'Lift' ? ' mb-lift' : ''))
      if (v.media === 'Show') card.append(art(editions[0].slug, ''))
      card.append(box('cp-card-copy', meta('WOODBLOCK   /   01'), title(editions[0].name), 'Open the print in the visual atlas.'))
      stage.append(card)
    }),
  content('lists', 'Lists', '.mb-card-divide', 'Follow a print to the atlas. Check how the metadata responds to a long title.',
    [length, choice('frame', 'Surface', 'Card', 'Plain')], (stage, v) => {
      const row = (p, i) => make('li', { class: 'mb-card-divide' },
        link(!i && v.length === 'Long' ? 'The crossing through the high mountain pass at first light' : p.name, atlas(p)), meta(p.medium))
      stage.append(make('ul', { class: 'cp-list' + (v.frame === 'Card' ? ' mb-card' : '') }, ...editions.map(row)))
    }),
  content('table', 'Table behaviors', 'mountTable · table.css', 'Sort rows in smooth motion, drag column dividers with a live guide, select ranges with Shift or Space, and expand row details without shifting headers.',
    [choice('density', 'Rows', 'Comfortable', 'Compact'), choice('select', 'Selection', 'Multi-select', 'Off')], (stage, v, signal) => {
      const selectable = v.select === 'Multi-select'
      const rowsData = [
        { id: 'ed-1', name: 'Lantern wake', medium: 'Woodblock', copies: 32, price: '$48.00', note: 'Pulled on 85 g/m² mulberry paper with vermilion lantern spot ink.' },
        { id: 'ed-2', name: 'Switchyard', medium: 'Halftone', copies: 24, price: '$36.00', note: 'Two-ink screen study printed at 45° dot angle on archival rag.' },
        { id: 'ed-3', name: 'Cliff library', medium: 'Cyanotype', copies: 18, price: '$54.00', note: 'Sun-exposed Prussian blue plate toned in cold tannin bath.' },
        { id: 'ed-4', name: 'First snow', medium: 'Woodblock', copies: 40, price: '$42.00', note: 'Unprinted paper carries the hillside light around one red fox.' },
        { id: 'ed-5', name: 'Night ferry', medium: 'Silver', copies: 15, price: '$64.00', note: 'Warm gelatin-silver contact print with deep slate shadows.' },
      ]
      const headRow = make('tr', {})
      if (selectable) {
        const all = make('input', { type: 'checkbox', class: 'mb-table-check-all', 'aria-label': 'Select all prints' })
        headRow.append(make('th', { scope: 'col', class: 'mb-table-col-check', 'data-resizable': 'false', 'data-label': 'Select' },
          make('label', { class: 'mb-table-check-wrap' }, all)))
      }
      headRow.append(
        make('th', { scope: 'col', class: 'mb-table-col-expand', 'data-resizable': 'false', 'data-label': 'Details' }, make('span', { class: 'mb-sr' }, 'Details')),
        make('th', { scope: 'col', 'data-sort-key': 'name', 'data-width': '124', 'data-min-width': '96', 'data-max-width': '260' }, 'Print'),
        make('th', { scope: 'col', 'data-sort-key': 'medium', 'data-width': '104', 'data-min-width': '84', 'data-max-width': '200' }, 'Medium'),
        make('th', { scope: 'col', 'data-sort-key': 'copies', 'data-sort-type': 'number', 'data-align': 'end', 'data-width': '108', 'data-min-width': '88', 'data-max-width': '160' }, 'Copies'),
        make('th', { scope: 'col', 'data-sort-key': 'price', 'data-sort-type': 'currency', 'data-align': 'end', 'data-width': '90', 'data-min-width': '76', 'data-max-width': '160' }, 'Price'),
      )
      const colCount = selectable ? 6 : 5
      const body = make('tbody', {})
      for (const item of rowsData) {
        const tr = make('tr', { class: 'mb-table-row', 'data-row-id': item.id })
        if (selectable) {
          const cb = make('input', { type: 'checkbox', class: 'mb-table-check', 'aria-label': 'Select ' + item.name })
          tr.append(make('td', { class: 'mb-table-cell-check' }, make('label', { class: 'mb-table-check-wrap' }, cb)))
        }
        const expand = make('button', { type: 'button', class: 'mb-table-expand', 'aria-expanded': 'false', 'aria-label': 'Toggle details for ' + item.name }, createIcon('chevron'))
        tr.append(
          make('td', { class: 'mb-table-cell-expand' }, expand),
          make('td', {}, item.name),
          make('td', {}, item.medium),
          make('td', { class: 'mb-table-mono', 'data-align': 'end' }, String(item.copies)),
          make('td', { class: 'mb-table-mono', 'data-align': 'end' }, item.price),
        )
        const detail = make('tr', { class: 'mb-table-detail-row', 'data-detail-for': item.id, hidden: '', inert: '', 'aria-hidden': 'true' },
          make('td', { class: 'mb-table-detail-cell', colspan: String(colCount) },
            make('div', { class: 'mb-table-detail-clip' },
              make('div', { class: 'mb-table-detail-inner' },
                make('div', { class: 'mb-table-detail-body' },
                  make('p', { class: 'cp-table-note' }, item.note))))))
        body.append(tr, detail)
      }
      const tbl = make('table', { class: 'mb-table', 'aria-label': 'Print editions' }, make('thead', {}, headRow), body)
      if (v.density === 'Compact') tbl.dataset.density = 'compact'
      const scroll = box('mb-table-scroll', tbl)
      const wrap = box('mb-table-wrap', scroll)
      const info = status()
      info.textContent = selectable ? 'Select rows, sort a column, or drag a divider.' : 'Sort a column or drag a divider.'
      const fullLink = link('Open full workbench', '../table-behaviors/')
      const holder = box('cp-table-demo', wrap, line(info, fullLink))
      stage.append(holder)
      const ctrl = mountTable(tbl, {
        selectable,
        onSelect({ selected }) {
          if (selectable) info.textContent = selected.length ? `${selected.length} selected` : '0 selected'
        },
      })
      signal.addEventListener('abort', () => ctrl.destroy(), { once: true })
    }),
  content('keycaps', 'Keyboard shortcuts', '.mb-kbd', 'Compare compact modifier symbols with written names.',
    [choice('platform', 'Keyboard', 'Mac', 'Windows')], (stage, v) => {
      const keys = v.platform === 'Mac' ? ['⌘', '⇧'] : ['Ctrl', 'Shift']
      const shortcut = (name, ...caps) => line(name, box('cp-keys', ...caps.map(key => make('kbd', { class: 'mb-kbd' }, key))))
      stage.append(stack(shortcut('Copy', keys[0], 'C'), shortcut('Paste', keys[0], 'V'), shortcut('Reopen tab', ...keys, 'T')))
    }),

  feedback('badges', 'Badges', '.mb-badge', 'Compare four states and a New marker, with or without an icon. The label carries the meaning.',
    [choice('icon', 'Icons', 'Show', 'Hide')], (stage, v) => {
      const badge = (text, cls, icon) => make('span', { class: 'mb-badge ' + cls }, v.icon === 'Show' ? createIcon(icon) : '', text)
      stage.append(box('cp-line cp-badges', badge('Queued', '', 'st-running'), badge('Passed', 'mb-badge-ok', 'st-passed'),
        badge('Needs review', 'mb-badge-warn', 'st-review'), badge('Failed', 'mb-badge-bad', 'st-failed'), badge('New', 'mb-badge-new', 'plus')))
    }),
  feedback('notices', 'Notices', '.mb-notice', 'Dismiss a message or retry a failed save and watch the status change in place.',
    [choice('tone', 'Tone', 'Error', 'Info', 'Success')], (stage, v) => {
      const notice = make('div', { role: 'status' })
      const action = button('', 'mb-pill mb-pill-secondary')
      function render(tone) {
        const error = tone === 'Error'
        notice.className = 'mb-notice cp-notice' + (error ? ' mb-notice-bad' : '')
        notice.replaceChildren(createIcon(error ? 'alert' : tone === 'Info' ? 'info' : 'check'),
          make('span', {}, { Error: 'Couldn’t save this proof. Your edits are still here.', Info: 'Drafts stay on this device.', Success: 'Proof saved.' }[tone]))
        action.textContent = error ? 'Retry' : 'Dismiss'
        action.onclick = error ? () => render('Success') : () => {
          notice.hidden = true
          action.textContent = 'Show notice'
          action.onclick = () => { notice.hidden = false; render(v.tone) }
        }
      }
      render(v.tone)
      stage.append(stack(notice, action))
    }),
  feedback('empty-state', 'Empty results', '.mb-empty', 'Use the recovery action to go from no matches to the full print index.',
    [choice('query', 'Query', 'Short', 'Long')], (stage, v) => {
      const query = v.query === 'Short' ? 'etching' : 'autumn-landscape-from-the-northern-islands'
      const reset = button('Clear filter')
      const empty = box('mb-empty', make('p', {}, 'No prints match ', make('q', {}, query), '.'), reset)
      reset.onclick = () => {
        const links = editions.map(p => link(p.name, atlas(p)))
        empty.replaceChildren(...links)
        links[0].focus()
      }
      stage.append(empty)
    }),
  feedback('progress', 'Progress bar', '.mb-progress', 'Advance one impression at a time. A count stays visible even when motion is reduced.',
    [choice('start', 'Start', 'Halfway', 'Empty', 'Complete')], (stage, v) => {
      const bar = box('mb-progress', make('span', {}))
      bar.setAttribute('role', 'progressbar')
      bar.setAttribute('aria-label', 'Impressions printed')
      bar.setAttribute('aria-valuemax', '4')
      const count = status()
      const step = button('')
      let n = { Halfway: 2, Empty: 0, Complete: 4 }[v.start]
      function render() {
        bar.dataset.count = n
        bar.setAttribute('aria-valuenow', n)
        count.textContent = n + ' of 4 impressions'
        step.textContent = n === 4 ? 'Start again' : 'Print next'
      }
      step.onclick = () => { n = (n + 1) % 5; render() }
      render()
      stage.append(stack(bar, line(count, step)))
    }),

  overlay('dialog', 'Dialog', 'dialog · .mb-dialog', 'Open a modal preview. Try Escape, then check where keyboard focus returns.',
    [choice('shape', 'Presentation', 'Drawer', 'Centered')], (stage, v, signal) => {
      const open = button('Preview print')
      const close = button('Close', 'mb-pill mb-pill-secondary')
      const heading = title('Air mail')
      heading.id = 'cp-preview-heading'
      const dialog = make('dialog', { class: v.shape === 'Drawer' ? 'mb-dialog' : 'mb-card cp-modal', 'aria-labelledby': heading.id },
        box('mb-dialog-head', heading, close),
        box('mb-dialog-body cp-preview', art('gouache/product', 'An envelope above a coastal village.'), meta('Gouache · 24 copies')))
      open.onclick = () => dialog.showModal()
      close.onclick = () => dialog.close()
      signal.addEventListener('abort', () => dialog.close(), { once: true })
      stage.append(open, dialog)
    }),
  overlay('menu', 'Menu and submenu', 'mountPopover · createPopoverGroup', 'Open a menu, then sweep diagonally into a submenu across the rows below it. The panel waits for you, and neighbouring menus open at once.',
    [choice('open', 'Open on', 'Click', 'Hover'), choice('grace', 'Safe area', 'Forgiving', 'Strict'), choice('corridor', 'Corridor', 'Hidden', 'Shown'), choice('pace', 'Pace', 'Normal', 'Slow')], menus),
  overlay('popover', 'Popover', 'mountPopover · .mb-popover · .mb-options', 'Pick a paper stock. The panel grows from the button, reverses if you press again and closes on Escape or a click outside.',
    [choice('mode', 'Selection', 'One', 'Several'), choice('pace', 'Pace', 'Normal', 'Slow')], (stage, v, signal) => {
      const many = v.mode === 'Several'
      const group = options(many ? 'checkbox' : 'radio', ['Mulberry', 'Cotton rag', 'Recycled linen'])
      group.querySelector('legend').className = 'mb-sr'
      group.querySelector('legend').textContent = 'Paper stock'
      const trigger = button('Paper stock', 'mb-pill mb-pill-secondary')
      trigger.append(createIcon('chevron'))
      const current = status()
      const pop = make('div', { id: 'cp-stock', class: 'mb-popover cp-stock' }, group)
      const layer = mountPopover(trigger, pop, { placement: 'bottom-center', pace: () => v.pace === 'Slow' ? 4 : 1 })
      signal.addEventListener('abort', () => layer.destroy(), { once: true })
      group.onchange = () => {
        current.textContent = [...group.querySelectorAll(':checked')].map(i => i.parentElement.textContent).join(', ') || 'No stock selected'
        if (!many) layer.close({ focus: true })
      }
      group.onchange()
      stage.append(box('cp-center', trigger, current, pop))
    }),
  specimen('Brand')('registers', 'Token registers', '[data-register]', 'One structure, two skins. Compare Editorial ink with the vivid Instrument register, or apply either to the whole library.',
    [choice('register', 'Register', ...Object.keys(REGISTERS)), choice('view', 'View', 'Side by side', 'Single'), choice('scope', 'Apply to', 'This example', 'Whole library')], registers),
]
