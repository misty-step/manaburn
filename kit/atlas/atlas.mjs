import { studies, subjects } from './studies.mjs'
import { player } from './player.mjs'
import { plates } from '../press/plates.mjs'

const $ = (s, parent = document) => parent.querySelector(s)
const all = (s, parent = document) => [...parent.querySelectorAll(s)]
function make(tag, text, cls) {
  const n = document.createElement(tag)
  if (text) n.textContent = text
  if (cls) n.className = cls
  return n
}
const button = (label, action, cls) => Object.assign(make('button', label, cls), { onclick: action })
const link = (label, href) => Object.assign(make('a', label), { href })
const digits = n => String(n).padStart(2, '0')
const kinds = Object.keys(subjects)
const byId = id => studies.find(s => s.id === id)
const index = s => studies.indexOf(s)
const art = (s,k) => `art/${s.id}-${k}.webp`
const key = (s,k) => s.id + '/' + k
const inspector = $('#inspector'), full = $('#full'), content = $('.content')
let left, right, kind, localImage, expanded, timer
const store = 'manaburn.atlas.saved'
const saved = new Set()
try {
  const list = JSON.parse(localStorage.getItem(store) || '[]')
  for (const value of list) {
    const [id, subject] = value.split('/')
    if (byId(id) && kinds.includes(subject)) saved.add(id + '/' + subject)
  }
} catch { /* Session-only selections when storage is unavailable. */ }

function say(text) {
  const area = inspector.open ? $('.notice', inspector) : $('body > .notice')
  clearTimeout(timer)
  for (const n of all('.notice')) n.textContent = ''
  area.textContent = text
  timer = setTimeout(() => { area.textContent = '' }, 2600)
}
async function copy(text, message) {
  try { await navigator.clipboard.writeText(text); say(message) }
  catch {
    openInspector('Copy by hand')
    const box = Object.assign(make('textarea'), { value: text, readOnly: true })
    box.setAttribute('aria-label', 'Text to copy')
    content.append(box)
    box.focus()
    box.select()
  }
}
function refreshSaves() {
  $('#count').textContent = saved.size
  $('#count').hidden = !saved.size
  $('#saved').setAttribute('aria-label', 'Saved, ' + saved.size)
  for (const b of all('[data-save]')) {
    const on = saved.has(b.dataset.save)
    b.setAttribute('aria-pressed', String(on))
    b.title = on ? 'Remove from saved' : 'Save study'
    b.setAttribute('aria-label', b.title)
  }
}
function bookmark(id) {
  if (saved.has(id)) saved.delete(id)
  else saved.add(id)
  try { localStorage.setItem(store, JSON.stringify([...saved])) }
  catch { say('Saved in this tab only') }
  refreshSaves()
}

// Assemble the handoff only from catalog entries. Local files and page URLs stay out.
function commission(ids) {
  const sections = [
    '# Artwork commission',
    'Fill in the brackets before sharing this brief with an illustrator.',
    'Create an original [subject] for [product and audience]. The eye should go to [detail]. Leave [area] clear for text.',
    'Deliver [file types and sizes] for [placements and usage period]. Budget [amount]. First sketches [date]. Final files [date].',
    'Please quote for two thumbnail sketches and [number] rounds of changes. Confirm usage and delivery before starting. Show the chosen sketch at phone and desktop sizes.',
    '## Style references',
    'Borrow the materials and palette. Replace the subjects and compose a new scene.',
  ]
  for (const id of ids) {
    const [medium,k] = id.split('/')
    const s = byId(medium), plate = s.plates[k]
    sections.push(
      '### ' + plate.title + ' · ' + s.name + ' · ' + subjects[k],
      s.medium, s.palette.join('  '), plate.prompt,
    )
    if (k === 'motion') sections.push('Make an eight-second seamless loop. Supply a still from the two-second mark for reduced motion.')
  }
  const url = URL.createObjectURL(new Blob([sections.join('\n\n') + '\n'], {type:'text/markdown'}))
  const a = link('Download commission brief',url)
  a.className = 'mb-pill mb-pill-secondary'
  a.download = 'artwork-brief.md'
  return a
}

function clearInspector() {
  const file = $('a[download]',content)
  if (file) URL.revokeObjectURL(file.href)
  content.replaceChildren()
}
inspector.onclose = clearInspector
function openInspector(title) {
  $('#inspector-title').textContent = title
  clearInspector()
  $('.notice', inspector).textContent = ''
  if (!inspector.open) inspector.showModal()
  content.scrollTop = 0
}
function recipe(s, k) {
  const p = s.plates[k]
  openInspector(p.title)
  content.append(make('p', s.name + '  /  ' + subjects[k], 'label'), make('p', s.use))
  if (k === 'motion') {
    content.append(make('h3','Choreography'),make('p',p.prompt),
      button('Copy motion prompt',()=>copy(p.prompt,'Motion prompt copied'),'mb-pill'),
      make('h3','Use the drawing'),
      make('p','This loop is a specimen. Write your product’s own draw(ctx, phase) in the same way: work on a 1200 × 675 canvas, save and restore the context around each draw and pass a phase between 0 and 1. Hold at 0.25 for reduced motion.'),
      make('pre',`ctx.save()\ndraw(ctx, (timeMs % 8000) / 8000)\nctx.restore()`))
    content.append(commission([key(s,k)]))
    return
  }
  const ratio = k === 'specimen' ? '1:1' : k === 'ending' ? '21:9' : '16:9'
  const prompt = s.medium + ' ' + p.prompt
  const mj = p.alt + ' ' + s.medium + ' Full bleed, single composition --ar ' + ratio + ' --no words, lettering, watermark'
  content.append(make('h3','Image brief'),make('p',prompt),button('Copy brief',()=>copy(prompt,'Brief copied'),'mb-pill'))
  if (k !== 'scene') content.append(make('p','Study this medium’s landscape for palette and marks, then change the composition and subject completely.'))
  content.append(make('h3','Try in Midjourney'),make('p',mj),button('Copy Midjourney prompt',()=>copy(mj,'Midjourney prompt copied'),'mb-pill'),
    make('p','Generated this study with Nano Banana 3. The Midjourney prompt is a starting point. Use Compare your image to place your result beside this one.'),commission([key(s,k)]))
}

function tile(s,k,caption) {
  const a = link('', '#' + key(s,k))
  const img = new Image()
  img.src = `thumbs/${s.id}-${k}.webp`
  img.alt = ''
  img.loading = 'lazy'
  a.append(img,make('span',caption))
  return a
}
function showSaved() {
  openInspector('Saved studies')
  if (!saved.size) {
    content.append(make('p','Use the bookmark beside a study to keep it here on this device.'))
    return
  }
  const grid = make('div', null, 'picks')
  const links = []
  for (const id of saved) {
    const [medium,k] = id.split('/')
    const s = byId(medium)
    const item = tile(s,k,s.name + ' · ' + s.plates[k].title)
    item.onclick = () => { inspector.close(); window.scrollTo(0,0) }
    links.push(item.textContent + ' ' + item.href)
    const row = make('div')
    row.append(item,button('Remove',()=>{ bookmark(id); showSaved() }))
    grid.append(row)
  }
  const actions = make('div',null,'acts')
  actions.append(commission(saved),button('Copy list of links',()=>copy(links.join('\n'),'Links copied'),'mb-pill'))
  content.append(make('p','Take the prompts and ink colors into an editable text file. Add your subject, budget and dates offline.'),actions,grid)
}
$('#saved').onclick = showSaved

// Local files are decoded straight to a canvas. They never enter a URL,
// storage, the network or an HTML string.
$('#upload').onclick = () => $('#file').click()
$('#file').onchange = async e => {
  const file = e.target.files[0]
  if (!file) return
  e.target.value = ''
  try {
    const bitmap = await createImageBitmap(file)
    localImage?.close()
    localImage = bitmap
    change(left,kind,'local')
  } catch { say('Choose a PNG, WebP, AVIF or JPEG image.') }
}
function localPlate(container) {
  const canvas = make('canvas')
  const scale = Math.min(1, 2400 / Math.max(localImage.width,localImage.height))
  canvas.width = localImage.width * scale
  canvas.height = localImage.height * scale
  canvas.setAttribute('role','img')
  canvas.setAttribute('aria-label','Your local image')
  canvas.getContext('2d').drawImage(localImage,0,0,canvas.width,canvas.height)
  container.append(canvas)
}

const players = new Map()
function clearWork(node) {
  players.get(node)?.()
  players.delete(node)
  node.replaceChildren()
}
function showWork(node,s,k,large = false) {
  clearWork(node)
  if (s === 'local') return localPlate(node)
  const p = s.plates[k]
  if (k === 'motion') {
    players.set(node,player(node,s.id,p.alt))
    return
  }
  const img = new Image()
  img.alt = p.alt
  img.src = art(s,k)
  if (k === 'ending' && !large) {
    const footer = make('footer',null,'mb-footer-illustrated')
    const header = make('header')
    const nav = make('nav')
    nav.setAttribute('aria-label','Example footer · ' + s.name)
    nav.append(link('Walks','../specimens/'),link('Map','../atlas/'))
    header.append(link('Fen & Fir','../atlas/'),nav)
    img.className = 'mb-footer-art'
    footer.append(header,img)
    node.append(footer)
  } else node.append(img)
  img.onclick = () => { if (!large) enlarge(s) }
}
function enlarge(s) {
  expanded = s
  if (!full.open) full.showModal()
  for (const node of all('.work')) clearWork(node)
  showWork($('#full-art'),s,kind,true)
  $('.full-caption span').textContent = s === 'local' ? 'Your image' : s.name + ' · ' + s.plates[kind].title
  for (const b of all('[data-step]', full)) b.disabled = s === 'local'
}
full.onclose = () => {
  clearWork($('#full-art'))
  const last = expanded
  expanded = null
  if (!right && last && last !== left) change(last,kind,null)
  else render()
}
for (const b of all('[data-dismiss]')) b.onclick = () => b.closest('dialog').close()

function inks(s) {
  return s.palette.map(value => {
    const node = button('', () => copy(value, value + ' copied'))
    node.title = 'Copy ' + value
    node.setAttribute('aria-label',node.title)
    const chip = make('canvas')
    chip.width = chip.height = 56
    const ctx = chip.getContext('2d')
    ctx.fillStyle = value
    ctx.fillRect(0,0,56,56)
    node.append(chip)
    return node
  })
}

function populate(slot,s) {
  if (!slot.firstElementChild) slot.append($('#study').content.cloneNode(true))
  const find = sel => $(sel,slot)
  slot.hidden = !s
  if (!s) return clearWork(find('.work'))
  showWork(find('.work'),s,kind)
  const local = s === 'local'
  const select = find('select')
  select.hidden = !right
  if (right) {
    const secondary = slot.id === 'secondary'
    select.setAttribute('aria-label',secondary?'Second medium':'First medium')
    select.replaceChildren(...studies.map(m => new Option(m.name,m.id)))
    if (secondary && localImage) select.add(new Option('Your image','local'))
    select.value = local ? 'local' : s.id
    select.onchange = () => {
      const choice = byId(select.value) || 'local'
      if (secondary) change(left,kind,choice)
      else change(choice,kind,right)
    }
  }
  find('.expand').onclick = () => enlarge(s)
  find('.actions').hidden = find('.save').hidden = local
  find('.inks').hidden = local
  find('.credit').hidden = !!right
  find('.label').textContent = local ? 'Only on this device' : s.plates[kind].title
  if (local) return
  find('.inks').replaceChildren(...inks(s))
  const motion = kind === 'motion'
  const save = find('.save')
  save.dataset.save = key(s,kind)
  save.onclick = () => bookmark(save.dataset.save)
  find('.recipe').textContent = motion ? 'How it moves' : 'View prompt'
  find('.recipe').onclick = () => recipe(s,kind)
  const {width,height} = s.plates[kind]
  find('.credit').textContent = motion ? 'Canvas 2D  ·  8 second loop' : `Nano Banana 3  ·  ${width} × ${height}  ·  WebP`
}

function render() {
  document.title = left.name + ' · ' + subjects[kind] + ' · Manaburn'
  const plate = plates.find(p => p.id === left.id + '-' + kind)
  const name = s => s === 'local' ? 'your image' : s.name.toLowerCase()
  $('#medium').textContent = right ? `${left.name} and ${name(right)}` : left.name
  $('#about-medium').textContent = right ? 'Pick a style under each picture to set any two side by side.'
    : kind === 'motion' ? left.plates.motion.prompt : left.plates[kind].note ?? left.note
  const pressLink = $('#to-press')
  pressLink.href = '../press/' + (plate ? '#' + plate.id : '')
  pressLink.textContent = plate ? (plate.mask === 'rail' ? 'Play Switchyard' : 'Try this print') : 'Print studies'
  $('#stage').dataset.kind = kind
  $('#stage').classList.toggle('pair',!!right)
  $('#compare').setAttribute('aria-pressed',String(!!right))
  $('#link').disabled = right === 'local'
  $('#link').title = right === 'local' ? 'Local images stay on this device' : ''
  $('.folio').textContent = digits(index(left)+1) + ' / ' + digits(studies.length)
  for (const b of all('#subjects button')) b.setAttribute('aria-pressed', String(b.dataset.kind === kind))
  populate($('#primary'),left)
  populate($('#secondary'),right)
  refreshSaves()
  for (const [i,b] of all('#strip button').entries()) {
    const s = studies[i]
    b.setAttribute('aria-pressed',String(s === left))
    b.classList.toggle('paired',s === right)
    $('img',b).src = `thumbs/${s.id}-${kind}.webp`
    if (s === left) $('#strip').scrollLeft = b.offsetLeft - ($('#strip').clientWidth - b.offsetWidth)/2
  }
}
const address = () => '#' + key(left,kind) + (right && right !== 'local' ? '/' + right.id : '')
const offset = (s,d) => studies[(index(s)+d+studies.length)%studies.length]
function change(a,k,b,write = true) {
  if (a === b) {
    if (a === left && right && right !== 'local') a = right
    else b = a === left ? offset(a,1) : left
  }
  left = a
  kind = k
  right = b
  if (write && location.hash !== address()) history.pushState(null,'',address())
  render()
}
function route() {
  if (inspector.open) inspector.close()
  if (full.open) { expanded = null; full.close() }
  const [id,subject,other] = location.hash.slice(1).split('/')
  change(byId(id) || studies[0], kinds.includes(subject) ? subject : 'scene', byId(other), false)
}
function step(d) {
  if (full.open) {
    if (expanded !== 'local') enlarge(offset(expanded,d))
    return
  }
  change(offset(left,d),kind,right)
}
for (const b of all('[data-step]')) b.onclick = () => step(Number(b.dataset.step))
$('#compare').onclick = () => change(left,kind,right ? null : offset(left,1))
$('#link').onclick = () => copy(new URL(address(),location.href).href,'Study link copied')
document.addEventListener('keydown', e => {
  if (inspector.open || e.target.matches('input,select,textarea') || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return
  if (['ArrowLeft','ArrowRight'].includes(e.key)) {
    e.preventDefault()
    step(e.key === 'ArrowLeft' ? -1 : 1)
  }
})
for (const k of kinds) {
  const b = button(subjects[k],()=>change(left,k,right))
  b.dataset.kind = k
  $('#subjects').append(b)
  const group = make('section')
  group.append(make('h3',subjects[k]))
  const grid = make('div',null,'grid')
  for (const s of studies) {
    const a = tile(s,k,s.plates[k].title)
    a.onclick = () => { window.scrollTo(0,0); $('#subjects [aria-pressed=true]').focus({preventScroll:true}) }
    grid.append(a)
  }
  group.append(grid)
  $('#wall').append(group)
}
for (const s of studies) {
  const b = button('',()=>change(s,kind,right))
  const img = new Image()
  img.alt = ''
  b.append(img,make('span',s.name))
  $('#strip').append(b)
}
// The skip link and Back to top move the page, not the study.
window.addEventListener('hashchange', () => { if (!['#top', '#content'].includes(location.hash)) route() })
route()
