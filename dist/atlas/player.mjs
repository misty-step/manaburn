import { mountRange } from '../src/range.mjs'
// Each plate is a standalone eight-second drawing. A removed or obscured
// player must leave no frame callbacks or listeners behind.
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
export function player(container, id, alt) {
  const life = new AbortController()
  const canvas = document.createElement('canvas')
  canvas.width = 1280
  canvas.height = 720
  canvas.setAttribute('role', 'img')
  canvas.setAttribute('aria-label', alt)
  const ctx = canvas.getContext('2d', { alpha: false })
  ctx.scale(1280 / 1200, 720 / 675)
  const controls = document.createElement('div')
  controls.className = 'transport'
  const button = document.createElement('button')
  const seek = document.createElement('input')
  Object.assign(seek, { type: 'range', min: 0, max: 8000, step: 1, value: 2000 })
  seek.setAttribute('aria-label', 'Frame in eight-second loop')
  const track = document.createElement('span')
  track.className = 'mb-range'
  track.append(seek)
  controls.append(button, track)
  const slider = mountRange(seek)
  container.append(canvas, controls)

  let draw, raf, last, visible = false, elapsed = 2000, playing = !reduced.matches
  function paint() {
    draw?.(ctx, elapsed / 8000)
    seek.value = elapsed
    slider.sync()
    seek.setAttribute('aria-valuetext', (elapsed / 1000).toFixed(1) + ' seconds')
  }
  function frame(now) {
    if (last === undefined || now - last >= 1000 / 32) {
      elapsed = (elapsed + (last === undefined ? 0 : now - last)) % 8000
      last = now
      paint()
    }
    raf = requestAnimationFrame(frame)
  }
  function sync() {
    cancelAnimationFrame(raf)
    last = undefined
    button.textContent = playing ? 'Pause' : 'Play'
    if (visible && playing && draw && !document.hidden && !life.signal.aborted) raf = requestAnimationFrame(frame)
  }
  function stop() { playing = false; sync() }
  button.onclick = () => { playing = !playing; sync() }
  seek.oninput = () => { stop(); elapsed = Number(seek.value); paint() }
  reduced.addEventListener('change', () => { if (reduced.matches) stop() }, { signal: life.signal })
  document.addEventListener('visibilitychange', sync, { signal: life.signal })
  const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync() })
  observer.observe(canvas)
  sync()
  import(`./motion/${id}.mjs`).then(module => {
    if (life.signal.aborted) return
    draw = phaseDrawing(module.draw)
    paint()
    sync()
  }).catch(() => { controls.textContent = 'Could not load the drawing. Reload to retry.' })

  function phaseDrawing(fn) {
    return (context, t) => {
      context.save()
      fn(context, t)
      context.restore()
    }
  }
  return () => {
    life.abort()
    slider.destroy()
    observer.disconnect()
    cancelAnimationFrame(raf)
  }
}
