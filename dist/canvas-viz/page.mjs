import { mountCanvasViz } from '../../src/canvas-viz.mjs'
import { webgl2, fallback } from './nerve.mjs'

const field = document.querySelector('#field'), mode = document.querySelector('#mode')
const pause = document.querySelector('#pause'), pulse = document.querySelector('#pulse')
const motion = matchMedia('(prefers-reduced-motion: reduce)')
let time = 0, paused = false
function study(make, name) {
  return (...args) => {
    const scene = make(...args)
    mode.textContent = name
    return { ...scene, draw(frame) { time = frame.time; scene.draw(frame) } }
  }
}
const center = { x: .5, y: .5 }
const viz = mountCanvasViz(field, {
  label: 'Overmind’s crimson diamond eye surrounded by branching nerves of amber and violet light.',
  webgl2: study(webgl2, 'WebGL2'), fallback: study(fallback, 'Canvas 2D'),
  data: { start: 0, origin: center },
})
for (const button of document.querySelectorAll('.opening button')) {
  button.addEventListener('click', () => {
    const chat = button.value === 'chat'
    for (const other of button.parentElement.children) other.setAttribute('aria-pressed', other === button)
    document.querySelector('#preview').classList.toggle('chat', chat)
    document.querySelector('.message').hidden = !chat
  })
}
function controls() {
  pause.hidden = motion.matches
  pause.textContent = paused ? 'Resume' : 'Pause'
  pulse.textContent = paused || motion.matches ? 'Step pulse' : 'Send pulse'
}
controls()
motion.addEventListener('change', controls)
pause.addEventListener('click', () => { paused = !paused; viz.pause(paused); controls() })
const directions = new Map([
  ['ArrowLeft', { x: .15, y: .5 }], ['ArrowRight', { x: .85, y: .5 }],
  ['ArrowUp', { x: .5, y: .15 }], ['ArrowDown', { x: .5, y: .85 }],
])
let step = 0
function fire(origin, keyboard = false) {
  step = (step + 1) % 6
  viz.set({ origin, start: time, step, keyboard })
}
pulse.addEventListener('click', event => fire(center, event.detail === 0))
pulse.addEventListener('keydown', event => {
  if (event.altKey || event.metaKey || event.ctrlKey || !directions.has(event.key)) return
  event.preventDefault()
  fire(directions.get(event.key), true)
})
field.addEventListener('pointerdown', event => {
  const box = field.getBoundingClientRect()
  fire({ x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height })
})
