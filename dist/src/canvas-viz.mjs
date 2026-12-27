import { clamp, mountStage } from './stage.mjs'

/**
 * Mount trusted drawing functions in a CSS-sized host. Each factory owns its
 * resources and returns { draw(frame), resize?(frame), destroy?() }.
 * No global renderer, script loader or second animation loop.
 */
export function mountCanvasViz(host, { label, webgl2, fallback, data, fps = 30, onError } = {}) {
  if (!label || typeof fallback !== 'function') throw new TypeError('Canvas Viz needs a label and a 2D fallback')
  const doc = host.ownerDocument
  let canvas, stage, renderer, gl, life, backend, disposed = false, paused = false
  let time = 0, frames = 0, pointer = null, resized = true

  // Watch direct parents so edits within neighboring messages stay cheap.
  // A move within the same turn leaves the card connected at delivery.
  const removal = new doc.defaultView.MutationObserver(records => {
    if (!records.some(record => record.removedNodes.length)) return
    if (!canvas.isConnected || canvas.parentNode !== host) destroy()
    else if (records.some(record => Array.from(record.removedNodes).some(node => node.contains(canvas)))) watchParents()
  })
  function watchParents() {
    removal.disconnect()
    for (let node = host; node; node = node.parentNode ?? (node.nodeType === 11 ? node.host : null)) {
      removal.observe(node, { childList: true })
    }
  }
  function destroy() {
    if (disposed) return
    disposed = true
    release()
  }
  function release() {
    removal.disconnect()
    life.abort()
    stage.destroy()
    canvas.remove()
    try { renderer?.destroy?.() } catch (error) { report(error) }
    renderer = null
    // Chat cards can be short-lived. Return the browser's context slot
    // without waiting for garbage collection of the removed canvas.
    if (gl && !gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext()
    gl = null
  }
  function report(error) {
    if (onError) onError(error)
    else console.error(error)
  }
  function fail(error) {
    const retry = backend === 'webgl2'
    release()
    if (retry) attach('2d')
    else { backend = 'unavailable'; disposed = true }
    if (error) report(error)
  }
  function attach(mode) {
    backend = mode
    resized = true
    life = new doc.defaultView.AbortController()
    const { signal } = life
    // A canvas that has acquired WebGL cannot acquire 2D, even after loss.
    const node = doc.createElement('canvas')
    canvas = node
    node.className = 'mb-canvas-viz'
    node.setAttribute('role', 'img')
    node.setAttribute('aria-label', label)
    host.append(node)
    watchParents()
    const listen = (name, fn) => node.addEventListener(name, fn, { passive: true, signal })
    function point(event) {
      const r = node.getBoundingClientRect()
      if (!r.width || !r.height) return
      pointer = { x: clamp((event.clientX - r.left) / r.width), y: clamp((event.clientY - r.top) / r.height), down: !!event.buttons }
      stage.wake()
    }
    const clear = () => { pointer = null; stage.wake() }
    for (const name of ['pointermove', 'pointerdown', 'pointerup']) listen(name, point)
    for (const name of ['pointerleave', 'pointercancel']) listen(name, clear)
    if (mode === 'webgl2') listen('webglcontextlost', () => fail())

    // Acquire the context only when visible. Long threads can contain many cards.
    function paint({ dt, still }) {
      try {
        if (!renderer) {
          // A host may have joined the document since mount.
          watchParents()
          const context = node.getContext(mode)
          if (!context) { fail(); return 0 }
          if (mode === 'webgl2') gl = context
          renderer = (gl ? webgl2 : fallback)(context, node)
        }
        const delta = paused || still ? 0 : dt
        time += delta
        const frame = {
          width: stage.W, height: stage.H, dpr: stage.D, pixelWidth: node.width, pixelHeight: node.height,
          time, dt: delta, still: still || paused, pointer, data, css: stage.css,
        }
        if (resized) { resized = false; renderer.resize?.(frame) }
        renderer.draw(frame)
        frames++
        return frame.still ? 0 : fps
      } catch (error) {
        fail(error)
        return 0
      }
    }
    stage = mountStage(node, { paper: false, defer: true, paint, resize() { resized = true } })
    stage.open()
  }
  attach(webgl2 ? 'webgl2' : '2d')
  return {
    get canvas() { return canvas },
    get backend() { return backend },
    get frames() { return frames },
    set(next) { data = next; stage.wake() },
    pause(value = true) { paused = value; stage.wake() },
    refresh() { stage.wake() },
    destroy,
  }
}
