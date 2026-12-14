import { family, proof } from './family.mjs'
import { marks as directions, faces, pairing, markURL, imprint } from '../identity.mjs'
import { createProductMark, createFieldGlyph, PRODUCT_MARKS } from '../src/brand.mjs'
import { createIcon, ICON_NAMES } from '../src/icons.mjs'
import { FIELD_BEHAVIORS, FIELD_FORMS, mountField } from '../src/field.mjs'

const option = (key, label, ...options) => ({ key, label, options })
function node(tag, className = '', ...children) {
  const el = document.createElement(tag)
  el.className = className
  el.append(...children)
  return el
}
const group = (cls, ...children) => node('div', cls, ...children)
function link(text, href) {
  const a = node('a', 'br-link', text)
  a.href = href
  return a
}

function identity(stage, { mark, type }) {
  const face = type === 'Paired' ? pairing(mark) : type
  const title = group('br-lockup')
  const small = group('br-small')
  imprint(title,mark,face)
  imprint(small,mark,face)
  const icon = node('img')
  icon.src = markURL(mark)
  icon.alt = mark + ' at favicon size'
  icon.width = icon.height = 16
  const specimens = group('br-sizes',small,icon)
  const collection = node('nav','br-choices')
  collection.setAttribute('aria-label','Manaburn marks')
  for (const name of directions) {
    const option = link(name,'#identity?mark=' + name + (type === 'Paired' ? '' : '&type=' + type))
    const img = node('img')
    img.src = markURL(name)
    img.width = img.height = 34
    img.alt = ''
    option.prepend(img)
    if (name === mark) option.setAttribute('aria-current','true')
    collection.append(option)
  }
  const cover = link('Try on the cover','../?mark=' + mark + (type === 'Paired' ? '' : '&type=' + type))
  const download = link('Mark SVG',markURL(mark))
  download.download = 'manaburn-' + mark.toLowerCase() + '.svg'
  const files = group('br-offer',cover,download)
  if (face === 'Cut') {
    const letters = link('Wordmark SVG','../marks/cut.svg')
    letters.download = 'manaburn-cut.svg'
    files.append(letters)
  }
  const work = group('br-identity',collection,title,specimens,files)
  stage.append(work)
}

function marks(stage, { size }) {
  function emblem(file, theme = '') {
    const img = node('img', theme)
    img.src = '../src/' + file + '.svg'
    img.width = img.height = Number(size)
    img.alt = ''
    return img
  }
  const signature = (name, ...symbols) => group('br-signature', ...symbols, node('span', '', name))
  const logos = group('br-signatures',
    signature('Manaburn', emblem('manaburn')),
    signature('Misty Step', emblem('mark', 'br-day'), emblem('mark-dark', 'br-night')))
  const studies = group('br-signatures')
  for (const id of ['spellbook', 'overmind']) {
    studies.append(signature(PRODUCT_MARKS[id].label, createProductMark(id, { size })))
  }
  stage.append(group('br-study',
    node('div', 'mb-meta', 'Manaburn and its studio'), logos,
    link('Compare Manaburn wordmarks','#identity'),
    node('div', 'mb-meta br-rule', 'Concepts for review'), studies,
    link('Try your own identity','#identity-kit')))
}

const aliases = {
  x: 'close clear remove cancel', out: 'external new window', back: 'previous left',
  hide: 'next right', more: 'ellipsis options', check: 'confirm done', plus: 'add new',
  minus: 'remove', pick: 'target', play: 'start', bell: 'notifications', trash: 'delete',
  bookmark: 'save', edit: 'pencil write', user: 'profile person', heart: 'like favorite',
  alert: 'warning caution', mail: 'email envelope', image: 'photo picture', sliders: 'settings',
  dark: 'moon', light: 'sun', grid: 'tiles', link: 'chain url', search: 'find magnify',
}

// Size changes remount the example. Keep the glyph being inspected.
let chosen = 'search'
function icons(stage, { size }, signal) {
  const search = node('input', 'mb-input')
  search.type = 'search'
  search.placeholder = 'Find an icon'
  search.setAttribute('aria-label', 'Search icons')
  const count = node('span', 'mb-meta')
  count.setAttribute('role', 'status')
  const preview = group('br-preview')
  const name = node('code')
  const copy = node('button', 'mb-pill', 'Copy SVG')
  const download = link('Download', '')
  const manual = node('textarea', 'mb-input')
  manual.hidden = manual.readOnly = true
  manual.setAttribute('aria-label', 'Select to copy SVG')
  const details = group('br-export', preview, name, group('br-tools', copy, download))
  const grid = group('br-icons')
  grid.setAttribute('role', 'radiogroup')
  grid.setAttribute('aria-label', 'Choose an icon')
  const empty = node('p', 'br-caption', 'No icons match. Try “book” or “save”.')
  stage.append(group('br-study', details, manual, group('br-search', search, count), group('br-tray', grid, empty)))
  let address, timer, svg
  function select(id) {
    chosen = id
    manual.hidden = true
    name.textContent = id
    copy.textContent = 'Copy SVG'
    preview.replaceChildren(createIcon(id, { size: 38 }))
    svg = new XMLSerializer().serializeToString(createIcon(id, { size }))
    if (address) URL.revokeObjectURL(address)
    address = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
    download.href = address
    download.download = 'manaburn-' + id + '.svg'
  }
  copy.onclick = async () => {
    const drawing = svg
    try {
      await navigator.clipboard.writeText(drawing)
      if (drawing !== svg || signal.aborted) return
      clearTimeout(timer)
      copy.textContent = 'Copied'
      timer = setTimeout(() => { copy.textContent = 'Copy SVG' }, 1600)
    } catch {
      if (drawing !== svg || signal.aborted) return
      manual.hidden = false
      manual.value = drawing
      manual.select()
    }
  }
  const radios = ICON_NAMES.map(id => {
    const input = node('input', 'mb-sr')
    input.type = 'radio'
    input.name = 'library-icon'
    input.value = id
    input.setAttribute('aria-label', id)
    input.onchange = () => select(id)
    const label = node('label', 'br-icon', input, createIcon(id, { size }))
    label.title = id
    grid.append(label)
    return input
  })
  function filter() {
    const query = search.value.toLowerCase().trim()
    const matches = radios.filter(input => {
      const id = input.value
      const match = (id + ' ' + (aliases[id] || '')).includes(query)
      input.parentElement.hidden = !match
      return match
    })
    count.textContent = matches.length + ' / ' + radios.length
    grid.hidden = !matches.length
    details.classList.toggle('br-blank', !matches.length)
    empty.hidden = !!matches.length
    manual.hidden = true
    if (!matches.length) return
    const item = matches.find(input => input.value === chosen) ?? matches[0]
    item.checked = true
    select(item.value)
    const label = item.parentElement
    grid.scrollTop = label.offsetTop - (grid.clientHeight - label.offsetHeight) / 2
  }
  search.oninput = filter
  filter()
  signal.addEventListener('abort', () => {
    clearTimeout(timer)
    URL.revokeObjectURL(address)
  })
}

const descriptions = {
  organic: 'Pools of ink gather, overlap and spread into rings.',
  currents: 'Parallel streams part around the pointer and spiral into eddies.',
  caustics: 'Thin ridges meet at bright points, like light under water.',
  flock: 'Swifts pass in loose formation across a low sun.',
  bloom: 'Fine folds fan out from the centre of each flower.',
  cinders: 'Sparks drift upward in columns of fine ash.',
}

// One still field per example. Only the transition between prints moves.
function glyphs(stage, { shape, weight }, signal) {
  const picks = group('br-picks')
  const canvas = node('canvas')
  const print = group('mb-field br-field', canvas)
  print.setAttribute('aria-hidden', 'true')
  const text = node('p', 'br-caption')
  text.setAttribute('role', 'status')
  const play = link('Try the motion', '')
  stage.append(group('br-study', picks, print, text, play))
  const system = matchMedia('(prefers-color-scheme: dark)')
  const theme = () => document.documentElement.dataset.mbTheme || (system.matches ? 'dark' : 'light')
  const field = mountField(print, canvas, theme())
  field.tune({ cell: 4, speed: 0 })
  print.hidden = !field.inspect().ok
  for (const id of FIELD_FORMS) {
    const { label } = FIELD_BEHAVIORS[id]
    const glyph = createFieldGlyph(id, { size: 44, sharp: shape === 'Square', dot: weight === 'Fine' ? .56 : 1 })
    const button = node('button', 'br-pick', glyph, label)
    button.onclick = () => {
      const origin = picks.querySelector('[aria-pressed=true]')
        ? [button.getBoundingClientRect().left - print.getBoundingClientRect().left + button.clientWidth / 2, 0]
        : null
      for (const item of picks.children) item.setAttribute('aria-pressed', String(item === button))
      field.setForm(id, origin)
      text.textContent = descriptions[id]
      play.href = '#motion-field?form=' + label
      play.textContent = 'Try ' + label + ' in motion'
    }
    picks.append(button)
  }
  picks.firstChild.click()
  const update = () => field.setTheme(theme(), [print.clientWidth, 0])
  const observer = new MutationObserver(update)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-mb-theme'] })
  system.addEventListener('change', update, { signal })
  signal.addEventListener('abort', () => { observer.disconnect(); field.destroy() })
}

export const brandExamples = [
  { id: 'identity', group: 'Brand', name: 'Manaburn identity', source: 'Mark studies',
    description: 'Compare seven marks at three sizes. Try the paired lettering or pick a type treatment to hold steady across the set.',
    controls: [option('mark','Mark',...directions),option('type','Lettering','Paired',...faces)], mount: identity },
  { id: 'marks', group: 'Brand', name: 'Product marks', source: 'manaburn.svg · createProductMark',
    description: 'Compare the Manaburn emblem with Misty Step’s studio mark. Check the two proposed identities at the same size.',
    controls: [option('size', 'Size', '32', '20', '48', '64')], mount: marks },
  proof,
  family,
  { id: 'icons', group: 'Brand', name: 'Icons', source: 'createIcon',
    description: 'Search Manaburn’s ' + ICON_NAMES.length + ' original icons. Copy or download the SVG at the selected size. It inherits the surrounding text color.',
    controls: [option('size', 'Size', '16', '20', '24', '32')], mount: icons },
  { id: 'field-glyphs', group: 'Brand', name: 'Field glyphs', source: 'createFieldGlyph · mountField',
    description: 'Each five-by-five symbol stands for a different pattern in the moving halftone. Pick one to see the field it represents.',
    controls: [option('shape', 'Shape', 'Round', 'Square'), option('weight', 'Weight', 'Regular', 'Fine')], mount: glyphs },
]
