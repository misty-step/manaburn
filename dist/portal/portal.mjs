import brand from '../brand/brand.json' with { type: 'json' }
import { createTheme, THEME_MODES } from '../src/theme.mjs'
import { createCadenceMark } from '../src/brand.mjs'
import { mountPrint } from '../src/print.mjs'
import { mountCapsule, mountDrawer, mountPillBar, mountRouteShell } from '../src/navigation.mjs'

const $ = selector => document.querySelector(selector)
const kit = brand.$extensions['io.mistystep.manaburn']
const manifest = new URL('../brand/brand.json', import.meta.url)
const theme = createTheme()
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const chapters = [...document.querySelectorAll('article')]
const shell = mountRouteShell($('main'))
const drawer = $('#drawer nav')
for (const item of $('#chapters').children) drawer.append(item.cloneNode(true))
mountDrawer($('#index'), $('#drawer'))
mountCapsule($('#tools'), $('#links'))

let current, print, color = 'accent'
function route() {
  // #brand addresses the portal as a whole, so it opens on chapter one.
  const hash = location.hash.slice(1)
  const next = chapters.find(item => item.id === hash) || (hash === 'brand' ? chapters[0] : $('#imagery'))
  function render() {
    current = next
    for (const [i, item] of chapters.entries()) {
      item.hidden = item !== current
      item.querySelector('section').dataset.folio = 'Misty Step  /  0' + (i+1) + ' of 07'
    }
    for (const link of document.querySelectorAll('#chapters a, #drawer a')) {
      if (link.hash === '#' + next.id) link.setAttribute('aria-current','page')
      else link.removeAttribute('aria-current')
    }
    document.title = next.querySelector('h1').textContent + ' · Brand Portal · Misty Step'
    if (next.id === 'imagery') loadPrint()
    else { print?.destroy(); print = null }
  }
  if (!current) render()
  else shell.show(render, chapters.indexOf(next) - chapters.indexOf(current))
}
window.addEventListener('hashchange', route)

function repaint() {
  const mode = theme.preference
  $('#theme').textContent = mode[0].toUpperCase() + mode.slice(1)
  $('#theme').setAttribute('aria-label', 'Theme, ' + mode + '. Cycle theme')
  const path = new URL(kit.logos[theme.resolved], manifest)
  $('#mark').src = path
  $('#download').href = path
  showColor(color)
  print?.refresh()
}
$('#theme').onclick = () => theme.set(THEME_MODES[(THEME_MODES.indexOf(theme.preference)+1) % THEME_MODES.length])
theme.subscribe(repaint)
$('#size').oninput = e => {
  $('#mark').width = $('#mark').height = Number(e.target.value)
  $('#pixels').textContent = e.target.value + ' px'
}

const sheet = new CSSStyleSheet()
document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
for (const key of ['canvas','surface','ink','muted','accent','accent-text']) {
  const button = document.createElement('button')
  button.textContent = key
  button.onclick = () => showColor(key)
  const text = ['canvas','surface'].includes(key) ? 'ink' : 'canvas'
  sheet.insertRule('.mb #swatches button:nth-child(' + ($('#swatches').childElementCount+1) + ') { background: var(--mb-' + key + '); color: var(--mb-' + text + ') }')
  $('#swatches').append(button)
}
function showColor(key) {
  color = key
  const { hex, components } = brand.color[theme.resolved][key].$value
  $('#value').textContent = hex + ' · oklch(' + components.map(x => +x.toFixed(4)).join(' ') + ')'
  for (const button of $('#swatches').children) button.setAttribute('aria-pressed', button.textContent === key)
}
function typeset() {
  $('#faces').replaceChildren()
  for (const [role, spec] of Object.entries(brand.type)) {
    if (!spec.$value) continue
    const line = document.createElement('div')
    const label = document.createElement('small')
    label.textContent = role + ' / ' + spec.$value[0]
    line.append(label, $('#sample').value || 'Aa')
    $('#faces').append(line)
  }
}
$('#sample').oninput = typeset
typeset()

const subjects = {
  moth: ['halftone-specimen', 'A moth with patterned wings', 'Fig. 01 / Moth'],
  bridge: ['woodblock-scene', 'A walker crossing a high mountain bridge', 'Fig. 02 / Crossing'],
}
const notes = {
  am: 'On a regular screen, dots grow as the ink deepens.',
  fm: 'Each dot stays the same size. Darker areas gather more dots.',
  bayer: 'A repeating four-by-four pattern turns shades into solid squares.',
  atkinson: 'Each square passes part of its error to six neighbors. Watch the edges sharpen.',
  particles: 'Change the subject to send each particle to a new position.',
}
const forces = { blend: kit.canvas.forces, ripple: { ripple: 2 }, curl: { ripple: 0, curl: 1 },
  lens: { ripple: 0, lens: 2 }, none: { ripple: 0 } }
let paused = false, request = 0
$('#process').value = kit.canvas.process
function controls() {
  const reduced = motion.matches
  $('#note').textContent = notes[$('#process').value]
  $('#pause').disabled = reduced
  $('#pause').textContent = reduced ? 'Reduced motion' : paused ? 'Play' : 'Pause'
  $('#force').disabled = reduced
  $('#poke').hidden = reduced || !forces[$('#force').value].ripple
  $('#poke').disabled = paused
  $('#hint').textContent = reduced || paused || $('#force').value === 'none' ? 'Still' :
    $('#force').value === 'curl' ? 'Curl flow' : 'Touch the print'
}
async function loadPrint() {
  const ticket = ++request
  const [file, alt, caption] = subjects[$('#subject').value]
  const image = new Image()
  image.src = '../atlas/art/' + file + '.webp'
  await image.decode()
  if (ticket !== request || current.id !== 'imagery') return
  const source = document.createElement('canvas')
  const w = source.width = 960, h = source.height = 616
  const context = source.getContext('2d')
  const scale = Math.max(w / image.width,h / image.height)
  context.drawImage(image,(w-image.width*scale)/2,(h-image.height*scale)/2,image.width*scale,image.height*scale)
  const pixels = context.getImageData(0,0,w,h).data
  const tone = (x,y) => {
    const i = (Math.round(x*(w-1)) + w*Math.round(y*(h-1)))*4
    return (220 - (.21*pixels[i]+.72*pixels[i+1]+.07*pixels[i+2]))/195
  }
  $('canvas').setAttribute('aria-label',alt)
  $('#plate').textContent = caption
  if (print) print.setTone(tone)
  else print = mountPrint($('canvas'), { ...kit.canvas, tone, process: $('#process').value,
    forces: forces[$('#force').value], paused })
}
$('#subject').onchange = loadPrint
$('#process').onchange = e => { print?.setProcess(e.target.value); controls() }
$('#force').onchange = e => { print?.setForces(forces[e.target.value]); controls(); print?.poke() }
$('#pause').onclick = () => { paused = !paused; print?.pause(paused); controls() }
$('#poke').onclick = () => print?.poke(.4,.43)
motion.addEventListener('change',controls)
controls()

$('#density').value = kit.density
$('#panel').dataset.mbDensity = kit.density
$('#density').onchange = e => { $('#panel').dataset.mbDensity = e.target.value }
function selectJob(index) {
  const [status,title] = [['Printing · 4 of 12','The crossing'],['Ready to bind','Moths of the valley'],['Sent yesterday','Field notes']][index]
  $('#job').setAttribute('aria-labelledby', $('[role=tab][aria-selected=true]').id)
  $('#status').replaceChildren(status)
  if (!index && kit.loader === 'cadence') $('#status').prepend(createCadenceMark())
  $('#job-title').textContent = title
}
mountPillBar($('.mb-segment'),selectJob)
selectJob(0)

const edited = $('blockquote').textContent
$('#edit').onclick = () => {
  const draft = $('blockquote').textContent === edited
  $('blockquote').textContent = draft ? 'Something went wrong. Please try again later.' : edited
  $('#version').textContent = draft ? 'First draft' : 'Edited'
  $('#edit').textContent = draft ? 'Show edit' : 'Show first draft'
}
repaint()
route()
