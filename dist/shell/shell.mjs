// One theme controller, one palette and one flock of birds for every page.
import { createTheme } from '/src/theme.mjs'
import { createPaletteStore } from '/src/palette.mjs'
import { createIcon } from '/src/icons.mjs'
import { mountGlyph } from '/src/glyphs.mjs'

export const theme = createTheme()
export const store = createPaletteStore()

const button = document.querySelector('.shell-theme'), NEXT = { system: 'light', light: 'dark', dark: 'system' }
const NAME = { system: 'matches your device', light: 'light', dark: 'dark' }
function draw() {
  const now = theme.preference
  button.setAttribute('aria-label', `Theme: ${NAME[now]}. Switch to ${now === 'dark' ? 'your device’s setting' : NEXT[now]}`)
  button.title = `Theme: ${NAME[now]}`
  button.replaceChildren(createIcon(now, { size: 18 }))
}
if (button) {
  button.addEventListener('click', () => theme.set(NEXT[theme.preference]))
  theme.subscribe(draw); draw()
}
const index = document.querySelector('#shell-index')
index?.addEventListener('click', event => { if (event.target.closest('a')) index.hidePopover() })

const sky = document.querySelector('#shell-flock')
if (sky) mountGlyph(sky, { form: 'murmur', count: 520, energy: .5, tempo: .7 })

// In a bar that lists this page's sections, the one being read is marked.
const part = jump => document.getElementById(decodeURIComponent(jump.hash.slice(1)))
const jumps = [...document.querySelectorAll('.pagebar .choice > a[href^="#"]')].filter(part)
if (jumps.length) {
  const mark = here => {
    for (const jump of jumps) {
      if (jump !== here) jump.removeAttribute('aria-current')
      else if (!jump.hasAttribute('aria-current')) {
        jump.setAttribute('aria-current', 'true')
        const row = jump.parentElement
        row.scrollTo({ left: jump.offsetLeft - (row.clientWidth - jump.offsetWidth) / 2, behavior: 'instant' })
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
