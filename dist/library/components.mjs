import { REGISTERS as skins } from '../src/design.mjs'
import { mountToast } from '../src/controls.mjs'
import { bars, tray } from './cardless.mjs'
import { studies } from '../atlas/studies.mjs'
import { createProductMark } from '../src/brand.mjs'
import { createIcon } from '../src/icons.mjs'
import { createStatusBadge, createStatusRow } from '../src/status.mjs'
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
    role: 'tablist', 'aria-label': segmented ? 'Visitors by period' : 'Seed packet',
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

function options(type, legend, labels, state) {
  const group = make('fieldset', { class: 'mb-options cp-options' },
    make('legend', {}, legend))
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

// The quiet footer is CSS only: an owner's mark on the left, site links on the right.
function quietFooter(links, printed) {
  const owner = make('a', { class: 'mb-studio-credit', href: '#marks' }, createProductMark('saltholm', { size: 30 }), '© 2026 Saltholm Ferries')
  const imprint = box('mb-studio-imprint', owner)
  if (printed) imprint.append(make('a', { class: 'mb-studio-printed', href: './' }, 'Printed with Manaburn'))
  return make('footer', { class: 'mb-studio-footer' }, box('mb-studio-row', imprint,
    make('nav', { 'aria-label': 'Site' }, ...links.map(([name, href, icon]) => make('a', { href }, createIcon(icon), name)))))
}
function studioPage(stage, v, signal) {
  const frame = make('div', { class: 'cp-viewport', role: 'region', 'aria-label': 'Scrollable page preview', tabindex: '0' })
  const copy = v.page === 'Short'
    ? [make('p', {}, 'One paragraph. This page is shorter than its window, and the footer still waits below it.')]
    : ['The north quay is closed to cars until the new ramp is in. Foot passengers can board as usual.', 'Boats to Grey Skerry leave ten minutes earlier while we use the short berth.', 'We expect to reopen on Friday. This page changes the moment we know more.']
      .map(text => make('p', {}, text))
  const page = box('mb mb-page cp-page',
    make('div', { class: 'mb-page-main' }, make('header', { class: 'cp-page-head' }, title('Work on the north quay'), meta('Updated today at 07:15')), ...copy),
    quietFooter([['Components', '#buttons', 'grid'], ['Motion', '#motion-press', 'play'], ['Artwork', '../atlas/', 'image'], ['Whole pages', '../specimens/', 'layers']], v.imprint === 'With credit line'))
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
const REGISTERS = { Neutral: null, ...Object.fromEntries(Object.entries(skins).map(([id, spec]) => [spec.label, id])) }
const attribute = id => skins[id]?.attribute ?? 'data-register'
const PAIRS = [['Instrument', 'Editorial ink'], ['Cantrip particles', 'Teenage engineering'], ['Systems schematic', 'Quiet stationery']]
function registerSheet(name) {
  const id = REGISTERS[name]
  const key = id ?? 'neutral'
  const field = make('input', { class: 'mb-input', id: 'rg-depth-' + key, value: '1,240 °C', autocomplete: 'off' })
  const done = status()
  const open = button('Start cooling')
  open.onclick = () => { done.textContent = 'Cooling.' }
  const attrs = { class: 'mb rg-sheet', 'aria-label': id ? name + ' register' : 'Neutral root fallback' }
  if (id) attrs[attribute(id)] = id
  else attrs.class += ' mb-neutral'
  return make('section', attrs,
    make('code', { class: 'rg-code' }, id ? attribute(id) + '="' + id + '"' : ':root (no data-register)'),
    make('h3', { class: 'mb-title' }, 'Kiln three'),
    make('p', {}, 'Stoneware, climbing since six this morning. Forty bowls and one teapot.'),
    line(make('span', { class: 'mb-badge mb-badge-ok' }, createIcon('st-passed'), 'On curve'), meta('Firing 48')),
    make('label', { class: 'rg-field', for: field.id }, make('span', { class: 'mb-meta' }, 'Target heat'), field),
    line(open, button('Compare', 'mb-pill mb-pill-secondary'), done))
}
// "Whole library" dresses every example and survives reloads until Neutral
// is chosen again. register-init.js applies it before the first paint.
const WORN = 'manaburn.library.register'
function registers(stage, v) {
  const root = document.documentElement
  if (v.scope === 'Whole library') {
    const id = REGISTERS[v.register]
    try { id ? localStorage.setItem(WORN, id) : localStorage.removeItem(WORN) } catch {}
    root.removeAttribute('data-register')
    root.removeAttribute('data-manaburn-register')
    if (id) root.setAttribute(attribute(id), id)
  }
  const pair = PAIRS.find(names => names.includes(v.register)) ?? PAIRS[0]
  const names = v.view === 'Side by side' ? pair : [v.register]
  const current = root.dataset.manaburnRegister ?? root.dataset.register ?? null
  const worn = Object.keys(REGISTERS).find(name => REGISTERS[name] === current) ?? 'Neutral'
  const note = make('p', { class: 'mb-meta rg-note', role: 'status' }, worn === 'Neutral'
    ? 'The library wears the neutral :root fallback.'
    : 'The whole library wears ' + worn + '.')
  stage.append(box('rg-wrap', box('rg-pair', ...names.map(registerSheet)), note))
}

const credit = choice('credit', 'Credit', 'Show', 'Hide')
const scenes = ['woodblock', 'gouache', 'cyanotype', 'halftone', 'silver', 'tapestry'].map(id => plate(id + '/ending'))
function footer(stage, { credit, scene, layout }) {
  const compact = layout === 'Compact'
  const rail = make(compact ? 'footer' : 'div', { class: 'mb-footer cp-footer' })
  if (credit === 'Show') rail.append(make('span', { class: 'mb-credit' }, 'Prints by ', link('the Atlas press', '../press/')))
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
    id: 'cp-group', track, label: 'Group size', min: 10, max: 100, step, value: 40, unit: 'people',
  })))
}

// Floating and modal navigation layers from navigation.mjs, each with real destinations.
function capsule(stage, v, signal) {
  const trigger = button('Resources')
  trigger.classList.add('cp-capsule-trigger')
  const menu = make('nav', { class: 'mb-capsule cp-capsule', id: 'cp-capsule', 'aria-label': 'Resources' },
    link('Imagery and print', '#print', ''), link('Artwork atlas', '../atlas/', ''), link('Whole pages', '../specimens/', ''),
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
const sailings = [
  ['North islands', { 'Grey Skerry': '09:40', 'Lantern Point': '10:15', Saltholm: '11:20', 'Seal Sound': '12:05' }],
  ['South islands', { 'Fulmar Rock': '08:55', 'Hen and Chicks': '10:50', Marrow: '13:30', 'Two Sisters': '15:10' }],
  ['Outer banks', { 'Cold Harbour': '07:30', 'Long Strand': '09:00', 'Gannet Stack (no sailing)': '', 'Whistling Sands': '14:45' }],
]
const departs = Object.assign({}, ...sailings.map(([, stops]) => stops))
function selectField(stage, v, signal) {
  const native = v.field === 'Native'
  const select = make('select', { class: 'mb-select', id: 'cp-sailing' })
  if (v.list === 'Three') select.append(...Object.keys(sailings[0][1]).slice(0, 3).map(name => make('option', {}, name)))
  else for (const [region, stops] of sailings) {
    select.append(make('optgroup', { label: region }, ...Object.keys(stops).map(name => {
      const option = make('option', {}, name)
      option.disabled = !stops[name]
      return option
    })))
  }
  select.disabled = v.state === 'Disabled'
  const preview = box('cp-sailing')
  const said = status()
  select.onchange = () => {
    preview.replaceChildren(title(departs[select.value]), meta('Next boat to ' + select.value))
    said.textContent = 'Destination: ' + select.value
  }
  select.onchange()
  said.textContent = ''
  const field = make('label', { class: 'mb-field-group' }, 'Destination', select)
  stage.append(stack(field, preview, said))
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
  const bar = make('div', { class: 'cp-menubar', role: 'group', 'aria-label': 'Survey map' })
  const spec = [
    ['Map', [['Add a station', 'pin'], ['Number the stations', 'list'], '-', ['Record', 'edit', [['Depth'], ['Temperature'], ['Bird count']]]]],
    ['Export', [['Save as', 'download', [['PNG'], ['WebP'], ['SVG outline']]], ['Copy link', 'link'], ['Send to', 'share', [['Field team'], ['Harbour office'], ['Print shop']]], '-', ['Archive', 'archive']]],
    ['Layers', [['Contours'], ['Tides'], ['Footpaths']]],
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
      ['Sowing', 'Care', v.length === 'Long' ? 'Where this seed came from' : 'Origin'],
      [['March to May', 'Under glass, one finger deep'], ['Water from below', 'Thin to a hand’s width apart'], ['Saved since 1987', 'Kept going by three growers']])),
  nav('segment', 'Pill bar', 'mountPillBar · .mb-segment', 'See how busy the museum was. The pill bounces to each choice and reverses while it is still moving.',
    [choice('count', 'Choices', 'Three', 'Two')], (stage, v, signal) =>
      selection(stage, signal, true, ['Day', 'Week', 'Month'].slice(0, v.count === 'Three' ? 3 : 2),
        [['214 visitors', 'Busiest at eleven'], ['1,630 visitors', 'Busiest on Saturday'], ['6,912 visitors', 'Busiest in the whale hall']])),
  ...railExamples,
  nav('capsule', 'Capsule menu', 'mountCapsule · nav.mb-capsule', 'Open Resources. The pill expands into a menu of destinations. Click outside or press Escape to fold it away.',
    [], capsule),
  nav('drawer', 'Drawer index', 'mountDrawer · dialog.mb-drawer', 'Open the index. A serif drawer slides in from the edge. Tab stays inside and Escape returns focus to the button.',
    [], drawer),
  nav('route', 'Route shell', 'mountRouteShell', 'Step through three prints. The reading surface departs one way and the next arrives from the other. Reduced motion swaps at once.',
    [], routeShell),
  nav('links', 'Links', '.mb-feedback a', 'Hover or focus a printing method to preview it. Follow the link to inspect the print.', [length], linkedPrints),
  nav('chrome', 'Page header', '.mb-chrome', 'Scroll inside the journal. The header stays put and picks up a paper backing as the prints pass under it.',
    [choice('position', 'Start', 'Scrolled', 'Top')], stickyHeader),
  nav('footer', 'Footer', '.mb-footer', 'End a public page with the product and a painting. Compare the compact ending for a working tool.',
    [choice('layout', 'Layout', 'Public', 'Compact'), credit], footer),
  nav('illustrated-footer', 'Illustrated footer', '.mb-footer-illustrated', 'Choose a landscape for the atlas. Follow its title to the full print.',
    [choice('scene', 'Print', ...scenes.map(p => p.name)), credit], footer),

  nav('studio-footer', 'Quiet footer', '.mb-page · .mb-studio-footer', 'The page fills one window before its footer begins, so even a short notice opens on its content. Scroll the preview to reach the footer.',
    [choice('page', 'Page', 'Short', 'Long'), choice('imprint', 'Imprint', 'With credit line', 'Owner only')], studioPage),

  form('text-field', 'Text input', '.mb-input', 'Edit the address to clear an error or compare a locked field.',
    [choice('state', 'State', 'Empty', 'Filled', 'Error', 'Disabled')], (stage, v) => {
      const input = make('input', { class: 'mb-input', type: 'email', autocomplete: 'off', required: '',
        placeholder: 'name@example.com', 'aria-describedby': 'cp-hint' })
      const message = status()
      message.id = 'cp-hint'
      message.classList.add('cp-hint')
      input.value = v.state === 'Error' ? 'mara@' : v.state === 'Empty' ? '' : 'mara@example.com'
      input.disabled = v.state === 'Disabled'
      const check = () => {
        const invalid = !input.validity.valid
        if (input.getAttribute('aria-invalid') === String(invalid)) return
        input.setAttribute('aria-invalid', String(invalid))
        message.replaceChildren(createIcon(invalid ? 'alert' : 'check'),
          invalid ? 'Enter a complete email address.' : 'Address looks good.')
      }
      message.textContent = input.disabled ? 'Your clinic set this address.' : 'We send your appointment here.'
      if (v.state === 'Error' || v.state === 'Filled') check()
      input.onblur = check
      input.oninput = check
      stage.append(stack(make('label', { class: 'mb-field-group' }, 'Email address', input), message))
    }),
  form('search', 'Search', '.mb-input', 'Find a print in the atlas. Try “whale” for a subject or “woodblock” for a medium.',
    [choice('start', 'Query', 'All', 'One match', 'No matches')], search),
  form('select', 'Select', 'mountSelect · .mb-select', 'Choose an island by pointer or keyboard. Type a few letters to jump, use the arrows, Home and End, and press Escape to leave it unchanged.',
    [availability, choice('list', 'Options', 'Three', 'Long, grouped'), choice('field', 'Field', 'Manaburn', 'Native')], selectField),
  form('range', 'Range slider', 'mountRange', 'Book a museum tour. Set the size of your group by dragging the thumb or pressing the arrow keys.',
    [choice('step', 'Step', '1', '10'), choice('track', 'Track', 'Ticks', 'Plain')], range),
  form('checkbox', 'Checkboxes', '.mb-option', 'Tell the ferry what you are bringing, with a click or the space bar.', [availability, length],
    (stage, v) => stage.append(options('checkbox', 'Coming aboard', ['Bicycle',
      v.length === 'Long' ? 'Wheelchair, pram or anything else that needs the lift to the upper deck' : 'Pram', 'Dog'], v.state))),
  form('radio', 'Radio buttons', '.mb-options', 'Choose how to see the doctor. Arrow keys move the selection within the group.', [availability],
    (stage, v) => stage.append(options('radio', 'Appointment', ['In person', 'By phone', 'By video'], v.state))),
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
      stage.append(stack(meta('STATION 12   /   06:40'),
        make('p', { class: v.size === 'Display' ? 'mb-display' : 'mb-title' }, 'First ',
          v.accent === 'Italic' ? make('em', {}, 'frost') : 'frost'),
        make('p', { class: 'cp-prose' }, 'The hollow froze before the ridge did. By nine the grass was wet again and the larks were up.')))),
  content('cards', 'Cards', '.mb-card · .mb-lift', 'A museum card. Choose a layout and open the print. Compare the resting and pressed edges.',
    [choice('media', 'Image', 'Show', 'Hide'), choice('response', 'Hover', 'Lift', 'Still')], (stage, v) => {
      const card = link('', atlas(editions[0]), 'cp-card mb-card' + (v.response === 'Lift' ? ' mb-lift' : ''))
      if (v.media === 'Show') card.append(art(editions[0].slug, ''))
      card.append(box('cp-card-copy', meta('GALLERY 2   /   WOODBLOCK'), title(editions[0].name), 'On the long wall until spring.'))
      stage.append(card)
    }),
  content('lists', 'Lists', '.mb-card-divide', 'Follow a print to the atlas. Check how the metadata responds to a long title.',
    [length, choice('frame', 'Surface', 'Card', 'Plain')], (stage, v) => {
      const row = (p, i) => make('li', { class: 'mb-card-divide' },
        link(!i && v.length === 'Long' ? 'The crossing through the high mountain pass at first light' : p.name, atlas(p)), meta(p.medium))
      stage.append(make('ul', { class: 'cp-list' + (v.frame === 'Card' ? ' mb-card' : '') }, ...editions.map(row)))
    }),
  content('table', 'Tables', 'mountTable · table.css', 'A chart shop’s stock. Sort a column, drag a divider, select a range with Shift or Space, and open a row for its note.',
    [choice('density', 'Rows', 'Comfortable', 'Compact'), choice('select', 'Selection', 'Multi-select', 'Off')], (stage, v, signal) => {
      const selectable = v.select === 'Multi-select'
      const rowsData = [
        { id: 'ch-1', name: 'Saltholm', scale: '1:25,000', copies: 32, price: '$24.00', note: 'Harbour approaches, with the new ramp and the short berth.' },
        { id: 'ch-2', name: 'Seal Sound', scale: '1:50,000', copies: 24, price: '$18.00', note: 'Tidal streams for every hour, printed in the margin.' },
        { id: 'ch-3', name: 'Grey Skerry', scale: '1:10,000', copies: 18, price: '$27.00', note: 'Landing places and the one safe anchorage.' },
        { id: 'ch-4', name: 'Fulmar Rock', scale: '1:25,000', copies: 40, price: '$21.00', note: 'Nesting cliffs are marked. Keep clear from April to July.' },
        { id: 'ch-5', name: 'Outer banks', scale: '1:75,000', copies: 15, price: '$32.00', note: 'The sand moves. This edition was surveyed in May.' },
      ]
      const headRow = make('tr', {})
      if (selectable) {
        const all = make('input', { type: 'checkbox', class: 'mb-table-check-all', 'aria-label': 'Select all charts' })
        headRow.append(make('th', { scope: 'col', class: 'mb-table-col-check', 'data-resizable': 'false', 'data-label': 'Select' },
          make('label', { class: 'mb-table-check-wrap' }, all)))
      }
      headRow.append(
        make('th', { scope: 'col', class: 'mb-table-col-expand', 'data-resizable': 'false', 'data-label': 'Details' }, make('span', { class: 'mb-sr' }, 'Details')),
        make('th', { scope: 'col', 'data-sort-key': 'name', 'data-width': '124', 'data-min-width': '96', 'data-max-width': '260' }, 'Chart'),
        make('th', { scope: 'col', 'data-sort-key': 'scale', 'data-width': '104', 'data-min-width': '84', 'data-max-width': '200' }, 'Scale'),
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
          make('td', { class: 'mb-table-mono' }, item.scale),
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
      const tbl = make('table', { class: 'mb-table', 'aria-label': 'Sea charts in stock' }, make('thead', {}, headRow), body)
      if (v.density === 'Compact') tbl.dataset.density = 'compact'
      const scroll = box('mb-table-scroll', tbl)
      const wrap = box('mb-table-wrap', scroll)
      const info = status()
      info.textContent = selectable ? 'Select rows, sort a column, or drag a divider.' : 'Sort a column or drag a divider.'
      const holder = box('cp-table-demo', wrap, line(info))
      if (stage.id === 'stage') {
        const more = make('button', { type:'button', class:'plain' }, 'Try bulk actions')
        more.onclick = () => document.querySelector('#repairs').scrollIntoView()
        holder.append(more)
      }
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

  bars,
  feedback('badges', 'Badges and status rails', '.mb-badge · .mb-rule-row · semanticStatus', 'Compare all five semantic tones paired with geometric glyphs, aligned on a flush right rail beside unwrapped descriptions.',
    [choice('icon', 'Icons', 'Show', 'Hide')], (stage, v) => {
      const badge = (verb, label, cls, icon) => {
        if (v.icon === 'Show') return make('span', { class: 'mb-badge ' + cls }, createIcon(icon), label)
        return createStatusBadge(verb, { label })
      }
      const rail = make('ul', { class: 'mb-rule-list', 'aria-label': 'Harbour status rail' },
        createStatusRow({ title: 'North ferry telemetry', description: 'Live bridge sensors streaming wind speed and berth clearance every ten seconds.', status: 'streaming' }),
        createStatusRow({ title: 'Saltholm morning crossing', description: 'Cleared harbour wall on time with forty-two passengers and twelve bicycles aboard.', status: 'landed' }),
        createStatusRow({ title: 'Grey Skerry fog buoy', description: 'Battery reading dipped below target overnight and needs a deck check before dusk.', status: 'needs-you' }),
        createStatusRow({ title: 'East slipway winch', description: 'Hydraulic line tripped on start; launch schedule is paused until pressure holds.', status: 'blocked' }),
        createStatusRow({ title: 'Autumn timetable draft', description: 'Proposed shoulder-season crossings waiting on harbour master confirmation.', status: 'draft' }),
      )
      stage.append(stack(
        box('cp-line cp-badges',
          badge('streaming', 'Live', 'mb-badge-live', 'status-live'),
          badge('passed', 'Passed', 'mb-badge-ok', 'st-passed'),
          badge('needs-you', 'Needs review', 'mb-badge-warn', 'st-review'),
          badge('failed', 'Failed', 'mb-badge-bad', 'st-failed'),
          badge('draft', 'Draft', 'mb-badge-quiet', 'clock'),
          make('span', { class: 'mb-badge mb-badge-new' }, v.icon === 'Show' ? createIcon('plus') : '', 'New'),
        ),
        rail,
      ))
    }),
  feedback('toast', 'Toasts', 'mountToast · controls.css', 'Show a confirmation, pause it with hover or focus, or dismiss it early.',
    [choice('duration', 'Duration', '5 seconds', 'Persistent')], (stage, v, signal) => {
      const button = make('button', { type:'button', class:'mb-pill' }, 'Show toast')
      const host = box('mb-toast')
      const toast = mountToast(host, { duration:v.duration === 'Persistent' ? 0 : 5000 })
      button.onclick = () => toast.show('Your changes are saved.')
      stage.append(button,host)
      signal.addEventListener('abort', () => toast.destroy(), {once:true})
    }),
  feedback('notices', 'Notices', '.mb-notice', 'Dismiss a message or retry a failed booking and watch the status change in place.',
    [choice('tone', 'Tone', 'Error', 'Info', 'Success')], (stage, v) => {
      const notice = make('div', { role: 'status' })
      const action = button('', 'mb-pill mb-pill-secondary')
      function render(tone) {
        const error = tone === 'Error'
        notice.className = 'mb-notice cp-notice' + (error ? ' mb-notice-bad' : '')
        notice.replaceChildren(createIcon(error ? 'alert' : tone === 'Info' ? 'info' : 'check'),
          make('span', {}, { Error: 'Couldn’t send the booking. Your answers are still here.', Info: 'The clinic opens at eight on Monday.', Success: 'Booking sent.' }[tone]))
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
  feedback('empty-state', 'Empty results', '.mb-empty', 'Clear the filter to go from no matches to the works on show.',
    [choice('query', 'Query', 'Short', 'Long')], (stage, v) => {
      const query = v.query === 'Short' ? 'etching' : 'autumn-landscape-from-the-northern-islands'
      const reset = button('Clear filter')
      const empty = box('mb-empty', make('p', {}, 'No works match ', make('q', {}, query), '.'), reset)
      reset.onclick = () => {
        const links = editions.map(p => link(p.name, atlas(p)))
        empty.replaceChildren(...links)
        links[0].focus()
      }
      stage.append(empty)
    }),
  feedback('progress', 'Progress bar', '.mb-progress', 'Read one water sample at a time. A count stays visible even when motion is reduced.',
    [choice('start', 'Start', 'Halfway', 'Empty', 'Complete')], (stage, v) => {
      const bar = box('mb-progress', make('span', {}))
      bar.setAttribute('role', 'progressbar')
      bar.setAttribute('aria-label', 'Samples read')
      bar.setAttribute('aria-valuemax', '4')
      const count = status()
      const step = button('')
      let n = { Halfway: 2, Empty: 0, Complete: 4 }[v.start]
      function render() {
        bar.dataset.count = n
        bar.setAttribute('aria-valuenow', n)
        count.textContent = n + ' of 4 samples'
        step.textContent = n === 4 ? 'Start again' : 'Read next'
      }
      step.onclick = () => { n = (n + 1) % 5; render() }
      render()
      stage.append(stack(bar, line(count, step)))
    }),

  overlay('dialog', 'Dialog', 'dialog · .mb-dialog', 'Look closer at a print. Try Escape, then check where keyboard focus returns.',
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
  overlay('popover', 'Popover', 'mountPopover · .mb-popover · .mb-options', 'Pick a flour for tomorrow’s loaf. The panel grows from the button, reverses if you press again and closes on Escape or a click outside.',
    [choice('mode', 'Selection', 'One', 'Several'), choice('pace', 'Pace', 'Normal', 'Slow')], (stage, v, signal) => {
      const many = v.mode === 'Several'
      const group = options(many ? 'checkbox' : 'radio', 'Flour', ['Rye', 'Spelt', 'Whole wheat'])
      group.querySelector('legend').className = 'mb-sr'
      const trigger = button('Flour', 'mb-pill mb-pill-secondary')
      trigger.append(createIcon('chevron'))
      const current = status()
      const pop = make('div', { id: 'cp-stock', class: 'mb-popover cp-stock' }, group)
      const layer = mountPopover(trigger, pop, { placement: 'bottom-center', pace: () => v.pace === 'Slow' ? 4 : 1 })
      signal.addEventListener('abort', () => layer.destroy(), { once: true })
      group.onchange = () => {
        current.textContent = [...group.querySelectorAll(':checked')].map(i => i.parentElement.textContent).join(', ') || 'No flour chosen'
        if (!many) layer.close({ focus: true })
      }
      group.onchange()
      stage.append(box('cp-center', trigger, current, pop))
    }),
  tray,
  specimen('Brand')('registers', 'Token registers', '[data-register]', 'One structure, neutral fallback on :root, and explicit opt-in skins. Choose one to see it beside its counterpart. Apply any register to the whole library.',
    [choice('register', 'Register', ...Object.keys(REGISTERS)), choice('view', 'View', 'Side by side', 'Single'), choice('scope', 'Apply to', 'This example', 'Whole library')], registers),
]
