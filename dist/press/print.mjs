import '../atlas/appearance.mjs'
import { plates } from './plates.mjs'
import { screen } from './screen.mjs'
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
  renderVersion = 0
let paired = false,
  noticeTimeout,
  train,
  ticket = 0,
  time = 4000,
  playing = false
let inView = false,
  lastFrame
const playhead = $('time')
const index = () => plates.indexOf(active)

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

function prepare() {
  const data = original.createImageData(w, h)
  screen(pixels, data.data, active, {
    mode,
    adaptive: $('adaptive').checked,
    fine: +$('fine').value,
    coarse: +$('scale').value,
  })
  const sheet = document.createElement('canvas')
  sheet.width = w
  sheet.height = h
  sheet.getContext('2d').putImageData(data, 0, 0)
  proof = sheet
}
function paint() {
  if (mode === 'Motion') {
    paintTrain()
    return
  }
  if (!pixels) {
    g.clearRect(0, 0, w, h)
    return
  }
  g.drawImage(source, 0, 0)
  if (mode === 'Original') return
  if (!proof) prepare()
  g.globalAlpha = +$('strength').value / 100
  g.drawImage(proof, 0, 0)
  g.globalAlpha = 1
}
$('strength').oninput = () => {
  $('amount').textContent = $('strength').value + '%'
  paint()
}
let pending
function controls() {
  const adaptive = $('adaptive').checked
  $('detail').hidden = !adaptive
  $('scale-label').textContent = adaptive ? 'Space' : 'Spacing'
  $('scale').min = adaptive ? 6 : 3
  $('fine-size').textContent = $('fine').value + ' px'
  $('size').textContent = $('scale').value + ' px'
  $('amount').textContent = $('strength').value + '%'
}
function adjust() {
  controls()
  proof = null
  cancelAnimationFrame(pending)
  pending = requestAnimationFrame(paint)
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
function setMode(value) {
  if (mode !== value) proof = null
  mode = value
  const animate = mode === 'Motion'
  $('movie').hidden = paired || !animate
  $('ink').hidden = paired || animate || value === 'Original'
  $('origin').textContent = paired
    ? 'Private comparison'
    : animate
      ? 'Canvas drawing · 8 s'
      : mode === 'Original'
        ? 'Nano Banana 3 · Original'
        : 'Nano Banana 3 · ' + mode
  print.setAttribute(
    'aria-label',
    animate
      ? 'A vermilion train follows a curving track across a black and cream junction.'
      : active.alt + ' ' + mode + ' print.',
  )
  $('save').disabled = !paired && !animate && !pixels
  $('save').textContent = paired ? 'Choose another' : animate ? 'Save frame' : 'Save print'
  $('local').textContent = paired ? 'Close comparison' : 'Compare your result'
  $('note').textContent = paired
    ? active.question
    : active.mask === 'rail'
      ? animate
        ? active.note
        : 'One red line carries the eye across a tangle of black tracks. Try Motion to see the same idea drawn in code.'
      : active.note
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
  const p = plates.find(s => s.id === location.hash.slice(1)) || plates[0]
  const serial = ++renderVersion
  active = p
  for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close()
  paired = false
  pixels = null
  proof = null
  time = 4000
  $('mine').width = 0
  $('title').textContent = p.title
  $('meta').textContent =
    String(index() + 1).padStart(2, '0') + ' / ' + String(plates.length).padStart(2, '0') + '   ·   ' + p.medium
  document.title = p.title + ' · Manaburn print studies'
  press('strip', p.name)
  $('adaptive').checked = true
  $('fine').value = 4
  $('scale').value = p.spacing
  $('strength').value = p.ink
  controls()
  $('source').alt = p.alt
  $('aim').textContent = p.question
  $('heading').textContent = p.title
  $('choices').hidden = !p.match
  buttons('choices', ['Same text', 'New direction'], selectVariant)
  selectVariant(p.match ? 'Same text' : 'New direction')
  const motion = p.mask === 'rail'
  playing = motion && !reduced.matches
  buttons('modes', motion ? ['Original', 'Motion'] : ['Original', 'Screen', 'Dither'], setMode)
  setMode(motion ? 'Motion' : p.mask === 'weave' || p.mask === 'stars' || p.mask === 'wake' ? 'Dither' : 'Screen')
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
window.addEventListener('hashchange', selectPlate)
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
  button.className = 'text'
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
  const name = active.id + '-' + mode.toLowerCase() + '.png'
  print.toBlob(blob => download(blob, name))
}
$('local').onclick = () => {
  if (!paired) {
    $('file').click()
    return
  }
  paired = false
  $('mine').width = 0
  setMode(mode)
  window.scrollTo(0, 0)
}
$('file').onchange = async e => {
  const file = e.target.files[0]
  const version = renderVersion
  if (!file) return
  e.target.value = ''
  try {
    const image = await createImageBitmap(file)
    if (version === renderVersion) {
      $('source').src = active.art
      const c = $('mine'),
        scale = Math.min(1, 2400 / Math.max(image.width, image.height))
      c.width = Math.max(1, image.width * scale)
      c.height = Math.max(1, image.height * scale)
      c.getContext('2d').drawImage(image, 0, 0, c.width, c.height)
      paired = true
      setMode(mode)
      window.scrollTo(0, 0)
    }
    image.close()
  } catch {
    showNotice('Choose a PNG, JPEG, WebP or AVIF image.')
  }
}
selectPlate()
