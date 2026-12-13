import { createTheme } from '../src/theme.mjs'
import { IDENTITIES, mountSurface } from '../src/design.mjs'
import { createFlowMachine, createSwapper, mountSegment } from '../src/motion.mjs'
import { createIcon } from '../src/icons.mjs'
import { createCadenceMark, createFieldGlyph, createProductMark } from '../src/brand.mjs'

const identity = IDENTITIES.folio
const theme = createTheme()
const surface = mountSurface({
  design: identity.values,
  theme: theme.resolved,
  fieldBox: document.querySelector('.mb-field'),
  canvas: document.querySelector('.mb-field canvas'),
  calmBox: () => document.querySelector('[data-calm]'),
})

// Brand mark from package brand kit
const brandSlot = document.getElementById('brand-slot')
brandSlot.prepend(createProductMark('folio', { size: 28 }))

// Theme button cycling System -> Light -> Dark with drawn SVG icon
const themeBtn = document.getElementById('theme')
const NAMES = { system: 'System', light: 'Light', dark: 'Dark' }
const NEXT = { system: 'light', light: 'dark', dark: 'system' }
function paintTheme({ preference, resolved }) {
  document.querySelector('#footer source').media = resolved === 'dark' ? 'all' : 'not all'
  themeBtn.replaceChildren(createIcon(preference))
  themeBtn.setAttribute('aria-label', `Theme: ${NAMES[preference]}${preference === 'system' ? `, now ${NAMES[resolved]}` : ''}. Switch to ${NAMES[NEXT[preference]]}.`)
}
paintTheme(theme)
theme.subscribe((t) => {
  paintTheme(t)
  const r = themeBtn.getBoundingClientRect()
  surface.setTheme(t.resolved, [r.left + r.width / 2, r.top + r.height / 2])
})
themeBtn.addEventListener('click', () => theme.set(NEXT[theme.preference]))

// Interruptible Day / Week / Month spring selection + panel swap
const DIGESTS = [
  {
    label: 'Day',
    metrics: [['Notes read', '6'], ['Reading time', '28 min'], ['Saved quotes', '4']],
    items: [
      ['Paper grain and optical rhythm', 'Typography · 6 min'],
      ['Why ordered dithering ages cleanly', 'Graphics · 9 min'],
      ['Interruptible motion on slow phones', 'Interaction · 13 min'],
    ],
  },
  {
    label: 'Week',
    metrics: [['Notes read', '24'], ['Reading time', '2h 14m'], ['Saved quotes', '19']],
    items: [
      ['Curl fields and physical ink wakes', 'Shaders · 11 min'],
      ['Contrast floors for editorial accents', 'Color · 8 min'],
      ['Keeping prose clear of decoration', 'Craft · 7 min'],
    ],
  },
  {
    label: 'Month',
    metrics: [['Notes read', '91'], ['Reading time', '8h 40m'], ['Saved quotes', '63']],
    items: [
      ['One visual grammar across four scales', 'Brand · 14 min'],
      ['When a familiar drawn icon wins', 'Icons · 5 min'],
      ['Zero-dependency design packages', 'Systems · 12 min'],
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
  p.textContent = 'No field notes match this filter.'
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
      syncBtn.replaceChildren(createCadenceMark(), document.createTextNode('Archiving'))
    } else if (snap.status === 'done') {
      syncBtn.removeAttribute('aria-busy')
      syncBtn.replaceChildren(createIcon('check'), document.createTextNode('Archived'))
    } else {
      syncBtn.removeAttribute('aria-busy')
      syncBtn.textContent = 'Archive digest'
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
  const { gen } = flow.begin(`Archiving ${win.label.toLowerCase()} digest…`)
  timer = setTimeout(() => {
    flow.succeed(gen, `Archived ${win.label.toLowerCase()} digest (${win.items.length} notes).`)
  }, 950)
})
cancelBtn.addEventListener('click', () => {
  clearTimeout(timer)
  flow.cancel('Archive cancelled.')
})
emptyBtn.addEventListener('click', () => {
  clearTimeout(timer)
  emptySlot.replaceChildren(buildEmptyBox())
  flow.empty(null, 'Showing empty archive state.')
  swapper.play({ direction: 0, duration: identity.values.timing })
})

window.addEventListener('scroll', () => surface.measureCalm(true), { passive: true })

document.fonts?.ready.then(() => {
  seg.sync(true)
  surface.measureCalm(true)
})
