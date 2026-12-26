import { createIcon, SVG_NS } from '/src/icons.mjs'
import { mountStage } from '/src/stage.mjs'
import { directions, mountDrawing } from './draw.mjs'
import { steps, seconds, stamp, frame, end } from './turn.mjs'

const $ = (selector) => document.querySelector(selector)
const node = (tag, text) => {
  const el = document.createElement(tag)
  if (text) el.textContent = text
  return el
}
const icon = (name) => createIcon(name, { size: 18 })
const motion = matchMedia('(prefers-reduced-motion: reduce)')
let position = 0,
  snapshot = frame(0),
  previous = 0,
  playing = false,
  raf = 0
let selected = 0,
  compare = false,
  relative = false

function button(el, label, action) {
  el.setAttribute('aria-label', label)
  el.title = label
  el.addEventListener('click', action)
  return el
}
const choices = directions.map(({ name, id }) => {
  const choice = button(node('button'), name, () => choose(id))
  choice.append(node('canvas'), node('span', name))
  $('#choices').append(choice)
  const card = button(node('button'), 'Open ' + name, () => {
    choose(id)
    choice.focus({ preventScroll: true })
    $('#content').scrollIntoView({ block: 'start' })
  })
  const heading = node('span', name)
  heading.append(icon('out'))
  card.append(heading, node('canvas'), node('small'))
  $('#grid').append(card)
  return { choice, card }
})
const read = (id) => ({ id, f: snapshot, time: position / 10 })
const main = mountDrawing($('#field canvas'), () => read(selected))
const inline = mountDrawing($('.readout canvas'), () => read(selected), true)
const icons = choices.map(({ choice }, id) => mountDrawing(choice.querySelector('canvas'), () => read(id), true))
const comparisons = choices.map(({ card }, id) => mountDrawing(card.querySelector('canvas'), () => read(id)))
function choose(id, all = false) {
  selected = id
  compare = all
  $('#desk').classList.toggle('all', all)
  $('#desk').dataset.view = all ? 'Compare' : directions[id].name
  $('#log-name').textContent = all
    ? 'Turn log'
    : ['Turn log', 'Tool paths', 'Step timers', 'Time ledger', 'Call activity', 'Field notes'][id]
  $('#grid').hidden = !all
  $('#single').hidden = all
  choices.forEach(({ choice }, i) => choice.setAttribute('aria-pressed', !all && id === i))
  icons.forEach((view) => view.recolor())
  $('#compare').setAttribute('aria-pressed', all)
  $('#key').textContent = all ? 'Choose a study to open it at this instant.' : directions[id].key
  paint(true)
}
$('#compare').prepend(icon('grid'))
$('#compare').addEventListener('click', () => choose(selected, !compare))

// Each span has a fixed place in the log. Only a disclosure owned by the
// reader can change row height. Rewinding also rewinds its evidence.
const states = { waiting: 'Waiting', running: 'Running', success: 'Succeeded', retry: 'Retrying', error: 'HTTP 503' }
const symbols = { success: 'check', retry: 'refresh', error: 'x' }
function circle(svg, x, y, r) {
  const dot = document.createElementNS(SVG_NS, 'circle')
  dot.setAttribute('cx', x)
  dot.setAttribute('cy', y)
  dot.setAttribute('r', r)
  svg.append(dot)
  return dot
}
const notes = [
  'Planned the checks',
  'Found v0.16.0',
  'Read the tag',
  'Loaded eight assets',
  'Page returned 503',
  'Recovered the page',
  'Matched the release',
  'Sent the report',
]
const entries = steps.map((step) => {
  const row = node('details'),
    summary = node('summary')
  const symbol = node('span'),
    name = node('span', step.name),
    duration = node('span'),
    when = node('time')
  const chart = document.createElementNS(SVG_NS, 'svg')
  chart.setAttribute('aria-hidden', 'true')
  chart.setAttribute('viewBox', '0 0 92 24')
  const dots = Array.from({ length: 23 }, (_, i) => circle(chart, 2 + i * 4, 12, 1.55))
  const offset = node('span')
  offset.className = 'offset'
  const info = node('p'),
    meta = node('small'),
    text = node('span')
  info.append(meta, text)
  summary.append(symbol, name, chart, offset, duration, when, icon('chevron'))
  row.append(summary, info)
  if (step.id === 2) $('#rows').append(node('h3', '3 parallel calls'))
  $('#rows').append(row)
  row.addEventListener('toggle', () => {
    if (row.open) setPlaying(false)
  })
  return { row, summary, symbol, name, when, offset, duration, meta, text, dots }
})
function updateRow(step, force) {
  const { id, status, start, stop, elapsed } = step
  const { row, summary, symbol, name, when, offset, duration, meta, text, dots } = entries[id]
  const waiting = status === 'waiting',
    finished = status === 'success' || status === 'error'
  if (!force && row.dataset.status === status && (finished || waiting)) return
  const view = compare ? -1 : selected
  if (force || row.dataset.status !== status) {
    row.hidden = view === 5 && waiting
    if (id === 2) $('#rows h3').hidden = row.hidden
    row.dataset.status = status
    symbol.replaceChildren(symbols[status] ? icon(symbols[status]) : node('i'))
    name.textContent = view === 5 && finished ? notes[id] : status === 'error' ? 'Page · 503' : step.name
    offset.textContent = waiting ? '—' : relative ? stamp(start) : '+' + seconds(start)
    when.textContent = waiting ? '—' : relative ? '+' + seconds(start) : stamp(start)
    when.title = waiting ? '' : stamp(start) + ' UTC · +' + seconds(start)
    symbol.setAttribute('aria-label', states[status])
    symbol.setAttribute('role', 'img')
    text.textContent = waiting ? 'This step has yet to start.' : finished ? step.result : step.working
  }
  duration.textContent = waiting ? '—' : seconds(elapsed)
  meta.textContent = waiting
    ? 'Waiting'
    : states[status] + ' · +' + seconds(start) + ' · ' + stamp(start) + (finished ? ' – ' + stamp(stop) : '') + ' UTC'
  // The log pairs each study with its own reading of the same interval.
  dots.forEach((dot, i) => {
    const t = (i * end) / dots.length
    const inside = t >= start && t < stop,
      dial = view === 2
    const filled = dial ? i / dots.length < elapsed / (stop - start) : inside && t < start + elapsed
    const a = (i / dots.length) * Math.PI * 2
    const y =
      view === 1 && id >= 2 && id <= 4
        ? (id - 3) * 8 * Math.cos(a / 4) ** 2
        : view === 4
          ? Math.sin(a * 6) * (filled ? 9 : 2)
          : 0
    dot.setAttribute('cx', dial ? 46 + 10 * Math.sin(a) : 2 + i * 4)
    dot.setAttribute('cy', dial ? 12 - 10 * Math.cos(a) : 12 + y)
    dot.setAttribute('opacity', filled ? '1' : dial || inside ? '.35' : '.14')
    dot.setAttribute('r', dial ? '1.2' : filled ? '1.95' : '1.25')
  })
}

const timing = $('#timing')
function showTiming() {
  timing.toggleAttribute('data-relative', relative)
  timing.replaceChildren(icon('clock'), relative ? 'Relative' : 'Exact time')
  timing.title = relative ? 'Show UTC start times' : 'Show seconds from the start'
  timing.setAttribute('aria-label', timing.textContent + '. ' + timing.title)
}
timing.addEventListener('click', () => {
  relative = !relative
  showTiming()
  paint(true)
})

const seek = $('#seek'),
  play = $('#play')
const chapters = [
  [0, 'Think'],
  [56, 'Search'],
  [120, 'Parallel'],
  [235, 'Retry'],
  [316, 'Verify'],
  [385, 'Send'],
]
for (const [tick, title] of chapters) {
  const jump = button(node('button', title), title + ' at ' + seconds(tick), () => scrub(tick))
  $('#chapters').append(jump)
}
const track = mountStage($('.track canvas'), {
  paint() {
    const {
      paper,
      W,
      H,
      inks: [hot, ink],
    } = track
    paper.start()
    const x = (t) => 8 + ((W - 16) * t) / end
    const count = Math.floor((W - 16) / 5)
    for (let i = 0; i <= count; i++) {
      const t = (i * end) / count
      const major = chapters.some(([at]) => Math.abs(at - t) < end / count / 2)
      const radius = major ? 2.2 : 1.5
      paper.dot(x(t), H / 2, radius, t <= position ? hot : ink, t <= position || major ? 1 : 0.36)
      if (major)
        for (const sign of [-1, 1]) for (let j = 1; j <= 2; j++) paper.dot(x(t), H / 2 + sign * j * 4, 1.1, ink, 0.55)
    }
    paper.dot(x(position), H / 2, 7.5, hot)
    paper.show()
    return 0
  },
})
track.open()

function paint(force = false) {
  const changed = force || snapshot.t !== Math.floor(position)
  if (changed) {
    snapshot = frame(position)
    const { t, rows, title, note } = snapshot
    $('#clock').textContent = (selected === 3 || selected === 5 ? '+' + seconds(t) + ' · ' : '') + stamp(t) + ' UTC'
    if ($('#state').textContent !== title) {
      $('#state').textContent = title
      $('#note').textContent = note
    }
    $('#elapsed').textContent = seconds(t)
    seek.value = t
    seek.setAttribute('aria-valuetext', seconds(t) + ' of 42.8s, ' + title)
    rows.forEach((step) => updateRow(step, force))
    const chapter = chapters.findLastIndex(([at]) => t >= at)
    Array.from($('#chapters').children).forEach((b, i) => {
      if (i === chapter) b.setAttribute('aria-current', 'step')
      else b.removeAttribute('aria-current')
    })
    if (compare)
      choices.forEach(({ card }) => {
        if (card.lastChild.textContent !== title) card.lastChild.textContent = title
      })
  }
  if (!motion.matches || force || changed) {
    track.wake()
    if (compare) comparisons.forEach((view) => view.wake())
    else {
      main.wake()
      inline.wake()
    }
    if (force || !motion.matches) icons.forEach((view) => view.wake())
  }
}
function loop(now) {
  position = Math.min(end, position + (now - previous) / 100)
  previous = now
  paint()
  if (position >= end) setPlaying(false)
  else raf = requestAnimationFrame(loop)
}
function setPlaying(next) {
  cancelAnimationFrame(raf)
  playing = next
  const replay = !playing && position === end
  play.replaceChildren(icon(playing ? 'pause' : replay ? 'refresh' : 'play'))
  play.title = playing ? 'Pause' : replay ? 'Replay' : 'Play'
  play.setAttribute('aria-label', play.title)
  if (playing) {
    previous = performance.now()
    raf = requestAnimationFrame(loop)
  }
}
function scrub(tick) {
  position = tick
  setPlaying(false)
  paint(true)
}
seek.addEventListener('input', () => scrub(seek.valueAsNumber))
button($('#reset'), 'Back to start', () => scrub(0)).append(icon('reset'))
play.addEventListener('click', () => {
  if (position === end) scrub(0)
  setPlaying(!playing)
})
motion.addEventListener('change', () => {
  if (motion.matches) setPlaying(false)
  paint(true)
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) setPlaying(false)
})
document.fonts.ready.then(() => paint(true))
showTiming()
choose(0)
setPlaying(!motion.matches)
