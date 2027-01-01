/**
 * Every component this app adds to Manaburn. Export each one by name, show each of its
 * states in `storyboard`, and say why it exists in brand.json. The rest of the app
 * imports from here and never draws a control of its own.
 */
import { createIcon, mountKit, pop } from '/manaburn/kit.mjs'
import brand from './brand.json' with { type: 'json' }

/** Call once per page: theme, palette and this app's sound. */
export const mountDesign = () => mountKit({ sound: brand.sound })

function make(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props)
  node.append(...children)
  return node
}

const JOB = {
  ready: { badge: 'Ready', action: 'Run' },
  running: { badge: 'Running', action: 'Stop' },
  done: { badge: 'Done', action: 'Run again' },
  failed: { badge: 'Failed', action: 'Retry' },
}

/** One job. `onAction` returns the next state, or a promise of it. */
export function JobRow({ title, detail, state = 'ready', onAction = () => state }) {
  const badge = make('span', { className: 'mb-badge' }), note = make('p', { className: 'mb-meta', textContent: detail })
  const button = make('button', { type: 'button', className: 'mb-pill mb-pill-secondary' })
  button.dataset.mbPress = ''
  const row = make('article', { className: 'job-row' },
    make('div', { className: 'job-row-words' }, make('p', { className: 'job-row-title', textContent: title }), note),
    make('div', { className: 'mb-cluster' }, badge, button))
  function show(next) {
    row.dataset.state = state = next
    badge.className = 'mb-badge' + ({ done: ' mb-badge-ok', failed: ' mb-badge-bad' }[next] ?? '')
    badge.textContent = JOB[next].badge
    button.textContent = JOB[next].action
    button.setAttribute('aria-label', `${JOB[next].action}: ${title}`)
  }
  button.addEventListener('click', async () => { show(await onAction(state)); pop(badge) })
  show(state)
  return row
}

/** A small whole number with a button on each side. */
export function Stepper({ label, value = 1, min = 0, max = 9, onChange }) {
  const output = make('output'), end = { less: min, more: max }
  const button = (name, icon, step) => {
    const node = make('button', { type: 'button', className: 'mb-pill mb-pill-secondary mb-icon' }, createIcon(icon))
    node.dataset.mbPress = ''
    node.setAttribute('aria-label', `${name === 'less' ? 'Fewer' : 'More'} ${label}`)
    node.addEventListener('click', () => { set(value + step); onChange?.(value) })
    return node
  }
  const less = button('less', 'minus', -1), more = button('more', 'plus', 1)
  function set(next) {
    value = Math.min(max, Math.max(min, next))
    output.textContent = value
    less.disabled = value === end.less
    more.disabled = value === end.more
  }
  const root = make('div', { className: 'stepper' }, less, output, more)
  root.setAttribute('role', 'group')
  root.setAttribute('aria-label', label)
  set(value)
  return root
}

const toggle = state => state === 'running' ? 'ready' : 'running'

/** Every state a person can meet, by component. Each function returns a fresh element. */
export const storyboard = {
  JobRow: {
    Ready: () => JobRow({ title: 'Publish tide tables', detail: 'Runs at 04:00', onAction: toggle }),
    Running: () => JobRow({ title: 'Import buoy readings', detail: '212 of 640 readings', state: 'running', onAction: toggle }),
    Done: () => JobRow({ title: 'Back up the harbor log', detail: 'Finished at 03:12', state: 'done', onAction: toggle }),
    Failed: () => JobRow({ title: 'Send the pilot roster to every boat on the morning shift', detail: 'The mail server refused 3 addresses', state: 'failed', onAction: toggle }),
  },
  Stepper: {
    Resting: () => Stepper({ label: 'berths', value: 3 }),
    'At its lowest': () => Stepper({ label: 'pilots', value: 0 }),
    'At its highest': () => Stepper({ label: 'tugs', value: 9 }),
  },
}
