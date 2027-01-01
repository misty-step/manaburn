import { mountKit, mountSoundToggle, pop } from './manaburn/kit.mjs'
import config from './specimens/kit.json' with { type: 'json' }
import * as components from './specimens/components.mjs'

const $ = selector => document.querySelector(selector)
const root = document.documentElement
root.dataset.register = root.dataset.manaburnRegister = config.register
const kit = mountKit({ sound: config.sound })
const context = { ...kit, pop, motion: config.motion }
$('h1').textContent = config.name
$('#register').textContent = 'Design kit  /  ' + config.register
mountSoundToggle($('#sound'), kit.sound)
$('#press').addEventListener('click', () => pop($('#press'), config.motion))

function child(parent, tag, text) {
  const el = document.createElement(tag)
  el.textContent = text
  parent.append(el)
  return el
}

const sheet = new CSSStyleSheet()
document.adoptedStyleSheets.push(sheet)
const swatches = []
for (const role of ['brand', 'accent', 'accent-secondary', 'ink', 'muted', 'line', 'surface', 'canvas']) {
  const item = child($('#palette'), 'div', '')
  const sample = child(item, 'div', '')
  sheet.insertRule(`#palette > div:nth-child(${swatches.length + 1}) > div { background:var(--mb-${role}) }`)
  child(item, 'span', role)
  swatches.push({ sample, value: child(item, 'code', '') })
}
function measure() {
  for (const { sample, value } of swatches) value.textContent = getComputedStyle(sample).backgroundColor
  const type = id => {
    const { fontSize, fontFamily } = getComputedStyle($(id))
    return fontFamily.split(',')[0].replaceAll('"', '') + ' · ' + fontSize
  }
  $('#display').title = type('#display')
  $('#body').textContent = type('#body')
  $('#meta').textContent = type('#meta')
  const token = name => getComputedStyle(root).getPropertyValue('--mb-' + name)
  $('#timing').textContent = 'Press ' + token('press-time') + ' × ' + token('press-scale') +
    ' · Pop ' + config.motion.duration + 'ms'
}
kit.theme.subscribe(measure)
window.addEventListener('resize', measure)
measure()

for (const { name, why, states } of config.components) {
  const story = child($('#stories'), 'section', '')
  child(story, 'h2', name)
  child(story, 'p', why)
  const row = child(story, 'div', '')
  for (const state of states) {
    const cell = child(row, 'div', '')
    child(cell, 'span', state).className = 'mb-meta'
    const specimen = components[name](state, context)
    if (!(specimen instanceof Element)) throw new TypeError(name + ' must return an Element')
    cell.append(specimen)
  }
}
