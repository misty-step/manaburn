import { mountStage } from './stage.mjs'
import { createForces, createPlate } from './surfaces.mjs'

/** The host sets the CSS size and color. No image requests or theme controller required. */
export function mountPrint(canvas, { tone, process = 'am', pitch = 5, seed = 1, forces = {}, paused = false }) {
  const events = new AbortController(), { signal } = events
  let field = createForces(forces), plate, quiet
  const mark = (x, y, r, square) => square ? stage.paper.block(x, y, r, stage.inks[0]) : stage.paper.dot(x, y, r, stage.inks[0])
  function paint({ dt, still }) {
    if (still !== quiet) { quiet = still; field = createForces(forces); plate.retarget(tone, true) }
    dt = paused ? 0 : Math.min(.05, dt)
    if (dt) field.step(dt)
    stage.paper.start()
    plate.draw(mark, dt, still ? undefined : field.sample)
    stage.paper.show()
    return paused ? 0 : 60
  }
  function resize() { plate = createPlate({ width: stage.W, height: stage.H, tone, process, pitch, seed }) }
  const stage = mountStage(canvas, { paint, resize }), refresh = () => { stage.refresh(); stage.wake() }
  const moving = () => stage.moving && !paused
  function pointer(event) {
    if (!moving()) return
    const box = canvas.getBoundingClientRect()
    const x = (event.clientX-box.left) / box.width, y = (event.clientY-box.top) / box.height
    field.point(x,y)
    if (event.type === 'pointerdown') field.poke(x,y)
  }
  canvas.addEventListener('pointermove', pointer, { signal })
  canvas.addEventListener('pointerdown', pointer, { signal })
  canvas.addEventListener('pointerleave', () => field.point(null), { signal })
  stage.open()
  return {
    refresh,
    setProcess(next, spacing = pitch) { process = next; pitch = spacing; if (stage.W) resize(); refresh() },
    setTone(next) { tone = next; plate?.retarget(next, !moving()); refresh() },
    setForces(next) { forces = next; field = createForces(next); refresh() },
    poke(x = .5, y = .5) { if (moving()) field.poke(x,y) },
    pause(value = true) { paused = value; refresh() },
    destroy() {
      events.abort()
      stage.destroy()
    },
  }
}
