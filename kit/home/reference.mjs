import { theme } from '../shell/shell.mjs'
import { contrast } from '/src/color.mjs'
import { mountSegmentedTabs } from '/src/controls.mjs'
import { createIcon, ICON_NAMES } from '/src/icons.mjs'
import { mountViewTabs } from '/src/navigation.mjs'
import { semanticStatus, STATUS_WORDS } from '/src/status.mjs'

const $ = id => document.getElementById(id)
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const narrow = matchMedia('(max-width: 800px)')
const title = word => word[0].toUpperCase() + word.slice(1).replaceAll('-', ' ')
const pressed = (button, on) => button.setAttribute('aria-pressed', String(on))
const tabs = ['#kit', '#kit-press', '#kit-motion', '#kit-icons']
const views = mountViewTabs($('kit-tabs'), $('kit-panels'), {
  onSelect(index) {
    history.replaceState(history.state, '', tabs[index])
  },
})
function openReference() {
  const index = tabs.indexOf(location.hash)
  if (index < 0) return
  views.select(index)
  $('kit').scrollIntoView()
}
openReference()
addEventListener('hashchange', openReference)

function appearance() {
  for (const button of $('kit-theme').children) pressed(button, button.value === theme.preference)
}
for (const button of $('kit-theme').children) button.onclick = () => theme.set(button.value)
theme.subscribe(appearance)
appearance()

// A native popover keeps the grid at the same scroll position on a phone.
// On wide screens the very same inspector stays beside the choices.
function inspector(id, group) {
  const panel = $(id)
  function sync() {
    panel.popover = narrow.matches ? 'auto' : null
    for (const button of $(group).children) {
      button.popoverTargetElement = narrow.matches ? panel : null
    }
  }
  narrow.addEventListener('change', sync)
  sync()
}

const examples = [
  ['fleet', 'Preview build', 'Compiling the navigation shell.', 'The last build stays online.', 'running'],
  ['shield', 'Release checks', 'All 28 release checks passed.', 'The branch is ready to merge.', 'verified'],
  ['eval', 'Design review', 'Two layouts need another look.', 'Review both before approval.', 'needs-you'],
  ['trace', 'Trace export', 'The server stopped responding.', 'Retry from the last checkpoint.', 'failed'],
  ['capture', 'Capture session', 'No recording is in progress.', 'Pick a window to start.', 'idle'],
]
const word = $('status-word'), tone = $('status-tone'), badge = $('kit-badge')
for (const [name, words] of Object.entries(STATUS_WORDS)) {
  tone.add(new Option(title(name), name))
  const group = document.createElement('optgroup')
  group.label = title(name)
  for (const value of words) group.append(new Option(title(value), value))
  word.add(group)
}

// Measure the actual painted pair, including color-mix() in nested themes.
const swatch = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
function hex(color) {
  swatch.fillStyle = color
  swatch.fillRect(0, 0, 1, 1)
  return '#' + [...swatch.getImageData(0, 0, 1, 1).data.slice(0, 3)].map(v => v.toString(16).padStart(2, '0')).join('')
}
function measure() {
  const { color, backgroundColor } = getComputedStyle(badge)
  $('badge-ratio').value = contrast(hex(color), hex(backgroundColor)).toFixed(2) + ':1'
}
let current = 0, format = 'html'
for (const button of $('badge-format').children) button.onclick = () => {
  format = button.value
  for (const option of $('badge-format').children) pressed(option, option === button)
  renderBadge()
}
function renderBadge() {
  const normalized = semanticStatus(word.value, tone.value)
  badge.dataset.tone = normalized
  badge.value = title(word.value)
  $('kit-tone').textContent = 'Tone: ' + normalized
  const modifier = normalized === 'good' ? 'ok' : normalized
  const override = tone.value ? `, '${tone.value}'` : ''
  $('badge-code').textContent = {
    html: `<span class="mb-badge"\n      data-tone="${normalized}">\n  ${badge.value}\n</span>`,
    class: `<span class="mb-badge mb-badge-${modifier}">\n  ${badge.value}\n</span>`,
    js: `import { semanticStatus } from\n  '@misty-step/manaburn'\n\nbadge.dataset.tone =\n  semanticStatus('${word.value}'${override})`,
  }[format]
  $('restore-badge').disabled = word.value === examples[current][4] && !tone.value
  measure()
}
function inspect(index) {
  current = index
  word.value = examples[index][4]
  tone.value = ''
  $('badge-source').textContent = examples[index][1]
  for (const [i, row] of [...$('kit-rows').children].entries()) pressed(row, i === current)
  renderBadge()
}
examples.forEach(([icon, name, first, second, status], index) => {
  const row = document.createElement('button')
  row.className = 'mb-tray-item mb-rule-row'
  row.type = 'button'
  const text = document.createElement('span')
  const heading = document.createElement('strong')
  heading.append(createIcon(icon, { size: 20 }), name)
  text.append(heading, first + ' ', document.createElement('br'), second)
  const tag = document.createElement('span')
  tag.className = 'mb-badge'
  tag.dataset.tone = semanticStatus(status)
  tag.textContent = title(status)
  row.append(text, tag)
  row.onclick = () => inspect(index)
  $('kit-rows').append(row)
})
word.onchange = tone.onchange = renderBadge
$('restore-badge').onclick = () => inspect(current)
theme.subscribe(measure)
inspect(0)
inspector('badge-inspector', 'kit-rows')

// Read the space off the page: from each row's edge to the nearest letter or mark inside it.
function clearance() {
  const gaps = [...document.querySelectorAll('#kit-room :is(.mb-lit-row, summary)')].flatMap(row => {
    const edge = row.getBoundingClientRect(), inside = document.createRange()
    inside.selectNodeContents(row)
    return [...inside.getClientRects()].filter(box => box.width).flatMap(box => [box.left - edge.left, edge.right - box.right])
  })
  if (gaps.length) $('room-clear').value = Math.round(Math.min(...gaps)) + ' px'
}
new ResizeObserver(clearance).observe($('kit-room'))
$('room-text').onchange = () => {
  $('kit-room').toggleAttribute('data-large', $('room-text').checked)
  clearance()
}

// Observe the CSS press rather than synthesizing a different movement for the meter.
mountSegmentedTabs($('sample-tabs'))
let count = 0
$('press-count').onclick = () => { $('press-count').textContent = 'Presses: ' + ++count }
$('reset-count').onclick = () => { count = 0; $('press-count').textContent = 'Count presses' }
$('pin').onclick = () => {
  const pinned = $('pin').getAttribute('aria-pressed') !== 'true'
  pressed($('pin'), pinned)
  $('pin').querySelector('span').textContent = pinned ? 'Unpin item' : 'Pin item'
}
const press = getComputedStyle($('press-count'))
$('press-depth').textContent = press.getPropertyValue('--mb-press-scale').trim() + '× in ' + press.getPropertyValue('--mb-press-time').trim()
let frame
$('press-bench').addEventListener('transitionrun', event => {
  if (event.propertyName !== 'scale') return
  cancelAnimationFrame(frame)
  function read() {
    const scale = parseFloat(getComputedStyle(event.target).scale) || 1
    $('press-scale').value = scale.toFixed(3)
    $('press-state').textContent = event.target.matches(':active') ? 'Pressed' : scale < 1 ? 'Returning' : 'At rest'
    if (event.target.getAnimations().some(a => a.transitionProperty === 'scale')) frame = requestAnimationFrame(read)
  }
  read()
})

// Plot the shipping token. Linear time on x and eased progress on y reproduce
// its exact path; a replay interrupts the previous run instead of queuing it.
const ease = getComputedStyle($('kit')).getPropertyValue('--mb-ease-out').trim()
const [x1, y1, x2, y2] = ease.slice(ease.indexOf('(') + 1, -1).split(',').map(Number)
$('curve-line').setAttribute('d', `M0 160C${x1 * 300} ${160 - y1 * 160} ${x2 * 300} ${160 - y2 * 160} 300 0`)
$('curve-code').textContent = `--mb-ease-out:\n  ${ease};\n\ntransition: inline-size\n  var(--mb-press-time) var(--mb-ease-out);`
const bars = [...$('curve-tracks').querySelectorAll('.mb-bar-fill')]
let playback = []
function stop() {
  for (const animation of playback) animation.cancel()
  playback = []
}
$('replay-curve').onclick = () => {
  stop()
  const duration = $('slow-curve').checked ? 640 : 160
  const run = (node, from, to, easing) => playback.push(node.animate([from, to], { duration, easing }))
  bars.forEach((bar, i) => run(bar, { scale: '0 1' }, { scale: '1 1' }, i ? 'linear' : ease))
  run($('curve-point'), { translate: '-300px' }, { translate: '0px' }, 'linear')
  run($('curve-point'), { transform: 'translateY(160px)' }, { transform: 'translateY(0)' }, ease)
}
function preference() {
  stop()
  cancelAnimationFrame(frame)
  $('press-scale').value = '1.000'
  $('press-state').textContent = reduced.matches ? 'Reduced motion' : 'At rest'
  $('replay-curve').disabled = $('slow-curve').disabled = reduced.matches
  $('motion-state').textContent = reduced.matches ? 'Reduced motion is on. The bars show their final values.' : ''
}
reduced.addEventListener('change', preference)
preference()

// Every exported name is inspectable, including aliases. Keep focus in the
// search field and the same grid buttons in place when changing size.
const sizes = [16, 20, 24]
let selected = 'fleet', size = 20
const grid = $('icon-grid'), search = $('icon-search')
const first = ['fleet', 'trace', 'status-live', 'scry', 'capture', 'eval', 'shield', 'radar-off', 'grid', 'model', 'tools', 'curve']
function inspectIcon(name) {
  selected = name
  for (const cell of grid.children) pressed(cell, cell.value === name)
  $('icon-inspector').hidden = !name
  if (!name) return
  $('icon-name').textContent = name
  $('icon-large').replaceChildren(createIcon(name, { size: 80 }))
  for (const proof of document.querySelectorAll('.kit-proofs > div')) {
    proof.replaceChildren(proof.firstChild, ...sizes.map(px => createIcon(name, { size: px, label: name + ' at ' + px + ' px' })))
  }
  $('icon-code').textContent = `import { createIcon } from\n  '@misty-step/manaburn'\n\ncreateIcon('${name}', { size: ${size} })`
}
for (const name of [...first, ...ICON_NAMES.filter(name => !first.includes(name)).sort()]) {
  const cell = document.createElement('button')
  cell.type = 'button'
  cell.value = name
  cell.append(createIcon(name, { size }), name)
  cell.setAttribute('aria-label', 'Inspect ' + name + ' icon')
  cell.onclick = () => inspectIcon(name)
  grid.append(cell)
}
inspector('icon-inspector', 'icon-grid')
function filter() {
  const query = search.value.trim().toLowerCase().replace(/[\s_]+/g, '-')
  const results = []
  for (const cell of grid.children) {
    cell.hidden = !cell.value.includes(query)
    if (!cell.hidden) results.push(cell.value)
  }
  $('icon-total').value = results.length + ' / ' + ICON_NAMES.length
  $('no-icons').hidden = results.length !== 0
  inspectIcon(results.includes(selected) ? selected : results[0])
}
for (const choice of $('icon-size').children) choice.onclick = () => {
  size = Number(choice.value)
  for (const button of $('icon-size').children) pressed(button, button === choice)
  for (const cell of grid.children) cell.firstChild.replaceWith(createIcon(cell.value, { size }))
  inspectIcon(selected)
}
search.oninput = filter
$('no-icons').querySelector('button').onclick = () => { search.value = ''; filter(); search.focus() }
filter()
