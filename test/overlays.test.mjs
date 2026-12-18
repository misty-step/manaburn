import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { POPOVER_MOTION, createPopoverGroup, graceArea, insidePolygon, placePanel } from '../src/popover.mjs'
import { stepIndex, typeahead } from '../src/select.mjs'

const viewport = { width: 1280, height: 800 }
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')

test('popover motion grows from 0.95 in under 220 ms on a strong ease-out, never from zero', () => {
  assert.equal(POPOVER_MOTION.scale, 0.95)
  assert.ok(POPOVER_MOTION.enter < 220 && POPOVER_MOTION.exit < POPOVER_MOTION.enter)
  assert.equal(POPOVER_MOTION.easing, 'cubic-bezier(0.23, 1, 0.32, 1)')
  const source = read('src/popover.mjs')
  assert.doesNotMatch(source, /scale\(0\)/)
})

test('a panel opens below its trigger with the origin at the trigger edge', () => {
  const anchor = { left: 400, top: 100, width: 200, height: 44 }
  const at = placePanel(anchor, { width: 300, height: 200 }, viewport)
  assert.deepEqual([at.side, at.x, at.y], ['bottom', 400, 150])
  assert.deepEqual(at.origin, { x: 100, y: 0 })
})

test('a panel stays below while it can scroll there, and flips when it cannot', () => {
  const low = { left: 400, top: 470, width: 200, height: 44 }
  const stays = placePanel(low, { width: 300, height: 600 }, viewport)
  assert.equal(stays.side, 'bottom')
  assert.ok(stays.room >= 200 && stays.room < 600)
  const floor = { left: 400, top: 700, width: 200, height: 44 }
  const flips = placePanel(floor, { width: 300, height: 240 }, viewport)
  assert.equal(flips.side, 'top')
  assert.equal(flips.y + 240, 700 - 6)
  assert.equal(flips.origin.y, 240, 'the origin sits on the edge facing the trigger')
})

test('a submenu opens beside its row, flips at the right edge and clamps inside the viewport', () => {
  const row = { left: 520, top: 460, width: 200, height: 44 }
  const right = placePanel(row, { width: 200, height: 140 }, viewport, { placement: 'right-start' })
  assert.deepEqual([right.side, right.x], ['right', 726])
  assert.equal(right.origin.x, 0)
  const edge = { left: 1100, top: 760, width: 160, height: 40 }
  const left = placePanel(edge, { width: 200, height: 140 }, viewport, { placement: 'right-start' })
  assert.equal(left.side, 'left')
  assert.equal(left.origin.x, 200)
  assert.ok(left.y + 140 <= viewport.height - 8 && left.x >= 8)
  const wide = placePanel({ left: 1200, top: 10, width: 60, height: 30 }, { width: 400, height: 100 }, viewport)
  assert.equal(wide.x, 1280 - 8 - 400, 'a wide panel shifts left to stay on screen')
  assert.ok(wide.origin.x > 300, 'and still grows from the trigger')
})

test('on a phone a submenu with no room beside its row stacks clear of its whole menu', () => {
  const phone = { width: 390, height: 844 }
  const row = { left: 126, top: 456, width: 198, height: 44 }
  const menu = { top: 444, height: 196 }
  const at = placePanel(row, { width: 208, height: 142 }, phone, { placement: 'right-start', around: menu })
  assert.equal(at.side, 'bottom')
  assert.equal(at.y, 444 + 196 + 4)
  assert.equal(at.x, 126 + 16)
  assert.ok(at.x + 208 <= 390 - 8)
  // Short of room below, it goes above the menu rather than over it.
  const low = placePanel(row, { width: 208, height: 142 }, { width: 390, height: 700 }, { placement: 'right-start', around: menu })
  assert.equal(low.side, 'top')
  assert.ok(low.y + 142 <= 444 - 4)
  // Without a menu around it, it still drops below its own row.
  assert.equal(placePanel(row, { width: 208, height: 142 }, phone, { placement: 'right-start' }).y, 456 + 44 + 4)
})

test('the safe triangle covers a diagonal path to a submenu and nothing behind the pointer', () => {
  const panel = { left: 720, top: 460, width: 200, height: 140 }
  const area = graceArea([690, 486], panel, 'right')
  // Sweeping down and right across the rows beneath the trigger stays inside.
  for (const point of [[700, 500], [705, 530], [712, 560], [718, 590]]) assert.ok(insidePolygon(point, area), String(point))
  // Moving back, straight down or past the panel does not.
  for (const point of [[660, 520], [690, 560], [700, 640], [719, 620]]) assert.ok(!insidePolygon(point, area), String(point))
  // The corridor narrows as the apex follows the pointer.
  const closer = graceArea([712, 560], panel, 'right')
  assert.ok(!insidePolygon([705, 500], closer))
})

test('the safe triangle faces every side', () => {
  const panel = { left: 100, top: 300, width: 200, height: 100 }
  assert.ok(insidePolygon([200, 290], graceArea([200, 250], panel, 'bottom')))
  assert.ok(insidePolygon([200, 410], graceArea([200, 460], panel, 'top')))
  assert.ok(insidePolygon([310, 350], graceArea([340, 350], panel, 'left')))
  assert.ok(!insidePolygon([200, 240], graceArea([200, 250], panel, 'bottom')))
})

test('siblings share one open slot and chain while it is warm', () => {
  const group = createPopoverGroup({ window: 50 })
  const closed = []
  const member = name => ({ name, close: () => { closed.push(name); group.release(member.last) }, guards: () => false })
  const a = member('a'); member.last = a
  const b = member('b')
  assert.equal(group.warm(), false)
  group.claim(a)
  assert.equal(group.active, a)
  assert.equal(group.warm(), true)
  member.last = a
  group.claim(b)
  assert.deepEqual(closed, ['a'])
  assert.equal(group.active, b)
  group.release(b)
  assert.equal(group.active, null)
  assert.equal(group.warm(), true, 'a sibling opens at once just after a close')
})

test('a sibling waits while the pointer is in the open panel’s corridor', () => {
  const group = createPopoverGroup()
  const open = { close() {}, guards: point => point[0] > 10 }
  group.claim(open)
  assert.equal(group.guarded([20, 0], {}), true)
  assert.equal(group.guarded([5, 0], {}), false)
  assert.equal(group.guarded([20, 0], open), false)
})

test('typeahead jumps by prefix, cycles a repeated letter and skips disabled options', () => {
  const labels = ['Lantern wake', 'Listening station', 'Switchyard', 'Lighthouse', 'Air mail']
  assert.equal(typeahead(labels, 'l', -1), 0)
  assert.equal(typeahead(labels, 'l', 0), 1)
  assert.equal(typeahead(labels, 'll', 1), 3)
  assert.equal(typeahead(labels, 'lll', 3), 0)
  assert.equal(typeahead(labels, 'lis', 0), 1)
  assert.equal(typeahead(labels, 'lig', 0), 3)
  assert.equal(typeahead(labels, 'sw', 4), 2)
  assert.equal(typeahead(labels, 'x', 0), -1)
  assert.equal(typeahead(labels, 'l', 0, i => i === 1), 3)
})

test('arrow keys stop at the ends and step over disabled options', () => {
  const off = i => i === 1 || i === 4
  assert.equal(stepIndex(5, 0, 1, off), 2)
  assert.equal(stepIndex(5, 2, -1, off), 0)
  assert.equal(stepIndex(5, 3, 1, off), 3, 'the last enabled option holds')
  assert.equal(stepIndex(5, -1, 1), 0)
  assert.equal(stepIndex(5, 5, -1, off), 3)
  assert.equal(stepIndex(5, 0, 10), 4)
  assert.equal(stepIndex(0, 0, 1), -1)
})

test('the select and popover ship in the package with strict-CSP styles', () => {
  const pkg = JSON.parse(read('package.json'))
  assert.equal(pkg.exports['./select.mjs'], './src/select.mjs')
  assert.equal(pkg.exports['./popover.mjs'], './src/popover.mjs')
  for (const file of ['src/select.mjs', 'src/popover.mjs']) {
    const code = read(file)
    assert.doesNotMatch(code, /\.style\b|innerHTML|setAttribute\(\s*['"]style/)
    if (file.endsWith('popover.mjs')) assert.match(code, /prefers-reduced-motion/)
  }
  const css = read('src/primitives.css')
  for (const rule of ['.mb-select-trigger', '.mb-listbox', '.mb-listbox-option', '.mb-listbox-check', '.mb-menu', '.mb-menu-item', '.mb-floating']) {
    assert.ok(css.includes(rule), rule)
  }
  assert.match(read('src/feedback.css'), /\[popover\]:not\(\.mb-floating\)/, 'scripted layers skip the CSS popover fade')
})
