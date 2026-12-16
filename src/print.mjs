import { createForces, createPlate } from './surfaces.mjs'

/** The host sets the CSS size and color. No image requests or theme controller required. */
export function mountPrint(canvas, { tone, process = 'am', pitch = 5, seed = 1, forces = {}, paused = false }) {
  const ctx = canvas.getContext('2d')
  const media = matchMedia('(prefers-reduced-motion: reduce)')
  const events = new AbortController()
  const { signal } = events
  let field = createForces(forces), plate, frame, last, width, height, visible = true
  const moving = () => !media.matches && !paused && visible && !document.hidden
  function mark(x, y, r, square) {
    if (square) ctx.rect(x, y, r, r)
    else {
      ctx.moveTo(x+r, y)
      ctx.arc(x, y, r, 0, Math.PI*2)
    }
  }
  function paint(now) {
    const dt = last && now ? Math.min(.05, (now-last)/1000) : 0
    last = now
    if (!plate) return
    if (dt) field.step(dt)
    ctx.clearRect(0, 0, width, height)
    ctx.fillStyle = getComputedStyle(canvas).color
    ctx.beginPath()
    plate.draw(mark, dt, media.matches ? undefined : field.sample)
    ctx.fill()
    if (moving()) frame = requestAnimationFrame(paint)
  }
  function refresh() {
    cancelAnimationFrame(frame)
    paint()
  }
  function resize() {
    width = canvas.clientWidth
    height = canvas.clientHeight
    const scale = Math.min(2, devicePixelRatio)
    canvas.width = Math.round(width * scale)
    canvas.height = Math.round(height * scale)
    ctx.setTransform(scale, 0, 0, scale, 0, 0)
    plate = width && height ? createPlate({ width, height, tone, process, pitch, seed }) : null
    refresh()
  }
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
  document.addEventListener('visibilitychange', refresh, { signal })
  media.addEventListener('change', () => {
    field = createForces(forces)
    plate?.retarget(tone, true)
    refresh()
  }, { signal })
  const size = new ResizeObserver(resize)
  size.observe(canvas)
  const view = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; refresh() })
  view.observe(canvas)
  resize()
  return {
    refresh,
    setProcess(next, spacing = pitch) { process = next; pitch = spacing; resize() },
    setTone(next) { tone = next; plate?.retarget(next, !moving()); refresh() },
    setForces(next) { forces = next; field = createForces(next); refresh() },
    poke(x = .5, y = .5) { if (moving()) field.poke(x,y) },
    pause(value = true) { paused = value; refresh() },
    destroy() {
      events.abort()
      size.disconnect()
      view.disconnect()
      cancelAnimationFrame(frame)
      plate = null
    },
  }
}
