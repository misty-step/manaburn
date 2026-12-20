import { createIcon } from '../src/icons.mjs'
import { mountSegment } from '../src/motion.mjs'
import { mountTable } from '../src/table.mjs'

const RUNS = Object.freeze([
  {
    id: 'MB-4192',
    task: 'Table sorting and resize',
    project: 'Manaburn',
    status: 'In progress',
    statusKey: 'running',
    duration: '14m',
    minutes: 14,
    cost: 1.84,
    updated: 'Dec 20, 19:28',
    updatedIso: '2026-12-20T19:28',
    owner: 'Design systems · v0.8',
    verdict: 'Desktop and mobile checks ready',
    summary: 'Adds smooth column sorting, bounded divider resizing with a live guide, shift-range selection, and steady row expansion.',
  },
  {
    id: 'OM-4187',
    task: 'History window pagination',
    project: 'Overmind',
    status: 'Complete',
    statusKey: 'passed',
    duration: '22m',
    minutes: 22,
    cost: 3.12,
    updated: 'Dec 20, 17:45',
    updatedIso: '2026-12-20T17:45',
    owner: 'Operations · v1.4',
    verdict: 'Verified across desktop and phone',
    summary: 'Loads older history pages incrementally so long activity timelines stay responsive without fetching full archives up front.',
  },
  {
    id: 'SC-4181',
    task: 'Review log priority order',
    project: 'Scry',
    status: 'In review',
    statusKey: 'review',
    duration: '31m',
    minutes: 31,
    cost: 4.65,
    updated: 'Dec 20, 16:12',
    updatedIso: '2026-12-20T16:12',
    owner: 'Quality · v2.1',
    verdict: 'Awaiting final editorial sign-off',
    summary: 'Places urgent items ahead of routine notes while preserving chronological order within each priority tier.',
  },
  {
    id: 'SB-4176',
    task: 'Guide archive cleanup',
    project: 'Spellbook',
    status: 'Complete',
    statusKey: 'passed',
    duration: '9m',
    minutes: 9,
    cost: 1.15,
    updated: 'Dec 20, 14:50',
    updatedIso: '2026-12-20T14:50',
    owner: 'Documentation · v3.0',
    verdict: 'All 48 guide links confirmed',
    summary: 'Retires outdated draft notes past their expiry window and refreshes the public reference index.',
  },
  {
    id: 'VN-4172',
    task: 'Quarterly cohort summary',
    project: 'Venture',
    status: 'Complete',
    statusKey: 'passed',
    duration: '46m',
    minutes: 46,
    cost: 6.40,
    updated: 'Dec 20, 12:30',
    updatedIso: '2026-12-20T12:30',
    owner: 'Analytics · v1.2',
    verdict: 'Figures and totals reconciled',
    summary: 'Compares quarterly retention and payback figures side by side in aligned tabular columns.',
  },
  {
    id: 'CH-4168',
    task: 'Daily puzzle midnight sync',
    project: 'Chrondle',
    status: 'Needs fix',
    statusKey: 'failed',
    duration: '19m',
    minutes: 19,
    cost: 2.78,
    updated: 'Dec 20, 10:15',
    updatedIso: '2026-12-20T10:15',
    owner: 'Games · v2.6',
    verdict: 'Time-zone rollover case under repair',
    summary: 'Prevents duplicate streak entries when players submit right across the midnight date changeover.',
  },
  {
    id: 'OM-4161',
    task: 'Preview link privacy check',
    project: 'Overmind',
    status: 'Complete',
    statusKey: 'passed',
    duration: '38m',
    minutes: 38,
    cost: 5.24,
    updated: 'Dec 19, 22:04',
    updatedIso: '2026-12-19T22:04',
    owner: 'Security · v1.4',
    verdict: 'Audit clean on shared previews',
    summary: 'Keeps shared review links neutral and free of private account identifiers before external sharing.',
  },
  {
    id: 'MB-4154',
    task: 'Mobile menu containment',
    project: 'Manaburn',
    status: 'Complete',
    statusKey: 'passed',
    duration: '17m',
    minutes: 17,
    cost: 2.08,
    updated: 'Dec 19, 19:33',
    updatedIso: '2026-12-19T19:33',
    owner: 'Design systems · v0.7',
    verdict: 'Verified at 390px and 1280px',
    summary: 'Keeps phone navigation tabs on one scannable row and replaces modal menus with inline disclosure.',
  },
  {
    id: 'RS-4149',
    task: 'Storage engine comparison',
    project: 'Research',
    status: 'In review',
    statusKey: 'review',
    duration: '52m',
    minutes: 52,
    cost: 7.90,
    updated: 'Dec 19, 16:40',
    updatedIso: '2026-12-19T16:40',
    owner: 'Research · v0.4',
    verdict: 'Checking latency percentiles',
    summary: 'Benchmarks five storage backends on cold startup speed, write cost, and repeatable snapshot recovery.',
  },
  {
    id: 'SC-4143',
    task: 'Live log detail drawer',
    project: 'Scry',
    status: 'Complete',
    statusKey: 'passed',
    duration: '26m',
    minutes: 26,
    cost: 3.45,
    updated: 'Dec 19, 13:18',
    updatedIso: '2026-12-19T13:18',
    owner: 'Quality · v2.1',
    verdict: 'Keyboard return and Escape verified',
    summary: 'Streams new output lines into the side drawer without stealing keyboard focus or jumping scroll position.',
  },
  {
    id: 'VN-4138',
    task: 'Weekly channel digest',
    project: 'Venture',
    status: 'Complete',
    statusKey: 'passed',
    duration: '11m',
    minutes: 11,
    cost: 1.42,
    updated: 'Dec 19, 09:55',
    updatedIso: '2026-12-19T09:55',
    owner: 'Analytics · v1.2',
    verdict: 'Numeric sort and badges verified',
    summary: 'Highlights marketing channels above target payback periods with clear text labels in both themes.',
  },
  {
    id: 'SB-4131',
    task: 'Offline font license audit',
    project: 'Spellbook',
    status: 'Complete',
    statusKey: 'passed',
    duration: '6m',
    minutes: 6,
    cost: 0.72,
    updated: 'Dec 18, 21:10',
    updatedIso: '2026-12-18T21:10',
    owner: 'Publishing · v3.0',
    verdict: 'All self-hosted font notices verified',
    summary: 'Confirms every shipped typeface carries its open font license locally with zero third-party requests.',
  },
])

const BADGE_CLASS = {
  passed: 'mb-badge mb-badge-ok',
  review: 'mb-badge mb-badge-warn',
  failed: 'mb-badge mb-badge-bad',
  running: 'mb-badge',
}

const BADGE_ICON = {
  passed: 'st-passed',
  review: 'st-review',
  failed: 'st-failed',
  running: 'st-running',
}

const $ = (id) => document.getElementById(id)
const make = (tag, attrs = {}, ...children) => {
  const node = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v)
  node.append(...children)
  return node
}

const tableEl = $('runs-table')
const tbody = $('runs-body')
const workbench = $('tb-workbench')
const summary = $('tb-summary')
const widthNote = $('tb-width-note')
const btnExpandSel = $('tb-expand-sel')
const btnCollapseAll = $('tb-collapse-all')
const btnClearSel = $('tb-clear-sel')
const btnResetWidths = $('tb-reset-widths')
const filterInput = $('tb-filter')
const wrapEl = $('tb-wrap')
const emptyEl = $('tb-empty')
const emptyQuery = $('tb-empty-query')

function buildRows() {
  const frag = document.createDocumentFragment()
  for (const run of RUNS) {
    const tr = make('tr', { class: 'mb-table-row', 'data-row-id': run.id })

    const cb = make('input', {
      type: 'checkbox',
      class: 'mb-table-check',
      'aria-label': `Select ${run.task}`,
    })
    const checkCell = make('td', { class: 'mb-table-cell-check' },
      make('label', { class: 'mb-table-check-wrap' }, cb),
    )

    const expandBtn = make('button', {
      type: 'button',
      class: 'mb-table-expand',
      'aria-expanded': 'false',
      'aria-label': `Toggle details for ${run.task}`,
    }, createIcon('chevron'))
    const expandCell = make('td', { class: 'mb-table-cell-expand' }, expandBtn)

    const statusBadge = make('span', { class: BADGE_CLASS[run.statusKey] ?? 'mb-badge' },
      createIcon(BADGE_ICON[run.statusKey] ?? 'info'),
      run.status,
    )

    tr.append(
      checkCell,
      expandCell,
      make('td', { class: 'tb-task-title' }, run.task),
      make('td', {}, run.project),
      make('td', { 'data-sort-value': run.status }, statusBadge),
      make('td', { class: 'mb-table-mono' }, run.id),
      make('td', { class: 'mb-table-mono', 'data-align': 'end', 'data-sort-value': String(run.minutes) }, run.duration),
      make('td', { class: 'mb-table-mono', 'data-align': 'end', 'data-sort-value': String(run.cost) }, `$${run.cost.toFixed(2)}`),
      make('td', { class: 'mb-table-mono', 'data-align': 'end', 'data-sort-value': run.updatedIso }, run.updated),
    )

    const detailRow = make('tr', {
      class: 'mb-table-detail-row',
      'data-detail-for': run.id,
      hidden: '',
      inert: '',
      'aria-hidden': 'true',
    },
      make('td', { class: 'mb-table-detail-cell', colspan: '9' },
        make('div', { class: 'mb-table-detail-clip' },
          make('div', { class: 'mb-table-detail-inner' },
            make('div', { class: 'mb-table-detail-body' },
              make('div', { class: 'tb-detail-grid' },
                make('div', { class: 'tb-detail-block' },
                  make('span', { class: 'mb-meta' }, 'Summary'),
                  make('p', {}, run.summary),
                ),
                make('div', { class: 'tb-detail-block' },
                  make('span', { class: 'mb-meta' }, 'Team & version'),
                  make('span', { class: 'tb-detail-value' }, run.owner),
                ),
                make('div', { class: 'tb-detail-block' },
                  make('span', { class: 'mb-meta' }, 'Review status'),
                  make('span', { class: 'tb-detail-value' }, run.verdict),
                ),
                make('div', { class: 'tb-detail-block' },
                  make('span', { class: 'mb-meta' }, 'Totals'),
                  make('span', { class: 'tb-detail-value' }, `${run.duration} · $${run.cost.toFixed(2)}`),
                ),
              ),
            ),
          ),
        ),
      ),
    )

    frag.append(tr, detailRow)
  }
  tbody.replaceChildren(frag)
}

buildRows()

let widthsChanged = false

function updateChrome() {
  const state = controller.getState()
  const visibleIds = new Set(
    [...tbody.children]
      .filter((tr) => tr.classList.contains('mb-table-row') && !tr.hidden)
      .map((tr) => tr.dataset.rowId),
  )
  const visibleRuns = RUNS.filter((r) => visibleIds.has(r.id))
  const selCount = state.selected.filter((id) => visibleIds.has(id)).length
  const expCount = state.expanded.filter((id) => visibleIds.has(id)).length

  summary.textContent = selCount > 0
    ? `${selCount} of ${visibleRuns.length} selected`
    : `${visibleRuns.length} ${visibleRuns.length === 1 ? 'release' : 'releases'}`

  const totalMin = visibleRuns.reduce((sum, r) => sum + r.minutes, 0)
  const totalCost = visibleRuns.reduce((sum, r) => sum + r.cost, 0)
  $('foot-count').textContent = `${visibleRuns.length} ${visibleRuns.length === 1 ? 'release' : 'releases'}`
  $('foot-duration').textContent = `${totalMin}m`
  $('foot-cost').textContent = `$${totalCost.toFixed(2)}`
  $('foot-selected').textContent = `${selCount} selected`

  btnExpandSel.disabled = selCount === 0
  btnClearSel.disabled = selCount === 0
  btnCollapseAll.disabled = expCount === 0
  btnResetWidths.disabled = !widthsChanged
}

const controller = mountTable(tableEl, {
  triStateSort: true,
  onSelect() {
    updateChrome()
  },
  onExpand() {
    updateChrome()
  },
  onResize({ index, key, label, width, clamped }) {
    if (index < 0) {
      widthsChanged = false
      widthNote.textContent = ''
    } else {
      widthsChanged = true
      const bound = clamped === 'min' ? ' (min)' : clamped === 'max' ? ' (max)' : ''
      widthNote.textContent = `${label || key}: ${width}px${bound}`
    }
    updateChrome()
  },
})

updateChrome()

function applyFilter() {
  const query = filterInput.value.trim().toLowerCase()
  const terms = query.split(/\s+/).filter(Boolean)
  let shown = 0
  for (const run of RUNS) {
    const match = terms.every((t) => `${run.id} ${run.task} ${run.project} ${run.status} ${run.owner}`.toLowerCase().includes(t))
    const row = tbody.querySelector(`tr.mb-table-row[data-row-id="${run.id}"]`)
    const detail = tbody.querySelector(`tr.mb-table-detail-row[data-detail-for="${run.id}"]`)
    if (row) row.hidden = !match
    if (detail) {
      if (!match) detail.hidden = true
      else detail.hidden = detail.dataset.expanded !== 'true'
    }
    if (match) shown++
  }
  wrapEl.hidden = shown === 0
  emptyEl.hidden = shown > 0
  emptyQuery.textContent = filterInput.value.trim()
  controller.sync()
  updateChrome()
}

filterInput.addEventListener('input', applyFilter)
$('tb-clear-filter').addEventListener('click', () => {
  filterInput.value = ''
  applyFilter()
  filterInput.focus()
})

btnExpandSel.addEventListener('click', () => {
  for (const id of controller.getState().selected) controller.toggleExpand(id, true)
  updateChrome()
})
btnCollapseAll.addEventListener('click', () => {
  controller.collapseAll()
  updateChrome()
})
btnClearSel.addEventListener('click', () => {
  controller.clearSelection()
  updateChrome()
})
btnResetWidths.addEventListener('click', () => {
  controller.resetWidths()
  updateChrome()
})

mountSegment($('tb-density'), {
  manageSelection: true,
  onSelect(_idx, { button }) {
    const val = button?.dataset.value ?? 'comfortable'
    if (val === 'compact') tableEl.dataset.density = 'compact'
    else delete tableEl.dataset.density
    controller.sync()
  },
})

mountSegment($('tb-register'), {
  manageSelection: true,
  onSelect(_idx, { button }) {
    const val = button?.dataset.value ?? 'editorial-ink'
    if (val === 'instrument') workbench.dataset.register = 'instrument'
    else delete workbench.dataset.register
  },
})
