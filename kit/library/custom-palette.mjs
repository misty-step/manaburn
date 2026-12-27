import { createProductMark } from '../src/brand.mjs'
import { createSwatch } from '../src/flipbook.mjs'
import { createIcon } from '../src/icons.mjs'
import { HOUSE } from '../shell/colors.mjs'

const node = (tag, className = '', ...children) => {
  const el = document.createElement(tag)
  el.className = className
  el.append(...children)
  return el
}
const button = (text, className, onClick) => {
  const el = node('button', className, text)
  el.type = 'button'
  el.onclick = onClick
  return el
}
const names = { paper: 'Paper', ink: 'Ink', accent: 'Accent', second: 'Second' }
const sample = { paper: '#F6E7C8', ink: '#2B1A3D', accent: '#E0457B', second: '#1F7A6B' }

// One small booking card with every role in it: page, card, text, line, accents and button.
let sheets = 0
function sheet(scheme, state) {
  const field = node('input', 'mb-input')
  field.id = 'pl-name-' + ++sheets
  field.value = 'Two adults, one kayak'
  field.autocomplete = 'off'
  const label = node('label', 'pl-field', node('span', 'mb-meta', 'Travelling'), field)
  const meter = node('div', 'mb-progress', node('span'))
  meter.setAttribute('role', 'progressbar')
  meter.setAttribute('aria-label', 'Seats taken')
  meter.setAttribute('aria-valuenow', '60')
  const switcher = node('input')
  switcher.type = 'checkbox'
  switcher.checked = true
  switcher.setAttribute('role', 'switch')
  const said = node('span', 'mb-meta')
  said.setAttribute('role', 'status')
  const badge = { Open: ['mb-badge-ok', 'st-passed', 'Seats free'], Full: ['mb-badge-bad', 'st-failed', 'Boat full'] }[state]
  const book = button('Book', 'mb-pill', () => { said.textContent = 'Booked for 09:40.' })
  book.disabled = state === 'Full'
  const card = node('section', 'pl-sheet',
    node('div', 'pl-head', createProductMark('saltholm', { size: 36 }), node('span', 'mb-badge ' + badge[0], createIcon(badge[1]), badge[2])),
    node('h3', 'mb-title', 'Morning boat to ', node('em', 'pl-accent', 'Grey Skerry')),
    node('p', 'mb-meta', 'Leaves the north quay at 09:40. The crossing takes 35 minutes.'),
    meter, label,
    node('label', 'mb-switch', switcher, node('span', 'mb-switch-track'), 'Text me if it is late'),
    node('div', 'pl-row', book, button('Later boats', 'mb-pill mb-pill-secondary', () => { said.textContent = 'Next boats: 11:20 and 14:05.' }), said))
  card.setAttribute('aria-label', scheme ? scheme + ' theme' : 'Current theme')
  if (scheme) card.dataset.scheme = scheme.toLowerCase()
  return card
}

function mount(stage, { theme, state }, signal) {
  const seeds = node('div', 'pl-seeds')
  const note = node('p', 'br-caption')
  note.setAttribute('role', 'status')
  const actions = node('div', 'pl-row')
  const link = node('a', 'br-link')
  link.href = '/palettes/'
  const schemes = theme === 'Side by side' ? ['Light', 'Dark'] : [theme === 'This page' ? '' : theme]
  stage.append(node('div', 'pl-study', seeds, note, node('div', 'pl-sheets', ...schemes.map(scheme => sheet(scheme, state))), actions))
  function show(store) {
    const { palette } = store
    const colors = palette?.seeds ?? HOUSE
    seeds.replaceChildren(...Object.entries(names).map(([key, name]) => createSwatch({ name, value: colors[key] })))
    note.textContent = palette ? 'This page wears your four colors.' : 'This page wears the house colors.'
    link.textContent = palette ? 'Edit this palette' : 'Make your own palette'
    // The trial is offered only from the house colors, so it never replaces a palette someone made.
    const swap = palette
      ? button('Back to house colors', 'mb-pill mb-pill-secondary', () => { store.clear(); actions.firstChild.focus() })
      : button('Try four new colors', 'mb-pill', () => { store.set(sample); actions.firstChild.focus() })
    actions.replaceChildren(swap, link)
  }
  // The shell owns the one palette store. It needs a page, so ask for it only here.
  import('/shell/shell.mjs').then(({ store }) => {
    if (signal.aborted) return
    show(store)
    signal.addEventListener('abort', store.subscribe(() => show(store)), { once: true })
  })
}

export const paletteExample = {
  id: 'custom-palette', group: 'Brand', name: 'Custom palette', source: 'palette.mjs · createPaletteStore',
  description: 'Choose four colors and every component follows, in Light and Dark, with text that stays easy to read. This card shows the palette the page is wearing now.',
  controls: [
    { key: 'theme', label: 'Theme', options: ['This page', 'Side by side', 'Light', 'Dark'] },
    { key: 'state', label: 'State', options: ['Open', 'Full'] },
  ], mount,
}
