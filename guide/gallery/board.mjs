// One app's whole kit on one page: its tokens as they resolve, and every
// component in every state, live.
import { DEFAULT_SPRING, MOMENTS, mountKit, mountSegment, mountSoundToggle, onThemeChange, pop, shake } from './manaburn/kit.mjs'
import * as stories from './design/storyboard.mjs'

const { config, tokens, components } = await fetch('./gallery.json').then(response => response.json())
const { sound } = mountKit({ sound: { kind: config.sound } })
const find = selector => document.querySelector(selector)
function el(tag, className = '', ...children) {
  const node = document.createElement(tag)
  if (className) node.className = className
  node.append(...children)
  return node
}
// Strict pages take no style attributes, so each sample gets a rule of its own.
const sheet = new CSSStyleSheet()
document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
let count = 0
function styled(node, css) { node.dataset.sample = ++count; sheet.insertRule(`[data-sample="${count}"] { ${css} }`, sheet.cssRules.length); return node }
const style = getComputedStyle(document.documentElement), value = name => style.getPropertyValue(name).trim()

// ---- Identity
if (config.mark) find('#mark').append(Object.assign(new Image(), { src: './design/' + config.mark.replace(/^\.\//, ''), alt: '', className: 'board-mark' }))
find('#purpose').textContent = config.purpose
mountSoundToggle(find('#sound'), sound)
find('#still').addEventListener('change', ({ target }) => {
  if (target.checked) document.documentElement.dataset.mbMotion = 'still'
  else delete document.documentElement.dataset.mbMotion
})

// ---- Components. A state that breaks says so here and in the console, so the check fails.
const spaced = name => name.replace(/([a-z\d])([A-Z])/g, '$1 $2')
for (const name of components) {
  const { why, states } = stories[name], grid = el('div', 'board-states')
  for (const [state, render] of Object.entries(states)) {
    const host = el('div', 'board-specimen')
    host.dataset.mbSpecimen = ''
    grid.append(el('figure', 'board-state', el('figcaption', 'mb-meta', state), host))
    try {
      const made = await render(host, { sound })
      if (made instanceof Node) host.append(made)
      if (!host.childNodes.length) throw new Error('returned nothing to show')
    } catch (error) {
      console.error(`${name}, ${state}: ${error.message}`)
      host.replaceChildren(el('p', 'mb-notice mb-notice-bad', `This state didn’t render: ${error.message}`))
    }
  }
  const story = el('article', 'board-story', el('div', 'board-why', el('h3', '', spaced(name)), el('p', '', why)), grid)
  story.id = name
  find('#stories').append(story)
}

// ---- Color
const SLOTS = { canvas: 'Page', surface: 'Raised', 'surface-inset': 'Recessed', float: 'Floating', ink: 'Words', muted: 'Quiet words', line: 'Hairline', 'line-strong': 'Field edge', accent: 'Accent', 'accent-text': 'Accent words', 'accent-secondary': 'Second accent', 'cta-bg': 'Main button' }
const swatches = Object.entries(SLOTS).map(([slot, role]) => {
  const code = el('span', 'mb-meta')
  find('#swatches').append(el('div', 'board-swatch', styled(el('span', 'board-chip'), `background: var(--mb-${slot})`), el('span', '', role), code))
  return { code, slot }
})
const pairs = [['ink', 'canvas'], ['muted', 'canvas'], ['accent-text', 'canvas'], ['ink', 'surface'], ['muted', 'surface'], ['accent-text', 'surface'], ['cta-fg', 'cta-bg'], ['signal-fg', 'signal-bg'], ['ok-fg', 'ok-bg'], ['warn-fg', 'warn-bg'], ['bad-fg', 'bad-bg']].map(([fg, bg]) => {
  const ratio = el('strong'), node = styled(el('p', 'board-pair', ratio, el('span', '', `${fg} on ${bg}`)), `color: var(--mb-${fg}); background: var(--mb-${bg})`)
  find('#pairs').append(node)
  return { node, ratio }
})
const pen = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })
function pixel(color) { pen.clearRect(0, 0, 1, 1); pen.fillStyle = color; pen.fillRect(0, 0, 1, 1); return [...pen.getImageData(0, 0, 1, 1).data].slice(0, 3) }
const light = rgb => rgb.map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0)
function measure() {
  for (const { node, ratio } of pairs) {
    const css = getComputedStyle(node), [hi, lo] = [css.color, css.backgroundColor].map(color => light(pixel(color))).sort((a, b) => b - a), reading = (hi + .05) / (lo + .05)
    ratio.textContent = `${(Math.floor(reading * 10) / 10).toFixed(1)}:1${reading < 4.5 ? ' Too faint' : ''}`
  }
  for (const { code, slot } of swatches) code.textContent = '#' + pixel(getComputedStyle(code.parentElement.firstChild).backgroundColor).map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase() + ' ' + slot
}
for (const { name, value: raw, why } of tokens) {
  const from = raw.replace(/\s+/g, ' ')
  find('#reasons').append(el('div', '', el('dt', '', el('code', '', name)), el('dd', '', why, el('span', 'mb-meta', from))))
}
// Colors ease across a theme change, so read them once that settles.
let settle
onThemeChange(() => { clearTimeout(settle); settle = setTimeout(measure, 300) })
measure()

// ---- Type
const sample = config.voice ?? config.purpose
for (const [name, className, text] of [['Display', 'mb-text-display', config.name], ['Title', 'mb-title', config.name + ' today'], ['Body', '', sample], ['Meta', 'mb-meta', 'Updated 14:05, 3 of 12']]) {
  const line = el('span', className, text), note = el('span', 'mb-meta')
  find('#faces').append(el('div', '', el('dt', '', name, note), el('dd', '', line)))
  const css = getComputedStyle(line)
  note.textContent = `${css.fontFamily.split(',')[0].replaceAll(/["']/g, '')} ${css.fontWeight}, ${Math.round(parseFloat(css.fontSize))}px`
}

// ---- Space and shape
for (const step of ['fact', 'label', 'siblings', 'groups', 'sections', 'regions']) {
  find('#steps').append(el('div', 'board-step', styled(el('span', 'board-bar'), `inline-size: var(--mb-gap-${step})`), el('span', '', step), el('span', 'mb-meta', value(`--mb-gap-${step}`))))
}
for (const [name, css] of [['Card', 'border-radius: var(--mb-card-radius); border: var(--mb-hairline); background: var(--mb-surface); box-shadow: var(--mb-shadow)'], ['Button', 'border-radius: var(--mb-pill-radius); background: var(--mb-cta-bg); color: var(--mb-cta-fg)'], ['Recess', 'border-radius: var(--mb-card-radius); background: var(--mb-surface-inset)'], ['Float', 'border-radius: var(--mb-drawer-radius); background: var(--mb-float); box-shadow: var(--mb-shadow-float)']]) {
  find('#shapes').append(styled(el('div', 'board-shape', name), css))
}

// ---- Motion and sound
const spring = { ...DEFAULT_SPRING, ...config.spring }
mountSegment(find('#spring'), { spring, manageSelection: true })
find('#spring-note').textContent = `Leads at ${spring.leadingK}, trails at ${spring.trailingK}, damping ${spring.dampingRatio}`
find('#pop').addEventListener('click', ({ currentTarget }) => { pop(currentTarget); sound.play('confirm') })
find('#shake').addEventListener('click', ({ currentTarget }) => { shake(currentTarget); sound.play('error') })
const tracks = ['tint', 'press', 'lift', 'drawer'].map(name => {
  const dot = el('span', 'board-dot'), time = value(`--mb-${name}-time`)
  find('#tracks').append(el('span', '', name), el('span', 'board-track', dot), el('span', 'mb-meta', time))
  return { dot, duration: parseFloat(time) * (time.endsWith('ms') ? 1 : 1000) }
})
find('#run').addEventListener('click', () => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches || find('#still').checked
  for (const { dot, duration } of tracks) {
    dot.toggleAttribute('data-far')
    if (still) continue
    const [from, to] = dot.hasAttribute('data-far') ? ['0%', '100%'] : ['100%', '0%']
    dot.animate([{ insetInlineStart: from }, { insetInlineStart: to }], { duration, easing: value('--mb-ease-out') })
  }
})
const NAMES = { tap: 'Tap', settle: 'Settle', confirm: 'Confirm', chime: 'Good news', error: 'Not that' }
for (const name of MOMENTS) {
  const button = el('button', 'mb-pill mb-pill-secondary', NAMES[name] ?? name)
  button.type = 'button'
  button.dataset.mbSound = name // it plays its own sound, not the usual tap
  button.addEventListener('click', () => sound.play(name))
  find('#moments').append(button)
}
const hear = () => { find('#sound-note').textContent = sound.on ? 'Sound is on.' : 'Sound is off. Turn it on at the top to hear these.' }
sound.subscribe(hear)
hear()
