import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  DEFAULT_COLUMN_BOUNDS,
  FOCUS_SPRING,
  TABLE_SPRING,
  clampColumnWidth,
  columnWidthRules,
  compareCellValues,
  computeSelectionRange,
  createSparkline,
  nextSortState,
  parseComparable,
  reduceSelection,
  sampleSpringFrames,
} from '@misty-step/manaburn/table.mjs'
import { mountTable } from '@misty-step/manaburn/controls.mjs'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')

test('cell comparison handles currency, durations, percentages, numbers, dates and locale text', () => {
  assert.ok(compareCellValues('$1.84', '$12.40', 'currency') < 0)
  assert.ok(compareCellValues('$6.40', '$2.78', 'currency') > 0)
  assert.ok(compareCellValues('9m', '46m', 'duration') < 0)
  assert.ok(compareCellValues('120ms', '2s', 'duration') < 0)
  assert.ok(compareCellValues('1h 5m', '58m', 'duration') > 0)
  assert.ok(compareCellValues('98.4%', '12.5%', 'percent') > 0)
  assert.ok(compareCellValues('2026-12-19 22:04', '2026-12-20 10:15', 'auto') < 0)
  assert.ok(compareCellValues('Chrondle', 'Manaburn', 'string') < 0)
  assert.equal(compareCellValues('10', '10', 'number'), 0)
  assert.deepEqual(parseComparable('42', 'number'), { kind: 'number', value: 42 })
})

test('sort state cycles ascending → descending → none in tri-state mode and toggles in two-state mode', () => {
  const s1 = nextSortState({ key: null, dir: 'none' }, 'cost', { triState: true })
  assert.deepEqual(s1, { key: 'cost', dir: 'asc' })
  const s2 = nextSortState(s1, 'cost', { triState: true })
  assert.deepEqual(s2, { key: 'cost', dir: 'desc' })
  const s3 = nextSortState(s2, 'cost', { triState: true })
  assert.deepEqual(s3, { key: null, dir: 'none' })

  const switched = nextSortState(s1, 'duration', { triState: true, defaultDir: 'desc' })
  assert.deepEqual(switched, { key: 'duration', dir: 'desc' })

  const two1 = nextSortState({ key: 'cost', dir: 'asc' }, 'cost', { triState: false })
  assert.deepEqual(two1, { key: 'cost', dir: 'desc' })
  const two2 = nextSortState(two1, 'cost', { triState: false })
  assert.deepEqual(two2, { key: 'cost', dir: 'asc' })
})

test('column widths clamp cleanly inside per-column and default min/max bounds', () => {
  assert.equal(clampColumnWidth(20), DEFAULT_COLUMN_BOUNDS.min)
  assert.equal(clampColumnWidth(9999), DEFAULT_COLUMN_BOUNDS.max)
  assert.equal(clampColumnWidth(184.6), 185)
  assert.equal(clampColumnWidth(40, { min: 96, max: 240 }), 96)
  assert.equal(clampColumnWidth(340, { min: 96, max: 240 }), 240)
  assert.equal(clampColumnWidth(Number.NaN, { min: 110, max: 260 }), 110)
})

test('shift-range selection selects contiguous slices forward and backward from the anchor', () => {
  const rows = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6']
  assert.deepEqual(computeSelectionRange(rows, 'r2', 'r5'), ['r2', 'r3', 'r4', 'r5'])
  assert.deepEqual(computeSelectionRange(rows, 'r5', 'r2'), ['r2', 'r3', 'r4', 'r5'])
  assert.deepEqual(computeSelectionRange(rows, 'missing', 'r4'), ['r4'])

  let state = reduceSelection(null, { type: 'click', id: 'r2' }, rows)
  assert.deepEqual([...state.selected], ['r2'])
  assert.equal(state.anchorId, 'r2')

  state = reduceSelection(state, { type: 'range', id: 'r5' }, rows)
  assert.deepEqual([...state.selected], ['r2', 'r3', 'r4', 'r5'])
  assert.equal(state.anchorId, 'r2', 'anchor holds so subsequent shift-clicks resize the range')
  assert.equal(state.focusedId, 'r5')

  state = reduceSelection(state, { type: 'range', id: 'r3' }, rows)
  assert.deepEqual([...state.selected], ['r2', 'r3'])

  state = reduceSelection(state, { type: 'toggle', id: 'r6' }, rows)
  assert.deepEqual([...state.selected], ['r2', 'r3', 'r6'])
  assert.equal(state.anchorId, 'r6')

  state = reduceSelection(state, { type: 'all' }, rows)
  assert.deepEqual([...state.selected], rows)

  state = reduceSelection(state, { type: 'clear' }, rows)
  assert.deepEqual([...state.selected], [])
})

test('keyboard navigation moves focus and extends shift-ranges without leaving bounds', () => {
  const rows = ['r1', 'r2', 'r3', 'r4']
  let state = reduceSelection({ selected: new Set(), anchorId: null, focusedId: 'r1' }, { type: 'keyboardMove', delta: 1 }, rows)
  assert.equal(state.focusedId, 'r2')
  assert.deepEqual([...state.selected], [])

  state = reduceSelection(state, { type: 'keyboardMove', delta: 1, shift: true }, rows)
  assert.equal(state.focusedId, 'r3')
  assert.equal(state.anchorId, 'r2')
  assert.deepEqual([...state.selected], ['r2', 'r3'])

  state = reduceSelection(state, { type: 'keyboardMove', edge: 'end', shift: true }, rows)
  assert.equal(state.focusedId, 'r4')
  assert.deepEqual([...state.selected], ['r2', 'r3', 'r4'])

  state = reduceSelection(state, { type: 'keyboardMove', edge: 'start' }, rows)
  assert.equal(state.focusedId, 'r1')
  assert.deepEqual([...state.selected], ['r2', 'r3', 'r4'], 'plain Home keeps existing selection')
})

test('spring FLIP frame sampler generates damped compositor transforms settling at 0', () => {
  assert.ok(TABLE_SPRING.k > 200 && TABLE_SPRING.zeta > 0.7)
  assert.ok(FOCUS_SPRING.k > 300 && FOCUS_SPRING.zeta > 0.7)
  const { frames, duration } = sampleSpringFrames(120, 0)
  assert.ok(duration >= 120 && duration <= 460, `unexpected duration ${duration}`)
  assert.ok(frames.length >= 8)
  assert.equal(frames[0].transform, 'translate3d(0, 120.00px, 0)')
  assert.equal(frames.at(-1).transform, 'translate3d(0, 0, 0)')
  const noop = sampleSpringFrames(0.1, 0)
  assert.equal(noop.duration, 0)
})

test('constructed stylesheet width rules are strict-CSP safe and lock every column', () => {
  const css = columnWidthRules('mbt-1', [44, 44, 120, 310], 518)
  assert.match(css, /table\[data-mb-table-id="mbt-1"\] \{ inline-size: 518px; \}/)
  assert.match(css, /col\[data-mb-col="2"\] \{ inline-size: 120px; \}/)
  assert.match(css, /col\[data-mb-col="3"\] \{ inline-size: 310px; \}/)
})

test('table primitive exports cleanly with zero inline styles and full reduced-motion support', () => {
  assert.equal(typeof mountTable, 'function')
  assert.throws(() => mountTable(null), /<table>/)
  const pkg = JSON.parse(read('package.json'))
  assert.equal(pkg.exports['./table.mjs'], './src/table.mjs')
  assert.equal(pkg.exports['./table.css'], './src/table.css')

  const js = read('src/table.mjs')
  assert.doesNotMatch(js, /\.style\b|innerHTML|setAttribute\(\s*['"]style/)
  assert.match(js, /prefers-reduced-motion/)
  assert.match(js, /adoptedStyleSheets/)

  const css = read('src/table.css')
  for (const selector of [
    '.mb-table-wrap',
    '.mb-table-scroll',
    '.mb-table-sort',
    '.mb-table-resizer',
    '.mb-table-guide',
    '.mb-table-focus-ring',
    '.mb-table-expand',
    '.mb-table-detail-clip',
    '@media (prefers-reduced-motion: reduce)',
  ]) {
    assert.ok(css.includes(selector), `missing ${selector}`)
  }
})

test('sparklines scale signed data and center constant or single readings', () => {
  const doc = {
    createElementNS(ns, tag) {
      assert.equal(ns, 'http://www.w3.org/2000/svg')
      return {
        tag, attrs: {}, children: [],
        setAttribute(key, value) { this.attrs[key] = String(value) },
        append(...nodes) { this.children.push(...nodes) },
      }
    },
  }
  const trend = createSparkline([-2, 0, 2], { doc })
  assert.equal(trend.attrs['aria-label'], '-2, 0, 2')
  assert.equal(trend.children[0].attrs.points, '3,21 42,12 81,3')
  assert.equal(trend.children[1].attrs.cy, '3')
  const flat = createSparkline([6, 6], { doc, label: 'Steady at six' })
  assert.equal(flat.attrs['aria-label'], 'Steady at six')
  assert.equal(flat.children[0].attrs.points, '3,12 81,12')
  assert.equal(createSparkline([5], { doc }).children[1].attrs.cx, '42')
  assert.throws(() => createSparkline([], { doc }), TypeError)
  assert.throws(() => createSparkline([NaN], { doc }), TypeError)
})
