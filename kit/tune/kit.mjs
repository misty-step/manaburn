import { store, theme } from '/shell/shell.mjs'
import '../interaction.mjs'
import { FIELD_BEHAVIORS, FIELD_FORMS } from '../../src/field.mjs'
import { mountRange } from '../../src/range.mjs'
import { mountSelect } from '../../src/select.mjs'
import { mountSurface } from '../../src/design.mjs'
import { createFlowMachine, createSwapper, mountSegment, mountTabs } from '../../src/motion.mjs'
import { createIcon, ICON_NAMES } from '../../src/icons.mjs'
import { createStatusBadge, createStatusRow, semanticStatus } from '../../src/status.mjs'
import { createCadenceMark, createFieldGlyph } from '../../src/brand.mjs'
import { paletteCSS } from '../../src/palette.mjs'
import {
  ACCENTS, DEFAULTS, FACES, GROUPS, IDENTITIES, KEYS, ROLES, SCHEMA, VIEWS, accentText, baseFor, changed, contrast, css, dressFor, encode,
  exportConsumerCode, exportDesign, exportJSON, fieldFor, hashFor, isKitHash, keysIn, mix, navigateHash, open, rebase, reduce,
  routeView, save, shown, springFor, weightsFor,
} from './design.mjs'
import { SEEDS, highlight, search } from './seeds.mjs'
import { STATUS, counts, inbox, reduceInbox, visible } from './jobs.mjs'
import { COLUMNS, STATUSES, VESSELS, reduceTable, rows as ledgerRows, table, totals } from './freight.mjs'
import { SETTINGS_DEFAULTS, validate } from './settings.mjs'

const $ = (selector, root = document) => root.querySelector(selector)
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)]
const el = (tag, className, text) => {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text != null) node.textContent = text
  return node
}
const icon = (id) => createIcon(id)
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const storage = (() => { try { return localStorage } catch { return undefined } })()
async function copy(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

// ---- State --------------------------------------------------------------------
let state = open(location.hash, storage, store.palette)
// A link carries its own theme. Borrowing it leaves the visitor's saved choice alone.
if (state.theme !== null) theme.borrow(state.theme)
let resolved = theme.resolved
const shareURL = () => location.origin + location.pathname + encode(state.edits, state.view, theme.preference)
let lastHash = location.hash
function syncHash(push = false) {
  const next = hashFor(state, theme.preference)
  if (location.hash !== next) {
    if (push) history.pushState(null, '', next)
    else history.replaceState(null, '', next)
  }
  lastHash = location.hash
}
syncHash()
if (state.theme === null) save(storage, state)

// Swatch custom colors for the panel's 12 accent presets (strict CSP via CSSOM).
const kitSheet = new CSSStyleSheet()
kitSheet.replaceSync(
  Object.entries(ACCENTS)
    .map(([id, c]) => `.kc-swatch[data-accent='${id}'] { --swatch: light-dark(${c.light}, ${c.dark}); }`)
    .join('\n'),
)
// The site palette, exactly as every other page wears it, until a color is changed here.
const dyeSheet = new CSSStyleSheet()
document.adoptedStyleSheets = [...document.adoptedStyleSheets, kitSheet, dyeSheet]

const kit = $('#tuner')
const stage = $('#stage')
const page = $('#tuned')
const panel = $('#panel')
const fieldBox = $('.mb-field')
const note = $('#note')
const undoButton = $('#undo')
let noteTimer
function say(text, { undo = false } = {}) {
  note.textContent = text
  undoButton.hidden = !undo
  clearTimeout(noteTimer)
  noteTimer = setTimeout(() => { note.textContent = ''; undoButton.hidden = true }, undo ? 9000 : 4000)
}
const toast = $('#toast')
let toastTimer
function example(text) {
  toast.textContent = text
  toast.hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { toast.hidden = true }, 3200)
}

function dispatch(action, { push = false } = {}) {
  const before = state
  state = reduce(state, action)
  if (state !== before) {
    if (state.theme === null) save(storage, state)
    syncHash(push)
  }
  render(before)
}

// ---- Panel: generated directly from the package schema ------------------------
const TABS = [['page', 'Page'], ['color', 'Color'], ['type', 'Type'], ['space', 'Space'], ['buttons', 'Buttons'], ['field', 'Field'], ['share', 'Share']]
const tabsBox = $('#tabs')
const body = $('#kp-body')
const tabButtons = {}
const tabPanels = {}
const tabScrolls = {}
let activeTab = 'page'
for (const [id, label] of TABS) {
  const button = el('button', 'kp-tab', label)
  Object.assign(button, { type: 'button', id: `tab-${id}` })
  button.setAttribute('role', 'tab')
  button.setAttribute('aria-controls', `tp-${id}`)
  button.addEventListener('click', () => showTab(id))
  tabsBox.append(button)
  tabButtons[id] = button
  const section = el('section', 'kp-panel')
  section.id = `tp-${id}`
  section.setAttribute('role', 'tabpanel')
  section.setAttribute('aria-labelledby', `tab-${id}`)
  body.append(section)
  tabPanels[id] = section
}
tabsBox.addEventListener('keydown', (event) => {
  const ids = TABS.map(([id]) => id)
  const i = ids.indexOf(activeTab)
  const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: ids.length - 1 }[event.key]
  if (next == null) return
  event.preventDefault()
  showTab(ids[(next + ids.length) % ids.length], true)
})
function showTab(id, focus = false) {
  const scroller = getComputedStyle(body).overflowY === 'visible' ? panel : body
  tabScrolls[activeTab] = scroller.scrollTop
  activeTab = id
  for (const [tid, button] of Object.entries(tabButtons)) {
    button.setAttribute('aria-selected', String(tid === id))
    button.tabIndex = tid === id ? 0 : -1
    tabPanels[tid].hidden = tid !== id
  }
  scroller.scrollTop = tabScrolls[id] ?? 0
  if (focus) tabButtons[id].focus()
}

const fmt = (key, v) => {
  const rule = SCHEMA[key]
  if (key === 'button') return v >= 25 ? 'Pill' : `${v} px`
  if (key === 'elevation') return ['Flat', 'Low', 'Raised', 'High'][v]
  if (key === 'balance') return v === 0 ? 'Even' : v < 0 ? `Ink ${-v}` : `Accent ${v}`
  if (key === 'count') return String(v)
  if (key === 'stiffness') return `k ${v}`
  if (key === 'damping') return `ζ ${(v / 100).toFixed(2)}`
  if (rule.unit === 'em') return `${(v / rule.scale).toFixed(3)} em`
  if (rule.unit === '×') return `${(v / rule.scale).toFixed(2)}×`
  return `${v}${rule.unit ? (rule.unit === '%' ? '%' : ` ${rule.unit}`) : ''}`
}
const controls = {}
function resetButton(key, label) {
  const button = el('button', 'kc-reset')
  button.type = 'button'
  button.setAttribute('aria-label', `Reset ${label}`)
  button.append(icon('reset'))
  button.addEventListener('click', () => {
    dispatch({ type: 'reset', key })
    const control = controls[key]
    ;(control.input ?? control.radios.find((r) => r.checked))?.focus({ preventScroll: true })
    say(`${label} back to ${SCHEMA[key].kind === 'range' ? fmt(key, state.base[key]) : SCHEMA[key].labels?.[state.base[key]] ?? state.base[key]}.`)
  })
  return button
}
function rangeControl(key) {
  const rule = SCHEMA[key]
  const box = el('div', 'kc')
  box.dataset.key = key
  const top = el('div', 'kc-top')
  const label = el('label', null, rule.label.replace(/^(Display|Body|Metadata) /, ''))
  label.htmlFor = `k-${key}`
  const output = el('output')
  output.htmlFor = `k-${key}`
  const reset = resetButton(key, rule.label)
  top.append(label, output, reset)
  const input = el('input')
  Object.assign(input, { type: 'range', id: `k-${key}`, name: key, min: rule.min, max: rule.max, step: rule.step })
  input.setAttribute('aria-label', rule.label)
  input.addEventListener('input', () => dispatch({ type: 'edit', key, value: Number(input.value) }))
  const why = el('p', 'kc-why')
  why.hidden = true
  const track = el('div', 'mb-range')
  track.append(input)
  box.append(top, track, why)
  controls[key] = { box, input, output, reset, why, range: mountRange(input) }
  return box
}
function choiceControl(key, labels = SCHEMA[key].labels ?? {}) {
  const rule = SCHEMA[key]
  const box = el('fieldset', 'kc')
  box.dataset.key = key
  const legend = el('legend', 'kc-top')
  box.setAttribute('aria-label', rule.label)
  const reset = resetButton(key, rule.label)
  const output = el('output')
  legend.append(el('span', 'kc-label', rule.label.replace(/^(Display|Body|Metadata) /, '')), output, reset)
  const track = el('div', `kit-choices${rule.values.length > 4 ? ' is-wrap' : ''}`)
  const radios = []
  for (const value of rule.values) {
    const option = el('label')
    const input = el('input')
    Object.assign(input, { type: 'radio', name: `k-${key}`, value: String(value) })
    input.addEventListener('change', (event) => {
      goOrigin = key === 'form' ? center(event.currentTarget.closest('label')) : null
      dispatch({ type: 'edit', key, value })
      goOrigin = null
    })
    option.append(input, el('span', null, labels[value] ?? String(value)))
    track.append(option)
    radios.push(input)
  }
  const why = el('p', 'kc-why')
  why.hidden = true
  box.append(legend, track, why)
  controls[key] = { box, radios, output, reset, why }
  return box
}
function colorControl(key) {
  const rule = SCHEMA[key]
  const box = el('div', 'kc')
  box.dataset.key = key
  const top = el('div', 'kc-top')
  const label = el('label', null, rule.label)
  label.htmlFor = `k-${key}`
  const reset = resetButton(key, `${rule.label} (${rule.theme})`)
  top.append(label, el('output'), reset)
  const row = el('div', 'kc-color')
  const input = el('input')
  Object.assign(input, { type: 'color', id: `k-${key}`, name: key })
  input.addEventListener('input', () => dispatch({ type: 'edit', key, value: input.value }))
  const hexInput = el('input', 'kc-hex')
  Object.assign(hexInput, { type: 'text', spellcheck: false, autocomplete: 'off', maxLength: 7 })
  hexInput.setAttribute('aria-label', `${rule.label} hex value`)
  hexInput.addEventListener('change', () => {
    const v = hexInput.value.trim()
    const ok = /^#?[0-9a-f]{6}$/i.test(v)
    hexInput.setAttribute('aria-invalid', String(!ok))
    if (ok) dispatch({ type: 'edit', key, value: v })
    else say('Use six hex digits, like #D23F1E.')
  })
  row.append(input, hexInput)
  const meter = el('p', 'kc-contrast')
  meter.setAttribute('aria-live', 'polite')
  box.append(top, row, meter)
  controls[key] = { box, input, hexInput, reset, meter, output: top.querySelector('output') }
  return box
}
const controlFor = (key) => (SCHEMA[key].kind === 'range' ? rangeControl(key) : SCHEMA[key].kind === 'color' ? colorControl(key) : choiceControl(key))
function groupReset(group) {
  const button = el('button', 'kp-btn kp-group-reset', `Reset ${GROUPS[group].toLowerCase()}`)
  button.type = 'button'
  button.addEventListener('click', () => {
    dispatch({ type: 'reset', group })
    say(`${GROUPS[group]} reset.`, { undo: Boolean(state.undo) })
  })
  return button
}

function applyIdentity(id, trigger) {
  const spec = IDENTITIES[id]
  if (!spec) return
  goOrigin = trigger ? center(trigger) : null
  dispatch({ type: 'set', values: { ...DEFAULTS, ...spec.values }, undoable: true })
  goOrigin = null
  say(`${spec.label} applied: ${spec.subtitle}.`, { undo: Boolean(state.undo) })
}

// One plain line about whose colors the pages wear, beside the way to make new ones.
const DRESS = {
  house: 'Pages wear the Manaburn colors.',
  palette: 'Pages start from your site palette. Colors you change here stay in the tuner.',
  own: 'This link brings its own colors. Your site palette waits until you leave it.',
}
const dressNotes = []
function paletteRow() {
  const row = el('p', 'kp-palette')
  const line = el('span')
  const link = el('a', 'kp-btn', 'Make a palette')
  link.href = '/palettes/'
  row.append(line, link)
  dressNotes.push(line)
  return row
}

// Page tab: views, two starting points, two finished designs, element picker.
{
  const p = tabPanels.page
  const views = el('div', 'kp-views')
  const byProduct = {}
  for (const [id, v] of Object.entries(VIEWS)) (byProduct[v.product] ??= []).push([id, v])
  for (const [product, list] of Object.entries(byProduct)) {
    const group = el('div')
    const wrap = el('section')
    wrap.append(el('p', null, product), group)
    for (const [id, v] of list) {
      const button = el('button', 'kp-view', v.label)
      button.type = 'button'
      button.dataset.view = id
      button.addEventListener('click', (event) => go(id, event.currentTarget))
      group.append(button)
    }
    views.append(wrap)
  }
  const looks = el('div', 'kp-row')
  for (const [view, mode, label] of [['studio', 'light', 'Front page in Light'], ['advisory', 'dark', 'Prices in Dark']]) {
    const button = el('button', 'kp-btn', label)
    button.type = 'button'
    button.addEventListener('click', (event) => {
      const had = changed(state.edits, state.base).length > 0
      dispatch({ type: 'set', values: { ...state.base }, undoable: had })
      theme.set(mode)
      go(view, event.currentTarget)
      say(`${label}, with no changes.`, { undo: had })
    })
    looks.append(button)
  }
  const identitiesRow = el('div', 'kp-row')
  for (const [id, spec] of Object.entries(IDENTITIES)) {
    const button = el('button', 'kp-btn', `${spec.label} · ${FIELD_BEHAVIORS[spec.values.form].label}`)
    button.type = 'button'
    button.dataset.identity = id
    button.addEventListener('click', (event) => applyIdentity(id, event.currentTarget))
    identitiesRow.append(button)
  }
  const pick = el('button', 'kp-btn', 'Find controls for an element')
  pick.type = 'button'
  pick.id = 'pick'
  pick.addEventListener('click', () => startPick())
  p.append(
    views, paletteRow(),
    el('h2', 'kp-sub', 'Start clean'), looks,
    el('h2', 'kp-sub', 'Finished designs'), identitiesRow,
    el('p', 'kp-hint', 'Hover or focus a control to see what it changes, or pick an element on the page.'), pick,
  )
}
// Color tab: 12 expressive accent presets + per-theme custom color controls.
{
  const p = tabPanels.color
  const themeHint = el('p', 'kp-hint')
  themeHint.id = 'color-theme'
  const presets = el('fieldset', 'kc')
  presets.dataset.key = 'accentL'
  const legend = el('legend', 'kc-top')
  legend.append(el('span', 'kc-label', 'Accents'))
  const swatches = el('div', 'kc-swatches')
  for (const [id, accent] of Object.entries(ACCENTS)) {
    const label = el('label', 'kc-swatch')
    label.dataset.accent = id
    label.title = accent.label
    const input = el('input')
    Object.assign(input, { type: 'radio', name: 'k-accent-preset', value: id })
    input.addEventListener('change', () => dispatch({ type: 'set', values: { accentL: accent.light, accentD: accent.dark } }))
    label.append(input, el('span', 'mb-sr', accent.label))
    swatches.append(label)
  }
  presets.append(legend, swatches)
  p.append(paletteRow(), themeHint, presets)
  for (const key of keysIn('color')) p.append(controlFor(key))
  p.append(groupReset('color'))
}
const behaviorNote = el('p', 'kp-behavior-note')
for (const [group, tab] of [['space', 'space'], ['buttons', 'buttons'], ['field', 'field']]) {
  const p = tabPanels[tab]
  if (group === 'field') {
    p.append(el('p', 'kp-hint', 'Choose a behavior or let the page set it.'))
  }
  for (const key of keysIn(group)) {
    p.append(controlFor(key))
    if (key === 'form') p.append(behaviorNote)
  }
  p.append(groupReset(group))
}
{
  const p = tabPanels.type
  for (const [role, label] of Object.entries(ROLES)) {
    p.append(el('h2', 'kp-sub', label))
    for (const prop of ['Face', 'Size', 'Weight', 'Leading', 'Tracking']) {
      const key = `${role}${prop}`
      p.append(prop === 'Face' ? choiceControl(key, { serif: 'Serif', sans: 'Sans', mono: 'Mono' }) : controlFor(key))
    }
  }
  p.append(groupReset('type'))
}
// Share tab: link, CSS/JSON export, package-only consumer recipe & standalone proofs.
const linkOut = el('input', 'kp-link-out')
const exportsByBox = new Map()
function copyButton(label, box, disclosure) {
  const button = el('button', 'kp-btn', `Copy ${label}`)
  button.type = 'button'
  button.addEventListener('click', async () => {
    if (await copy(box.value)) {
      say(`${label[0].toUpperCase() + label.slice(1)} copied.`)
      return
    }
    if (disclosure) disclosure.open = true
    box.focus()
    box.select()
    say('Clipboard blocked. Copy the selected text.')
  })
  return button
}
function exportRow(title, label, format) {
  const row = el('div', 'kp-export')
  const details = el('details')
  const box = el('textarea')
  Object.assign(box, { readOnly: true, spellcheck: false, rows: 8 })
  box.setAttribute('aria-label', title)
  exportsByBox.set(box, format)
  details.append(el('summary', null, title), box)
  row.append(details, copyButton(label, box, details))
  return row
}
{
  const p = tabPanels.share
  Object.assign(linkOut, { type: 'text', readOnly: true })
  linkOut.setAttribute('aria-label', 'Share link')
  const share = copyButton('link', linkOut)
  share.classList.add('is-primary')
  share.id = 'share'
  const resetAll = el('button', 'kp-btn', 'Reset everything')
  resetAll.type = 'button'
  resetAll.id = 'reset'
  resetAll.addEventListener('click', () => {
    dispatch({ type: 'reset' })
    say('Everything is back where it started.', { undo: Boolean(state.undo) })
  })
  const proofRow = el('div', 'kp-row')
  for (const [id, spec] of Object.entries(IDENTITIES)) {
    const a = el('a', 'kp-btn', `Open ${spec.label}`)
    a.href = `/examples/${id}.html`
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
    proofRow.append(a)
  }
  p.append(
    el('p', 'kp-hint', 'The link includes just this page, design and theme.'), linkOut, share,
    el('h2', 'kp-sub', 'Use in a product'),
    exportRow('Variables', 'CSS', css),
    exportRow('Settings', 'JSON', exportJSON),
    exportRow('Module', 'package code', exportConsumerCode),
    el('h2', 'kp-sub', 'Pages built from the package'), proofRow,
    el('h2', 'kp-sub', 'Start over'), resetAll,
  )
}
undoButton.addEventListener('click', () => {
  dispatch({ type: 'undo' })
  say('Edits restored.')
})

// ---- Availability: every unavailable option says why ---------------------------
const webgl = (() => { try { return Boolean(document.createElement('canvas').getContext('webgl2')) } catch { return false } })()
function why(key, d) {
  if (state.comparing) return 'Comparing: showing the starting point. Show edits to tune.'
  if (SCHEMA[key].group === 'field' && key !== 'texture') {
    if (d.texture === 'off') return 'The background is off.'
    const halftoneOnly = ['form', 'count', 'speed', 'balance']
    if ((d.texture === 'dots' || d.texture === 'hatch') && halftoneOnly.includes(key)) return 'Only the halftone field has living behaviors.'
    if (!webgl && ['form', 'count', 'speed', 'balance', 'lens', 'lensReach', 'ripple', 'rippleReach'].includes(key)) return 'This browser has no WebGL2, so the halftone is a still pattern.'
    if (d.texture === 'still' && ['speed', 'lens', 'lensReach', 'ripple', 'rippleReach'].includes(key)) return 'Still holds one frame and ignores the pointer.'
    if (motion.matches && ['speed', 'lens', 'lensReach', 'ripple', 'rippleReach'].includes(key)) return 'Reduced motion is on, so the field holds still.'
    if (key === 'lensReach' && d.lens === 0) return 'Lens strength is 0.'
    if (key === 'rippleReach' && d.ripple === 0) return 'Ripple strength is 0.'
  }
  if (motion.matches && ['timing', 'stiffness', 'damping'].includes(key)) return 'Reduced motion is on, so transitions and springs snap calmly.'
  return ''
}
const ratio = (a, b) => {
  const r = contrast(a, b)
  const grade = r >= 7 ? 'AAA' : r >= 4.5 ? 'AA' : r >= 3 ? 'large only' : 'too low'
  return el('b', r < 3 ? 'is-low' : null, `${r.toFixed(1)}:1 ${grade}`)
}
function meter(key, d) {
  const t = SCHEMA[key].theme === 'dark' ? 'D' : 'L'
  const m = controls[key].meter
  const canvas = d[`canvas${t}`]
  const surface = d[`surface${t}`]
  const text = d[`text${t}`]
  const base = key.slice(0, -1)
  const parts = []
  if (base === 'canvas') parts.push('Text on canvas ', ratio(text, canvas))
  if (base === 'surface') parts.push('Text on surface ', ratio(text, surface))
  if (base === 'text') parts.push('On canvas ', ratio(text, canvas), ' · surface ', ratio(text, surface))
  if (base === 'accent') {
    const small = accentText(d)[t === 'L' ? 0 : 1]
    parts.push('Large type ', ratio(d[key], canvas), ` · small text uses ${small} `, ratio(small, surface))
  }
  if (base === 'line') parts.push(`Divider on surface ${contrast(mix(surface, d[key], d[`lineAlpha${t}`] / 100), surface).toFixed(1)}:1, a quiet rule`)
  m.replaceChildren(...parts)
}

// ---- Panel hide/show ----------------------------------------------------------
const dock = $('#dock')
const float = el('div', 'kit-float')
float.hidden = true
kit.append(float)
let panelOpen = true
const phone = matchMedia('(max-width: 760px)')
// With the sheet up, a phone gives the rest of the screen to the page being tuned.
const toTool = () => kit.scrollIntoView({ block: 'start', behavior: motion.matches ? 'instant' : 'smooth' })
function setPanel(openIt, focus = false) {
  panelOpen = openIt
  kit.dataset.panel = openIt ? 'open' : 'hidden'
  float.hidden = openIt
  const toggle = $('#toggle')
  toggle.setAttribute('aria-expanded', String(openIt))
  toggle.setAttribute('aria-label', openIt ? 'Hide controls' : 'Show controls to tune this page')
  toggle.title = openIt ? 'Hide controls (focus on the page)' : 'Show controls'
  $('svg', toggle).replaceWith(createIcon(openIt ? 'hide' : 'sliders'))
  if (openIt) $('.kp-head').append(dock)
  else float.append(dock)
  panel.inert = !openIt
  if (focus) toggle.focus({ preventScroll: true })
  if (focus && openIt && phone.matches) toTool()
  requestAnimationFrame(() => surface?.measureCalm(false))
}
$('#toggle').addEventListener('click', () => setPanel(!panelOpen, true))
$('#skip-controls').addEventListener('click', () => {
  if (!panelOpen) setPanel(true)
  tabButtons[activeTab].focus({ preventScroll: true })
  toTool()
})

// ---- Surface runtime from the package -----------------------------------------
const apps = $$('[data-app]', stage)
const viewPanels = $$('[data-view-panel]', stage)
const center = (node) => {
  const r = node.getBoundingClientRect()
  return [r.left + r.width / 2, r.top + r.height / 2]
}
const calmBox = () => {
  const p = viewPanels.find((x) => !x.hidden)
  return p ? (p.matches('[data-calm]') ? p : p.querySelector('[data-calm]')) : null
}
const openGround = (target) => !target?.closest?.('a, button, input, label, select, summary, textarea, table, .kit-panel, .kit-float, .app-top, .ms-hdr, .ms-ship, .ms-door, .ms-rung, .om-form, .brand-tile, .brand-use, .cx-flow-stage')
const surface = mountSurface({
  design: shown(state),
  selector: '.kit-page, .mb-field',
  fieldBox,
  canvas: $('canvas', fieldBox),
  calmBox,
  theme: theme.resolved,
  fallbackForm: VIEWS[state.view]?.form ?? 'organic',
  ignorePointer: (target) => picking || panel.contains(target) || float.contains(target),
  openGround,
})
panel.addEventListener('pointerenter', () => surface.leave())

// ---- Spring selectors powered by the package ----------------------------------
const doorSegment = mountSegment($('.ms-seg'), {
  spring: springFor(shown(state)),
  manageSelection: false,
  getSelectedIndex: () => (state.view === 'advisory' ? 1 : 0),
})

const WINDOW_DATA = [
  { title: 'Today · 214 loaves', stats: [['Sold', '93%'], ['Left over', '15'], ['Takings', '£856']] },
  { title: 'Past 7 days · 1,486 loaves', stats: [['Sold', '96%'], ['Left over', '59'], ['Takings', '£5,940']] },
  { title: 'Past 30 days · 6,240 loaves', stats: [['Sold', '95%'], ['Left over', '312'], ['Takings', '£24,900']] },
]
const windowPanel = $('#cx-p1')
const windowSwapper = createSwapper(windowPanel)
let prevWindow = 0
const windowSegment = mountSegment($('#cx-seg'), {
  spring: springFor(shown(state)),
  manageSelection: true,
  onSelect(idx, { button }) {
    const dir = idx === prevWindow ? 0 : idx > prevWindow ? 1 : -1
    prevWindow = idx
    const data = WINDOW_DATA[idx] ?? WINDOW_DATA[0]
    $('#cx-w-title').textContent = data.title
    $('#cx-w-stats').replaceChildren(...data.stats.map(([k, v]) => {
      const box = el('div')
      box.append(el('dt', null, k), el('dd', null, v))
      return box
    }))
    windowPanel.setAttribute('aria-labelledby', button.id)
    windowSwapper.play({ direction: dir, duration: shown(state).timing })
  },
})

const cxTabsEl = $('#cx-tabs')
const cxTabButtons = $$('button', cxTabsEl)
const cxTabs = mountTabs(cxTabsEl, {
  spring: springFor(shown(state)),
  onSelect(idx) {
    cxTabButtons.forEach((btn, i) => {
      btn.setAttribute('aria-selected', String(i === idx))
      btn.tabIndex = i === idx ? 0 : -1
      btn.removeAttribute('aria-current')
    })
  },
})
cxTabsEl.addEventListener('click', (event) => {
  const btn = event.target.closest('button')
  const idx = cxTabButtons.indexOf(btn)
  if (idx >= 0) cxTabs.select(idx)
})
cxTabsEl.addEventListener('keydown', (event) => {
  const cur = Math.max(0, cxTabButtons.findIndex((b) => b.getAttribute('aria-selected') === 'true'))
  const map = { ArrowRight: cur + 1, ArrowLeft: cur - 1, Home: 0, End: cxTabButtons.length - 1 }
  if (!(event.key in map)) return
  event.preventDefault()
  const next = (map[event.key] + cxTabButtons.length) % cxTabButtons.length
  cxTabs.select(next)
  cxTabButtons[next].focus()
})

// ---- Brand kit: colors read from the live design, and the moving background ----
const brandBehaviorsBox = $('#brand-behaviors')
const brandBehaviorButtons = new Map()
for (const id of FIELD_FORMS) {
  const b = FIELD_BEHAVIORS[id]
  const btn = el('button', 'brand-behavior-btn')
  btn.type = 'button'
  btn.dataset.behavior = id
  btn.setAttribute('aria-pressed', 'false')
  const glyphWrap = el('span', 'brand-glyph-slot')
  glyphWrap.append(createFieldGlyph(id, { size: 32 }))
  const copyBox = el('span', 'brand-copy')
  copyBox.append(el('b', null, b.label), el('span', null, `${b.motion} · ${b.poke}`))
  btn.append(glyphWrap, copyBox)
  btn.addEventListener('click', (event) => {
    goOrigin = center(event.currentTarget)
    dispatch({ type: 'edit', key: 'form', value: id })
    goOrigin = null
    say(`${b.label}: ${b.pointer}.`)
  })
  brandBehaviorsBox.append(btn)
  brandBehaviorButtons.set(id, btn)
}

function renderBrand(design) {
  for (const code of $$('[data-hex]', page)) code.textContent = design[code.dataset.hex + (resolved === 'dark' ? 'D' : 'L')]
  const activeForm = fieldFor(design, state.view).form
  const sharp = design.button <= 4
  const dot = design.dot / 100
  for (const [id, btn] of brandBehaviorButtons) {
    btn.setAttribute('aria-pressed', String(id === activeForm))
    btn.querySelector('.brand-glyph-slot').replaceChildren(createFieldGlyph(id, { size: 32, dot, sharp }))
  }
}

// ---- Rendering --------------------------------------------------------------------
let lastView = null
let goOrigin = null
function render(before) {
  const design = shown(state)
  const diff = new Set(changed(state.edits, state.base))
  for (const key of KEYS) {
    const c = controls[key]
    if (!c) continue
    const v = design[key]
    const reason = why(key, design)
    if (c.input && SCHEMA[key].kind === 'range') {
      c.input.value = v
      c.range.sync()
      c.input.disabled = Boolean(reason)
      c.input.setAttribute('aria-valuetext', fmt(key, v))
    }
    if (c.radios) {
      const allowed = key.endsWith('Weight') ? weightsFor(design[key.replace('Weight', 'Face')]) : null
      for (const r of c.radios) {
        r.checked = r.value === String(v)
        r.disabled = Boolean(reason) || (allowed && !allowed.includes(Number(r.value)))
      }
      if (allowed && allowed.length < 3 && !reason) {
        c.why.textContent = `${FACES[design[key.replace('Weight', 'Face')]].label} ships ${allowed.length === 1 ? 'one weight' : `weights ${allowed.join(' and ')}`}.`
        c.why.hidden = false
      } else {
        c.why.textContent = reason
        c.why.hidden = !reason
      }
    } else if (c.why) {
      c.why.textContent = reason
      c.why.hidden = !reason
    }
    if (c.output && SCHEMA[key].kind !== 'color') c.output.textContent = SCHEMA[key].kind === 'choice' ? '' : fmt(key, v)
    if (SCHEMA[key].kind === 'color') {
      c.input.value = v.toLowerCase()
      c.input.disabled = state.comparing
      c.hexInput.disabled = state.comparing
      if (document.activeElement !== c.hexInput) c.hexInput.value = v
      c.hexInput.removeAttribute('aria-invalid')
      meter(key, design)
    }
    c.box.toggleAttribute('data-off', Boolean(reason))
    c.reset.hidden = !diff.has(key) || state.comparing
    if (SCHEMA[key].theme) c.box.hidden = SCHEMA[key].theme !== resolved
  }
  for (const input of $$('input[name=k-accent-preset]')) {
    const a = ACCENTS[input.value]
    input.checked = a.light === design.accentL && a.dark === design.accentD
    input.disabled = state.comparing
  }
  $('#color-theme').textContent = `Editing ${resolved === 'dark' ? 'Dark' : 'Light'} colors. Switch the theme to edit ${resolved === 'dark' ? 'Light' : 'Dark'}.`
  const activeBehavior = FIELD_BEHAVIORS[fieldFor(design, state.view).form]
  behaviorNote.textContent = `${activeBehavior.label}: ${activeBehavior.motion}. Pointer: ${activeBehavior.pointer}. Poke: ${activeBehavior.poke}.`
  for (const [id, button] of Object.entries(tabButtons)) {
    const dirty = id in GROUPS && keysIn(id).some((k) => diff.has(k))
    const dot = $('.kp-dot', button)
    if (dirty && !dot) button.append(el('span', 'kp-dot'))
    if (!dirty && dot) dot.remove()
    button.setAttribute('aria-label', `${TABS.find(([t]) => t === id)[1]}${dirty ? ', changed' : ''}`)
  }
  const compareButton = $('#compare')
  compareButton.setAttribute('aria-pressed', String(state.comparing))
  compareButton.textContent = state.comparing ? 'Show edits' : 'Compare'
  compareButton.disabled = !state.comparing && changed(state.edits, state.start).length === 0
  compareButton.title = compareButton.disabled ? 'No edits yet to compare' : ''
  linkOut.value = shareURL()
  const portable = exportDesign(state.edits, state.view)
  for (const [box, format] of exportsByBox) box.value = format(portable)

  const sp = springFor(design)
  doorSegment.setSpring(sp)
  windowSegment.setSpring(sp)
  cxTabs.setSpring(sp)

  renderView(before)
  dress(design)
  surface.apply(design, { fallbackForm: VIEWS[state.view]?.form ?? 'organic', origin: goOrigin })
  renderBrand(design)
  const snapDoor = !before || before.view === state.view || !['studio', 'advisory'].includes(state.view)
  doorSegment.select(state.view === 'advisory' ? 1 : 0, { snap: snapDoor, silent: true })
  if (state.view === 'components') {
    windowSegment.sync(true)
    cxTabs.sync(true)
  }
  requestAnimationFrame(() => surface.measureCalm(false))
}

// The design being tuned starts on package defaults, independently of the site skin.
const HOUSE_SHIELD = `.kit-page, .mb-field {
  --mb-canvas: light-dark(#F5F5F5, #101010);
  --mb-surface: light-dark(#FFFFFF, #161616);
  --mb-surface-inset: light-dark(#EAEAEA, #090909);
  --mb-float: light-dark(#FFFFFF, #222222);
  --mb-ink: light-dark(#171717, #F2F2F2);
  --mb-muted: light-dark(#525252, #ADADAD);
  --mb-line: light-dark(#C4C4C4, #3C3C3C);
  --mb-line-strong: light-dark(#6B6B6B, #8F8F8F);
  --mb-accent: light-dark(#0E6E6B, #4AC7BE);
  --mb-accent-text: light-dark(#005F5D, #5CD6CC);
  --mb-accent-secondary: light-dark(#3A51A3, #94B0FF);
  --mb-cta-bg: light-dark(#171717, #F2F2F2);
  --mb-cta-fg: light-dark(#FFFFFF, #101010);
  --mb-wash-hover: color-mix(in srgb, var(--mb-ink) 8%, transparent);
  --mb-wash-press: color-mix(in srgb, var(--mb-ink) 14%, transparent);
  --mb-shadow-float: 0 40px 80px light-dark(rgb(0 0 0 / 0.078), rgb(0 0 0 / 0.235)), 0 20px 40px light-dark(rgb(0 0 0 / 0.094), rgb(0 0 0 / 0.281)), 0 10px 20px light-dark(rgb(0 0 0 / 0.109), rgb(0 0 0 / 0.328)), 0 5px 10px light-dark(rgb(0 0 0 / 0.125), rgb(0 0 0 / 0.374)), 0 2.5px 5px light-dark(rgb(0 0 0 / 0.14), rgb(0 0 0 / 0.42));
}`

// ---- Whose colors: the house set, the site palette or the ones in a link ---------
function dress(design) {
  const wears = dressFor(state, store.palette)
  for (const line of dressNotes) line.textContent = DRESS[wears]
  for (const node of [page, fieldBox]) node.toggleAttribute('data-register', false)
  const own = keysIn('color').filter((key) => design[key] !== state.base[key])
  // dyeSheet is adopted before surface's sheet, so HOUSE_SHIELD shields a link's default colors
  // from a root palette while explicit color overrides in surface's sheet still win.
  dyeSheet.replaceSync(
    wears !== 'palette' ? HOUSE_SHIELD
      : wears === 'palette' && !own.length ? paletteCSS(store.palette, '.kit-page.kit-page')
        : '',
  )
}
store.subscribe((palette) => {
  const before = state
  if (state.theme === null) {
    state = rebase(state, baseFor(palette))
    save(storage, state)
  }
  render(before)
})

// ---- Views ---------------------------------------------------------------------
function go(view, from) {
  if (!VIEWS[view]) return
  goOrigin = from ? center(from) : null
  dispatch({ type: 'view', view }, { push: true })
  goOrigin = null
}
const scrolls = {}
const viewLeaveHooks = []
const panelSwappers = new Map(viewPanels.map((p) => [p.dataset.viewPanel, createSwapper(p)]))
function renderView(before) {
  const view = state.view
  if (view === lastView) return
  if (lastView) {
    for (const hook of viewLeaveHooks) hook(lastView)
    scrolls[lastView] = stage.scrollTop
  }
  const leavingPage = page.contains(document.activeElement)
  lastView = view
  stage.dataset.view = view
  for (const app of apps) app.hidden = !app.dataset.app.split(' ').includes(view)
  for (const p of viewPanels) p.hidden = p.dataset.viewPanel !== view
  for (const nav of $$('.app-nav a[href], .ms-seg button[data-go]', stage)) {
    const target = nav.dataset.go ?? routeView(nav.getAttribute('href'))
    if (target === view || (view === 'run' && target === 'inbox')) nav.setAttribute('aria-current', 'page')
    else nav.removeAttribute('aria-current')
  }
  for (const b of $$('.kp-view')) {
    if (b.dataset.view === view) b.setAttribute('aria-current', 'page')
    else b.removeAttribute('aria-current')
  }
  for (const place of $$('#places a')) {
    if (VIEWS[routeView(place.getAttribute('href'))].product === VIEWS[view].product) place.setAttribute('aria-current', 'page')
    else place.removeAttribute('aria-current')
  }
  if (view === 'run') renderRun()
  stage.scrollTop = scrolls[view] ?? 0
  if (leavingPage && !page.contains(document.activeElement)) page.focus({ preventScroll: true })
  if (before) panelSwappers.get(view)?.play({ direction: 0, duration: shown(state).timing })
  document.title = `${VIEWS[view].label} · ${VIEWS[view].product} · Manaburn page tuner`
}
for (const button of $$('.ms-seg button[data-go]', stage)) {
  button.addEventListener('click', () => { if (!picking) go(button.dataset.go, button) })
}
for (const button of $$('button[data-example]', stage)) {
  button.addEventListener('click', () => { if (!picking) example(button.dataset.example) })
}

// ---- Theme: the navigation owns the control; the new light sweeps in from it --------
function reflectTheme(origin = null) {
  const changedTheme = theme.resolved !== resolved
  resolved = theme.resolved
  syncHash()
  linkOut.value = shareURL()
  if (changedTheme) surface.setTheme(resolved, origin)
  return changedTheme
}
theme.subscribe(() => { if (reflectTheme(center($('#theme')))) render(state) })

function onRouteChange() {
  if (location.hash === lastHash) return
  lastHash = location.hash
  const before = state
  const { state: next, swapTheme: shouldSwap, changed: didChange } = navigateHash(state, location.hash, storage, store.palette)
  if (!didChange && !shouldSwap) {
    // Skip to content and Back to top land on this page; the address keeps the design.
    syncHash()
    return
  }
  const active = document.activeElement
  goOrigin = !shouldSwap && active && stage.contains(active) && active.matches('a[href]') ? center(active) : null
  state = next
  if (shouldSwap) theme.borrow(state.theme)
  if (state.theme === null) save(storage, state)
  syncHash()
  render(before)
  goOrigin = null
}
window.addEventListener('hashchange', onRouteChange)
window.addEventListener('popstate', onRouteChange)

// ---- Compare ------------------------------------------------------------------------
$('#compare').addEventListener('click', () => {
  dispatch({ type: 'compare' })
  say(state.comparing ? 'Showing the starting point. Your edits and the page are kept.' : 'Back to your edits.')
})

// The header gains its surface once the page scrolls, as on the live site.
const ms = $('.ms')
stage.addEventListener('scroll', () => {
  ms.toggleAttribute('data-scrolled', stage.scrollTop > 4)
  surface.measureCalm(true)
}, { passive: true })

// ---- Price ladder ------------------------------------------------------------------
for (const rung of $$('.ms-rung')) {
  rung.addEventListener('click', () => {
    for (const r of $$('.ms-rung')) r.setAttribute('aria-pressed', String(r === rung))
    $('#request-label').textContent = `Ask about ${rung.dataset.rung}`
  })
}

// ---- Seed search (interruptible transitions, empty & returning) ------------------
const query = $('#q')
const results = $('#results')
const resultsStage = $('#results-stage')
const resultsSwapper = createSwapper(resultsStage)
const count = $('#count')
const empty = $('#empty')
function marked(text, q) {
  const span = el('span')
  for (const run of highlight(text, q)) span.append(run.hit ? el('mark', null, run.text) : run.text)
  return span
}
function runSearch(q, browse = false, animate = true) {
  const found = q.trim() || browse ? search(q) : []
  results.replaceChildren(...found.map((seed, i) => {
    const li = el('li', 'kit-result')
    const button = el('button', 'kit-result-head')
    button.type = 'button'
    button.id = `seed-${i}`
    button.setAttribute('aria-expanded', 'false')
    button.setAttribute('aria-controls', `seed-${i}-detail`)
    button.append(
      Object.assign(marked(seed.name, q), { className: 'kit-seed' }),
      Object.assign(marked(`${seed.crop}, ${seed.summary}`, q), { className: 'kit-summary' }),
      el('span', 'mb-meta kit-shelf', `${seed.days} days`),
      icon('chevron'),
    )
    const detailBox = el('div', 'kit-detail')
    detailBox.id = `seed-${i}-detail`
    detailBox.hidden = true
    const detailSwapper = createSwapper(detailBox)
    const facts = el('dl', 'kit-facts')
    for (const [term, value] of [['Sow', seed.sow], ['Depth', seed.depth], ['Harvest', `${seed.days} days`]]) {
      const fact = el('div')
      fact.append(el('dt', null, term), el('dd', null, value))
      facts.append(fact)
    }
    const reserve = el('button', 'mb-pill', 'Set aside a packet')
    reserve.type = 'button'
    reserve.setAttribute('aria-pressed', 'false')
    reserve.addEventListener('click', () => {
      const kept = reserve.getAttribute('aria-pressed') !== 'true'
      reserve.setAttribute('aria-pressed', String(kept))
      reserve.textContent = kept ? 'Packet set aside' : 'Set aside a packet'
      count.textContent = kept ? `${seed.name} is set aside at the desk` : `${seed.name} is back on the shelf`
    })
    detailBox.append(facts, el('p', null, seed.detail), reserve)
    button.addEventListener('click', () => {
      const openIt = button.getAttribute('aria-expanded') !== 'true'
      button.setAttribute('aria-expanded', String(openIt))
      detailBox.hidden = !openIt
      if (openIt) detailSwapper.play({ direction: 0, duration: shown(state).timing })
      else detailSwapper.cancel()
      surface.measureCalm(false)
    })
    li.append(button, detailBox)
    return li
  }))
  const trimmed = q.trim()
  empty.hidden = found.length > 0 || !trimmed
  results.hidden = found.length === 0
  $('#empty-query').textContent = trimmed
  count.textContent = !trimmed ? `${SEEDS.length} kinds of seed in the drawers`
    : found.length ? `${found.length} ${found.length === 1 ? 'kind matches' : 'kinds match'} “${trimmed}”`
      : 'No matches'
  if (animate) resultsSwapper.play({ direction: 0, duration: shown(state).timing })
  surface.measureCalm(false)
}
const reveal = () => (empty.hidden ? count : empty).scrollIntoView({ block: 'nearest', behavior: motion.matches ? 'instant' : 'smooth' })
$('#search').addEventListener('submit', (event) => {
  event.preventDefault()
  runSearch(query.value, true)
  reveal()
})
query.addEventListener('search', () => { if (!query.value) runSearch('') })
for (const chip of $$('[data-try]')) {
  chip.addEventListener('click', () => {
    query.value = chip.dataset.try
    runSearch(query.value)
    reveal()
  })
}
$('#clear').addEventListener('click', () => {
  query.value = ''
  runSearch('')
  query.focus()
})
runSearch('', false, false)

// ---- Repair queue and one job (interruptible flow machine) -----------------------
const rowsBox = $('#rows')
const inboxStage = $('#inbox-stage')
const inboxSwapper = createSwapper(inboxStage)
const inboxEmpty = $('#inbox-empty')
const inboxFilter = $('.inbox-filter')
const filterRadios = $$('input[name=inbox]', inboxFilter)
const live = $('#inbox-live')
let box = inbox()
let jobId = box.jobs[0].id
function act(job) {
  box = reduceInbox(box, { type: 'act', id: job.id })
  const now = box.jobs.find((r) => r.id === job.id).status
  return STATUS[now].label
}
function renderInbox(focusIndex, animate = false) {
  for (const radio of filterRadios) radio.checked = radio.value === box.filter
  const shownJobs = visible(box)
  const n = counts(box)
  $('#mine-count').textContent = n.mine
  $('#all-count').textContent = n.all
  rowsBox.replaceChildren(...shownJobs.map((job, index) => {
    const s = STATUS[job.status]
    const li = el('li', 'inbox-row')
    li.dataset.status = job.status
    const time = el('time', 'mb-meta inbox-time', job.time)
    time.dateTime = job.time
    const status = el('span', 'inbox-status')
    status.append(icon(s.icon), el('span', null, s.label))
    const text = el('span', 'inbox-text')
    const title = el('button', 'inbox-title', job.title)
    title.type = 'button'
    title.addEventListener('click', () => {
      if (jobId !== job.id) {
        clearTimeout(runTimer)
        runFlow.reset()
        runFeedback.className = 'om-feedback'
        runFeedback.textContent = ''
      }
      jobId = job.id
      go('run', title)
    })
    text.append(title, el('span', 'mb-meta', `${job.ticket} · ${job.owner}`))
    const action = el('button', `mb-pill ${job.status === 'new' ? '' : 'mb-pill-secondary'} inbox-action`, s.action)
    action.type = 'button'
    action.disabled = !s.next
    action.setAttribute('aria-label', `${s.action}: ${job.title}`)
    action.addEventListener('click', () => {
      live.textContent = `${job.title}: ${act(job)}`
      renderInbox(index, true)
    })
    li.append(time, status, text, action)
    return li
  }))
  inboxEmpty.hidden = shownJobs.length > 0
  rowsBox.hidden = shownJobs.length === 0
  if (animate) inboxSwapper.play({ direction: 0, duration: shown(state).timing })
  if (focusIndex != null) {
    const buttons = $$('.inbox-action:not(:disabled)', rowsBox)
    ;(buttons[Math.min(focusIndex, buttons.length - 1)] ?? (inboxEmpty.hidden ? $('input[name=inbox]:checked', inboxFilter) : $('#show-all'))).focus()
  }
  surface.measureCalm(false)
}
inboxFilter.addEventListener('change', (event) => {
  box = reduceInbox(box, { type: 'filter', filter: event.target.value })
  renderInbox(null, true)
})
$('#show-all').addEventListener('click', () => {
  box = reduceInbox(box, { type: 'filter', filter: 'all' })
  renderInbox(0, true)
})
$('#reset-inbox').addEventListener('click', () => {
  box = inbox()
  renderInbox(0, true)
  live.textContent = 'The morning’s jobs are back.'
})
renderInbox()

const runAct = $('#run-act')
const runCancel = $('#run-cancel')
const runFeedback = $('#run-feedback')
let runTimer
const runFlow = createFlowMachine({
  onChange(snap) {
    runCancel.hidden = !snap.busy
    if (!snap.busy) {
      runAct.removeAttribute('aria-busy')
      clearTimeout(runTimer)
    }
  },
})
viewLeaveHooks.push((left) => {
  if (left !== 'run' || !runFlow.snapshot().busy) return
  clearTimeout(runTimer)
  runFlow.cancel()
  renderRun()
})
function renderRun() {
  const job = box.jobs.find((r) => r.id === jobId) ?? box.jobs[0]
  $('#run-ticket').textContent = `${job.ticket} · ${job.owner} · ${job.time}`
  $('#run-h').textContent = job.title
  const badge = $('#run-status')
  badge.dataset.status = job.status
  badge.replaceChildren(icon(STATUS[job.status].icon), STATUS[job.status].label)
  $('#run-facts').replaceChildren(...Object.entries(job.facts).map(([k, v]) => {
    const d = el('div')
    d.append(el('dt', null, k), el('dd', null, v))
    return d
  }))
  $('#run-notes').replaceChildren(...job.notes.map((note) => {
    const li = el('li')
    li.dataset.ok = String(note.ok)
    li.append(icon(note.ok ? 'check' : 'alert'), el('b', null, note.label), el('p', null, note.text))
    return li
  }))
  $('#run-sketch').setAttribute('href', `#sk-${job.item}`)
  $('#run-caption').textContent = job.sketch
  const s = STATUS[job.status]
  runAct.textContent = s.action
  runAct.disabled = !s.next
  runAct.title = job.status === 'bench' ? 'Finish the repair at the bench' : ''
  runCancel.hidden = true
}
runAct.addEventListener('click', () => {
  const job = box.jobs.find((r) => r.id === jobId)
  if (!job) return
  const label = runAct.textContent
  const { gen } = runFlow.begin(`${label} in progress…`)
  runAct.setAttribute('aria-busy', 'true')
  runAct.disabled = true
  runAct.replaceChildren(createCadenceMark(), el('span', null, label))
  runFeedback.className = 'om-feedback'
  runFeedback.textContent = `${label}… Cancel anytime.`
  runTimer = setTimeout(() => {
    if (!runFlow.succeed(gen)) return
    const now = act(job)
    runFeedback.className = 'om-feedback is-ok'
    runFeedback.textContent = `${label} done. ${job.title} is now ${now.toLowerCase()}.`
    renderRun()
    renderInbox()
  }, motion.matches ? 180 : 900)
})
runCancel.addEventListener('click', () => {
  if (!runFlow.cancel('Cancelled.')) return
  renderRun()
  runFeedback.className = 'om-feedback'
  runFeedback.textContent = 'Cancelled. Nothing changed.'
})
$('#run-call').addEventListener('click', () => {
  runFlow.cancel()
  renderRun()
  runFeedback.className = 'om-feedback'
  runFeedback.textContent = `Reminder set to call ${box.jobs.find((r) => r.id === jobId).owner}. No call is made from this example.`
})

// ---- Freight ledger -------------------------------------------------------------------------
let ledger = table()
const ledgerCols = $('#ledger-cols')
const sortKey = $('#ledger-sort')
const sortOrder = $('#ledger-order')
function sortLedger(key) {
  ledger = reduceTable(ledger, { type: 'sort', key })
  renderLedger()
  $('#ledger-live').textContent = `Sorted by ${sortKey.selectedOptions[0].text}, ${ledger.dir === 'asc' ? 'ascending' : 'descending'}`
}
for (const col of COLUMNS) {
  sortKey.add(new Option(col.label, col.key))
  const th = el('th')
  th.scope = 'col'
  th.dataset.key = col.key
  if (col.numeric) th.className = 'num'
  const b = el('button', null, col.label)
  b.type = 'button'
  b.append(icon('sort'))
  b.addEventListener('click', () => sortLedger(col.key))
  th.append(b)
  ledgerCols.append(th)
}
// Page examples wear the package select; sync() after a value is set in script.
sortKey.onchange = () => sortLedger(sortKey.value)
sortOrder.onclick = () => sortLedger(ledger.sort)
const sortField = mountSelect(sortKey)
let ledgerField = null
const money = (n) => `£${n.toLocaleString('en-GB', { minimumFractionDigits: 2 })}`
function renderLedger() {
  const list = ledgerRows(ledger)
  sortKey.value = ledger.sort
  sortField.sync()
  const asc = ledger.dir === 'asc'
  sortOrder.textContent = ledger.sort === 'booked' ? (asc ? 'Oldest' : 'Newest') : (asc ? 'Ascending' : 'Descending')
  sortOrder.setAttribute('aria-label', sortOrder.textContent + (asc ? '. Sort descending' : '. Sort ascending'))
  for (const th of $$('th', ledgerCols)) {
    if (th.dataset.key === ledger.sort) th.setAttribute('aria-sort', ledger.dir === 'asc' ? 'ascending' : 'descending')
    else th.removeAttribute('aria-sort')
  }
  $('#ledger-rows').replaceChildren(...list.map((r) => {
    const tr = el('tr')
    const cell = (text, cls) => el('td', cls, text)
    const st = el('td', 'status')
    st.append(el('span', `k-badge ${{ delivered: 'is-ok', held: 'is-bad', papers: 'is-warn' }[r.status] ?? ''}`, STATUSES[r.status]))
    tr.append(cell(r.id, 'mono'), cell(r.goods, 'title'), cell(r.route, 'route'), cell(r.vessel, 'vessel'), st, cell(r.weight.toFixed(1), 'num weight'), cell(money(r.charge), 'num'), cell(r.booked, 'num booked'))
    return tr
  }))
  const t = totals(list)
  const foot = $('#ledger-total')
  const label = el('td', null, `${t.count} ${t.count === 1 ? 'consignment' : 'consignments'}`)
  label.colSpan = 5
  foot.replaceChildren(label, el('td', 'num weight', t.weight.toFixed(1)), el('td', 'num', money(t.charge)), el('td'))
  $('#ledger-empty').hidden = list.length > 0
  $('.om-table-wrap', $('[data-view-panel=ledger]')).hidden = list.length === 0
  $('#ledger-q').value = ledger.query
  $('#ledger-status').value = ledger.status
  ledgerField?.sync()
}
$('#ledger-q').addEventListener('input', (e) => { ledger = reduceTable(ledger, { type: 'query', value: e.target.value }); renderLedger() })
$('#ledger-status').addEventListener('change', (e) => { ledger = reduceTable(ledger, { type: 'status', value: e.target.value }); renderLedger() })
$('#ledger-clear').addEventListener('click', () => { ledger = reduceTable(ledger, { type: 'clear' }); renderLedger(); $('#ledger-q').focus() })
for (const [id, label] of Object.entries(STATUSES)) $('#ledger-status').add(new Option(label, id))
ledgerField = mountSelect($('#ledger-status'))
renderLedger()

// ---- Freight settings (interruptible save) ---------------------------------------------------
const form = $('#settings')
const storageRange = mountRange(form.elements.storage)
for (const [id, label] of Object.entries(VESSELS)) $('#s-vessel').add(new Option(label, id))
const vesselField = mountSelect($('#s-vessel'))
const days = (n) => `${n} ${Number(n) === 1 ? 'day' : 'days'}`
mountSelect($('.cx-sec select'))
let tried = false
let saveTimer
const settingsFlow = createFlowMachine()
viewLeaveHooks.push((left) => {
  if (left !== 'settings' || !settingsFlow.snapshot().busy) return
  clearTimeout(saveTimer)
  settingsFlow.cancel()
  finishSaveButton()
})
function readForm() {
  const f = form.elements
  return {
    name: f.name.value, email: f.email.value, vessel: f.vessel.value, storage: Number(f.storage.value), release: f.release.value,
    notifyHeld: f.notifyHeld.checked, notifyPapers: f.notifyPapers.checked, notifyDelivered: f.notifyDelivered.checked, archive: f.archive.checked,
  }
}
function fillForm(v) {
  const f = form.elements
  f.name.value = v.name
  f.email.value = v.email
  f.vessel.value = v.vessel
  vesselField.sync()
  f.storage.value = v.storage
  storageRange.sync()
  f.release.value = v.release
  for (const k of ['notifyHeld', 'notifyPapers', 'notifyDelivered', 'archive']) f[k].checked = v[k]
  $('#s-storage-out').textContent = days(v.storage)
}
function showErrors(errors) {
  for (const name of ['name', 'email', 'vessel', 'storage', 'release']) {
    const msg = $(`#s-${name}-msg`)
    msg.textContent = errors[name] ?? ''
    const input = name === 'release' ? null : form.elements[name]
    if (input) input.setAttribute('aria-invalid', String(Boolean(errors[name])))
  }
}
function finishSaveButton() {
  const saveBtn = $('#s-save')
  saveBtn.removeAttribute('aria-busy')
  saveBtn.disabled = false
  saveBtn.textContent = 'Save settings'
}
fillForm(SETTINGS_DEFAULTS)
form.addEventListener('input', () => {
  if (settingsFlow.snapshot().busy) {
    clearTimeout(saveTimer)
    settingsFlow.cancel()
    finishSaveButton()
  }
  $('#s-storage-out').textContent = days(form.elements.storage.value)
  if (tried) showErrors(validate(readForm()))
  $('#s-feedback').textContent = ''
})
form.addEventListener('submit', (event) => {
  event.preventDefault()
  tried = true
  const errors = validate(readForm())
  showErrors(errors)
  const feedback = $('#s-feedback')
  const first = Object.keys(errors)[0]
  if (first) {
    feedback.className = 'om-feedback is-bad'
    feedback.textContent = `${Object.keys(errors).length === 1 ? 'One field needs' : `${Object.keys(errors).length} fields need`} attention.`
    ;(first === 'release' ? form.elements.release[0] : form.elements[first]).focus()
    return
  }
  const saveBtn = $('#s-save')
  const { gen } = settingsFlow.begin('Saving')
  saveBtn.setAttribute('aria-busy', 'true')
  saveBtn.disabled = true
  saveBtn.replaceChildren(createCadenceMark(), el('span', null, 'Saving'))
  saveTimer = setTimeout(() => {
    if (!settingsFlow.succeed(gen)) return
    finishSaveButton()
    feedback.className = 'om-feedback is-ok'
    feedback.textContent = 'Saved. The next consignment uses these settings.'
  }, motion.matches ? 160 : 750)
})
$('#s-revert').addEventListener('click', () => {
  clearTimeout(saveTimer)
  settingsFlow.reset()
  finishSaveButton()
  tried = false
  fillForm(SETTINGS_DEFAULTS)
  showErrors({})
  $('#s-feedback').className = 'om-feedback'
  $('#s-feedback').textContent = 'Back to the original settings.'
})

// ---- Components interactions (waiting, recovery, empty, returning) ----------------------------
{
  const busy = $('#cx-busy')
  const busyCancel = $('#cx-cancel')
  const busyMsg = $('#cx-busy-msg')
  let busyTimer
  let resetTimer
  const busyFlow = createFlowMachine({
    onChange(snap) {
      busyCancel.hidden = !snap.busy
    },
  })
  busy.addEventListener('click', () => {
    clearTimeout(busyTimer)
    clearTimeout(resetTimer)
    const { gen } = busyFlow.begin('Printing labels…')
    busy.setAttribute('aria-busy', 'true')
    busy.replaceChildren(createCadenceMark(), el('span', null, 'Printing'))
    busyMsg.textContent = 'Printing 214 labels. Cancel stops the printer.'
    busyTimer = setTimeout(() => {
      if (!busyFlow.succeed(gen)) return
      busy.removeAttribute('aria-busy')
      busy.replaceChildren(icon('check'), el('span', null, 'Printed'))
      busyMsg.textContent = 'All 214 labels printed.'
      resetTimer = setTimeout(() => {
        if (busyFlow.snapshot().status !== 'done') return
        busyFlow.reset()
        busy.replaceChildren(el('span', null, 'Print labels'))
      }, 1800)
    }, motion.matches ? 220 : 1200)
  })
  busyCancel.addEventListener('click', () => {
    clearTimeout(busyTimer)
    clearTimeout(resetTimer)
    if (!busyFlow.cancel('Cancelled.')) return
    busy.removeAttribute('aria-busy')
    busy.replaceChildren(el('span', null, 'Print labels'))
    busyMsg.textContent = 'Stopped. Ready to print again.'
  })
  const toggle = $('#cx-toggle')
  toggle.addEventListener('click', () => {
    const on = toggle.getAttribute('aria-pressed') !== 'true'
    toggle.setAttribute('aria-pressed', String(on))
    toggle.textContent = on ? 'Pinned' : 'Pin'
  })
  const range = $('#cx-range')
  mountRange(range)
  range.addEventListener('input', () => { $('#cx-range-out').textContent = `${range.value} min` })

  // Interactive Waiting / Failure / Recovery / Empty / Returning stage
  const flowStage = $('#flow-stage')
  const flowSwapper = createSwapper(flowStage)
  const flowRunBtn = $('#flow-run')
  const flowCancelBtn = $('#flow-cancel')
  const flowEmptyBtn = $('#flow-empty')
  const flowResetBtn = $('#flow-reset')
  const flowFail = $('#flow-fail')
  let flowTimer

  const renderFlow = (snap) => {
    flowCancelBtn.hidden = !snap.busy
    flowRunBtn.disabled = false
    flowStage.replaceChildren()
    if (snap.status === 'idle') {
      const head = el('div', 'cx-flow-head')
      head.append(icon('layers'), el('b', null, 'Mill order ready'), el('span', 'mb-badge', snap.message || '3 items'))
      const rows = el('div', 'cx-flow-rows')
      for (const [label, meta] of [['Strong white flour', '12 sacks'], ['Rye flour', '3 sacks'], ['Sea salt', '2 boxes']]) {
        const row = el('div', 'cx-flow-row')
        row.append(el('span', null, label), el('span', 'mb-meta', meta))
        rows.append(row)
      }
      flowStage.append(head, rows)
    } else if (snap.status === 'waiting') {
      const head = el('div', 'cx-flow-head')
      head.append(createCadenceMark(), el('b', null, snap.message || 'Sending the order…'), el('span', 'mb-meta', `Try ${snap.attempt}`))
      const prog = el('div', 'mb-progress')
      prog.dataset.indeterminate = ''
      prog.setAttribute('role', 'progressbar')
      prog.setAttribute('aria-label', 'Sending the order')
      prog.append(el('span'))
      const skel = el('span', 'mb-skeleton')
      flowStage.append(head, prog, skel)
    } else if (snap.status === 'error') {
      const notice = el('p', 'mb-notice mb-notice-bad')
      notice.append(icon('alert'), el('span', null, snap.lastError || 'The mill did not answer in time.'))
      const row = el('div', 'cx-row')
      const retry = el('button', 'mb-pill', 'Send again')
      retry.type = 'button'
      retry.addEventListener('click', () => startFlow(false))
      const back = el('button', 'mb-pill mb-pill-secondary', 'Back to the order')
      back.type = 'button'
      back.addEventListener('click', () => flowMachine.recover('3 items'))
      row.append(retry, back)
      flowStage.append(notice, row)
    } else if (snap.status === 'empty') {
      const emptyBox = el('div', 'mb-empty')
      const glyph = createFieldGlyph(fieldFor(shown(state), state.view).form, { size: 32, dot: shown(state).dot / 100, sharp: shown(state).button <= 4 })
      const p = el('p', null, 'Nothing on the order yet.')
      const ret = el('button', 'mb-pill mb-pill-secondary', 'Put the items back')
      ret.type = 'button'
      ret.addEventListener('click', () => flowMachine.recover('3 items'))
      emptyBox.append(glyph, p, ret)
      flowStage.append(emptyBox)
    } else if (snap.status === 'done') {
      const notice = el('p', 'mb-notice')
      notice.append(icon('check'), el('span', null, snap.message || 'Order sent.'))
      const row = el('div', 'cx-row')
      const back = el('button', 'mb-pill mb-pill-secondary', 'Start another order')
      back.type = 'button'
      back.addEventListener('click', () => flowMachine.recover('3 items'))
      const meta = snap.firstPass
        ? 'Sent on the first try'
        : snap.failures > 0 && snap.interrupted > 0
          ? `Sent on try ${snap.attempt} after ${snap.failures} ${snap.failures === 1 ? 'failure' : 'failures'} and ${snap.interrupted} ${snap.interrupted === 1 ? 'interruption' : 'interruptions'}`
          : snap.failures > 0
            ? `Sent on try ${snap.attempt}, after a failure`
            : snap.interrupted > 0
              ? `Sent on try ${snap.attempt} after ${snap.interrupted} ${snap.interrupted === 1 ? 'interruption' : 'interruptions'}`
              : `Sent on try ${snap.attempt}`
      row.append(back, el('span', 'mb-meta', meta))
      flowStage.append(notice, row)
    }
    flowSwapper.play({ direction: 0, duration: shown(state).timing })
  }

  const flowMachine = createFlowMachine({ onChange: renderFlow })
  viewLeaveHooks.push((left) => {
    if (left !== 'components') return
    if (busyFlow.snapshot().busy) {
      clearTimeout(busyTimer)
      clearTimeout(resetTimer)
      busyFlow.cancel('Cancelled.')
      busy.removeAttribute('aria-busy')
      busy.replaceChildren(el('span', null, 'Print labels'))
      busyMsg.textContent = 'Stopped when you left the page. Ready to print again.'
    }
    if (flowMachine.snapshot().busy) {
      clearTimeout(flowTimer)
      flowMachine.cancel('Not sent. 3 items')
    }
  })

  function startFlow(allowFail = flowFail.checked) {
    clearTimeout(flowTimer)
    const { gen } = flowMachine.begin('Sending the order to the mill…')
    flowTimer = setTimeout(() => {
      if (allowFail) flowMachine.fail(gen, 'The order timed out and was not sent. Check the line and send it again.')
      else flowMachine.succeed(gen, 'Order sent. The mill delivers on Thursday.')
    }, motion.matches ? 220 : 1050)
  }

  flowRunBtn.addEventListener('click', () => startFlow(flowFail.checked))
  flowCancelBtn.addEventListener('click', () => {
    clearTimeout(flowTimer)
    flowMachine.cancel('Not sent. 3 items')
  })
  flowEmptyBtn.addEventListener('click', () => {
    clearTimeout(flowTimer)
    flowMachine.empty(null, 'Nothing on the order yet.')
  })
  flowResetBtn.addEventListener('click', () => {
    clearTimeout(flowTimer)
    flowMachine.reset()
  })
  renderFlow(flowMachine.snapshot())

  // ---- v0.24 Semantic Status Rails (live normalizer + right-aligned rows) --------------------
  const statusInput = $('#cx-status-q')
  const statusPreview = $('#cx-status-preview')
  const statusMeta = $('#cx-status-meta')
  const statusList = $('#cx-status-rails')
  const STATUS_ROWS = [
    {
      title: 'Sourdough proof chamber',
      description: 'Humidity steady at 78% with live probe telemetry streaming every ten seconds from deck sensors.',
      status: 'streaming',
    },
    {
      title: 'Morning wholesale crates',
      description: 'Forty-eight country loaves packed, labeled, and verified against three bicycle courier routes.',
      status: 'shipped',
    },
    {
      title: 'Rye levain temperature check',
      description: 'Starter cooled two degrees below target after night venting and needs a manual refresh before mixing.',
      status: 'needs-you',
    },
    {
      title: 'Deck two steam valve',
      description: 'Boiler pressure dropped during preheat; baking on deck two is halted until the seal is replaced.',
      status: 'blocked',
    },
    {
      title: 'Weekend brioche schedule',
      description: 'Draft batch quantities waiting for Friday flour delivery totals before locking oven slots.',
      status: 'draft',
    },
  ]
  if (statusList) {
    statusList.replaceChildren(...STATUS_ROWS.map((row) => {
      const item = createStatusRow(row)
      item.dataset.interactive = 'true'
      return item
    }))
  }
  const updateStatusPreview = (raw) => {
    const info = semanticStatus(raw)
    const current = $('#cx-status-preview')
    if (current) {
      const next = createStatusBadge(raw)
      next.id = 'cx-status-preview'
      current.replaceWith(next)
    }
    if (statusMeta) statusMeta.textContent = `tone: ${info.tone} · .mb-badge-${info.variant}`
  }
  if (statusInput) {
    statusInput.addEventListener('input', () => updateStatusPreview(statusInput.value))
    updateStatusPreview(statusInput.value)
  }
  for (const preset of $$('#cx-status-presets [data-verb]')) {
    preset.addEventListener('click', () => {
      if (statusInput) statusInput.value = preset.dataset.verb
      updateStatusPreview(preset.dataset.verb)
    })
  }

  // ---- v0.24 Tactile Press Controls ----------------------------------------------------------
  const tactileReadout = $('#cx-tactile-readout')
  const pressTabs = $$('#cx-press-tabs [role="tab"]')
  for (const control of $$('#cx-tactile-controls [data-press-demo]')) {
    const announcePress = () => {
      if (!tactileReadout) return
      const name = control.dataset.pressDemo
      tactileReadout.textContent = motion.matches
        ? `${name} pressed · reduced motion holds scale at 1.00.`
        : `${name} pressed · scale(var(--mb-press-scale)) over 160ms ease-out.`
    }
    control.addEventListener('pointerdown', announcePress)
    control.addEventListener('click', () => {
      announcePress()
      if (control.getAttribute('role') === 'tab') {
        for (const tab of pressTabs) {
          const on = tab === control
          tab.setAttribute('aria-selected', String(on))
          tab.tabIndex = on ? 0 : -1
        }
      }
    })
  }

  // ---- v0.24 Motion Curves (ease-out runner + zero-bounce data bars) -------------------------
  const motionBarSheet = new CSSStyleSheet()
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, motionBarSheet]
  const SHIFT_DATA = {
    morning: [84, 62, 38],
    midday: [96, 41, 72],
    close: [18, 24, 91],
  }
  const applyShift = (shift) => {
    const vals = SHIFT_DATA[shift] ?? SHIFT_DATA.morning
    motionBarSheet.replaceSync(vals.map((v, i) => `#cx-mbar-${i} { --mb-bar: ${v}; }`).join('\n'))
    vals.forEach((v, i) => {
      const readout = $(`#cx-mbar-v${i}`)
      if (readout) readout.textContent = `${v}%`
    })
    for (const btn of $$('#cx-bars-shifts [data-shift]')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.shift === shift))
    }
  }
  for (const btn of $$('#cx-bars-shifts [data-shift]')) {
    btn.addEventListener('click', () => applyShift(btn.dataset.shift))
  }
  applyShift('morning')

  const curveRunner = $('#cx-curve-runner')
  const curvePlay = $('#cx-curve-play')
  const curveStatus = $('#cx-curve-status')
  let curveAnim
  curvePlay?.addEventListener('click', () => {
    if (!curveRunner) return
    curveAnim?.cancel()
    if (motion.matches) {
      if (curveStatus) curveStatus.textContent = 'Reduced motion active: instant state jump.'
      return
    }
    const travel = Math.max(0, (curveRunner.parentElement?.clientWidth ?? 160) - curveRunner.offsetWidth)
    curveAnim = curveRunner.animate(
      [{ transform: 'translateX(0px)' }, { transform: `translateX(${travel}px)` }, { transform: 'translateX(0px)' }],
      { duration: 920, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
    )
    if (curveStatus) curveStatus.textContent = 'Running cubic-bezier(0.23, 1, 0.32, 1) — zero bounce.'
  })

  // ---- v0.24 Searchable Icon Specimen (16px / 20px / 24px Light & Dark) ----------------------
  const iconSearch = $('#cx-icon-q')
  const iconCount = $('#cx-icon-count')
  const iconGrid = $('#cx-icon-grid')
  const iconPlates = $('#cx-icon-plates')
  const iconNameEl = $('#cx-icon-name')
  const iconCopyBtn = $('#cx-icon-copy')
  const iconEmpty = $('#cx-icon-empty')
  const iconSizeBar = $('#cx-icon-sizes')
  let activeIcon = 'fleet'
  let activeIconSize = 16
  let iconCopyTimer

  const renderIconPlates = (id) => {
    if (!iconPlates) return
    const plate = (cls, heading) => {
      const scales = el('div', 'cx-icon-scales')
      for (const px of [16, 20, 24]) {
        const cell = el('span', 'cx-icon-scale')
        cell.append(createIcon(id, { size: px }), el('span', 'mb-meta', `${px}px`))
        scales.append(cell)
      }
      const box = el('div', `cx-icon-plate ${cls}`)
      box.append(el('span', 'mb-meta', heading), scales)
      return box
    }
    iconPlates.replaceChildren(plate('mb-plate-paper', 'Light'), plate('mb-plate-slate', 'Dark'))
  }

  const selectIconSpecimen = (id) => {
    activeIcon = id
    if (iconNameEl) iconNameEl.textContent = id
    if (iconCopyBtn) iconCopyBtn.textContent = 'Copy SVG'
    renderIconPlates(id)
  }

  const renderIconGrid = () => {
    if (!iconGrid) return
    const q = (iconSearch?.value ?? '').trim().toLowerCase()
    const matches = ICON_NAMES.filter((id) => !q || id.includes(q))
    if (iconCount) iconCount.textContent = `${matches.length} / ${ICON_NAMES.length}`
    if (iconEmpty) iconEmpty.hidden = matches.length > 0
    iconGrid.hidden = matches.length === 0
    if (!matches.length) {
      iconGrid.replaceChildren()
      return
    }
    if (!matches.includes(activeIcon)) activeIcon = matches[0]
    iconGrid.replaceChildren(...matches.map((id) => {
      const label = el('label', 'cx-icon-cell')
      const input = el('input', 'mb-sr')
      input.type = 'radio'
      input.name = 'cx-icon-specimen'
      input.value = id
      input.checked = id === activeIcon
      input.setAttribute('aria-label', id)
      input.addEventListener('change', () => selectIconSpecimen(id))
      label.append(input, createIcon(id, { size: activeIconSize }), el('span', null, id))
      return label
    }))
    selectIconSpecimen(activeIcon)
  }

  if (iconSizeBar) {
    const sizeBtns = $$('[data-icon-size]', iconSizeBar)
    mountSegment(iconSizeBar, {
      manageSelection: true,
      onSelect(index) {
        activeIconSize = Number(sizeBtns[index]?.dataset.iconSize) || 16
        renderIconGrid()
      },
    })
  }
  iconSearch?.addEventListener('input', renderIconGrid)
  iconCopyBtn?.addEventListener('click', async () => {
    const svg = new XMLSerializer().serializeToString(createIcon(activeIcon, { size: activeIconSize }))
    const ok = await copy(svg)
    clearTimeout(iconCopyTimer)
    iconCopyBtn.textContent = ok ? 'Copied' : 'Copy SVG'
    if (ok) iconCopyTimer = setTimeout(() => { iconCopyBtn.textContent = 'Copy SVG' }, 1600)
  })
  renderIconGrid()
}

// ---- Trace: where a control lands, and pick an element to find its controls ----------------------------
const TRACE = [
  ['button', '.mb-pill, .ms-mark, .ms-cta, .app-nav a, .ms-go, .cx-seg, .brand-behavior-btn'],
  ['size', '.mb-pill, .ms-mark, .ms-cta, .ms-seg, .cx-seg, .k-field input, .k-field select, .kit-searchbox input'],
  ['press', '.mb-pill, .ms-mark, .ms-ship a, .ms-door, .ms-rung, .brand-behavior-btn'],
  ['timing', '.mb-pill, .app-nav a, .kit-result-head, .k-switch-track'],
  ['stiffness', '.ms-seg, .cx-seg, .cx-tabs'], ['damping', '.ms-seg, .cx-seg, .cx-tabs'],
  ['meta', '.mb-meta, time, code, pre, .ms-ship span, .ms-foot, .ms-rung .n, .ms-rung .pr, .ms-rung .mt, .ms-door small, .ms-note, td.mono, td.num, .kit-seed, .k-badge, .om-badge, .om-facts dd, .om-facts dt, .cx-window-stats dd'],
  ['display', 'h1, h2, .mb-title, .is-display, .brand-use b, .cx-h, .ms-door strong, .ms-rung .nm, .kit-empty p, blockquote, .cx-card-t'],
  ['row', '.ms-ship a, .inbox-row, .om-table td, .kit-result-head, .cx-list li'],
  ['pad', '.ms-door, .ms-rung, .om-form, .cx-card, .cx-flow-stage, .brand-tile'],
  ['radius', '.ms-ship, .ms-door, .ms-rung, .om-table-wrap, .om-form, .om-facts, .mb-card, .sb-guide blockquote, .cx-window, .cx-flow-stage, .brand-tile'],
  ['elevation', '.ms-ship, .ms-door, .ms-rung, .om-table-wrap, .om-form, .mb-card, .kit-searchbox, .cx-flow-stage, .brand-tile'],
  ['stroke', '.ms-ship, .ms-rung, .inbox-row, .kit-result, .om-table-wrap, .om-form, .app-top, .ms-foot, .cx-sec, .mb-card, .brand-sec'],
  ['line', '.ms-ship, .ms-rung, .inbox-row, .kit-result, .om-table td, .om-form, .app-top, .ms-foot, .cx-sec, .mb-card, .cx-list li, .brand-sec'],
  ['measure', '.sb-guide p, .sb-standfirst, .om-sub-lede, .kit-detail p'],
  ['gap', '.ms-grid, .cx-grid, .kit-search, .om-form, .kit-try, .cx-row, .brand-behaviors'],
  ['margin', '.ms-main, .app-page, .ms-hdr, .app-top, .ms-foot'],
  ['accent', 'em, mark, .k-badge.is-warn, .k-badge.is-bad, .k-progress span, .mb-progress span, .inbox-row[data-status=new] .inbox-status, .inbox-row[data-status=stuck] .inbox-status, .kit-empty q'],
  ['surface', '.ms-ship, .ms-rung, .om-form, .om-table-wrap, .kit-searchbox, .om-facts div, .mb-card, .ms-foot, .ms-mark, .cx-window, .cx-flow-stage, .brand-tile'],
  ['body', 'p, li, label, .ms-ship b, .ms-lede, td.title, .inbox-title'],
  ['text', 'h1, h2, p, li, td, label, .ms-ship b'],
  ['canvas', '.ms-main, .app-page, .brand-colors [data-role=canvas]'],
]
const traceKey = (key) => {
  if (!key) return null
  const role = Object.keys(ROLES).find((r) => key.startsWith(r) && key !== r)
  if (role) return role
  return key.replace(/(Alpha)?[LD]$/, '').replace(/^lineAlpha$/, 'line')
}
let traced = []
function trace(key) {
  for (const n of traced) n.classList.remove('is-traced')
  traced = []
  const t = traceKey(key)
  const entry = TRACE.find(([k]) => k === t)
  if (!entry) { delete stage.dataset.trace; return }
  const view = viewPanels.find((p) => !p.hidden)?.closest('[data-app]')
  traced = $$(entry[1], view ?? stage).filter((n) => n.offsetParent !== null && !n.closest('[hidden]'))
  for (const n of traced) n.classList.add('is-traced')
  stage.dataset.trace = t
}
panel.addEventListener('pointerover', (e) => trace(e.target.closest('.kc')?.dataset.key))
panel.addEventListener('pointerleave', () => trace(null))
panel.addEventListener('focusin', (e) => trace(e.target.closest('.kc')?.dataset.key))
panel.addEventListener('focusout', () => trace(null))

let picking = false
function startPick() {
  picking = true
  stage.dataset.picking = ''
  say('Click an element on the page to jump to its controls. Escape cancels.')
}
function stopPick() {
  picking = false
  delete stage.dataset.picking
}
const TAB_OF = { color: 'color', type: 'type', space: 'space', buttons: 'buttons', field: 'field' }
page.addEventListener('click', (event) => {
  if (!picking) return
  event.preventDefault()
  event.stopPropagation()
  stopPick()
  const target = event.target
  const order = ['button', 'meta', 'display', 'row', 'body', 'radius']
  const hit = order.map((k) => TRACE.find(([t]) => t === k)).find(([, sel]) => target.closest(sel))
  const key = hit ? ({ button: 'button', meta: 'metaSize', display: 'displaySize', row: 'row', body: 'bodySize', radius: 'radius' })[hit[0]] : 'canvasL'
  const realKey = key === 'canvasL' && resolved === 'dark' ? 'canvasD' : key
  if (!panelOpen) setPanel(true)
  showTab(TAB_OF[SCHEMA[realKey].group])
  const c = controls[realKey]
  c.box.scrollIntoView({ block: 'center', behavior: motion.matches ? 'instant' : 'smooth' })
  ;(c.input ?? c.radios?.find((r) => r.checked) ?? c.radios?.[0])?.focus({ preventScroll: true })
  if (!motion.matches) c.box.animate([{ backgroundColor: 'color-mix(in srgb, var(--mb-accent) 18%, transparent)' }, { backgroundColor: 'transparent' }], { duration: 900, easing: 'ease-out' })
  say(`${SCHEMA[realKey].label}: the controls for what you picked.`)
}, true)
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && picking) { stopPick(); say('Pick cancelled.') }
})

new ResizeObserver(() => {
  doorSegment.sync(true)
  windowSegment.sync(true)
  cxTabs.sync(true)
  surface.measureCalm(true)
}).observe(stage)
motion.addEventListener('change', () => { render(state) })

showTab('page')
render(null)
// A phone shows the page first; the controls are one touch away.
setPanel(!phone.matches)

const faces = [
  '400 16px "IBM Plex Sans"', '500 16px "IBM Plex Sans"', '600 16px "IBM Plex Sans"',
  '400 16px "IBM Plex Mono"', '500 16px "IBM Plex Mono"',
  '400 16px "Instrument Serif"', 'italic 400 16px "Instrument Serif"',
]
Promise.allSettled(faces.map((face) => document.fonts.load(face))).then(() => {
  doorSegment.sync(true)
  windowSegment.sync(true)
  cxTabs.sync(true)
  surface.measureCalm(true)
})
