import { mountCanvasViz } from '/src/canvas-viz.mjs'
import { mountRange } from '/src/range.mjs'
import { createIcon } from '/src/icons.mjs'
import { webgl2, fallback } from '/surfaces/field.mjs'
import { choose } from './tools.mjs'

const heading = document.querySelector('.cover h1')
const query = new URLSearchParams(location.search)
if (heading && query.has('mark')) {
  const { preview } = await import('./identity.mjs')
  if (!preview(heading, query)) mountParticles()
} else {
  mountParticles()
}

function mountParticles() {
  const host = document.querySelector('#field')
  const mode = document.querySelector('#backend')
  const shapes = document.querySelector('#shapes')
  const selected = [...shapes.children].findIndex(button => button.getAttribute('aria-pressed') === 'true')
  const data = { shape: selected, density: 1 }
  const label = () => shapes.children[data.shape].textContent + ' of embers'
  function renderer(make, name) {
    return (...args) => {
      const scene = make(...args)
      host.querySelector('canvas').setAttribute('aria-label', label())
      if (mode) mode.textContent = name
      return scene
    }
  }
  const scene = mountCanvasViz(host, {
    label: label(), data,
    webgl2: renderer(webgl2, 'WebGL2'), fallback: renderer(fallback, 'Canvas 2D'),
  })
  // Touch has no hover. Retain the last contact so a quick tap also changes
  // the still frame after pointerleave. Choosing another shape clears it.
  host.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch') return
    const box = scene.canvas.getBoundingClientRect()
    data.contact = { x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height }
    scene.set(data)
  })
  choose(shapes, index => {
    data.contact = null
    data.shape = index
    scene.set(data)
    scene.canvas.setAttribute('aria-label', label())
  })
  const pause = document.querySelector('#pause')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let paused = false
  function update() {
    pause.hidden = reduced.matches
    pause.setAttribute('aria-label', paused ? 'Play' : 'Pause')
    pause.replaceChildren(createIcon(paused ? 'play' : 'pause', { size: 19 }))
  }
  pause.addEventListener('click', () => { paused = !paused; scene.pause(paused); update() })
  reduced.addEventListener('change', update)
  update()

  const compact = document.querySelector('#compact')
  compact?.addEventListener('change', () => host.classList.toggle('compact', compact.checked))

  const density = document.querySelector('#density')
  if (density) {
    mountRange(density)
    density.addEventListener('input', () => {
      data.density = density.valueAsNumber / 100
      document.querySelector('#amount').value = density.value + '%'
      scene.set(data)
    })
  }
}
