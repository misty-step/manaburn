import { createIcon } from '../src/icons.mjs'
import { mountSegment } from '../src/motion.mjs'
import { mountTable } from '../src/table.mjs'

const REPAIRS = Object.freeze([
  {
    id: 'RB-412', task: 'Mantel clock loses an hour a day', trade: 'Clocks', status: 'On the bench', statusKey: 'running',
    minutes: 74, cost: 18.40, updated: 'Dec 20, 19:28', updatedIso: '2026-12-20T19:28', owner: 'Noor · bench 2', next: 'Test it overnight',
    summary: 'The mainspring was tired and the third wheel was dry. New spring fitted, pivots cleaned and oiled.',
  },
  {
    id: 'RB-409', task: 'Concertina with two silent keys', trade: 'Instruments', status: 'Ready', statusKey: 'passed',
    minutes: 52, cost: 6.15, updated: 'Dec 20, 17:45', updatedIso: '2026-12-20T17:45', owner: 'Tomasz · bench 4', next: 'Call Mrs Adair',
    summary: 'Two reeds had slipped out of tune with the bellows. Reset in wax and played through a full scale.',
  },
  {
    id: 'RB-407', task: 'Waxed jacket, torn at the pocket', trade: 'Textiles', status: 'Quote sent', statusKey: 'review',
    minutes: 35, cost: 4.80, updated: 'Dec 20, 16:12', updatedIso: '2026-12-20T16:12', owner: 'Ines · table', next: 'Waiting for a yes',
    summary: 'The tear runs into the lining. A patch from the inside hem will hide it. Rewaxing is extra.',
  },
  {
    id: 'RB-404', task: 'Bicycle lamp, bad switch', trade: 'Electrics', status: 'Ready', statusKey: 'passed',
    minutes: 19, cost: 2.30, updated: 'Dec 20, 14:50', updatedIso: '2026-12-20T14:50', owner: 'Noor · bench 2', next: 'Shelf C, blue tag',
    summary: 'Corroded contact inside the switch. Filed clean and fitted with a new spring washer.',
  },
  {
    id: 'RB-401', task: 'Oak chair, split back rail', trade: 'Furniture', status: 'Ready', statusKey: 'passed',
    minutes: 96, cost: 11.25, updated: 'Dec 20, 12:30', updatedIso: '2026-12-20T12:30', owner: 'Bram · workshop', next: 'Collect after Friday',
    summary: 'Steamed the rail open, glued it with hide glue and clamped it for a day. The split is hard to find now.',
  },
  {
    id: 'RB-398', task: 'Film camera, shutter sticks at 1/30', trade: 'Cameras', status: 'Needs a part', statusKey: 'failed',
    minutes: 41, cost: 22.60, updated: 'Dec 20, 10:15', updatedIso: '2026-12-20T10:15', owner: 'Lena · bench 1', next: 'Spring due Tuesday',
    summary: 'The slow-speed spring has lost its bend. A donor body is on its way from Leeds.',
  },
  {
    id: 'RB-393', task: 'Stand mixer hums but won’t turn', trade: 'Electrics', status: 'Ready', statusKey: 'passed',
    minutes: 63, cost: 14.95, updated: 'Dec 19, 22:04', updatedIso: '2026-12-19T22:04', owner: 'Noor · bench 2', next: 'Paid and packed',
    summary: 'Stripped worm gear. Replaced it, cleared the old grease and ran it under load for ten minutes.',
  },
  {
    id: 'RB-390', task: 'Leather satchel, broken buckle', trade: 'Textiles', status: 'Ready', statusKey: 'passed',
    minutes: 28, cost: 5.40, updated: 'Dec 19, 19:33', updatedIso: '2026-12-19T19:33', owner: 'Ines · table', next: 'Shelf A, red tag',
    summary: 'Cast brass buckle to match the other side. Restitched by hand through the old holes.',
  },
  {
    id: 'RB-386', task: 'Accordion bellows, slow leak', trade: 'Instruments', status: 'Quote sent', statusKey: 'review',
    minutes: 118, cost: 38.75, updated: 'Dec 19, 16:40', updatedIso: '2026-12-19T16:40', owner: 'Tomasz · bench 4', next: 'Owner is deciding',
    summary: 'Four corners have worn through. New gussets will cost less than half of a new set of bellows.',
  },
  {
    id: 'RB-381', task: 'Barometer stuck on “Change”', trade: 'Clocks', status: 'Ready', statusKey: 'passed',
    minutes: 57, cost: 9.10, updated: 'Dec 19, 13:18', updatedIso: '2026-12-19T13:18', owner: 'Lena · bench 1', next: 'Posted to Whitby',
    summary: 'The chain had jumped its pulley. Reseated it and checked the reading against the workshop gauge.',
  },
  {
    id: 'RB-377', task: 'Picture frame, missing corner', trade: 'Furniture', status: 'Ready', statusKey: 'passed',
    minutes: 44, cost: 7.20, updated: 'Dec 19, 09:55', updatedIso: '2026-12-19T09:55', owner: 'Bram · workshop', next: 'Shelf B, green tag',
    summary: 'Pressed a mould from the opposite corner, cast the missing leaves and toned them with bronze powder.',
  },
  {
    id: 'RB-372', task: 'Wind-up tin robin', trade: 'Toys', status: 'Ready', statusKey: 'passed',
    minutes: 12, cost: 0.85, updated: 'Dec 18, 21:10', updatedIso: '2026-12-18T21:10', owner: 'Lena · bench 1', next: 'Tell Edie it hops',
    summary: 'One bent tab was catching the cam. Straightened it. The robin hops again.',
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

const tableEl = $('repairs-table')
const tbody = $('repairs-body')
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
  for (const repair of REPAIRS) {
    const tr = make('tr', { class: 'mb-table-row', 'data-row-id': repair.id })

    const cb = make('input', {
      type: 'checkbox',
      class: 'mb-table-check',
      'aria-label': `Select ${repair.task}`,
    })
    const checkCell = make('td', { class: 'mb-table-cell-check' },
      make('label', { class: 'mb-table-check-wrap' }, cb),
    )

    const expandBtn = make('button', {
      type: 'button',
      class: 'mb-table-expand',
      'aria-expanded': 'false',
      'aria-label': `Toggle details for ${repair.task}`,
    }, createIcon('chevron'))
    const expandCell = make('td', { class: 'mb-table-cell-expand' }, expandBtn)

    const statusBadge = make('span', { class: BADGE_CLASS[repair.statusKey] ?? 'mb-badge' },
      createIcon(BADGE_ICON[repair.statusKey] ?? 'info'),
      repair.status,
    )

    tr.append(
      checkCell,
      expandCell,
      make('td', { class: 'tb-task-title' }, repair.task),
      make('td', {}, repair.trade),
      make('td', { 'data-sort-value': repair.status }, statusBadge),
      make('td', { class: 'mb-table-mono' }, repair.id),
      make('td', { class: 'mb-table-mono', 'data-align': 'end', 'data-sort-value': String(repair.minutes) }, `${repair.minutes}m`),
      make('td', { class: 'mb-table-mono', 'data-align': 'end', 'data-sort-value': String(repair.cost) }, `$${repair.cost.toFixed(2)}`),
      make('td', { class: 'mb-table-mono', 'data-align': 'end', 'data-sort-value': repair.updatedIso }, repair.updated),
    )

    const detailRow = make('tr', {
      class: 'mb-table-detail-row',
      'data-detail-for': repair.id,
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
                  make('p', {}, repair.summary),
                ),
                make('div', { class: 'tb-detail-block' },
                  make('span', { class: 'mb-meta' }, 'Repairer'),
                  make('span', { class: 'tb-detail-value' }, repair.owner),
                ),
                make('div', { class: 'tb-detail-block' },
                  make('span', { class: 'mb-meta' }, 'Next step'),
                  make('span', { class: 'tb-detail-value' }, repair.next),
                ),
                make('div', { class: 'tb-detail-block' },
                  make('span', { class: 'mb-meta' }, 'Totals'),
                  make('span', { class: 'tb-detail-value' }, `${repair.minutes}m · $${repair.cost.toFixed(2)}`),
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
  const visible = REPAIRS.filter((r) => visibleIds.has(r.id))
  const selCount = state.selected.filter((id) => visibleIds.has(id)).length
  const expCount = state.expanded.filter((id) => visibleIds.has(id)).length

  summary.textContent = selCount > 0
    ? `${selCount} of ${visible.length} selected`
    : `${visible.length} ${visible.length === 1 ? 'repair' : 'repairs'}`

  const totalMin = visible.reduce((sum, r) => sum + r.minutes, 0)
  const totalCost = visible.reduce((sum, r) => sum + r.cost, 0)
  $('foot-count').textContent = `${visible.length} ${visible.length === 1 ? 'repair' : 'repairs'}`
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
  for (const repair of REPAIRS) {
    const match = terms.every((t) => `${repair.id} ${repair.task} ${repair.trade} ${repair.status} ${repair.owner}`.toLowerCase().includes(t))
    const row = tbody.querySelector(`tr.mb-table-row[data-row-id="${repair.id}"]`)
    const detail = tbody.querySelector(`tr.mb-table-detail-row[data-detail-for="${repair.id}"]`)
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
    const val = button?.dataset.value ?? 'neutral'
    if (val === 'instrument' || val === 'editorial-ink') workbench.dataset.register = val
    else delete workbench.dataset.register
  },
})
