import { createTheme } from '/manaburn/theme.mjs'
import { mountViewTabs } from '/manaburn/navigation.mjs'
import { mountStageSplit } from '/manaburn/stage.mjs'
import { createIcon } from '/manaburn/icons.mjs'
import { mountParticles } from '/manaburn/particles.mjs'
import { mountRuler } from '/manaburn/instruments.mjs'

const find = selector => document.querySelector(selector)
const theme = createTheme()
const toggle = find('#theme')
function appearance() {
  const system = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  const next = theme.preference === 'system' ? (system === 'light' ? 'dark' : 'light')
    : theme.preference === system ? 'system' : system
  toggle.setAttribute('aria-label', 'Switch to ' + next + ' theme')
  toggle.replaceChildren(createIcon(next, { size: 20 }))
  toggle.dataset.next = next
}
toggle.addEventListener('click', () => theme.set(toggle.dataset.next))
theme.subscribe(appearance)
appearance()

const field = mountParticles(find('canvas'), 'wave')
mountStageSplit(find('main'), { share: .66, mobileShare: .46 })
mountViewTabs(find('#tabs'), find('#views'), {
  onSelect: (_, { panel }) => field.set({ shape: panel.id }),
})
const lift = find('#lift'), speed = find('#speed')
mountRuler(lift, find('output[for=lift]'), { format: n => n + '%', divisions: 40 })
mountRuler(speed, find('output[for=speed]'), { format: n => (n / 100).toFixed(2) + '×', divisions: 40 })
const play = find('#play')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let paused = false
function update() {
  field.set({ amplitude: lift.valueAsNumber / 100, speed: paused ? 0 : speed.valueAsNumber / 100 })
  play.hidden = reduced.matches
  play.replaceChildren(createIcon(paused ? 'play' : 'pause'), paused ? 'Play' : 'Pause')
  find('#mode').textContent = reduced.matches ? 'Still' : paused ? 'Paused' : 'Running'
}
lift.addEventListener('input', update)
speed.addEventListener('input', update)
play.addEventListener('click', () => { paused = !paused; update() })
reduced.addEventListener('change', update)
update()
