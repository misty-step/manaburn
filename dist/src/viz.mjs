/**
 * Keep a canvas, an SVG or any drawing on the page's theme.
 *
 *   const draw = () => paint(readVizTokens(canvas), { still: isReducedMotion(canvas) })
 *   const stop = onThemeChange(draw, canvas)   // call stop() when the drawing leaves
 *   draw()
 */

/** Attributes that can change what a Manaburn color resolves to, or whether things move. */
export const THEME_ATTRIBUTES = Object.freeze(['class', 'data-mb-theme', 'data-theme', 'data-mb-palette', 'data-mb-pair', 'data-register', 'data-manaburn-register', 'data-mb-dye', 'data-mb-motion'])

/** What readVizTokens returns, and where each color comes from. */
export const VIZ_TOKENS = Object.freeze({
  canvas: '--mb-canvas',
  ink: '--mb-ink',
  primary: '--mb-viz-primary',
  primaryInk: '--mb-viz-primary-ink',
  secondary: '--mb-viz-secondary',
  positive: '--mb-viz-positive',
  caution: '--mb-viz-caution',
  danger: '--mb-viz-danger',
  wire: '--mb-viz-wire',
  labelMuted: '--mb-viz-label-muted',
  track: '--mb-viz-track',
  hatch: '--mb-viz-hatch',
})

/** Colors as they stand at `el`, ready for fillStyle. Falls back to the page for an element not in the document. */
export function readVizTokens(el = document.documentElement) {
  const node = el.isConnected ? el : el.ownerDocument.documentElement
  const style = node.ownerDocument.defaultView.getComputedStyle(node)
  // A custom property reads back as written, light-dark() and all, which a canvas
  // cannot use. A held animation on a property that paints nothing here resolves
  // it in place: no style attribute, no extra element, nothing left behind.
  const probe = node.animate(null, { duration: 1, fill: 'both' })
  probe.pause()
  try {
    return Object.fromEntries(Object.entries(VIZ_TOKENS).map(([name, token]) => {
      probe.effect.setKeyframes({ floodColor: [`var(${token})`, `var(${token})`] })
      return [name, style.floodColor]
    }))
  } finally { probe.cancel() }
}

/** True when the device asks for less motion, or when `el` sits inside data-mb-motion="still". */
export function isReducedMotion(el = globalThis.document?.documentElement) {
  const win = el?.ownerDocument?.defaultView ?? globalThis
  return Boolean(win.matchMedia?.('(prefers-reduced-motion: reduce)').matches || el?.closest?.('[data-mb-motion="still"]'))
}

/**
 * Call `cb({ resolved, reducedMotion })` after the theme, register, palette or motion
 * preference changes for `el`. Changes made together arrive as one call. Returns a function that stops it.
 */
export function onThemeChange(cb, el = document.documentElement) {
  const doc = el.ownerDocument, win = doc.defaultView, life = new win.AbortController()
  const dark = win.matchMedia('(prefers-color-scheme: dark)'), motion = win.matchMedia('(prefers-reduced-motion: reduce)')
  let queued = false
  function resolved() {
    const scheme = win.getComputedStyle(el.isConnected ? el : doc.documentElement).colorScheme
    const light = /\blight\b/.test(scheme), night = /\bdark\b/.test(scheme)
    return night && (!light || dark.matches) ? 'dark' : 'light'
  }
  function tell() {
    if (queued) return
    queued = true
    win.queueMicrotask(() => {
      queued = false
      if (!life.signal.aborted) cb({ resolved: resolved(), reducedMotion: isReducedMotion(el) })
    })
  }
  const looks = new win.MutationObserver(tell)
  for (let node = el; node; node = node.parentElement ?? node.getRootNode().host) looks.observe(node, { attributes: true, attributeFilter: [...THEME_ATTRIBUTES] })
  dark.addEventListener('change', tell, { signal: life.signal })
  motion.addEventListener('change', tell, { signal: life.signal })
  return () => { life.abort(); looks.disconnect() }
}
