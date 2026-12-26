// One theme controller, one palette and one flock of birds for every page.
import { createTheme } from '/src/theme.mjs'
import { createPaletteStore } from '/src/palette.mjs'
import { createIcon } from '/src/icons.mjs'
import { mountGlyph } from '/src/glyphs.mjs'

export const theme = createTheme()
export const store = createPaletteStore()

const button = document.querySelector('.shell-theme'), NEXT = { system: 'light', light: 'dark', dark: 'system' }
const NAME = { system: 'matches your device', light: 'light', dark: 'dark' }
const toggle = document.documentElement.hasAttribute('data-theme-toggle')
const nextTheme = () => toggle ? (theme.resolved === 'light' ? 'dark' : 'light') : NEXT[theme.preference]
function draw() {
  const now = toggle ? theme.resolved : theme.preference
  button.setAttribute('aria-label', `Theme: ${NAME[now]}. Switch to ${nextTheme() === 'system' ? 'your device’s setting' : nextTheme()}`)
  button.title = `Theme: ${NAME[now]}`
  button.replaceChildren(createIcon(now, { size: 18 }))
}
if (button) {
  button.addEventListener('click', () => theme.set(nextTheme()))
  theme.subscribe(draw); draw()
}
const index = document.querySelector('#shell-index')
index?.addEventListener('click', event => { if (event.target.closest('a')) index.hidePopover() })

const sky = document.querySelector('#shell-flock')
if (sky) mountGlyph(sky, { form: 'murmur', count: 520, energy: .5, tempo: .7 })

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
