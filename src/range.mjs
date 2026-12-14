import { pinFrame } from './motion.mjs'
import { createCadenceMark } from './brand.mjs'

/**
 * Enhance a native horizontal range inside .mb-range. The input remains the
 * only interactive element. Call sync() after assigning value in script.
 */
export function mountRange(input) {
  const doc = input.ownerDocument
  const fill = doc.createElement('span')
  fill.className = 'mb-range-fill'
  fill.append(createCadenceMark({ doc }))
  const rail = doc.createElement('span')
  rail.className = 'mb-range-rail'
  rail.setAttribute('aria-hidden', 'true')
  rail.append(fill)
  input.after(rail)
  const ink = pinFrame(fill)
  const life = new AbortController()
  const options = { signal: life.signal }
  let painted
  function sync() {
    const min = Number(input.min) || 0
    const max = input.max === '' ? 100 : Number(input.max)
    const part = max > min ? (input.valueAsNumber - min) / (max - min) : 0
    if (part === painted || life.signal.aborted) return
    painted = part
    ink.set({ width: (100 * part) + '%' })
  }
  function rest() { delete input.dataset.stepping }
  input.addEventListener('keydown', event => {
    if (/^(Arrow(Left|Right|Down|Up)|Page(Up|Down)|Home|End)$/.test(event.key)) input.dataset.stepping = ''
  }, options)
  input.addEventListener('blur', rest, options)
  input.addEventListener('keyup', rest, options)
  input.addEventListener('input', sync, options)
  input.form?.addEventListener('reset', () => queueMicrotask(sync), options)
  if (fill.animate) input.dataset.cadence = ''
  sync()
  return {
    sync,
    destroy() {
      life.abort()
      ink.clear()
      rest()
      delete input.dataset.cadence
      rail.remove()
    },
  }
}
