// A brief with no stylesheet of its own. Everything visible comes from Manaburn.
import { mountManaburn, isReducedMotion, onThemeChange, readVizTokens } from '/manaburn/index.mjs'

mountManaburn()

const $ = id => document.getElementById(id)

// Bar lengths live in a constructed sheet, so a strict content policy allows them.
const lengths = new CSSStyleSheet()
lengths.replaceSync(Object.entries({ valve: 100, right: 97, left: 62, pilot: .4 }).map(([id, share]) => `#bar-${id} { --mb-bar: ${share} }`).join('\n'))
document.adoptedStyleSheets.push(lengths)

// SVG reads the tokens straight from CSS and follows the theme by itself.
const ink = new CSSStyleSheet()
ink.replaceSync(`
  #schematic { margin: 0; }
  #schematic svg { display: block; inline-size: 100%; }
  #schematic path { fill: none; stroke: var(--mb-viz-wire); stroke-width: 2; }
  #schematic path.weak { stroke: var(--mb-viz-caution); stroke-width: 4; stroke-dasharray: 3 5; }
  #schematic rect { fill: var(--mb-canvas); stroke: var(--mb-viz-primary); stroke-width: 2; }
  #schematic text { fill: var(--mb-ink); font: 500 17px var(--mb-sans); }
  #schematic text.quiet { fill: var(--mb-viz-label-muted); font: 400 16px var(--mb-mono); }
  @media (max-width: 40rem) { #schematic text { font-size: 28px; } #schematic text.quiet { font-size: 26px; } }
  #curve { display: block; inline-size: 100%; block-size: min(38svh, 360px); }
`)
document.adoptedStyleSheets.push(ink)
const draw = (tag, attrs, text = '') => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value)
  node.textContent = text
  $('schematic').querySelector('svg').append(node)
}
draw('path', { d: 'M150 110H260V174H420' })
draw('path', { d: 'M260 110V40H420', class: 'weak' })
for (const [x, y, name, share] of [[10, 82, 'Valve', '100%'], [420, 12, 'Left', '62%'], [420, 146, 'Right', '97%']]) {
  draw('rect', { x, y, width: 140, height: 56 })
  draw('text', { x: x + 14, y: y + 37 }, name)
  draw('text', { x: x + 14, y: y + 82, class: 'quiet' }, share)
}

// One tray for whichever part is picked. A failed reading says so, and trying again recovers.
const PARTS = { left: { name: 'Left burner', last: '62% at 14:20' }, right: { name: 'Right burner', last: '97% at 14:22' } }
let part = null, tries = 0
function show(text, tone) {
  const well = $('tray-reading'), sheet = tone ? `#tray-reading { background: var(--mb-${tone}-bg); color: var(--mb-${tone}-fg); }` : ''
  well.textContent = text
  toneSheet.replaceSync(sheet)
}
const toneSheet = new CSSStyleSheet()
document.adoptedStyleSheets.push(toneSheet)
function pick(next) {
  part = next
  tries = 0
  for (const button of $('parts').children) button.setAttribute('aria-pressed', String(button.dataset.part === part))
  $('tray').hidden = !part
  if (!part) return
  $('tray-name').textContent = PARTS[part].name
  $('read').firstChild.textContent = 'Read the sensor'
  show('Last reading ' + PARTS[part].last)
}
$('parts').addEventListener('click', ({ target }) => { const next = target.closest('button')?.dataset.part; if (next) pick(next === part ? null : next) })
$('close').addEventListener('click', () => { const from = part; pick(null); $('parts').querySelector(`[data-part=${from}]`).focus() })
$('read').addEventListener('click', () => {
  // The left sensor needs a second try, to show the way back from a failure.
  if (part === 'left' && !tries++) {
    show('The left sensor did not answer. Check its plug, then read it again.', 'bad')
    $('read').firstChild.textContent = 'Read it again'
  } else {
    show(PARTS[part].name + ' reads ' + PARTS[part].last.split(' ')[0] + ' now', 'ok')
    $('read').firstChild.textContent = 'Read the sensor'
  }
})

// A canvas cannot read CSS. It asks for the colors, and asks again when they change.
const canvas = $('curve'), pen = canvas.getContext('2d')
let hour = 2, shown = 2, frame = 0
function paint() {
  const color = readVizTokens(canvas), W = canvas.clientWidth, H = canvas.clientHeight, scale = devicePixelRatio
  canvas.width = W * scale
  canvas.height = H * scale
  pen.scale(scale, scale)
  const x = h => 12 + h / 8 * (W - 130), y = heat => H - 28 - heat * (H - 60)
  const line = (heat, stroke, name) => {
    pen.beginPath()
    for (let h = 0; h <= shown + .001; h += .1) pen.lineTo(x(h), y(heat(h)))
    pen.strokeStyle = stroke
    pen.lineWidth = 3
    pen.stroke()
    pen.fillStyle = stroke
    pen.fillText(name, x(shown) + 8, y(heat(shown)) + 5)
  }
  pen.font = '500 15px "IBM Plex Sans", sans-serif'
  pen.strokeStyle = color.wire
  pen.lineWidth = 1
  pen.strokeRect(x(0), y(1), x(8) - x(0), y(0) - y(1))
  line(h => 1 - Math.exp(-h / 2.4), color.primaryInk, 'Right shelf')
  line(h => .84 * (1 - Math.exp(-h / 2.4)) - .02 * h, color.caution, 'Left shelf')
  pen.fillStyle = color.labelMuted
  pen.fillText(Math.round(shown) + ' hours', x(0), H - 6)
}
function step() {
  frame = 0
  shown = isReducedMotion(canvas) || Math.abs(hour - shown) < .02 ? hour : shown + (hour - shown) * .16
  paint()
  if (shown !== hour) frame = requestAnimationFrame(step)
}
const wake = () => { frame ||= requestAnimationFrame(step) }
onThemeChange(wake, canvas)
new ResizeObserver(wake).observe(canvas)
const steps = new IntersectionObserver(entries => {
  const seen = entries.filter(entry => entry.isIntersecting).at(-1)
  if (seen) { hour = Number(seen.target.dataset.hour); wake() }
}, { rootMargin: '-55% 0px -35%' })
document.querySelectorAll('.mb-scrolly-step').forEach(node => steps.observe(node))
