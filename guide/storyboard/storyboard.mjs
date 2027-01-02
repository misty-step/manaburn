// The storyboard of one app's design/ kit. `manaburn storyboard` copies this page beside
// the kit and Manaburn. Everything here is read from the page as it renders.
import { contrast, createIcon, LINE_TARGET, mountKit, mountSegment, mountSoundToggle, mountViewTabs, pinFrame, pop, shake } from './manaburn/kit.mjs'
import { cockpit } from './cockpit.mjs'
import brand from './design/brand.json' with { type: 'json' }

const find = selector => document.querySelector(selector)
const root = document.documentElement
const screen = new URLSearchParams(location.search).get('screen')
// A framed screen borrows its theme, so it never changes the saved one.
if (screen) root.dataset.mbThemeBorrowed = screen
const kit = mountKit({ sound: brand.sound ?? undefined })

function make(tag, props = {}, ...children) {
  const { data, ...rest } = props, node = Object.assign(document.createElement(tag), rest)
  Object.assign(node.dataset, data)
  node.append(...children)
  return node
}
const live = find('#live')
function part(title, note, pieces, size) {
  const grid = make('div', { className: 'sb-states', data: size ? { size } : {} }, ...pieces)
  live.append(make('section', { className: 'sb-part' }, make('div', { className: 'sb-about' }, make('h2', { className: 'mb-title', textContent: title }), make('p', { textContent: note })), grid))
}
/** A piece that needs the whole width. */
const wide = figure => { figure.dataset.span = 'all'; return figure }
const piece = (label, ...nodes) => make('figure', { className: 'sb-state' }, make('figcaption', { className: 'mb-meta' }, label), ...nodes)
const role = name => getComputedStyle(root).getPropertyValue(name).trim()

// ---- Who this is ------------------------------------------------------------
document.title = brand.name + ' storyboard'
find('#app-name').textContent = brand.name
find('#name').textContent = brand.name
find('#summary').textContent = brand.summary
find('#facts').textContent = [brand.register ?? 'neutral register', brand.palette && brand.palette + ' palette', brand.sound?.kind === 'game' ? 'sound on' : 'sound off until asked'].filter(Boolean).join(' · ')
if (brand.mark) Object.assign(find('#mark'), { src: './design/' + brand.mark, hidden: false })

// ---- The app's own components, first ----------------------------------------
const problems = []
try {
  const own = await import('./design/kit.mjs'), board = own.storyboard ?? {}
  for (const name of Object.keys(own)) {
    if (!['storyboard', 'mountDesign'].includes(name) && !Object.keys(board[name] ?? {}).length) problems.push(name + ' is exported without a storyboard entry.')
  }
  for (const [name, states] of Object.entries(board)) {
    const pieces = []
    for (const [state, draw] of Object.entries(states)) {
      const host = make('div')
      pieces.push(piece(state, host))
      // A state returns an element, or draws into the host it is given (React, for one).
      try { const made = await draw(host); if (made instanceof Node) host.append(made) } catch (error) { problems.push(`${name}, ${state}: ${error.message}`) }
      // Two states share a button, and an audit would call that a duplicate. React may draw it a moment later.
      const label = () => { for (const button of host.querySelectorAll('button, [role=button]')) button.dataset.action ??= `${name} ${state} ${button.getAttribute('aria-label') ?? button.textContent}` }
      label()
      new MutationObserver(label).observe(host, { childList: true, subtree: true })
    }
    part(name, brand.why?.[name] ?? 'No reason given in brand.json.', pieces)
  }
} catch (error) { problems.push('design/kit.mjs did not load: ' + error.message) }

// ---- Manaburn's controls, wearing this app's tokens --------------------------
const button = (text, kind = '', props = {}) => make('button', { type: 'button', className: 'mb-pill ' + kind, textContent: text, data: { mbPress: '' }, ...props })
const input = props => make('input', { className: 'mb-input', type: 'text', ...props })
const wrong = input({ value: '25:90' })
wrong.ariaLabel = 'Time that failed'; wrong.setAttribute('aria-invalid', 'true')
const toggle = make('input', { type: 'checkbox', checked: true })
toggle.setAttribute('role', 'switch')
const choices = make('div', { className: 'mb-segment', role: 'tablist', ariaLabel: 'Range' }, ...['Day', 'Week', 'Month'].map(text => make('button', { type: 'button', role: 'tab', textContent: text })))
part('House controls', 'Straight from Manaburn in this app’s tokens. Hover, press and tab through them.', [
  piece('Buttons', make('div', { className: 'mb-cluster' }, button('Save draft'), button('Preview draft', 'mb-pill-secondary'), button('Discard draft', 'mb-pill-ghost'), button('Publish draft', 'mb-pill-accent'), button('Locked', '', { disabled: true }))),
  piece('Choices', make('div', { className: 'mb-cluster' }, choices, make('label', { className: 'mb-switch' }, toggle, make('span', { className: 'mb-switch-track' }), 'Alerts'))),
  piece('Fields', make('div', { className: 'mb-stack', data: { gap: 'siblings' } }, input({ placeholder: 'Search by name', ariaLabel: 'Search' }), wrong, input({ value: 'Set by the office', disabled: true, ariaLabel: 'Locked field' }))),
  piece('Messages', make('div', { className: 'mb-stack', data: { gap: 'siblings' } },
    make('div', { className: 'mb-cluster' }, ...[['Waiting', ''], ['Done', 'mb-badge-ok'], ['Late', 'mb-badge-warn'], ['Failed', 'mb-badge-bad']].map(([textContent, kind]) => make('span', { className: 'mb-badge ' + kind, textContent }))),
    make('p', { className: 'mb-notice' }, createIcon('info'), 'The next run starts at four.'))),
])
mountSegment(choices, { manageSelection: true })

// ---- Briefs and cockpits: one decision, what moves, what shipped, the detail --
for (const { title, note, pieces } of cockpit({ make, button })) part(title, note, pieces.map(({ label, all, nodes }) => all ? wide(piece(label, ...nodes)) : piece(label, ...nodes)))

// ---- A working specimen of the four elevations, not four cards ---------------
const SURFACES = ['inset', 'canvas', 'surface', 'float']
const ladder = find('#ladder')
const samples = SURFACES.map((name, index) => {
  const title = name[0].toUpperCase() + name.slice(1)
  const hex = make('span', { className: 'mb-meta' })
  const head = make('div', { className: 'sb-level' }, make('h2', { className: 'mb-title' }, title), hex)
  // Exploded view: draw the same section at each station. The hatched
  // sheet is the layer under inspection; dashed sheets sit above it.
  const stack = make('div', { className: 'sb-section', ariaHidden: 'true' },
    ...SURFACES.map((_, i) => make('span', { data: { position: i === index ? 'here' : i > index ? 'above' : 'below' } })))
  const readings = [['ink', 'Ink'], ['muted', 'Muted'], ['accent-text', 'Accent text'], ['line', 'Line (rest)']].map(([role, label]) => {
    const dt = make('dt', {}, label)
    const dd = make('dd')
    return { role, dd, row: make('div', { className: 'mb-keyline-row', data: { role } }, dt, dd) }
  })
  const list = make('dl', { className: 'mb-rule-list' }, ...readings.map(r => r.row))
  const ground = make('section', { className: 'sb-ground', data: { surface: name } },
    make('div', { className: 'sb-wash' }, head, stack, list))
  ladder.append(ground)
  return { name, hex, readings }
})
for (const size of ['xs', 'sm', 'md']) {
  const radius = role('--mb-radius-' + size)
  find('#radii').append(make('span', { className: 'mb-meta', data: { radius: size } }, size.toUpperCase() + ' · ' + radius))
}

let wash = ''
function readSurfaces() {
  ladder.dataset.wash = wash
  let passed = 0, count = 0
  for (const { name, hex, readings } of samples) {
    const rest = hexOf(name), fill = wash ? hexOf(name, 'wash-' + wash) : rest
    hex.textContent = fill.toUpperCase()
    for (const { role, dd, row } of readings) {
      const line = role === 'line'
      const ratio = contrast(hexOf(role), line ? rest : fill)
      const ok = ratio >= (line ? LINE_TARGET : 4.5)
      dd.textContent = (Math.floor(ratio * 100) / 100).toFixed(2) + ':1'
      row.toggleAttribute('data-failed', !ok)
      passed += Number(ok)
      count++
    }
  }
  const result = find('#contrast-result')
  result.replaceChildren(createIcon(passed === count ? 'check' : 'info'), `${passed} of ${count} checks pass`)
}
mountSegment(find('#wash'), { manageSelection: true, onSelect: index => {
  // A state switch is a group of toggle buttons, not a page navigation.
  find('#wash').querySelectorAll('button').forEach((button, i) => {
    button.removeAttribute('aria-current')
    button.setAttribute('aria-pressed', String(i === index))
  })
  wash = ['', 'hover', 'press'][index]
  readSurfaces()
} })

// ---- Color, measured where it paints ----------------------------------------
const COLORS = [
  ...SURFACES.map(name => [name]),
  ['ink', SURFACES, 4.5], ['muted', SURFACES, 4.5], ['accent-text', SURFACES, 4.5], ['accent'], ['viz-primary', SURFACES, 3], ['accent-secondary', SURFACES, 4.5],
  ['cta-fg', ['cta-bg'], 4.5], ...['signal', 'ok', 'warn', 'bad'].map(name => [name + '-fg', [name + '-bg'], 4.5]),
]
const pen = make('canvas', { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })
const probe = make('span', { hidden: true })
document.body.append(probe)
function hexOf(...layers) {
  pen.clearRect(0, 0, 1, 1)
  for (const name of layers) {
    const run = probe.animate({ color: [`var(--mb-${name})`, `var(--mb-${name})`] }, { duration: 1, fill: 'both' })
    pen.fillStyle = getComputedStyle(probe).color
    pen.fillRect(0, 0, 1, 1)
    run.cancel()
  }
  return '#' + [...pen.getImageData(0, 0, 1, 1).data].slice(0, 3).map(v => v.toString(16).padStart(2, '0')).join('')
}
const chips = COLORS.map(([name, grounds, floor]) => {
  // A paired color is shown as it is used: words on their own ground.
  const pair = grounds?.length === 1, chip = make('span', { className: 'sb-chip', textContent: pair ? 'Aa' : '' }), value = make('span', { className: 'mb-meta' })
  const ink = pinFrame(chip)
  return { name, grounds, floor, value, node: piece(name, chip, value), paint: color => ink.set(pair ? { color, backgroundColor: `var(--mb-${grounds[0]})` } : { backgroundColor: color }) }
})
part('Color', 'Each color at its weakest against every ground it sits on. Words need 4.5 to 1, marks 3 to 1.', chips.map(chip => chip.node), 'small')
function measure() {
  readSurfaces()
  // The headless storyboard check never presses a switch. Check every
  // state even when the surface study is not the selected view.
  for (const name of SURFACES) {
    for (const state of ['wash-hover', 'wash-press']) {
      const bg = hexOf(name, state)
      for (const role of ['ink', 'muted', 'accent-text']) {
        const ratio = contrast(hexOf(role), bg)
        if (ratio < 4.5) report(`--mb-${role} reaches ${ratio.toFixed(2)}:1 in ${kit.theme.resolved} on ${name} with ${state}. It needs 4.5:1.`)
      }
    }
    const ratio = contrast(hexOf('line'), hexOf(name))
    if (ratio < LINE_TARGET) report(`--mb-line reaches ${ratio.toFixed(2)}:1 on ${name} in ${kit.theme.resolved}. It needs ${LINE_TARGET}:1.`)
  }
  for (const { name, grounds, floor, value, paint } of chips) {
    const color = hexOf(name), ratio = grounds && Math.min(...grounds.map(ground => contrast(color, hexOf(ground))))
    paint(color)
    value.textContent = grounds ? `${color} · ${(Math.floor(ratio * 10) / 10).toFixed(1)}:1` : color
    if (ratio < floor) report(`--mb-${name} reaches ${ratio.toFixed(2)}:1 in ${kit.theme.resolved}. It needs ${floor}:1.`)
  }
}

// ---- Type, space, corners, height -------------------------------------------
part('Type', 'Every size the app may use. Choose one by class.', [['mb-text-display', 'Display'], ['mb-title', 'Title'], ['', 'Body'], ['mb-meta', 'Meta']]
  .map(([className, name]) => piece(className ? '.' + className : 'body', make('p', { className: 'sb-sample ' + className, textContent: name === 'Body' ? brand.summary : name === 'Meta' ? '04:00 · 212 of 640' : brand.name }))))
const bars = ['fact', 'label', 'siblings', 'groups', 'sections', 'regions'].map(name => {
  const bar = make('span', { className: 'sb-bar' })
  pinFrame(bar).set({ inlineSize: `var(--mb-gap-${name})` })
  return piece(`gap-${name} ${role('--mb-gap-' + name)}`, bar)
})
part('Space', 'Distance says what belongs together, from two parts of one fact to two regions of a page.', bars, 'small')
const corners = ['card', 'drawer', 'pill'].map(name => {
  const corner = make('span', { className: 'sb-corner' })
  pinFrame(corner).set({ borderRadius: `var(--mb-${name}-radius)` })
  return piece(`${name}-radius ${role(`--mb-${name}-radius`)}`, corner)
})
const heights = [['page', 'canvas', 'none'], ['card', 'surface', 'var(--mb-shadow)'], ['floating', 'float', 'var(--mb-shadow-float)']].map(([name, ground, boxShadow]) => {
  const block = make('span', { className: 'sb-lifted' })
  pinFrame(block).set({ backgroundColor: `var(--mb-${ground})`, boxShadow })
  return piece(name, block)
})
part('Corners and height', 'Cards lie flat. Only what floats over the page casts a shadow.', [...corners, ...heights], 'small')

// ---- Motion, touch and sound -------------------------------------------------
const still = matchMedia('(prefers-reduced-motion: reduce)')
const motions = [['tint', 'out'], ['press', 'out'], ['exit', 'out'], ['lift', 'out'], ['drawer', 'drawer'], ['settle', 'settle']].map(([name, ease]) => {
  const dot = make('span', { className: 'sb-dot' }), track = make('span', { className: 'sb-track' }, dot), play = button('Play ' + name, 'mb-pill-secondary')
  play.addEventListener('click', () => dot.animate(still.matches ? { opacity: [.2, 1] } : { transform: ['translateX(0)', `translateX(${track.clientWidth - dot.offsetWidth}px)`, 'translateX(0)'] },
    { duration: parseFloat(role(`--mb-${name}-time`)) * 2, easing: role(`--mb-ease-${ease}`) }))
  return piece(`${name}-time ${role(`--mb-${name}-time`)}`, track, make('div', {}, play))
})
part('Motion', 'There and back at the app’s own timing. With reduced motion, the dot fades and stays put.', motions, 'small')
const moments = ['tap', 'settle', 'confirm', 'chime', 'error'].map(name => {
  const play = button('Hear ' + name, 'mb-pill-secondary', { data: { mbPress: '', mbSound: name } })
  play.addEventListener('click', () => { kit.sound.play(name); (name === 'error' ? shake : pop)(play) })
  return piece(name, make('div', {}, play))
})
part('Touch and sound', 'Turn sound on with the speaker at the top. Every button also answers the hand.', moments, 'small')

// ---- The frame around it -----------------------------------------------------
function report(message) {
  console.error('storyboard: ' + message)
  let list = find('#problems')
  if (!list) live.prepend(list = make('div', { id: 'problems', className: 'mb-stack', role: 'alert', data: { gap: 'siblings' } }))
  if (![...list.children].some(node => node.textContent === message)) list.append(make('p', { className: 'mb-notice mb-notice-bad', textContent: message }))
}
problems.forEach(report)
measure()
kit.theme.subscribe(measure)
kit.palette.subscribe(measure)

const modes = ['system', 'light', 'dark']
if (screen) { find('.sb-toolbar').remove() } else {
  for (const [i, tab] of [...find('#theme').children].entries()) {
    tab.setAttribute('aria-label', tab.textContent)
    tab.replaceChildren(createIcon(modes[i]))
  }
  find('#theme').children[modes.indexOf(kit.theme.preference)].setAttribute('aria-selected', 'true')
  mountSegment(find('#theme'), { manageSelection: true, onSelect: index => kit.theme.set(modes[index]) })
  mountSoundToggle(find('#sound'), kit.sound)
  const screens = find('#screens')
  // Four whole pages are heavy, so they load when someone asks for them.
  const show = panel => {
    if (panel === screens && !screens.firstChild) screens.append(frames())
    history.replaceState(null, '', '#' + panel.id)
  }
  const bar = find('#views-bar')
  const initial = [...bar.children].find(tab => '#' + tab.getAttribute('aria-controls') === location.hash)
  initial?.setAttribute('aria-selected', 'true')
  mountViewTabs(bar, find('#views'), { onSelect: (_, { panel }) => show(panel) })
  if (initial) show(document.getElementById(initial.getAttribute('aria-controls')))
}
function frames() {
  const fit = new ResizeObserver(entries => { for (const { target, contentRect } of entries) target.scale.set({ transform: `scale(${contentRect.width / target.firstChild.offsetWidth})` }) })
  return make('div', { className: 'sb-screens' }, ...[['desktop', 'light', 'Desktop 1440'], ['desktop', 'dark', 'Desktop 1440'], ['phone', 'light', 'Phone 390'], ['phone', 'dark', 'Phone 390']].map(([size, theme, name]) => {
    const label = `${name}, ${theme === 'light' ? 'Light' : 'Dark'}`, frame = make('iframe', { title: label, src: './index.html?screen=' + theme })
    const box = Object.assign(make('div', { className: 'sb-frame' }, frame), { scale: pinFrame(frame) })
    fit.observe(box)
    return make('figure', { className: 'sb-screen', data: { size } }, make('figcaption', { className: 'mb-meta' }, label), box)
  }))
}
requestAnimationFrame(() => requestAnimationFrame(() => { root.dataset.storyboard = 'ready' }))
