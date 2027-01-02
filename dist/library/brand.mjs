import { dyeField } from './dye.mjs'
import { identityKit } from './identity-kit.mjs'
import { marks as directions, faces, pairing, markURL, imprint } from '../tune/identity.mjs'
import { createProductMark, createFieldGlyph, PRODUCT_MARKS } from '../src/brand.mjs'
import { createIcon, ICON_NAMES } from '../src/icons.mjs'
import { FIELD_BEHAVIORS, FIELD_FORMS, mountField } from '../src/field.mjs'
import { mountPrint } from '../src/print.mjs'
import brand from '../brand/brand.json' with { type: 'json' }
import { flipbookExample } from './showcase.mjs'
import { paletteExample } from './custom-palette.mjs'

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

// Six trades, one drawing style: solid shapes on a 32 pixel grid, one in the accent.
function marks(stage, { size }) {
  const sheet = node('ul', 'br-signatures')
  for (const id of ['vesper', 'saltholm', 'oxbow', 'commonseed', 'fernhill', 'longwave']) {
    const { label, summary } = PRODUCT_MARKS[id]
    sheet.append(node('li', 'br-signature', createProductMark(id, { size }), node('span', '', label),
      node('small', 'mb-meta', summary.split(' · ')[0])))
  }
  stage.append(group('br-study', sheet, link('Try your own name and mark', '#identity-kit')))
}

const aliases = {
  x: 'close clear remove cancel', out: 'external new window', back: 'previous left',
  hide: 'next right', more: 'ellipsis options', check: 'confirm done', plus: 'add new',
  minus: 'remove', pick: 'target', play: 'start', bell: 'notifications', trash: 'delete',
  bookmark: 'save', edit: 'pencil write', user: 'profile person', heart: 'like favorite',
  alert: 'warning caution', mail: 'email envelope', image: 'photo picture', sliders: 'settings',
  dark: 'moon', light: 'sun', grid: 'tiles layout matrix', link: 'chain url', search: 'find magnify',
  model: 'prism cube architecture ai', fleet: 'nodes topology cluster orchestration',
  trace: 'timeline spans waterfall telemetry', 'status-live': 'live active signal streaming',
  capture: 'frame lens viewfinder screenshot', eval: 'scorecard verify check audit',
  shield: 'security guard policy safe', 'radar-off': 'mute offline quiet signal',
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
  const plates = group('br-icon-plates')
  const grid = group('br-icons')
  grid.setAttribute('role', 'radiogroup')
  grid.setAttribute('aria-label', 'Choose an icon')
  const empty = node('p', 'br-caption', 'No icons match. Try “fleet”, “trace” or “shield”.')
  stage.append(group('br-study', details, plates, manual, group('br-search', search, count), group('br-tray', grid, empty)))
  let address, timer, svg
  function specimenPlate(id, mode, label) {
    const row = group('br-icon-scales', ...[16, 20, 24].map(px =>
      node('span', 'br-icon-scale', createIcon(id, { size: px }), node('span', 'mb-meta', px + 'px')),
    ))
    return node('div', 'br-icon-plate ' + mode, node('span', 'mb-meta', label), row)
  }
  function select(id) {
    chosen = id
    manual.hidden = true
    name.textContent = id
    copy.textContent = 'Copy SVG'
    preview.replaceChildren(createIcon(id, { size: 38 }))
    plates.replaceChildren(
      specimenPlate(id, 'mb-plate-paper', 'Light'),
      specimenPlate(id, 'mb-plate-slate', 'Dark'),
    )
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
    plates.hidden = !matches.length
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
  dyeField(field)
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
  const update = () => { dyeField(field); field.setTheme(theme(), [print.clientWidth, 0]) }
  const observer = new MutationObserver(update)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-mb-theme', 'data-mb-dye'] })
  system.addEventListener('change', update, { signal })
  signal.addEventListener('abort', () => { observer.disconnect(); field.destroy() })
}

// The house print settings from brand.json, applied to two plates of the atlas.
const studio = brand.$extensions['io.mistystep.manaburn'].canvas
const processes = {
  'AM halftone': ['am', 'Dots grow as the ink deepens.'],
  'FM stipple': ['fm', 'Every dot is the same size. Darker areas gather more of them.'],
  'Bayer dither': ['bayer', 'A repeating four-by-four pattern turns shades into solid squares.'],
  'Atkinson dither': ['atkinson', 'Each square passes part of its error to six neighbours. Watch the edges sharpen.'],
  Particles: ['particles', 'Change the subject to send every particle to a new place.'],
}
const forces = { 'Studio blend': studio.forces, Ripples: { ripple: 2 }, 'Curl flow': { ripple: 0, curl: 1 },
  'Pointer lens': { ripple: 0, lens: 2 }, None: { ripple: 0 } }
const subjects = {
  Moth: ['halftone-specimen', 'A moth with patterned wings'],
  Crossing: ['woodblock-scene', 'A walker crossing a high mountain bridge'],
}

// Sample a plate as ink depth from 0 (paper) to 1 (solid).
async function toneOf(file) {
  const image = new Image()
  image.src = '../atlas/art/' + file + '.webp'
  await image.decode()
  const source = document.createElement('canvas')
  const w = source.width = 960, h = source.height = 616
  const context = source.getContext('2d')
  const scale = Math.max(w / image.width, h / image.height)
  context.drawImage(image, (w - image.width * scale) / 2, (h - image.height * scale) / 2, image.width * scale, image.height * scale)
  const pixels = context.getImageData(0, 0, w, h).data
  return (x, y) => {
    const i = (Math.round(x * (w - 1)) + w * Math.round(y * (h - 1))) * 4
    return (220 - (.21 * pixels[i] + .72 * pixels[i + 1] + .07 * pixels[i + 2])) / 195
  }
}

function imagery(stage, values, signal) {
  const canvas = node('canvas')
  canvas.setAttribute('role', 'img')
  const plate = group('br-plate', canvas)
  const caption = node('p', 'br-caption')
  caption.setAttribute('role', 'status')
  const pause = node('button', 'mb-pill mb-pill-secondary', 'Pause')
  const poke = node('button', 'mb-pill mb-pill-ghost', 'Ripple')
  stage.append(group('br-study', plate, caption, group('br-print-tools', pause, poke)))
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let print, paused = false, request = 0
  let { process, force, subject } = values
  function sync() {
    const still = reduced.matches || paused || force === 'None'
    caption.textContent = processes[process][1] + (reduced.matches ? ' Reduced motion holds the print still.' : still ? '' : ' Touch the print.')
    pause.hidden = reduced.matches
    pause.textContent = paused ? 'Play' : 'Pause'
    poke.hidden = reduced.matches || !forces[force].ripple
    poke.disabled = paused
  }
  async function load() {
    const ticket = ++request
    const [file, alt] = subjects[subject]
    const tone = await toneOf(file).catch(() => null)
    if (signal.aborted || ticket !== request || !tone) return
    canvas.setAttribute('aria-label', alt)
    if (print) print.setTone(tone)
    else print = mountPrint(canvas, { ...studio, tone, process: processes[process][0], forces: forces[force], paused })
  }
  pause.onclick = () => { paused = !paused; print?.pause(paused); sync() }
  poke.onclick = () => print?.poke(.4, .43)
  const refresh = () => print?.refresh()
  const theme = new MutationObserver(refresh)
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-mb-theme', 'data-mb-dye'] })
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', refresh, { signal })
  reduced.addEventListener('change', sync, { signal })
  signal.addEventListener('abort', () => { request++; theme.disconnect(); print?.destroy() })
  sync()
  load()
  return {
    process(value) { process = value; print?.setProcess(processes[value][0]); sync() },
    force(value) { force = value; print?.setForces(forces[value]); print?.poke(); sync() },
    subject(value) { subject = value; load() },
  }
}

export const brandExamples = [
  flipbookExample,
  { id: 'identity', group: 'Brand', name: 'Manaburn identity', source: 'Mark studies',
    description: 'Compare seven marks at three sizes. Try the paired lettering or pick a type treatment to hold steady across the set.',
    controls: [option('mark','Mark',...directions),option('type','Lettering','Paired',...faces)], mount: identity },
  { id: 'marks', group: 'Brand', name: 'Product marks', source: 'createProductMark',
    description: 'Six invented businesses drawn the same way: a few solid shapes, one of them in the accent. Check each at the size of a tab icon.',
    controls: [option('size', 'Size', '48', '64', '32', '20')], mount: marks },
  identityKit,
  paletteExample,
  { id: 'icons', group: 'Brand', name: 'Icons', source: 'createIcon',
    description: 'Search Manaburn’s ' + ICON_NAMES.length + ' original icons. Copy or download the SVG at the selected size. It inherits the surrounding text color.',
    controls: [option('size', 'Size', '16', '20', '24', '32')], mount: icons },
  { id: 'print', group: 'Brand', name: 'Imagery and print', source: 'print.mjs · mountPrint',
    description: 'Print an atlas plate as halftone, stipple, dither or particles. Move across it or tap it to push the ink around.',
    controls: [option('process', 'Process', ...Object.keys(processes)), option('force', 'Response', ...Object.keys(forces)),
      option('subject', 'Subject', ...Object.keys(subjects))], mount: imagery },
  { id: 'field-glyphs', group: 'Brand', name: 'Field glyphs', source: 'createFieldGlyph · mountField',
    description: 'Each five-by-five symbol stands for a different pattern in the moving halftone. Pick one to see the field it represents.',
    controls: [option('shape', 'Shape', 'Round', 'Square'), option('weight', 'Weight', 'Regular', 'Fine')], mount: glyphs },
]
