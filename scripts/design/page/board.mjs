// @ts-check
import { mountKit, mountParticles, mountSoundToggle } from './manaburn/kit.mjs'
import brand from './brand.json' with { type: 'json' }
import * as components from './kit.mjs'

const $ = selector => document.querySelector(selector)
function add(parent, tag, text = '', className = '') {
  const node = document.createElement(tag)
  node.className = className
  node.textContent = text
  parent.append(node)
  return node
}

const options = { sound: brand.sound, env: window }
const kit = mountKit(options)
document.title = brand.name + ' · Storyboard'
$('h1').textContent = brand.name
$('#register').textContent = brand.register
$('#why').textContent = brand.why
mountSoundToggle($('#sound'), kit.sound)
const wave = mountParticles($('canvas'), 'wave', brand.motion)

const css = getComputedStyle(document.documentElement)
const token = name => css.getPropertyValue('--mb-' + name).trim()
const roles = new Set([...MAPPED_ROLES, 'accent-text', 'ink', 'muted', 'surface', 'canvas'])
const shared = token('brand') === token('accent')
for (const name of roles) {
  if (name === 'accent' && shared) continue
  if (!CSS.supports('color', token(name))) throw new Error('Invalid color token: --mb-' + name)
  const cell = add($('#palette'), 'div')
  add(cell, 'i', '', name)
  add(cell, 'span', name === 'brand' && shared ? 'brand / accent' : name, 'mb-meta')
}

const themes = document.querySelectorAll('[data-theme]')
function sync() {
  for (const button of themes) button.setAttribute('aria-pressed', String(button.getAttribute('data-theme') === kit.theme.resolved))
  wave.refresh()
}
for (const button of themes) button.addEventListener('click', () => kit.theme.set(button.getAttribute('data-theme')))
kit.theme.subscribe(sync)
sync()

// A real browsing context: media queries and viewport units follow the preset.
const sizes = document.querySelectorAll('[data-width]')
if (location.search === '?preset') $('nav').hidden = true
for (const button of sizes) button.addEventListener('click', () => {
  const reset = button.getAttribute('aria-pressed') === 'true'
  for (const item of sizes) item.setAttribute('aria-pressed', String(!reset && item === button))
  $('main').hidden = !reset
  const preview = $('#preview')
  preview.hidden = reset
  preview.replaceChildren()
  if (!reset) {
    const frame = add(preview, 'iframe')
    frame.title = button.textContent
    frame.width = button.getAttribute('data-width')
    frame.height = frame.width === '390' ? '844' : '900'
    frame.src = './index.html?preset'
  }
})

$('#feel').textContent = 'Press ' + token('press-time') + ' × ' + token('press-scale') +
  ' · Wave × ' + brand.motion.speed + ' · Tap ' + brand.sound.semis + ' st'
$('#motion').addEventListener('click', () => {
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches && brand.motion.speed) {
    $('#float').animate([{ transform: 'translateY(-1rem)' }, { transform: 'none' }],
      { duration: parseFloat(token('lift-time')) / brand.motion.speed, easing: token('ease-out') })
  }
})

for (const name of Object.keys(components)) {
  if (!Object.hasOwn(brand.stories, name)) throw new Error(name + ': missing storyboard entry and justification')
}
for (const [name, story] of Object.entries(brand.stories)) {
  if (typeof components[name] !== 'function') throw new Error(name + ': missing component export')
  const group = add($('#stories'), 'div')
  add(group, 'h3', name)
  add(group, 'p', story.why)
  const states = add(group, 'div', '', 'states')
  for (const [label, props] of Object.entries(story.states)) {
    const specimen = add(states, 'div')
    add(specimen, 'span', label, 'mb-meta')
    const node = components[name](props, kit)
    if (!(node instanceof HTMLElement) || node.parentNode) throw new Error(name + ': return a fresh element')
    specimen.append(node)
  }
}
for (const element of document.querySelectorAll('.states > div > :last-child')) {
  const box = element.getBoundingClientRect()
  if (!box.width || !box.height || !element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) {
    throw new Error('Invisible specimen: ' + element.previousElementSibling.textContent)
  }
}
document.documentElement.dataset.storyboard = 'ready'
