// The cockpit and brief pieces, each in the states a person meets. The markup here is the
// markup to copy; guide/cards/cockpit.md has the same pieces as plain HTML.
import { createIcon, flip, mountRailTrack, onThemeChange } from './manaburn/kit.mjs'
import { film, filmFonts, drawFilm, playFilm } from './film.mjs'

export function cockpit({ make, button }) {
  const words = (className, text) => make('span', { className, textContent: text })
  const attributes = (node, values) => { for (const [name, value] of Object.entries(values)) node.setAttribute(name, value); return node }

  // ---- One decision ----
  const facts = (...all) => make('dl', { className: 'mb-action-card-facts' }, ...all.map(([name, value, tone]) => make('div', {}, make('dt', { textContent: name }), make('dd', { textContent: value, data: tone ? { tone } : {} }))))
  const ask = (title, reason) => make('div', { className: 'mb-action-card-words' }, make('h3', { className: 'mb-action-card-ask', textContent: title }), make('p', { textContent: reason }))
  const actions = (...all) => make('div', { className: 'mb-action-card-actions' }, ...all)
  const card = (...children) => make('article', { className: 'mb-action-card' }, ...children)
  const outcome = text => make('div', { className: 'mb-action-card-words' }, make('p', { className: 'mb-action-card-outcome', role: 'status' }, createIcon('check'), text))

  function waiting() {
    const yes = button('Ship tonight'), later = button('Decide later', 'mb-pill-secondary')
    const menu = make('div', { className: 'mb-popover', id: 'sb-later', popover: 'auto', data: { mbAnchored: '' } },
      ...['In an hour', 'Tomorrow at nine'].map(text => attributes(make('button', { type: 'button', className: 'mb-menu-item' }, make('span', { textContent: text })), { popovertarget: 'sb-later', popovertargetaction: 'hide' })))
    later.setAttribute('popovertarget', 'sb-later')
    const whole = [ask('Ship the tide table fix tonight?', 'Two harbors show high water an hour early. The fix passed every check and can be undone in one step.'),
      facts(['Boats affected', '14'], ['Checks', '38 of 38', 'ok'], ['Waiting', '12 min']), actions(yes, later), menu]
    const held = card(...whole), undo = button('Undo shipping', 'mb-pill-ghost')
    yes.addEventListener('click', () => { held.dataset.state = 'decided'; held.replaceChildren(outcome('Shipping tonight at 23:00'), actions(undo)); undo.focus() })
    undo.addEventListener('click', () => { delete held.dataset.state; held.replaceChildren(...whole); yes.focus() })
    return held
  }
  function decided() {
    const held = card(outcome('Roster sent to 31 boats'), actions(button('Undo sending', 'mb-pill-ghost')))
    held.dataset.state = 'decided'
    return held
  }

  // ---- Detail on request ----
  const disclose = (title, gist, body, open = false) => make('details', { className: 'mb-disclose', open },
    make('summary', {}, words('mb-disclose-title', title), words('mb-disclose-gist', gist)), make('div', { className: 'mb-disclose-body' }, ...body))
  const para = text => make('p', { textContent: text })

  // ---- What is running ----
  const clock = minute => `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`
  const rail = make('div'), host = make('div', {}, rail)
  const jobs = now => [
    { id: 'roster', name: 'Send pilot roster', state: now > 276 ? 'done' : 'blocked', from: 252, to: now > 276 ? 281 : 264, value: now > 276 ? '29 min' : '12 min' },
    { id: 'buoys', name: 'Import buoy readings', state: 'active', from: 246, to: now, value: `${now - 246} min` },
    { id: 'tides', name: 'Publish tide tables', state: now > 276 ? 'active' : 'waiting', from: now > 276 ? 281 : 282, to: now > 276 ? now : 294, value: now > 276 ? `${now - 281} min` : 'at ' + clock(282) },
    { id: 'backup', name: 'Back up harbor log', state: 'done', from: 240, to: 251, value: '11 min' },
  ]
  // Whoever needs a person comes first, then whatever is moving.
  const rank = { blocked: 0, active: 1, waiting: 2, done: 3 }
  const at = now => ({ now, rows: jobs(now).sort((a, b) => rank[a.state] - rank[b.state]) })
  const live = mountRailTrack(rail, { label: 'Overnight jobs, four to five', start: 240, end: 300, ticks: ['04:00', '04:15', '04:30', '04:45', '05:00'], ...at(276) })
  let later = false
  const advance = button('Move on ten minutes', 'mb-pill-secondary')
  advance.addEventListener('click', () => { later = !later; live.set(at(later ? 286 : 276)); advance.textContent = later ? 'Go back ten minutes' : 'Move on ten minutes' })

  // ---- What shipped ----
  const line = (tag, icon, title, meta, open) => make(tag, { className: 'mb-receipt-line' }, createIcon(icon), words('mb-receipt-title', title), words('mb-receipt-meta', meta),
    ...open ? [make('span', { className: 'mb-receipt-open' }, createIcon('play'), open)] : [])
  const receipt = (tone, ...children) => make(children.length > 1 ? 'details' : 'div', { className: 'mb-receipt', data: { tone } }, ...children)
  // A product puts a <video controls> here. The storyboard ships no media, so it draws its film live.
  const clip = attributes(make('canvas', { width: 1280, height: 720 }), { role: 'img', 'aria-label': 'High water moves from six to seven o’clock on the tide table' })
  const again = button('Play again', 'mb-pill-secondary')
  let stop = () => {}
  const play = () => { stop(); stop = playFilm(clip) }
  again.addEventListener('click', play)
  const watched = receipt('ok', line('summary', 'check', 'Tide tables corrected', 'Live at 23:04', `Watch 0:${String(Math.round(film.seconds)).padStart(2, '0')}`),
    make('figure', { className: 'mb-receipt-preview' }, clip, make('figcaption', { textContent: 'Both harbors now agree with the gauge on the pier.' }), make('div', {}, again)))
  watched.addEventListener('toggle', async () => { stop(); if (!watched.open) return; drawFilm(clip, 0); await filmFonts(); if (watched.open) play() })
  onThemeChange(() => { if (watched.open) { stop(); drawFilm(clip, film.frames - 1) } })
  const receipts = make('div', {}, watched,
    receipt('ok', line('div', 'check', 'Roster sent to 31 boats', 'Sent at 22:40')),
    receipt('bad', line('div', 'alert', 'Backup stopped at 61 percent and the disk is full', 'Failed at 22:12')))

  // ---- Things that come and go ----
  const opener = attributes(button('Open the run log', 'mb-pill-secondary'), { command: 'show-modal', commandfor: 'sb-sheet' })
  const closer = attributes(make('button', { type: 'button', className: 'mb-pill mb-pill-ghost mb-icon' }, createIcon('x')), { 'aria-label': 'Close the run log', command: 'close', commandfor: 'sb-sheet' })
  const sheet = attributes(make('dialog', { className: 'mb-dialog', id: 'sb-sheet' },
    make('div', { className: 'mb-dialog-head' }, make('h3', { className: 'mb-title', id: 'sb-sheet-title', textContent: 'Run 2214' }), closer),
    make('div', { className: 'mb-dialog-body mb-stack' }, para('Press Escape or anywhere outside to close this. Close it while it is still arriving and it turns around where it is.'),
      make('dl', { className: 'sb-sheet-facts' }, ...[['Started', '22:58'], ['Finished', '23:04'], ['Boats', '14']].flatMap(([name, value]) => [make('dt', { textContent: name }), make('dd', { textContent: value })])))), { closedby: 'any', 'aria-labelledby': 'sb-sheet-title' })

  const tiles = make('ol', { className: 'sb-tiles' }, ...Array.from({ length: 8 }, (_, i) => make('li', { textContent: i + 1 })))
  const shuffle = button('Shuffle tiles', 'mb-pill-secondary'), sort = button('Sort tiles', 'mb-pill-secondary')
  const order = compare => flip(tiles, () => tiles.append(...[...tiles.children].sort(compare)))
  let turn = 3
  shuffle.addEventListener('click', () => { turn = turn * 5 % 17 || 3; order((a, b) => a.textContent * turn % 11 - b.textContent * turn % 11) })
  sort.addEventListener('click', () => order((a, b) => a.textContent - b.textContent))

  return [
    { title: 'Action card', note: 'One decision, readable in nine seconds: the ask, the reason, three facts, the answer. Press Ship tonight, then undo it.', pieces: [
      { label: 'Waiting for an answer', all: true, nodes: [waiting()] },
      { label: 'Something is wrong', nodes: [card(ask('Free some disk space for the backup?', 'Last night’s copy stopped early. Tonight’s will fail too.'), facts(['Disk', '98% full', 'bad'], ['Next run', '22:00']), actions(button('Clear old copies'), button('Skip tonight', 'mb-pill-ghost')))] },
      { label: 'Answered', nodes: [decided()] },
    ] },
    { title: 'Disclosure', note: 'The line under each heading answers most readers. The rest opens when asked, and finds itself when someone searches the page.', pieces: [
      { label: 'Two folded, one open', all: true, nodes: [make('div', {},
        disclose('What was wrong', 'Two harbors kept winter time after the clocks moved.', [para('The gauge reports in local time and the table in universal time. The import added the offset twice for any harbor whose record named its zone in full.')]),
        disclose('How it was checked', '38 checks passed, including a full year of tides.', [para('Every high and low water for 2026 was compared with the printed almanac. The largest difference is two minutes, at Port Askaig in March.'), make('pre', { tabIndex: 0, textContent: 'harbors   41\nreadings  28,914\nworst     00:02' })], true),
        disclose('How to undo it', 'One step, and nothing is lost.', [para('Choose Undo shipping on the card above. The old table comes back within a minute and the corrected one is kept.')]))] },
    ] },
    { title: 'Live rail', note: 'Who is doing what, on one clock. Each state has a shape and a word, so it reads in gray and in a still. Bars and rows glide only when something changes.', pieces: [
      { label: 'Four jobs at ' + clock(276), all: true, nodes: [make('div', { className: 'mb-stack' }, host, make('div', {}, advance))] },
    ] },
    { title: 'Receipts', note: 'What shipped, one line each. A clip opens in place and stops when it folds away.', pieces: [{ label: 'With a clip, plain and failed', all: true, nodes: [receipts] }] },
    { title: 'Sheet and order', note: 'Arrivals take their time and departures are brief. Interrupt either one: everything carries on from where it is.', pieces: [
      { label: 'Sheet, a native dialog', nodes: [make('div', {}, opener), sheet] },
      { label: 'Reorder in two dimensions', nodes: [make('div', { className: 'mb-stack' }, tiles, make('div', { className: 'mb-cluster' }, shuffle, sort))] },
    ] },
  ]
}
