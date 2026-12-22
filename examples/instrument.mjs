import { mix } from '../src/color.mjs'
import { fieldFor, IDENTITIES, mountSurface } from '../src/design.mjs'
import { createFlowMachine, createSwapper, mountSegment } from '../src/motion.mjs'
import { createIcon } from '../src/icons.mjs'
import { createCadenceMark, createFieldGlyph, createProductMark } from '../src/brand.mjs'
import { createPalette, decodePalette } from '../src/palette.mjs'

const identity = IDENTITIES.instrument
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
brandSlot.prepend(createProductMark('instrument', { size: 28 }))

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
const WINDOWS = [
  {
    label: 'Day',
    nodes: 18,
    metrics: [['Slowest reading', '42 ms'], ['Missed readings', '0.04%']],
    items: [
      ['Ash weir · water level', 'Passed · 11 ms'],
      ['Mill bridge · flow', 'Passed · 19 ms'],
      ['Otter bend · clarity', 'Running · 38 s'],
    ],
  },
  {
    label: 'Week',
    nodes: 18,
    metrics: [['Slowest reading', '48 ms'], ['Missed readings', '0.11%']],
    items: [
      ['Ash weir · water level', 'Passed · 99.9%'],
      ['Mill bridge · flow', 'Passed · 100%'],
      ['Otter bend · clarity', 'Needs review · 2 retries'],
    ],
  },
  {
    label: 'Month',
    nodes: 20,
    metrics: [['Slowest reading', '51 ms'], ['Missed readings', '0.08%']],
    items: [
      ['Ash weir · water level', 'Passed · 1,420 runs'],
      ['Mill bridge · flow', 'Passed · 1,420 runs'],
      ['Otter bend · clarity', 'Passed · 99.4%'],
    ],
  },
]

const panel = document.getElementById('i-panel')
const metricsEl = document.getElementById('metrics')
const probesEl = document.getElementById('probes')
const stateSlot = document.getElementById('state-slot')
const swapper = createSwapper(panel)
const probeBtn = document.getElementById('probe-btn')
const cancelBtn = document.getElementById('cancel-btn')
const failBtn = document.getElementById('fail-btn')
const statusLine = document.getElementById('status-line')
let prevIdx = 0
let timer

// Single source of truth for waiting / failure / retry / healthy state.
const flow = createFlowMachine({
  onChange(snap) {
    cancelBtn.hidden = !snap.busy
    statusLine.textContent = snap.message
    if (snap.status === 'waiting') {
      probeBtn.setAttribute('aria-busy', 'true')
      probeBtn.replaceChildren(createCadenceMark(), document.createTextNode('Checking'))
      stateSlot.hidden = true
      probesEl.hidden = false
    } else if (snap.status === 'done') {
      probeBtn.removeAttribute('aria-busy')
      probeBtn.replaceChildren(createIcon('check'), document.createTextNode('Healthy'))
      stateSlot.hidden = true
      probesEl.hidden = false
    } else if (snap.status === 'error') {
      probeBtn.removeAttribute('aria-busy')
      probeBtn.textContent = 'Check gauges'
      const notice = document.createElement('p')
      notice.className = 'mb-notice mb-notice-bad'
      const span = document.createElement('span')
      span.textContent = snap.lastError
      notice.append(createIcon('alert'), span)
      const retry = document.createElement('button')
      retry.className = 'mb-pill'
      retry.type = 'button'
      retry.textContent = 'Check again'
      retry.addEventListener('click', () => startProbe(false))
      const glyph = createFieldGlyph('caustics', { size: 32, dot: 0.55, sharp: true })
      const row = document.createElement('div')
      row.className = 'proof-row'
      row.append(glyph, retry)
      stateSlot.replaceChildren(notice, row)
      stateSlot.hidden = false
      swapper.play({ direction: 0, duration: identity.values.timing })
    } else {
      probeBtn.removeAttribute('aria-busy')
      probeBtn.textContent = 'Check gauges'
      stateSlot.hidden = true
      stateSlot.replaceChildren()
      probesEl.hidden = false
    }
  },
})

function renderWindow(idx, animate = true) {
  const w = WINDOWS[idx] ?? WINDOWS[0]
  const rows = [...w.metrics, ['Active nodes', String(w.nodes)]]
  metricsEl.replaceChildren(...rows.map(([k, v]) => {
    const div = document.createElement('div')
    const dt = document.createElement('dt')
    dt.textContent = k
    const dd = document.createElement('dd')
    dd.textContent = v
    div.append(dt, dd)
    return div
  }))
  probesEl.replaceChildren(...w.items.map(([name, status]) => {
    const li = document.createElement('li')
    const b = document.createElement('b')
    b.textContent = name
    const badge = document.createElement('span')
    badge.className = `mb-badge ${status.startsWith('Passed') ? 'mb-badge-ok' : status.startsWith('Needs') ? 'mb-badge-warn' : ''}`
    badge.textContent = status
    li.append(b, badge)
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
    renderWindow(idx, true)
  },
})
renderWindow(0, false)

function startProbe(shouldFail) {
  clearTimeout(timer)
  const win = WINDOWS[seg.getIndex()] ?? WINDOWS[0]
  const { gen } = flow.begin(`Checking ${win.nodes} gauges (${win.label})…`)
  timer = setTimeout(() => {
    if (shouldFail) flow.fail(gen, `Mill bridge did not answer (${win.label}, ${win.nodes} nodes). Check again.`)
    else flow.succeed(gen, `All ${win.nodes} nodes healthy (${win.label}).`)
  }, 850)
}
probeBtn.addEventListener('click', () => startProbe(false))
failBtn.addEventListener('click', () => startProbe(true))
cancelBtn.addEventListener('click', () => {
  clearTimeout(timer)
  flow.cancel('Check cancelled.')
})


document.fonts?.ready.then(() => {
  seg.sync(true)
  surface.measureCalm(true)
})
