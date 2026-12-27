// One theme controller, one palette for every page.
import '../interaction.mjs'
import { createTheme } from '/src/theme.mjs'
import { createPaletteStore } from '/src/palette.mjs'
import { createIcon } from '/src/icons.mjs'

export const theme = createTheme()
export const store = document.querySelector('script[src="/src/palette-init.js"]') ? createPaletteStore() : null

const button = document.querySelector('.shell-theme')
const device = matchMedia('(prefers-color-scheme: dark)')
const names = { system: 'matches your device', light: 'light', dark: 'dark' }
function nextTheme() {
  const preferred = device.matches ? 'dark' : 'light'
  if (theme.preference === 'system') return preferred === 'dark' ? 'light' : 'dark'
  return theme.preference === preferred ? 'system' : preferred
}
function draw() {
  const now = theme.preference, next = nextTheme()
  button.title = `Theme: ${names[now]}. Switch to ${next === 'system' ? 'your device’s setting' : next}`
  button.setAttribute('aria-label', button.title)
  button.replaceChildren(createIcon(now, { size: 18 }))
}
if (button) {
  button.addEventListener('click', () => theme.set(nextTheme()))
  theme.subscribe(draw)
  device.addEventListener('change', draw)
  draw()
}
const index = document.querySelector('#shell-index')
const narrow = matchMedia('(max-width: 760px)')
function fitMenu() {
  index?.toggleAttribute('popover', narrow.matches)
}
fitMenu()
narrow.addEventListener('change', fitMenu)
index?.addEventListener('click', event => {
  if (event.target.closest('a') && index.matches(':popover-open')) index.hidePopover()
})

// A row of choices too long for a phone keeps the chosen one in view.
for (const row of document.querySelectorAll('.pagebar .choice')) {
  const show = () => {
    const here = row.querySelector('[aria-current]')
    if (here && row.scrollWidth > row.clientWidth) row.scrollTo({ left: here.offsetLeft - row.offsetLeft - (row.clientWidth - here.offsetWidth) / 2, behavior: 'instant' })
  }
  new MutationObserver(show).observe(row, { subtree: true, attributeFilter: ['aria-current'] })
  show()
}

// In a bar that lists this page's sections, the one being read is marked.
const part = jump => document.getElementById(decodeURIComponent(jump.hash.slice(1)))
const jumps = [...document.querySelectorAll('.pagebar .choice > a[href^="#"]')].filter(part)
if (jumps.length) {
  const mark = here => {
    for (const jump of jumps) {
      if (jump !== here) jump.removeAttribute('aria-current')
      else if (!jump.hasAttribute('aria-current')) {
        jump.setAttribute('aria-current', 'true')
      }
    }
  }
  const find = () => {
    const line = Math.min(innerHeight * .4, 360)
    const passed = jumps.filter(jump => part(jump)?.getBoundingClientRect().top <= line)
    mark(passed.at(-1) ?? jumps[0])
  }
  let queued = 0
  addEventListener('scroll', () => { queued ||= requestAnimationFrame(() => { queued = 0; find() }) }, { passive: true })
  addEventListener('resize', find)
  find()
}
