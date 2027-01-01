/** Live parts of a brief or a cockpit. The rest of cockpit.css needs no script. */
import { SPRINGS, springEasing } from './kinetic.mjs'
import { flip } from './motion.mjs'

const WORDS = { active: 'Running', done: 'Done', waiting: 'Waiting', blocked: 'Needs you' }
const piece = (tag, className, ...children) => {
  const node = Object.assign(document.createElement(tag), { className })
  node.append(...children)
  return node
}
const say = (node, text) => { if (node.textContent !== text) node.textContent = text }

/** Move registered numbers from wherever they are on screen, without a style attribute. */
function createGlide(node, names) {
  let run
  return (values, still) => {
    const css = getComputedStyle(node), from = names.map(name => css.getPropertyValue(name).trim())
    const { duration, easing } = springEasing(SPRINGS.settle), last = run
    run = node.animate(Object.fromEntries(names.map((name, i) => [name, [from[i], String(values[i])]])), { duration: still ? 0 : duration, easing, fill: 'both' })
    last?.cancel()
  }
}

/**
 * Who is doing what, on one clock.
 *
 *   const rail = mountRailTrack(host, {
 *     label: 'Agents since four', start: 240, end: 300, now: 276, ticks: ['04:00', '04:30', '05:00'],
 *     rows: [{ id: 'ada', name: 'Ada', state: 'active', from: 244, to: 276, value: '32:10' }],
 *   })
 *   rail.set({ now: 277, rows })   // bars glide, rows travel to a new order, unchanged text is left alone
 *
 * `start`, `end`, `now`, `from` and `to` share any unit you like. `state` is done, active,
 * waiting or blocked. `word` replaces the state's own word. `value` is text, ready to read.
 */
export function mountRailTrack(host, options) {
  const list = piece('ol', ''), rows = new Map(), still = matchMedia('(prefers-reduced-motion: reduce)')
  const axis = piece('li', 'mb-rail-track-axis'), marks = piece('span', 'mb-rail-track-ticks')
  axis.setAttribute('aria-hidden', 'true')
  axis.append(marks)
  const moveNow = createGlide(list, ['--mb-now'])
  let state = { start: 0, end: 100, rows: [], ticks: [] }, drawn = false
  host.classList.add('mb-rail-track')
  host.replaceChildren(list)

  const share = value => Math.min(100, Math.max(0, (value - state.start) / (state.end - state.start) * 100 || 0))
  function build() {
    const name = piece('span', 'mb-rail-track-name'), span = piece('span', 'mb-rail-track-span'), line = piece('span', 'mb-rail-track-line', span)
    const word = piece('span', 'mb-rail-track-state'), value = piece('span', 'mb-rail-track-value')
    line.setAttribute('aria-hidden', 'true')
    return { node: piece('li', 'mb-rail-track-row', name, line, word, value), name, word, value, glide: createGlide(span, ['--mb-from', '--mb-to']) }
  }
  function set(change = {}) {
    state = { ...state, ...change }
    const quiet = still.matches || !drawn, wanted = []
    if (state.label) list.setAttribute('aria-label', state.label)
    for (const row of state.rows) {
      const id = row.id ?? row.name, fresh = !rows.has(id), part = rows.get(id) ?? build()
      rows.set(id, part); wanted.push(part.node)
      part.node.dataset.state = row.state
      say(part.name, row.name); say(part.word, row.word ?? WORDS[row.state] ?? row.state); say(part.value, String(row.value ?? ''))
      part.next = still => part.glide([share(row.from), share(row.to)], still || fresh)
    }
    for (const [id, part] of rows) if (!wanted.includes(part.node)) { part.node.remove(); rows.delete(id) }
    const order = state.ticks.length ? [axis, ...wanted] : wanted
    if (marks.childElementCount !== state.ticks.length) marks.replaceChildren(...state.ticks.map(() => document.createElement('span')))
    state.ticks.forEach((tick, i) => say(marks.children[i], tick))
    if (order.length !== list.childElementCount || order.some((node, i) => node !== list.children[i])) {
      if (quiet) list.replaceChildren(...order)
      else flip(list, () => list.append(...order))
      if (!state.ticks.length) axis.remove()
    }
    // A bar can only be measured once it is in the page.
    for (const part of rows.values()) part.next(quiet)
    host.toggleAttribute('data-now', Number.isFinite(state.now))
    if (Number.isFinite(state.now)) moveNow([share(state.now)], quiet)
    drawn = true
  }
  set(options)
  return { set, destroy() { host.replaceChildren(); host.classList.remove('mb-rail-track'); host.removeAttribute('data-now'); rows.clear() } }
}
