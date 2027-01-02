import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { mountCapsule, mountRail } from '../src/navigation.mjs'

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8')

function element(attrs = {}) {
  const map = new Map(Object.entries(attrs))
  const listeners = new Map()
  return {
    id: attrs.id ?? '',
    getAttribute: name => map.has(name) ? map.get(name) : null,
    setAttribute: (name, value) => map.set(name, String(value)),
    removeAttribute: name => map.delete(name),
    hasAttribute: name => map.has(name),
    addEventListener(type, fn, { signal } = {}) {
      listeners.set(type, fn)
      signal?.addEventListener('abort', () => listeners.delete(type))
    },
    click() { listeners.get('click')?.() },
    dispatch(type, event) { listeners.get(type)?.(event) },
  }
}
function storage(seed = {}) {
  const data = new Map(Object.entries(seed))
  return { getItem: k => data.has(k) ? data.get(k) : null, setItem: (k, v) => data.set(k, String(v)), data }
}

test('a rail collapses and expands from its toggle, keeping aria-expanded in step', () => {
  const rail = element({ id: 'rail' }), toggle = element()
  const changes = []
  const control = mountRail(rail, toggle, { onChange: c => changes.push(c) })
  assert.equal(rail.getAttribute('data-collapsed'), 'false')
  assert.equal(toggle.getAttribute('aria-expanded'), 'true')
  assert.equal(toggle.getAttribute('aria-controls'), 'rail')
  assert.equal(rail.hasAttribute('data-rail-live'), false, 'no transition on the first paint')
  toggle.click()
  assert.equal(rail.getAttribute('data-collapsed'), 'true')
  assert.equal(toggle.getAttribute('aria-expanded'), 'false')
  assert.equal(rail.hasAttribute('data-rail-live'), true)
  control.expand()
  assert.deepEqual(changes, [true, false])
  assert.equal(control.isCollapsed(), false)
  control.destroy()
  toggle.click()
  assert.equal(rail.getAttribute('data-collapsed'), 'false', 'destroy releases the toggle')
})

test('a rail remembers the reader’s choice and survives blocked or corrupt storage', () => {
  const store = storage()
  globalThis.localStorage = store
  try {
    const first = mountRail(element(), element(), { storageKey: 'rail' })
    first.collapse()
    assert.equal(store.data.get('rail'), 'true')
    const rail = element()
    mountRail(rail, element(), { storageKey: 'rail' })
    assert.equal(rail.getAttribute('data-collapsed'), 'true')
    store.data.set('rail', 'sideways')
    const fallback = element({ 'data-collapsed': 'true' })
    mountRail(fallback, element(), { storageKey: 'rail', collapsed: false })
    assert.equal(fallback.getAttribute('data-collapsed'), 'false', 'option wins over corrupt storage')
    globalThis.localStorage = { getItem() { throw new Error('blocked') }, setItem() { throw new Error('blocked') } }
    const blocked = element()
    const control = mountRail(blocked, element(), { storageKey: 'rail' })
    control.toggle()
    assert.equal(blocked.getAttribute('data-collapsed'), 'true')
  } finally {
    delete globalThis.localStorage
  }
})

test('a rail is marked moving until its own width transition ends, even when reversed mid-flight', () => {
  const rail = element(), toggle = element()
  let running = []
  rail.getAnimations = () => running
  const control = mountRail(rail, toggle)
  assert.equal(rail.hasAttribute('data-rail-moving'), false, 'nothing moves on mount')
  running = [{ transitionProperty: 'width' }]
  control.collapse()
  assert.equal(rail.hasAttribute('data-rail-moving'), true)
  rail.dispatch('transitionend', { target: element() })
  assert.equal(rail.hasAttribute('data-rail-moving'), true, 'a label finishing its fade does not settle the rail')
  control.expand()
  rail.dispatch('transitioncancel', { target: rail })
  assert.equal(rail.hasAttribute('data-rail-moving'), true, 'the reversed transition is still running')
  running = []
  rail.dispatch('transitionend', { target: rail })
  assert.equal(rail.hasAttribute('data-rail-moving'), false)
  control.toggle()
  assert.equal(rail.hasAttribute('data-rail-moving'), false, 'reduced motion: no transition, settled at once')
  control.destroy()
})

test('mid-flight, rail labels clip and fade in place; chips wait until the rail settles', () => {
  const css = read('src/navigation.css')
  assert.match(css, /\.mb-rail\[data-rail-moving\] \{ overflow-x: clip; \}/)
  assert.match(css, /\.mb-rail\[data-rail-moving\] \.mb-rail-label \{ text-overflow: clip; \}/)
  assert.match(css, /\[data-collapsed='true'\]:not\(\[data-rail-moving\]\) \.mb-rail-item \.mb-rail-label \{\s+position: absolute;/)
  assert.match(css, /@media \(hover: hover\) and \(pointer: fine\) \{[\s\S]*?\[data-collapsed='true'\]:not\(\[data-rail-moving\]\) \.mb-rail-item:hover \.mb-rail-label \{ opacity: 1;/)
  assert.doesNotMatch(css, /@keyframes mb-rail-label/)
  const head = '.mb-rail :is(.mb-rail-item, .mb-rail-toggle) {'
  const row = css.slice(css.indexOf(head), css.indexOf('}', css.indexOf(head)))
  assert.match(row, /overflow: clip;/, 'a row never scrolls its icon away')
})

test('a New badge is one quiet word that never wraps inside a moving rail or a list row', () => {
  const css = read('src/primitives.css')
  const rule = css.slice(css.indexOf('.mb-badge-new {'), css.indexOf('}', css.indexOf('.mb-badge-new {')))
  assert.match(rule, /white-space: nowrap;/)
  assert.match(rule, /flex: none;/)
  assert.match(rule, /color: var\(--mb-accent-text\);/)
})

test('rail motion lives in CSS, honors reduced motion and never runs a frame loop', () => {
  const css = read('src/navigation.css')
  for (const token of ['--mb-rail-width', '--mb-rail-collapsed', "[data-collapsed='true']", 'prefers-reduced-motion: reduce'])
    assert.ok(css.includes(token), token)
  assert.match(css, /\.mb-rail\[data-rail-live\] \{ transition: inline-size/)
  const js = read('src/navigation.mjs')
  const rail = js.slice(js.indexOf('export function mountRail'))
  assert.doesNotMatch(rail, /requestAnimationFrame|runSprings|\.animate\(/)
})

test('segment choices size to their content and the pill copies icons, not just text', () => {
  const css = read('src/primitives.css')
  const segment = css.slice(css.indexOf('.mb-segment {'), css.indexOf('/* Underlined horizontal tabs'))
  assert.doesNotMatch(segment, /grid-auto-columns|text-overflow: ellipsis/)
  assert.match(segment, /display: inline-flex;\s+flex-wrap: wrap;/)
  const js = read('src/motion.mjs')
  assert.doesNotMatch(js, /span\.textContent = btn\.textContent/)
  assert.match(js, /cloneNode\(true\)/)
  assert.match(js, /setAttribute\('aria-hidden', 'true'\)/)
})

test('the flipbook reuses the segment spring, swapper and drawer, and parses nothing', () => {
  const js = read('src/flipbook.mjs')
  assert.match(js, /import \{ createSwapper, mountSegment, pinFrame \} from '\.\/motion\.mjs'/)
  assert.match(js, /import \{ mountDrawer \} from '\.\/navigation\.mjs'/)
  assert.doesNotMatch(js, /JSON\.parse|requestAnimationFrame|innerHTML|\bfetch\s*\(/)
  assert.match(js, /ArrowLeft: -1, ArrowRight: 1/)
  const pkg = JSON.parse(read('package.json'))
  assert.equal(pkg.exports['./flipbook.mjs'], './src/flipbook.mjs')
  assert.equal(pkg.exports['./flipbook.css'], './src/flipbook.css')
})

test('an icon-only toggle is named for what it will do; a worded or app-named toggle is left alone', () => {
  const rail = element({ id: 'rail' })
  const bare = { ...element(), textContent: '' }
  const control = mountRail(rail, bare, { name: 'projects' })
  assert.equal(bare.getAttribute('aria-label'), 'Collapse projects')
  control.collapse()
  assert.equal(bare.getAttribute('aria-label'), 'Expand projects')
  control.destroy()
  assert.equal(bare.getAttribute('aria-label'), null)
  const worded = { ...element(), textContent: 'Collapse' }
  mountRail(element(), worded).collapse()
  assert.equal(worded.getAttribute('aria-label'), null)
  const named = { ...element({ 'aria-label': 'Hide sidebar' }), textContent: '' }
  mountRail(element(), named).collapse()
  assert.equal(named.getAttribute('aria-label'), 'Hide sidebar')
})

test('the toggle keeps one home and a collapsed rail shows one centered active icon', () => {
  const css = read('src/navigation.css')
  assert.match(css, /\.mb-rail > :is\(\.mb-rail-foot, \.mb-rail-toggle\) \{ margin-block-start: auto; \}/)
  const foot = css.slice(css.indexOf('.mb-rail-foot {'), css.indexOf('}', css.indexOf('.mb-rail-foot {')))
  assert.match(foot, /flex-direction: column;/, 'the foot never refolds into a row around the toggle')
  assert.doesNotMatch(css, /\[data-collapsed='true'\][^{]*\.mb-rail-foot[^{]*\{[^}]*flex-direction: row/)
  assert.match(css, /\.mb-rail\[data-collapsed='true'\] \.mb-rail-item::after \{ content: none; \}/, 'no trailing active dot when collapsed')
  assert.match(css, /\.mb-rail\[data-collapsed='true'\]:not\(\[data-rail-moving\]\) \.mb-rail-item \{ inline-size: var\(--mb-tap\); \}/)
})

test('a capsule trigger that stays visible toggles closed instead of reopening after light-dismiss', () => {
  const trigger = element()
  let open = false
  const panel = {
    ...element({ id: 'cap' }),
    matches: sel => sel === ':popover-open' && open,
    showPopover() { open = true },
    hidePopover() { open = false },
    querySelector: () => null,
  }
  const layer = mountCapsule(trigger, panel)
  trigger.dispatch('pointerdown')
  trigger.click()
  assert.equal(open, true)
  assert.equal(trigger.getAttribute('aria-expanded'), 'true')
  // Simulate browser auto-popover light-dismiss between pointerdown and click on a visible trigger.
  trigger.dispatch('pointerdown')
  open = false
  panel.dispatch('toggle')
  trigger.click()
  assert.equal(open, false, 'clicking the visible trigger while open must keep the capsule closed')
  assert.equal(trigger.getAttribute('aria-expanded'), 'false')
  // Next click opens cleanly again.
  trigger.dispatch('pointerdown')
  trigger.click()
  assert.equal(open, true)
  layer.destroy()
})

test('single-row scrollable segments and non-modal mobile library catalog keep navigation tidy', () => {
  const primitives = read('src/primitives.css')
  assert.match(primitives, /\.mb-segment-scroll\s*\{[\s\S]*overflow-x: auto;/)
  assert.match(primitives, /\.mb-segment-scroll > \.mb-segment\s*\{[\s\S]*flex-wrap: nowrap;/)
  const html = read('kit/library/index.html')
  assert.doesNotMatch(html, /id="index-sheet"/, 'mobile catalog must not live inside a blocking dialog modal')
  assert.match(html, /id="mobile-catalog"/)
  assert.match(html, /id="browse"[^>]*aria-controls="mobile-catalog"/)
  const css = read('kit/library/components.css')
  assert.match(css, /\.cp-capsule-area\s*\{[\s\S]*min-block-size:/)
  assert.doesNotMatch(css, /\.cp-capsule-trigger\[aria-expanded='true'\]\s*\{\s*opacity:\s*0;\s*\}/)
})

test('a collapsed rail discloses a touch label without focus and clears it on cancel, expand or teardown', () => {
  const rail = element(), item = element()
  const control = mountRail(rail, element(), { collapsed: true })
  const press = pointerType => rail.dispatch('pointerdown', { pointerType, target: { closest: () => item } })
  const visible = () => item.hasAttribute('data-rail-touch')
  press('mouse')
  assert.equal(visible(), false)
  press('touch')
  assert.equal(visible(), true)
  rail.dispatch('pointercancel')
  assert.equal(visible(), false)
  press('touch')
  control.expand()
  assert.equal(visible(), false)
  press('touch')
  assert.equal(visible(), false)
  control.collapse()
  press('touch')
  control.destroy()
  assert.equal(visible(), false)
})
