import { mix } from '../src/color.mjs'
import { fieldFor, IDENTITIES, mountSurface } from '../src/design.mjs'
import { createFlowMachine, createSwapper, mountSegment } from '../src/motion.mjs'
import { createIcon } from '../src/icons.mjs'
import { createCadenceMark, createFieldGlyph, createProductMark } from '../src/brand.mjs'
import { createPalette, decodePalette } from '../src/palette.mjs'

const identity = IDENTITIES.folio
const root = document.documentElement, night = matchMedia('(prefers-color-scheme: dark)')
const resolved = () => root.dataset.mbTheme ?? (night.matches ? 'dark' : 'light')
const surface = mountSurface({
  design: identity.values,
  theme: resolved(),
  fieldBox: document.querySelector('.mb-field'),
  canvas: document.querySelector('.mb-field canvas'),
  calmBox: () => document.querySelector('[data-calm]'),
})

// Brand mark from package brand kit
const brandSlot = document.getElementById('brand-slot')
brandSlot.prepend(createProductMark('folio', { size: 28 }))

// The page decides light or dark and may carry a palette of its own. The field follows both.
function follow() {
  const seeds = decodePalette(root.dataset.mbDye), { light, dark } = seeds ? createPalette(seeds) : {}
  surface.field?.setColors(seeds ? { canvas: [light.canvas, dark.canvas], ink: [light.ink, mix(dark.ink, dark.canvas, .35)], accent: [light.accent, dark.accent] } : fieldFor(surface.current()).colors)
  surface.setTheme(resolved(), [innerWidth, 0])
}
follow()
new MutationObserver(follow).observe(root, { attributes: true, attributeFilter: ['data-mb-theme', 'data-mb-dye'] })
night.addEventListener('change', follow)

// Interruptible Day / Week / Month spring selection + panel swap
const DIGESTS = [
  {
    label: 'Day',
    metrics: [['Pieces read', '6'], ['Reading time', '28 min'], ['Lines kept', '4']],
    items: [
      ['The last lamplighter of Porto', 'History · 6 min'],
      ['How moss drinks', 'Nature · 9 min'],
      ['A cello made from a church door', 'Craft · 13 min'],
    ],
  },
  {
    label: 'Week',
    metrics: [['Pieces read', '24'], ['Reading time', '2h 14m'], ['Lines kept', '19']],
    items: [
      ['Letters from a lighthouse kitchen', 'Memoir · 11 min'],
      ['Why saffron costs what it does', 'Food · 8 min'],
      ['The goalkeeper who paints', 'Sport · 7 min'],
    ],
  },
  {
    label: 'Month',
    metrics: [['Pieces read', '91'], ['Reading time', '8h 40m'], ['Lines kept', '63']],
    items: [
      ['Walking the old salt road', 'Travel · 14 min'],
      ['Eleven words for snow', 'Language · 5 min'],
      ['The orchard that moved uphill', 'Climate · 12 min'],
    ],
  },
]

const panel = document.getElementById('f-panel')
const metricsEl = document.getElementById('metrics')
const notesEl = document.getElementById('notes')
const emptySlot = document.getElementById('empty-slot')
const swapper = createSwapper(panel)
const syncBtn = document.getElementById('sync-btn')
const cancelBtn = document.getElementById('cancel-btn')
const emptyBtn = document.getElementById('empty-btn')
const statusLine = document.getElementById('status-line')
let prevIdx = 0
let timer

function buildEmptyBox() {
  const box = document.createElement('div')
  box.className = 'mb-empty'
  const p = document.createElement('p')
  p.textContent = 'Nothing filed here yet.'
  const restore = document.createElement('button')
  restore.className = 'mb-pill mb-pill-secondary'
  restore.type = 'button'
  restore.textContent = 'Restore notes'
  restore.addEventListener('click', () => {
    clearTimeout(timer)
    flow.recover('Notes restored.')
    renderDigest(seg.getIndex(), true)
  })
  box.append(createFieldGlyph('currents', { size: 32, dot: 0.7 }), p, restore)
  return box
}

// Single source of truth for empty / waiting / done / idle UI state.
const flow = createFlowMachine({
  onChange(snap) {
    cancelBtn.hidden = !snap.busy
    statusLine.textContent = snap.message
    const isEmpty = snap.status === 'empty'
    notesEl.hidden = isEmpty
    emptySlot.hidden = !isEmpty
    if (isEmpty && !emptySlot.childElementCount) emptySlot.replaceChildren(buildEmptyBox())
    if (snap.status === 'waiting') {
      syncBtn.setAttribute('aria-busy', 'true')
      syncBtn.replaceChildren(createCadenceMark(), document.createTextNode('Filing'))
    } else if (snap.status === 'done') {
      syncBtn.removeAttribute('aria-busy')
      syncBtn.replaceChildren(createIcon('check'), document.createTextNode('Filed'))
    } else {
      syncBtn.removeAttribute('aria-busy')
      syncBtn.textContent = 'File it away'
    }
  },
})

function renderDigest(idx, animate = true) {
  const d = DIGESTS[idx] ?? DIGESTS[0]
  metricsEl.replaceChildren(...d.metrics.map(([k, v]) => {
    const div = document.createElement('div')
    const dt = document.createElement('dt')
    dt.textContent = k
    const dd = document.createElement('dd')
    dd.textContent = v
    div.append(dt, dd)
    return div
  }))
  notesEl.replaceChildren(...d.items.map(([title, meta]) => {
    const li = document.createElement('li')
    const b = document.createElement('b')
    b.textContent = title
    const s = document.createElement('span')
    s.className = 'mb-meta'
    s.textContent = meta
    li.append(b, s)
    return li
  }))
  if (animate) swapper.play({ direction: idx === prevIdx ? 0 : idx > prevIdx ? 1 : -1, duration: identity.values.timing })
  prevIdx = idx
  surface.measureCalm(false)
}

const seg = mountSegment(document.getElementById('window-seg'), {
  manageSelection: true,
  spring: surface.springConfig(),
  onSelect(idx, { button }) {
    panel.setAttribute('aria-labelledby', button.id)
    clearTimeout(timer)
    const snap = flow.snapshot()
    if (snap.status !== 'idle' || snap.message) flow.reset()
    renderDigest(idx, true)
  },
})
renderDigest(0, false)

syncBtn.addEventListener('click', () => {
  clearTimeout(timer)
  const win = DIGESTS[seg.getIndex()] ?? DIGESTS[0]
  const { gen } = flow.begin(`Filing the ${win.label.toLowerCase()}…`)
  timer = setTimeout(() => {
    flow.succeed(gen, `Filed the ${win.label.toLowerCase()}, ${win.items.length} pieces.`)
  }, 950)
})
cancelBtn.addEventListener('click', () => {
  clearTimeout(timer)
  flow.cancel('Not filed.')
})
emptyBtn.addEventListener('click', () => {
  clearTimeout(timer)
  emptySlot.replaceChildren(buildEmptyBox())
  flow.empty(null, 'This is the page with nothing on it.')
  swapper.play({ direction: 0, duration: identity.values.timing })
})


document.fonts?.ready.then(() => {
  seg.sync(true)
  surface.measureCalm(true)
})
