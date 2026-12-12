import { createTheme } from '../src/theme.mjs'
import { IDENTITIES, mountSurface } from '../src/design.mjs'
import { createFlowMachine, createSwapper, mountSegment } from '../src/motion.mjs'
import { createIcon } from '../src/icons.mjs'
import { createCadenceMark, createFieldGlyph, createProductMark } from '../src/brand.mjs'

const identity = IDENTITIES.instrument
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
brandSlot.prepend(createProductMark('instrument', { size: 28 }))

// Theme button cycling System -> Light -> Dark with drawn SVG icon
const themeBtn = document.getElementById('theme')
const NAMES = { system: 'System', light: 'Light', dark: 'Dark' }
const NEXT = { system: 'light', light: 'dark', dark: 'system' }
function paintTheme({ preference, resolved }) {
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

// Interruptible Day / Week / Month spring selection + telemetry panel swap
const WINDOWS = [
  {
    label: 'Day',
    nodes: 18,
    metrics: [['P95 latency', '42 ms'], ['Error rate', '0.04%']],
    items: [
      ['edge-iad-04 · shader pass', 'Passed · 11 ms'],
      ['worker-sjc-02 · static assets', 'Passed · 19 ms'],
      ['verify-lon-01 · browser walk', 'Running · 38 s'],
    ],
  },
  {
    label: 'Week',
    nodes: 18,
    metrics: [['P95 latency', '48 ms'], ['Error rate', '0.11%']],
    items: [
      ['edge-iad-04 · shader pass', 'Passed · 99.9%'],
      ['worker-sjc-02 · static assets', 'Passed · 100%'],
      ['verify-lon-01 · browser walk', 'Needs review · 2 retries'],
    ],
  },
  {
    label: 'Month',
    nodes: 20,
    metrics: [['P95 latency', '51 ms'], ['Error rate', '0.08%']],
    items: [
      ['edge-iad-04 · shader pass', 'Passed · 1,420 runs'],
      ['worker-sjc-02 · static assets', 'Passed · 1,420 runs'],
      ['verify-lon-01 · browser walk', 'Passed · 99.4%'],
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
      probeBtn.replaceChildren(createCadenceMark(), document.createTextNode('Probing'))
      stateSlot.hidden = true
      probesEl.hidden = false
    } else if (snap.status === 'done') {
      probeBtn.removeAttribute('aria-busy')
      probeBtn.replaceChildren(createIcon('check'), document.createTextNode('Healthy'))
      stateSlot.hidden = true
      probesEl.hidden = false
    } else if (snap.status === 'error') {
      probeBtn.removeAttribute('aria-busy')
      probeBtn.textContent = 'Run probe'
      const notice = document.createElement('p')
      notice.className = 'mb-notice mb-notice-bad'
      const span = document.createElement('span')
      span.textContent = snap.lastError
      notice.append(createIcon('alert'), span)
      const retry = document.createElement('button')
      retry.className = 'mb-pill'
      retry.type = 'button'
      retry.textContent = 'Retry probe'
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
      probeBtn.textContent = 'Run probe'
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
  const { gen } = flow.begin(`Probing ${win.nodes} active telemetry nodes (${win.label})…`)
  timer = setTimeout(() => {
    if (shouldFail) flow.fail(gen, `Node worker-sjc-02 timed out after 800ms (${win.label}, ${win.nodes} nodes). Retry to recover.`)
    else flow.succeed(gen, `All ${win.nodes} nodes healthy (${win.label}).`)
  }, 850)
}
probeBtn.addEventListener('click', () => startProbe(false))
failBtn.addEventListener('click', () => startProbe(true))
cancelBtn.addEventListener('click', () => {
  clearTimeout(timer)
  flow.cancel('Probe cancelled mid-flight.')
})

window.addEventListener('scroll', () => surface.measureCalm(true), { passive: true })

document.fonts?.ready.then(() => {
  seg.sync(true)
  surface.measureCalm(true)
})
