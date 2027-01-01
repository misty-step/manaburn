import { createIcon, mountKit } from './manaburn/kit.mjs'

const { theme } = mountKit()
const frame = document.querySelector('iframe')
const preview = document.querySelector('#preview')
const sheet = new CSSStyleSheet()
document.adoptedStyleSheets.push(sheet)
const active = (button, on) => {
  button.setAttribute('aria-pressed', String(on))
  button.classList.toggle('mb-pill-ghost', !on)
}
const themes = document.querySelectorAll('[data-theme]')
for (const button of themes) {
  button.prepend(createIcon(button.dataset.theme === 'light' ? 'sun' : 'moon'))
  button.addEventListener('click', () => theme.borrow(button.dataset.theme))
}
function sync() {
  for (const button of themes) active(button, button.dataset.theme === theme.resolved)
  frame.contentDocument?.[Symbol.for('manaburn.kit')]?.theme.borrow(theme.preference)
}
theme.subscribe(sync)
frame.addEventListener('load', sync)
sync()

// Give media queries a real layout viewport; fit the result without clipping it.
let selected
const sizes = document.querySelectorAll('[data-width]')
function fit() {
  const width = selected ?? (preview.clientWidth < 760 ? 390 : 1440)
  const scale = Math.min(1, preview.clientWidth / width)
  sheet.replaceSync(`iframe { width: ${width}px; height: ${Math.floor(preview.clientHeight / scale)}px; transform: scale(${scale}); }`)
  for (const button of sizes) active(button, +button.dataset.width === width)
}
for (const button of sizes) button.addEventListener('click', () => { selected = +button.dataset.width; fit() })
new ResizeObserver(fit).observe(preview)
fit()
