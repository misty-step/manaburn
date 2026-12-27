// Every form at work on invented data. Each block holds the facts, hands them over and listens; the package draws.
import { mountParticles, PARTICLES } from '/src/particles.mjs'
import { sequence } from '/src/stage.mjs'
import '/shell/shell.mjs'
import './activity.mjs'

const $ = (query, from = document) => from.querySelector(query)
for (const [id, about] of Object.entries(PARTICLES)) for (const node of document.querySelectorAll(`#${id} [data-of]`)) node.textContent = about[node.dataset.of]

const pictured = []
/** One form in its section: the canvas, its sentence, and the button that takes the data away. */
function stand(id, facts, nothing, onPick) {
  const root = $('#' + id), picture = mountParticles($('canvas', root), id, facts(), { output: $('output', root), onPick })
  pictured.push({ id, picture })
  const none = $('[data-act="none"]', root)
  let empty = false
  const update = () => picture.set(empty ? nothing : facts())
  none.addEventListener('click', () => { empty = !empty; none.setAttribute('aria-pressed', empty); root.toggleAttribute('data-empty', empty); update() })
  return { root, picture, update, get empty() { return empty } }
}
function button(parent, text, act) {
  const node = document.createElement('button'); node.type = 'button'; node.textContent = text; node.addEventListener('click', act); parent.append(node); return node
}

// ---- Confluence: three sources, one desk ----------------------------------------------
{
  const lanes = [{ name: 'Phone', rate: 12 }, { name: 'Mail', rate: 24 }, { name: 'Post', rate: null }]
  let focus = null
  const form = stand('confluence', () => ({ lanes, focus, to: 'Ines', unit: 'messages a minute', full: 48 }), { lanes: null })
  const rows = lanes.map(lane => {
    const row = document.createElement('li'), value = document.createElement('span'); $('#lanes').append(row)
    const node = button(row, lane.name, () => { focus = focus === lane.name ? null : lane.name; show() }); node.append(value)
    return { lane, node, value }
  })
  function show() {
    for (const { lane, node, value } of rows) { value.textContent = lane.rate ?? '–'; node.setAttribute('aria-pressed', focus === lane.name) }
    more.textContent = lanes[1].rate > 24 ? 'Halve the mail' : 'Double the mail'; if (!form.empty) form.update()
  }
  const more = $('[data-act="more"]', form.root)
  more.addEventListener('click', () => { lanes[1].rate = lanes[1].rate > 24 ? 24 : 48; show() })
  show()
}

// ---- Quorum: a lease that waits for four answers ------------------------------------------
{
  const items = ['Rent', 'Start date', 'Insurance', 'Keys'].map(name => ({ name, open: true })), count = $('#quorum-count')
  const form = stand('quorum', () => ({ items, noun: 'questions', done: 'Everything is settled. The lease can be signed.' }), { items: null })
  const nodes = items.map(item => button($('#quorum .settle'), item.name, () => { item.open = !item.open; show() }))
  function show() {
    const left = items.filter(item => item.open).length
    items.forEach((item, i) => nodes[i].setAttribute('aria-pressed', !item.open))
    count.textContent = form.empty ? '' : left || 'Settled'; count.toggleAttribute('data-word', !left)
    if (!form.empty) form.update()
  }
  $('[data-act="none"]', form.root).addEventListener('click', show); show()
}

// ---- Signal: a minute and a half of dawn, and the words in it -------------------------------
{
  // Loudness ten times a second. Speech comes in phrases, with a breath between them.
  const next = sequence(8), levels = Array.from({ length: 940 }, (_, i) => {
    const t = i / 10, phrase = Math.max(0, Math.sin(t * .92 + Math.sin(t * .31) * 1.7)) ** .55, word = .45 + .55 * Math.abs(Math.sin(t * 3.1 + Math.sin(t)))
    return .03 + phrase * word * (.62 + .38 * Math.sin(t * .13 + 1)) * (.72 + .28 * next())
  })
  const said = { heron: [21.4], reeds: [9.8, 47.2, 78.6], kingfisher: [] }
  let word = null
  const form = stand('signal', () => ({ levels, length: 94, name: word ?? '', at: word ? said[word] : null }), { levels: null })
  const nodes = Object.keys(said).map(name => button($('#signal .settle'), name, () => { word = word === name ? null : name; show() }))
  function show() { for (const node of nodes) node.setAttribute('aria-pressed', node.textContent === word); if (!form.empty) form.update() }
  show()
}

// ---- Distribution: two hundred and forty firings, one grain each ------------------------------
{
  const next = sequence(5), values = Array.from({ length: 240 }, () => Math.round((8 + (next() + next() + next()) * 4.2 + 9 * next() ** 5) * 10) / 10)
  const line = $('#line'), form = stand('distribution', () => ({ values, min: 6, max: 30, from: line.valueAsNumber, unit: 'hours', noun: 'firings' }), { values: null }, value => { line.value = value; show() })
  function show() { $('#line-at').textContent = line.value; if (!form.empty) form.update() }
  line.addEventListener('input', show); show()
}

// ---- Fracture: three stations, two links -------------------------------------------------------
{
  const stops = ['Harbour', 'Lighthouse', 'Island'], links = [true, false]
  for (const stop of stops) { const node = document.createElement('li'); node.textContent = stop; $('#stops').append(node) }
  const form = stand('fracture', () => ({ stops, links }), { stops: null })
  const nodes = links.map((_, i) => button($('#fracture .settle'), '', () => { links[i] = !links[i]; show() }))
  function show() { nodes.forEach((node, i) => { node.textContent = `${links[i] ? 'Cut' : 'Mend'} ${stops[i]} to ${stops[i + 1]}` }); if (!form.empty) form.update() }
  show()
}

// ---- Imprint: turn a day, and the same grains print the next -------------------------------------
{
  const days = ['18', '19', '20', '21'], tide = ['Low water at noon', 'Neap tide', 'Rising', 'Spring tide']
  let day = 0
  const form = stand('imprint', () => ({ text: days[day], name: `${tide[day]}, June` }), { text: '' })
  for (const [act, by] of [['back', -1], ['on', 1]]) $(`[data-act="${act}"]`, form.root).addEventListener('click', () => { day = (day + by + days.length) % days.length; if (!form.empty) form.update() })
}

/* forms */

// ---- Dress: the same facts in somebody else's ink ---------------------------------------------
{
  const box = $('#wearer'), sheet = new CSSStyleSheet(), look = { shape: 'round', size: '1', tempo: '1' }
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
  let left = 3
  const items = () => [0, 1, 2].map(i => ({ name: '', open: i < left })), ring = mountParticles($('canvas', box), 'quorum', { items: items(), noun: 'questions' })
  function show() {
    const rules = `--mb-grain-shape: ${look.shape};\n  --mb-grain-size: ${look.size};\n  --mb-grain-tempo: ${look.tempo};`
    sheet.replaceSync(`#wearer { ${rules} }`); box.dataset.mbPalette = $('#wear').value; ring.refresh()
    $('#dress-code').textContent = `/* Your palette already sets the inks. These set the grain. */\n.your-product {\n  ${rules}\n}`
  }
  $('#wear').addEventListener('change', show)
  for (const name of ['size', 'tempo']) $('#' + name).addEventListener('input', event => { look[name] = event.target.value; show() })
  $('#shape').addEventListener('click', event => {
    const chosen = event.target.closest('button'); if (!chosen) return
    look.shape = chosen.value; for (const node of $('#shape').children) node.setAttribute('aria-pressed', node === chosen); show()
  })
  $('#settle').addEventListener('click', () => { left = left ? left - 1 : 3; $('.big', box).textContent = left || 'Done'; $('.big', box).toggleAttribute('data-word', !left); $('#settle').textContent = left ? 'Settle one' : 'Start again'; ring.set({ items: items() }) })
  show()
}

// ---- Counting, so a phone can be measured without a meter beside it ------------------------------
{
  const button = $('#count'), out = $('#counted')
  button.addEventListener('click', async () => {
    button.disabled = true; out.textContent = 'Counting now. Leave the page as it is.'
    const was = pictured.map(({ picture }) => picture.frames), from = performance.now()
    await new Promise(done => setTimeout(done, 5000))
    const seconds = (performance.now() - from) / 1000
    const rows = pictured.map(({ id, picture }, i) => ({ id, rate: (picture.frames - was[i]) / seconds }))
    const moving = rows.filter(row => row.rate >= .5), idle = rows.filter(row => row.rate < .5)
    out.textContent = moving.length
      ? `${moving.map(row => `${PARTICLES[row.id].name} drew ${Math.round(row.rate)} a second`).join(', ')}. ${idle.length ? `${idle.map(row => PARTICLES[row.id].name).join(', ')} drew none.` : ''}`
      : 'No form drew anything. Every one is at rest or off screen.'
    button.disabled = false
  })
}

// ---- One switch for whoever wants the page to hold still ------------------------------------------
{
  const motion = $('#motion'), reduced = matchMedia('(prefers-reduced-motion: reduce)'), page = document.documentElement
  const show = () => { const off = page.dataset.mbMotion === 'still'; motion.setAttribute('aria-pressed', off || reduced.matches); motion.disabled = reduced.matches; motion.textContent = reduced.matches ? 'Motion is off' : off ? 'Start motion' : 'Stop motion' }
  motion.addEventListener('click', () => { if (page.dataset.mbMotion === 'still') delete page.dataset.mbMotion; else page.dataset.mbMotion = 'still'; show() })
  reduced.addEventListener('change', show); show()
}
