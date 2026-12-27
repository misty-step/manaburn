import '/shell/shell.mjs'
import '../interaction.mjs'
import { createIcon } from '../src/icons.mjs'
import { mountSegment } from '../src/motion.mjs'
import { mountSelect } from '../src/select.mjs'
import { FIELD_BEHAVIORS, fieldName } from '../src/field.mjs'
import { brandExamples } from './brand.mjs'
import { actions } from './actions.mjs'
import { components, rangeControl } from './components.mjs'
import { motions } from './motion.mjs'

const $ = id => document.getElementById(id)
const examples = [...actions, ...components, ...brandExamples, ...motions]
const byId = new Map(examples.map(item => [item.id, item]))
// The three product studies became the example marks.
byId.set('family', byId.get('marks'))
const catalog = $('catalog')
const mobileCatalog = $('mobile-catalog')
const browse = $('browse')
const notebook = $('notebook')
const votes = [...document.querySelectorAll('.verdict button')]
const narrow = matchMedia('(max-width: 820px)')
const labels = new Map()
// Examples added in recent releases. Retire the New tag with the next minor release.
const fresh = new Set(['motion-glyph', 'custom-palette'])
const two = n => String(n).padStart(2, '0')
let current, values, life, timer, downloadURL, pickedFromCatalog = false

function make(tag, text) {
  const el = document.createElement(tag)
  el.textContent = text
  return el
}
function notice(text) {
  const el = $('notice')
  ;(notebook.open ? notebook : document.body).append(el)
  el.textContent = text
  clearTimeout(timer)
  timer = setTimeout(() => el.textContent = '', 2300)
}
async function copy(text) {
  try {
    await navigator.clipboard.writeText(text)
    notice('Copied')
  } catch {
    if (!notebook.open) return window.prompt('Copy this example link', text)
    const box = $('manual')
    box.hidden = false
    box.value = text
    box.select()
  }
}

// Each address contains only the selected example and its enumerated options.
function address(item, settings = {}) {
  const params = new URLSearchParams()
  for (const {key,options} of item.controls) {
    const i = options.indexOf(settings[key])
    if (i > 0) params.set(key,options[i])
  }
  return '#' + item.id + (params.size ? '?' + params : '')
}
function link(item, settings) {
  return location.origin + location.pathname + address(item,settings)
}

const key = 'manaburn.library.notes.1'
const notes = new Map()
let persistent = true
try {
  const data = JSON.parse(localStorage.getItem(key) || '{}')
  for (const [id, entry] of Object.entries(data)) {
    if (byId.has(id) && typeof entry?.body === 'string' && typeof entry.vote === 'string') notes.set(id,entry)
  }
} catch { persistent = false }

function mark() {
  $('count').textContent = notes.size || ''
  $('privacy').textContent = persistent ? 'Saved on this device only' : 'Kept in this tab only. Copy before leaving.'
  for (const [id,a] of labels) a.classList.toggle('noted',notes.has(id))
  for (const b of votes) b.setAttribute('aria-pressed',String(notes.get(current.id)?.vote === b.textContent))
}
function record(vote = notes.get(current.id)?.vote || '') {
  const body = $('thoughts').value
  if (body.trim() || vote) notes.set(current.id,{body,vote,settings:values})
  else notes.delete(current.id)
  try { localStorage.setItem(key,JSON.stringify(Object.fromEntries(notes))) }
  catch { persistent = false }
  mark()
}
for (const b of votes) b.onclick = () => record(b.getAttribute('aria-pressed') === 'true' ? '' : b.textContent)
$('thoughts').oninput = () => record()
function writeNote() {
  $('review').scrollIntoView({block:'center'})
  $('thoughts').focus({preventScroll:true})
}
function review() {
  if (!notes.size) {
    closeCatalog()
    if (board.hidden) return writeNote()
    // A mix has no editor. Return to one of its examples before focusing.
    window.addEventListener('hashchange',writeNote,{once:true})
    select(byId.get(mix.keys().next().value) ?? current)
    return
  }
  const records = $('records')
  records.replaceChildren()
  $('manual').hidden = true
  const output = []
  for (const [id,{vote,body,settings}] of notes) {
    const item = byId.get(id)
    const row = make('article','')
    const a = make('a',item.name)
    a.href = address(item,settings)
    a.onclick = () => notebook.close()
    const url = link(item,settings)
    row.append(a,make('span',vote),make('p',body))
    records.append(row)
    output.push('## ' + item.name + (vote ? ' · ' + vote : '') + '\n' + url + '\n\n' + body)
  }
  const text = output.join('\n\n')
  $('copy').onclick = () => copy(text)
  downloadURL = URL.createObjectURL(new Blob([text],{type:'text/markdown'}))
  $('download').href = downloadURL
  notebook.showModal()
}
$('notes').onclick = $('review-all').onclick = review
notebook.onclose = () => URL.revokeObjectURL(downloadURL)
// A mix is a list of addresses. Session storage and shared links both go
// through the same allowlist as a single example. Neither can write notes.
const chosen = new Map()
const mix = new Map()
const mixKey = 'manaburn.library.mix.1'
const board = $('board')

function optionsFor(item, query) {
  const params = new URLSearchParams(query)
  // Links to a retired field open the closest one left.
  const form = item.id === 'motion-field' && FIELD_BEHAVIORS[fieldName(params.get('form')?.toLowerCase())]
  if (form) params.set('form',form.label)
  return Object.fromEntries(item.controls.map(({key,options}) =>
    [key,options.includes(params.get(key)) ? params.get(key) : options[0]]))
}
function readMix(query) {
  mix.clear()
  for (const [id,settings] of new URLSearchParams(query)) {
    const item = byId.get(id)
    if (!item) continue
    const options = optionsFor(item,settings)
    mix.set(item.id,options)
    chosen.set(item.id,options)
  }
}
// A trip back to the cover should keep this tab's edits. Persist only the
// enumerated controls used in links, never a typed product name or local mark.
const editKey = 'manaburn.library.edits.1'
try {
  for (const [id,query] of new URLSearchParams(sessionStorage.getItem(editKey) || '')) {
    const item = byId.get(id)
    if (item) chosen.set(item.id,optionsFor(item,query))
  }
  readMix(sessionStorage.getItem(mixKey) || '')
} catch {}
function remember(item,options) {
  try {
    const edits = new URLSearchParams(sessionStorage.getItem(editKey) || '')
    const query = address(item,options).split('?')[1]
    if (query) edits.set(item.id,query)
    else edits.delete(item.id)
    sessionStorage.setItem(editKey,edits.toString())
  } catch {}
}

function syncMix() {
  const params = new URLSearchParams()
  for (const [id,settings] of mix) params.set(id,address(byId.get(id),settings).split('?')[1] || '')
  $('mix').href = '#mix' + (params.size ? '?' + params : '')
  $('total').textContent = mix.size
  $('pin').setAttribute('aria-pressed',String(mix.has(current.id)))
  $('pin').textContent = mix.has(current.id) ? 'Remove from mix' : 'Add to mix'
  try { sessionStorage.setItem(mixKey,params.toString()) } catch {}
}
$('pin').onclick = () => {
  if (!mix.delete(current.id)) mix.set(current.id,values)
  syncMix()
  // The button and Mix count already acknowledge the change visually.
  $('mix-status').textContent = mix.has(current.id) ? 'Added to mix' : 'Removed from mix'
}
$('link').onclick = () => copy(board.hidden ? link(current,values) : $('mix').href)

function showMix() {
  life?.abort()
  life = new AbortController()
  $('stage').replaceChildren()
  $('title').textContent = 'Your mix'
  document.title = 'Your mix · Manaburn library'
  $('folio').textContent = mix.size + (mix.size === 1 ? ' example' : ' examples')
  $('lede').textContent = mix.size
    ? 'Select a name to edit its variations. Copy the link to share this mix without your notes.'
    : 'Choose an example and select “Add to mix” to try it alongside others.'
  for (const [id,settings] of mix) {
    const item = byId.get(id)
    const article = make('article','')
    article.className = 'mount'
    const row = make('div','')
    row.className = 'foot'
    const open = make('a',item.name)
    open.href = address(item,settings)
    const remove = make('button','Remove')
    remove.className = 'plain'
    remove.setAttribute('aria-label','Remove ' + item.name + ' from mix')
    remove.onclick = () => {
      mix.delete(id)
      syncMix()
      history.replaceState(null,'',$('mix').href)
      route()
      $('title').focus({preventScroll:true})
    }
    row.append(open,remove)
    const stage = make('div','')
    stage.className = 'mix-stage'
    article.append(stage,row)
    board.append(article)
    item.mount(stage,settings,life.signal)
  }
}

function renderIndex() {
  const term = $('find').value.trim().toLowerCase()
  const isMotion = current.group === 'Motion'
  const entries = $('entries')
  entries.replaceChildren()
  labels.clear()
  let group
  for (const item of examples) {
    if (term ? ![item.name,item.group,item.source,item.description,fresh.has(item.id) ? 'new' : ''].join(' ').toLowerCase().includes(term)
      : (item.group === 'Motion') !== isMotion) continue
    if (group !== item.group) {
      group = item.group
      entries.append(make('h2',group))
    }
    const a = make('a',item.name)
    if (fresh.has(item.id)) {
      const tag = make('span','New')
      tag.className = 'mb-badge mb-badge-new'
      a.append(tag)
    }
    a.href = address(item,chosen.get(item.id))
    if (board.hidden && current === item) a.setAttribute('aria-current','page')
    a.onclick = e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      pickedFromCatalog = true
      closeCatalog()
      $('find').value = ''
      if (a.hash === location.hash) route()
    }
    labels.set(item.id,a)
    entries.append(a)
  }
  $('empty').hidden = !!labels.size
  mark()
}
function select(item) {
  $('find').value = ''
  closeCatalog()
  const hash = address(item,chosen.get(item.id))
  if (location.hash === hash) renderIndex()
  else location.hash = hash
}
function catalogOpen() { return !mobileCatalog.hidden }
function openCatalog() {
  if (catalogOpen()) return
  mobileCatalog.append(catalog)
  mobileCatalog.hidden = false
  browse.setAttribute('aria-expanded', 'true')
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    mobileCatalog.getAnimations().forEach(a => a.cancel())
    mobileCatalog.animate(
      [{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }],
      { duration: 180, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }
    )
  }
  if (!matchMedia('(pointer: coarse)').matches) $('find').focus({ preventScroll: true })
}
function closeCatalog({ focus = false } = {}) {
  if (!catalogOpen()) return
  mobileCatalog.hidden = true
  browse.setAttribute('aria-expanded', 'false')
  $('shelf').append(catalog)
  $('find').value = ''
  renderIndex()
  if (focus) browse.focus({ preventScroll: true })
}
const sections = [actions[0],motions[0]]
const switcher = mountSegment(document.querySelector('.filter'), {
  manageSelection: true,
  onSelect: index => select(sections[index]),
})
browse.append(createIcon('chevron'))
$('find').oninput = () => renderIndex()
$('find').onkeydown = e => {
  if (e.key === 'Enter' && labels.size && !e.isComposing) {
    e.preventDefault()
    labels.values().next().value.click()
  }
}
browse.onclick = () => catalogOpen() ? closeCatalog() : openCatalog()
mobileCatalog.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    event.preventDefault()
    closeCatalog({ focus: true })
  }
})
narrow.onchange = () => { if (!narrow.matches) closeCatalog() }
for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => b.closest('dialog').close()

let liveControls
// The inspector wears the same select it demonstrates.
const fields = new Map()
function mount() {
  life?.abort()
  life = new AbortController()
  const stage = $('stage')
  stage.replaceChildren()
  liveControls = current.mount(stage,values,life.signal,(key,value) => {
    $('control-' + key).value = value
    fields.get(key)?.sync()
    change(key,value,true)
  })
}
function change(key,value,fromStage = false) {
  values = {...values,[key]:value}
  chosen.set(current.id,values)
  remember(current,values)
  if (mix.has(current.id)) {
    mix.set(current.id,values)
    syncMix()
  }
  const url = address(current,values)
  history.replaceState(null,'',url)
  if (labels.has(current.id)) labels.get(current.id).href = url
  if (fromStage) return
  if (liveControls?.[key]) return liveControls[key](value)
  if (key === 'settle') {
    $('stage').querySelector('.mb-accordion').dataset.settle = value
    return
  }
  if (key === 'reveal') $('control-settle').disabled = value === 'Plain'
  mount()
}
function controls() {
  $('inspector').hidden = !current.controls.length
  for (const field of fields.values()) field.destroy()
  fields.clear()
  $('controls').replaceChildren(...current.controls.map(({key,label,options,range}) => {
    if (range) {
      const row = rangeControl({id:'control-' + key,label,...range,value:values[key]},value => change(key,value))
      row.querySelector('input').disabled = values.reveal === 'Plain'
      return row
    }
    const row = make('label',label)
    const select = document.createElement('select')
    select.id = 'control-' + key
    select.className = 'mb-select'
    for (const option of options) select.add(new Option(option,option))
    select.value = values[key]
    select.onchange = () => change(key,select.value)
    row.append(select)
    fields.set(key, mountSelect(select))
    return row
  }))
}
function route() {
  const picking = document.activeElement.closest('.br-choices')
  const entering = !!current && (pickedFromCatalog || catalog.contains(document.activeElement) || document.activeElement === browse || notebook.open)
  pickedFromCatalog = false
  const [id,query] = location.hash.slice(1).split('?')
  clearTimeout(timer)
  $('notice').textContent = ''
  const previous = current
  const mixing = id === 'mix'
  if (mixing) readMix(query)
  current = mixing ? (previous || actions[0]) : (byId.get(id) ?? actions[0])
  const index = Number(current.group === 'Motion')
  sections[index] = current
  $('library-panel').setAttribute('aria-labelledby',index ? 'motion' : 'all')
  if (!previous || index !== switcher.getIndex()) switcher.select(index,{silent:true,snap:!previous})
  board.replaceChildren()
  board.hidden = !mixing
  document.querySelector('.workbench').hidden = mixing
  $('prev').hidden = $('next').hidden = mixing
  if (mixing) $('mix').setAttribute('aria-current','page')
  else $('mix').removeAttribute('aria-current')
  if (!mixing) {
    // Explicit links always win, including a link to the unedited example.
    values = !location.hash && chosen.has(current.id) ? chosen.get(current.id) : optionsFor(current,query)
    chosen.set(current.id,values)
    if (mix.has(current.id)) mix.set(current.id,values)
  }
  syncMix()
  renderIndex()
  if (previous && previous !== current && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const direction = index ? 1 : -1
    const targets = [$('title'),$('lede'),mixing ? board : document.querySelector('.workbench')]
    if (previous.group !== current.group) targets.push($('entries'))
    for (const el of targets) {
      el.getAnimations().forEach(a => a.cancel())
      el.animate([{opacity:.35,transform:'translateX(' + direction * 12 + 'px)'},{opacity:1,transform:'none'}],
        {duration:230,easing:'cubic-bezier(.2,.7,.2,1)'})
    }
  }
  if (mixing) {
    showMix()
    window.scrollTo(0,0)
    $('title').focus({preventScroll:true})
    return
  }
  document.title = current.name + ' · Manaburn library'
  $('title').textContent = current.name
  $('lede').textContent = current.description
  $('symbol').textContent = current.source
  $('folio').textContent = two(examples.indexOf(current)+1) + ' / ' + two(examples.length)
  $('thoughts').value = notes.get(current.id)?.body || ''
  controls()
  mount()
  const a = labels.get(current.id)
  if (a && !narrow.matches) {
    const y = a.getBoundingClientRect()
    const bounds = $('entries').getBoundingClientRect()
    if (y.bottom > bounds.bottom || y.top < bounds.top) a.scrollIntoView({block:'center'})
  }
  if (!picking) window.scrollTo(0,0)
  if (picking) $('stage').querySelector('.br-choices [aria-current]')?.focus({preventScroll:true})
  if (entering) $('title').focus({preventScroll:true})
}
function page(delta) {
  select(examples[(examples.indexOf(current)+delta+examples.length)%examples.length])
}
$('prev').append(createIcon('back'))
$('next').append(createIcon('back'))
$('prev').onclick = () => page(-1)
$('next').onclick = () => page(1)
$('replay').onclick = mount
$('reset').onclick = () => {
  history.replaceState(null,'',address(current))
  route()
  remember(current,values)
}
window.addEventListener('hashchange', route)
route()
