import { mountRange, pop } from '/manaburn/kit.mjs'

function el(tag, className, ...children) {
  const node = document.createElement(tag)
  if (className) node.className = className
  node.append(...children)
  return node
}

const STATUS = { 'on-time': 'On time', boarding: 'Boarding now', delayed: 'Delayed', cancelled: 'Cancelled' }

/** Holds one place, then lets it go. Says so in words each time. */
export function PlaceButton({ places, held = false, island = '' }) {
  const button = el('button', 'mb-pill place-button')
  button.type = 'button'
  button.dataset.mbPress = ''
  function draw() {
    button.disabled = !places && !held
    button.classList.toggle('mb-pill-secondary', held)
    button.setAttribute('aria-pressed', String(held))
    button.textContent = held ? 'Place held' : places ? 'Hold a place' : 'Full'
    if (island && !button.disabled) button.setAttribute('aria-label', `${button.textContent}, ${island}`)
  }
  button.addEventListener('click', () => { held = !held; draw(); if (held) pop(button) })
  draw()
  return button
}

/** One departure. */
export function SailingRow({ time, island, berth, status, note, places }) {
  const detail = el('p', 'sailing-row-detail', `${STATUS[status]}, berth ${berth}`)
  if (note) detail.append(' ', el('span', 'sailing-row-note', note))
  const row = el('article', 'sailing-row', el('time', 'sailing-row-time', time), el('div', '', el('p', 'sailing-row-island', island), detail))
  row.dataset.status = status
  if (status !== 'cancelled') row.append(PlaceButton({ places, island }))
  return row
}

/** Water height through the day. Drag the hour to plan a landing. */
export function TideGauge({ hour, high, low, highAt }) {
  const water = el('div', 'tide-gauge-water'), reading = el('output', 'tide-gauge-reading'), note = el('span', 'mb-meta')
  const range = Object.assign(document.createElement('input'), { type: 'range', min: 0, max: 23, value: hour })
  range.setAttribute('aria-label', 'Hour of the day')
  const sheet = water.animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { duration: 1000, fill: 'both' })
  sheet.pause()
  function draw() {
    const share = (1 + Math.cos((range.valueAsNumber - highAt) / 12.4 * 2 * Math.PI)) / 2
    sheet.currentTime = 1000 * (.08 + .84 * share)
    reading.textContent = `${(low + (high - low) * share).toFixed(1)} m`
    note.textContent = `at ${String(range.value).padStart(2, '0')}:00`
  }
  range.addEventListener('input', draw)
  draw()
  const slider = el('span', 'mb-range', range)
  mountRange(range)
  return el('div', 'tide-gauge', el('div', 'tide-gauge-wall', water), el('div', '', reading, ' ', note), slider)
}
