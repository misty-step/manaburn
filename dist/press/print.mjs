import { plates } from './plates.mjs'
import { screen } from './screen.mjs'
import { mountRange } from '../src/range.mjs'
import { createSwitchyard } from './switchyard.mjs'

const $ = id => document.getElementById(id)
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const print = $('print'),
  g = print.getContext('2d', { alpha: false })
const source = document.createElement('canvas')
source.width = 1344
source.height = 756
const original = source.getContext('2d', { willReadFrequently: true })
const { width: w, height: h } = print
let active,
  mode,
  pixels,
  proof,
  renderVersion = 0,
  fileVersion = 0
let paired = false,
  local,
  noticeTimeout,
  train,
  ticket = 0,
  time = 4000,
  playing = false
let inView = false,
  lastFrame
const playhead = $('time')
const index = () => plates.indexOf(active)
const swatches = [...$('palette').querySelectorAll('input')]
const ink = () => swatches.find(input => input.checked).value
function useInk(value) {
  const input = swatches.find(input => input.value === value) || swatches[0]
  input.checked = true
  $('pigment').textContent = input.title
}
function rememberInk() {
  if (paired || local) return
  const params = new URLSearchParams()
  if (ink() !== 'source' && (mode === 'Screen' || mode === 'Dither')) {
    params.set('ink', ink())
    if (mode === 'Dither') params.set('mode', 'dither')
  }
  history.replaceState(null, '', '#' + active.id + (params.size ? '?' + params : ''))
}

function showNotice(text) {
  const root = document.querySelector('dialog[open]') || document.body
  root.append($('notice'))
  $('notice').textContent = text
  clearTimeout(noticeTimeout)
  noticeTimeout = setTimeout(() => ($('notice').textContent = ''), 2300)
}
function paintTrain() {
  if (!train) train = createSwitchyard()
  train(g, time / 8000)
  playhead.value = time
  slide()
  $('seconds').textContent = (time / 1000).toFixed(1) + ' s'
  playhead.setAttribute('aria-valuetext', (time / 1000).toFixed(1) + ' of 8 seconds')
}
function tick(now) {
  if (lastFrame == null) lastFrame = now
  if (now - lastFrame > 31) {
    time = (time + now - lastFrame) % 8000
    paintTrain()
    lastFrame = now
  }
  ticket = requestAnimationFrame(tick)
}
function sync() {
  cancelAnimationFrame(ticket)
  lastFrame = null
  $('play').textContent = playing ? 'Pause' : 'Play'
  if (
    playing &&
    mode === 'Motion' &&
    !document.hidden &&
    inView &&
    !paired &&
    !document.querySelector('dialog[open]')
  )
    ticket = requestAnimationFrame(tick)
}
$('play').onclick = () => {
  playing = !playing
  sync()
}
playhead.oninput = () => {
  playing = false
  sync()
  time = +playhead.value
  paintTrain()
}
new IntersectionObserver(([e]) => {
  inView = e.isIntersecting
  sync()
}).observe(print)
reduced.onchange = () => {
  if (reduced.matches) {
    playing = false
    sync()
  }
}
document.addEventListener('visibilitychange', sync)

function sheet(data) {
  const canvas = document.createElement('canvas')
  canvas.width = data.width
  canvas.height = data.height
  canvas.getContext('2d').putImageData(data, 0, 0)
  return canvas
}
// Cache both endpoints. Dragging the ink slider only composites canvases,
// including on a large local image. Neither endpoint reintroduces source hues.
function prepare() {
  const data = original.createImageData(print.width, print.height)
  const tint = ink() === 'source' ? null : original.createImageData(print.width, print.height)
  screen(local ? local.pixels : pixels, data.data, local || active, {
    mode,
    ink: ink(),
    tint: tint?.data,
    adaptive: $('adaptive').checked,
    fine: +$('fine').value,
    coarse: +$('scale').value,
  })
  proof = { tint: tint && sheet(tint), dots: sheet(data) }
}
function paint() {
  if (paired) return
  if (mode === 'Motion') {
    paintTrain()
    return
  }
  if (!pixels && !local) {
    g.clearRect(0, 0, w, h)
    return
  }
  const plate = local ? $('mine') : source
  if (mode === 'Original') return g.drawImage(plate, 0, 0)
  if (!proof) prepare()
  g.drawImage(proof.tint || plate, 0, 0)
  g.globalAlpha = +$('strength').value / 100
  g.drawImage(proof.dots, 0, 0)
  g.globalAlpha = 1
}
$('strength').oninput = () => {
  $('amount').textContent = $('strength').value + '%'
  paint()
}
const sliders = ['strength', 'fine', 'scale', 'time'].map(id => mountRange($(id)))
const slide = () => { for (const slider of sliders) slider.sync() }
let pending
function controls(coarse) {
  const adaptive = $('adaptive').checked
  $('detail').hidden = !adaptive
  $('scale-label').textContent = adaptive ? 'Space' : 'Spacing'
  $('scale').min = adaptive ? 6 : 3
  if (coarse !== undefined) $('scale').value = coarse
  $('fine-size').textContent = $('fine').value + ' px'
  $('size').textContent = $('scale').value + ' px'
  $('amount').textContent = $('strength').value + '%'
  slide()
}
function adjust() {
  controls()
  proof = null
  cancelAnimationFrame(pending)
  pending = requestAnimationFrame(paint)
}
$('palette').onchange = event => {
  useInk(event.target.value)
  describePrint()
  rememberInk()
  adjust()
}
$('scale').oninput = $('fine').oninput = $('adaptive').onchange = adjust
function buttons(parent, names, callback) {
  $(parent).replaceChildren(
    ...names.map(name => {
      const button = document.createElement('button')
      button.textContent = name
      button.onclick = () => callback(name)
      return button
    }),
  )
}
function press(parent, name) {
  for (const button of $(parent).children) button.setAttribute('aria-pressed', button.textContent === name)
}
function modes(motion) {
  const names = ['Original', 'Screen', 'Dither']
  if (motion) names.push('Motion')
  buttons('modes', names, name => {
    setMode(name)
    rememberInk()
  })
}
function describePrint() {
  const animate = mode === 'Motion'
  const single = ink() !== 'source' && (mode === 'Screen' || mode === 'Dither')
  print.setAttribute(
    'aria-label',
    animate
      ? 'A vermilion train follows a curving track across a black and cream junction.'
      : (local ? 'Selected local image.' : active.alt) + ' ' + (single ? $('pigment').textContent + ' ' : '') + mode + ' print.',
  )
  $('note').textContent = paired
    ? active.question
    : local
      ? 'The center holds the finest detail. Your file stays on this device.'
      : single && active.mask === 'rail' ? 'Find the train by the gap between the rails. Switch back to full color to see the same route in red.'
      : single && active.mask === 'fog' ? 'Keep the eaves sharp enough to count. Let the far ridge dissolve into the paper.'
      : active.mask === 'rail' && !animate
        ? 'One red line carries the eye across a tangle of black tracks. Try Motion to see the same idea drawn in code.'
        : active.note
}
function setMode(value) {
  if (mode !== value) proof = null
  mode = value
  const animate = mode === 'Motion'
  $('movie').hidden = paired || !animate
  $('ink').hidden = paired || animate || value === 'Original'
  const medium = local ? 'Your image' : 'Nano Banana 3'
  $('origin').textContent = paired ? 'Private comparison' : animate ? 'Canvas drawing · 8 s' : medium + ' · ' + mode
  describePrint()
  $('process').hidden = !paired
  $('copy').hidden = !!local || paired
  $('read').hidden = !!local
  $('save').disabled = !paired && !local && !animate && !pixels
  // Studies are reference specimens: only your own print or comparison can be saved.
  $('save').hidden = !paired && !local
  $('save').textContent = paired ? 'Choose another' : animate ? 'Save frame' : 'Save print'
  $('local').textContent = paired ? 'Close comparison' : local ? 'Back to comparison' : 'Compare your result'
  $('title').textContent = local ? 'Your image' : active.title
  $('meta').textContent = local ? 'Local print' :
    String(index() + 1).padStart(2, '0') + ' / ' + String(plates.length).padStart(2, '0') + ' · ' + active.medium
  print.classList.toggle('local', !!local)
  document.body.classList.toggle('pair', paired)
  print.hidden = paired
  $('pair').hidden = !paired
  if (!paired) paint()
  press('modes', value)
  sync()
}
function selectVariant(value) {
  const same = value === 'Same text'
  $('brief').value = same ? active.match : active.mj
  $('brief').scrollTop = 0
  $('why').textContent = same
    ? 'The text used for the original print, with the aspect ratio added. Try this first to compare the models.'
    : active.match
      ? 'A more pointed brief for the same subject. Notice what a different instruction does to the composition.'
      : 'This is a fresh text prompt for Midjourney. The Nano Banana original used a visual reference, so the comparison also reflects a change in method.'
  press('choices', value)
}
async function selectPlate() {
  const [id, options] = location.hash.slice(1).split('?')
  const params = new URLSearchParams(options)
  const p = plates.find(s => s.id === id) || plates[0]
  fileVersion++
  const serial = ++renderVersion
  active = p
  for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close()
  paired = false
  local = null
  print.width = w
  print.height = h
  useInk(params.get('ink'))
  pixels = null
  proof = null
  time = 4000
  $('mine').width = 0
  document.title = p.title + ' · Manaburn print studies'
  press('strip', p.name)
  $('adaptive').checked = true
  $('fine').value = 4
  $('strength').value = p.ink
  controls(p.spacing)
  $('source').alt = p.alt
  $('aim').textContent = p.question
  $('heading').textContent = p.title
  $('choices').hidden = !p.match
  buttons('choices', ['Same text', 'New direction'], selectVariant)
  selectVariant(p.match ? 'Same text' : 'New direction')
  const motion = p.mask === 'rail'
  playing = motion && !reduced.matches
  modes(motion)
  const start = motion ? 'Motion' : ['weave', 'stars', 'wake'].includes(p.mask) ? 'Dither' : 'Screen'
  setMode(ink() === 'source' ? start : params.get('mode') === 'dither' ? 'Dither' : 'Screen')
  const image = new Image()
  image.src = p.art
  try {
    await image.decode()
  } catch {
    if (serial === renderVersion) showNotice('This print failed to load. Reload to try again.')
    return
  }
  if (serial !== renderVersion) return
  $('save').disabled = false
  original.drawImage(image, 0, 0, w, h)
  pixels = original.getImageData(0, 0, w, h)
  paint()
}
function jump(i) {
  const href = '#' + plates[(i + plates.length) % plates.length].id
  if (location.hash !== href) location.hash = href
  if ($('under').getBoundingClientRect().top < 0 || document.documentElement.scrollTop > 100) window.scrollTo(0, 0)
}
plates.forEach((p, i) => {
  const b = document.createElement('button'),
    img = new Image()
  img.src = p.thumb
  img.alt = ''
  b.append(img, p.name)
  b.onclick = () => jump(i)
  $('strip').append(b)
})
$('prev').onclick = () => jump(index() - 1)
$('next').onclick = () => jump(index() + 1)
// The skip link and Back to top move the page, not the print.
window.addEventListener('hashchange', () => { if (!['#top', '#content'].includes(location.hash)) selectPlate() })
window.addEventListener('keydown', e => {
  if (
    document.querySelector('dialog[open]') ||
    e.target.matches('input,textarea') ||
    e.altKey ||
    e.shiftKey ||
    e.ctrlKey ||
    e.metaKey
  )
    return
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault()
    jump(index() + (e.key === 'ArrowRight' ? 1 : -1))
  }
})
function showPrompt() {
  $('dialog').showModal()
  $('dialog').scrollTop = 0
  sync()
}
$('read').onclick = showPrompt
$('close').onclick = () => $('dialog').close()
$('dialog').onclose = () => {
  $('notice').textContent = ''
  sync()
}
function download(blob, name) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 12000)
}
const prompts = []
for (const plate of plates) {
  if (plate.match) prompts.push([plate.title + ' · Same text', plate.match])
  prompts.push([plate.title + ' · ' + plate.medium, plate.mj])
}
for (const [name, text] of prompts) {
  const details = document.createElement('details')
  const summary = document.createElement('summary')
  const p = document.createElement('p')
  const button = document.createElement('button')
  summary.textContent = name
  p.textContent = text
  button.textContent = 'Copy prompt'
  button.className = 'plain'
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(text)
      showNotice('Midjourney prompt copied')
    } catch {
      window.getSelection().selectAllChildren(p)
      showNotice('Prompt selected. Press ⌘C or Ctrl+C to copy.')
    }
  }
  details.append(summary, p, button)
  $('list').append(details)
}
$('all-dialog').onclick = $('all').onclick = () => {
  $('dialog').close()
  $('prompts').showModal()
  $('prompts').scrollTop = 0
  sync()
}
$('dismiss').onclick = () => $('prompts').close()
$('prompts').onclose = $('dialog').onclose
$('download').onclick = () =>
  download(new Blob([prompts.flat().join('\n\n')], { type: 'text/plain;charset=utf-8' }), 'Manaburn-prompts.txt')
async function copy() {
  try {
    await navigator.clipboard.writeText($('brief').value)
    showNotice('Midjourney prompt copied')
  } catch {
    if (!$('dialog').open) showPrompt()
    $('brief').focus()
    $('brief').select()
    showNotice('Prompt selected. Press ⌘C or Ctrl+C to copy.')
  }
}
$('copy').onclick = copy
$('copyDialog').onclick = copy
$('save').onclick = () => {
  if (paired) {
    $('file').click()
    return
  }
  if (!proof && (mode === 'Screen' || mode === 'Dither')) paint()
  const color = ink() === 'source' || mode === 'Original' || mode === 'Motion' ? '' : '-' + ink()
  const name = (local ? 'my-print' : active.id) + '-' + mode.toLowerCase() + color + '.png'
  print.toBlob(blob => download(blob, name))
}
// The comparison canvas is an untouched local plate. Switching back restores
// the study and its controls without decoding the image again or sharing it.
$('process').onclick = () => {
  fileVersion++
  const mine = $('mine')
  local = {
    pixels: mine.getContext('2d').getImageData(0, 0, mine.width, mine.height),
    focus: [0.5, 0.5, 0.14],
    mode, ink: ink(), strength: $('strength').value, fine: $('fine').value,
    coarse: $('scale').value, adaptive: $('adaptive').checked,
  }
  paired = false
  proof = null
  print.width = mine.width
  print.height = mine.height
  if (ink() === 'source') useInk('indigo')
  modes(false)
  setMode(mode === 'Screen' ? mode : 'Dither')
  $('modes').querySelector('[aria-pressed=true]').focus({ preventScroll: true })
  window.scrollTo(0, 0)
}
$('local').onclick = () => {
  if (local) {
    paired = true
    proof = null
    print.width = w
    print.height = h
    useInk(local.ink)
    $('strength').value = local.strength
    $('fine').value = local.fine
    $('adaptive').checked = local.adaptive
    controls(local.coarse)
    mode = local.mode
    local = null
    modes(active.mask === 'rail')
    setMode(mode)
    $('process').focus({ preventScroll: true })
    window.scrollTo(0, 0)
    return
  }
  if (!paired) {
    $('file').click()
    return
  }
  fileVersion++
  paired = false
  $('mine').width = 0
  setMode(mode)
  window.scrollTo(0, 0)
}
$('file').onchange = async e => {
  const file = e.target.files[0]
  if (!file) return
  const version = ++fileVersion
  e.target.value = ''
  try {
    const image = await createImageBitmap(file)
    if (version === fileVersion) {
      $('source').src = active.art
      const c = $('mine'),
        scale = Math.min(1, 2400 / Math.max(image.width, image.height))
      c.width = Math.max(1, image.width * scale)
      c.height = Math.max(1, image.height * scale)
      const context = c.getContext('2d', { willReadFrequently: true })
      context.fillStyle = '#fff'
      context.fillRect(0, 0, c.width, c.height)
      context.drawImage(image, 0, 0, c.width, c.height)
      paired = true
      setMode(mode)
      window.scrollTo(0, 0)
    }
    image.close()
  } catch {
    if (version === fileVersion) showNotice('Choose a PNG, JPEG, WebP or AVIF image.')
  }
}
selectPlate()
