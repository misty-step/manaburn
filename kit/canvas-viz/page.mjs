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
let step = 0
function fire(origin) {
  step = (step + 1) % 6
  viz.set({ origin, start: time, step })
}
pulse.addEventListener('click', () => fire(center))
field.addEventListener('pointerdown', event => {
  const box = field.getBoundingClientRect()
  fire({ x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height })
})
