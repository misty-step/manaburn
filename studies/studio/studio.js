
const $ = selector => document.querySelector(selector)
const all = selector => [...document.querySelectorAll(selector)]
const el = (tag, text) => {
  const node = document.createElement(tag)
  node.textContent = text
  return node
}
const root = document.documentElement
const main = $('main')
const compact = matchMedia('(max-width:680px)')
const systemDark = matchMedia('(prefers-color-scheme: dark)')
const reduced = reducedMotion()
let view = matchMedia('(min-width:1024px) and (min-height:640px)').matches ? 'all' : 'a'
let device, theme
for (const node of all('[data-icon]')) node.append(createIcon(node.dataset.icon, {size:18}))

function active(selector, key, value) {
  for (const btn of all(selector)) btn.setAttribute('aria-pressed', btn.dataset[key] === value)
}

// Keep real layout coordinates inside each preview, even for a desktop on a phone.
const sheet = new CSSStyleSheet()
document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
function layout() {
  const compare = view === 'all'
  const phone = (device || (compact.matches || compare ? 'phone' : 'desktop')) === 'phone'
  active('.tools [data-device]', 'device', phone ? 'phone' : 'desktop')
  active('.tools [data-view]', 'view', view)
  main.classList.toggle('compare', compare)
  main.classList.toggle('framed', phone !== compact.matches)
  for (const item of all('article')) item.hidden = !compare && item.id !== view
  const width = $('article:not([hidden])').clientWidth
  const height = compare && compact.matches ? 844 : main.clientHeight - (compare ? 88 : phone !== compact.matches ? 28 : 0)
  const native = !compare && phone === compact.matches
  const w = native ? width : phone ? 390 : 1440
  const h = native ? height : phone ? 844 : 900
  const scale = native ? 1 : Math.max(0, Math.min(width / w, height / h, 1))
  sheet.replaceSync(`
    .frame {width:${w}px;height:${h}px;flex:none;transform:scale(${scale})}
    .compare article {height:${h*scale+56}px;align-self:center}
    .window {width:${w*scale}px;height:${h*scale}px}
  `)
}
for (const btn of all('[data-view]')) btn.onclick = () => {
  view = btn.dataset.view
  layout()
  main.scrollTop = 0
  for (const frame of all('.frame')) frame.scrollTop = 0
  if (btn.classList.contains('expand')) $('.tools [aria-pressed=true]').focus({preventScroll:true})
}
for (const btn of all('[data-device]')) btn.onclick = () => { device = btn.dataset.device; layout() }
for (const btn of all('[data-theme]')) btn.onclick = () => { theme = btn.dataset.theme; setTheme() }
function setTheme() {
  root.dataset.mbTheme = theme || (systemDark.matches ? 'dark':'light')
  active('[data-theme]', 'theme', root.dataset.mbTheme)
  repaint()
}
systemDark.onchange = setTheme
new ResizeObserver(layout).observe(main)

const modal = $('dialog')
const query = $('#query')
const results = $('#results')
const filters = ['', ...new Set(directory.map(row => row[0]))]
let category = ''
for (const label of filters) {
  const btn = el('button',label || 'All')
  btn.dataset.filter = label
  btn.onclick = () => { category = label; query.value = ''; renderList() }
  $('dialog nav').append(btn)
}
function renderList() {
  active('[data-filter]', 'filter', category)
  const term = query.value.trim().toLowerCase()
  const words = term.split(/\s+/)
  const matches = directory.filter(row =>
    (!category || row[0] === category) && words.every(word => row.join(' ').toLowerCase().includes(word)))
  // Names outrank aliases, categories, source symbols and route slugs.
  const rank = ([,name]) => name.toLowerCase() === term ? 0 : name.toLowerCase().startsWith(term) ? 1 : 2
  if (term) matches.sort((a,b) => rank(a) - rank(b))
  results.replaceChildren()
  for (const [area,name,path,group] of matches) {
    const link = el('a',name)
    link.href = 'https://manaburn.mistystep.io' + path
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
    link.append(el('small',group === 'Guide' ? area : group),createIcon('out'))
    results.append(link)
  }
  if (!matches.length) results.append(el('p','No matches. Try “button” or “palette”.'))
  $('#count').textContent = matches.length + (matches.length === 1 ? ' result':' results')
  results.scrollTop = 0
}
function openIndex(section) {
  category = section
  query.value = ''
  renderList()
  modal.showModal()
  query.focus()
}
for (const btn of all('[data-index]')) btn.onclick = () => openIndex(btn.dataset.index)
query.oninput = () => { category = ''; renderList() }
$('#close').onclick = () => modal.close()
modal.onclick = e => {
  // Keyboard activation inside the dialog has no pointer coordinates.
  if (e.target !== modal || !e.detail) return
  const r = modal.getBoundingClientRect()
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) modal.close()
}
document.addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return
  if (!modal.open && e.key === '/') { e.preventDefault(); openIndex('') }
  else if (modal.open && e.target === query && e.key === 'Enter') results.querySelector('a')?.click()
  else if (modal.open && ['ArrowDown','ArrowUp'].includes(e.key)) {
    e.preventDefault()
    const links = all('#results a')
    const idx = e.target === query && e.key === 'ArrowUp' ? links.length-1
      : links.indexOf(e.target) + (e.key === 'ArrowDown' ? 1 : -1)
    ;(links[idx] || query).focus()
  }
})
let notice
for (const btn of all('[data-install]')) btn.onclick = async () => {
  const command = 'npm i github:misty-step/manaburn'
  const status = $('#status')
  clearTimeout(notice)
  try {
    await navigator.clipboard.writeText(command)
    status.textContent = 'Copied  ·  ' + command
  } catch {
    status.textContent = command
  }
  status.hidden = false
  notice = setTimeout(() => status.hidden = true, 5500)
}

// Resolve light-dark() and the inherited register in the same scope as the art.
function inks(canvas, names) {
  const sample = el('span','')
  sample.hidden = true
  canvas.after(sample)
  const values = names.map(name => {
    sample.className = 'ink-'+name
    return getComputedStyle(sample).color
  })
  sample.remove()
  return values
}
function surface(canvas) {
  const w = canvas.clientWidth, h = canvas.clientHeight
  const ratio = Math.min(devicePixelRatio, 2)
  if (canvas.width !== Math.round(w*ratio)) canvas.width = Math.round(w*ratio)
  if (canvas.height !== Math.round(h*ratio)) canvas.height = Math.round(h*ratio)
  const ctx = canvas.getContext('2d')
  ctx.setTransform(ratio,0,0,ratio,0,0)
  ctx.clearRect(0,0,w,h)
  return {ctx,w,h}
}
const tau = Math.PI * 2
function disc(ctx,x,y,r) {
  ctx.beginPath()
  ctx.arc(x,y,r,0,tau)
  ctx.fill()
}

// Each curve integrates the very spring attached to the corresponding edge.
const stiff = $('#stiff'), damp = $('#damp'), trace = $('#trace')
const ranges = [stiff,damp].map(mountRange)
const period = mountSegment($('#period'),{manageSelection:true,onSelect:playTrace})
const config = () => ({ leadingK:+stiff.value, trailingK:+stiff.value/2, dampingRatio:+damp.value })
let chartStart = 0, chartFrame = 0, chartColors
function graph(now) {
  if (!trace.clientWidth) return
  const {ctx,w,h} = surface(trace)
  const [grid,textColor,...lines] = chartColors
  const left = w < 460 ? 42 : 65, right = w-22, bottom = h-28
  const y = value => bottom - value*(bottom-12)/1.75
  const x = time => left + time * (right-left)
  const progress = reduced.matches ? 1 : Math.min(1,(now-chartStart)/1000)
  ctx.font = '12px "IBM Plex Mono"'
  ctx.fillStyle = textColor
  ctx.strokeStyle = grid
  for (let i=0; i<=4; i++) {
    const px = Math.round(x(i/4))+.5
    ctx.beginPath()
    ctx.moveTo(px,12)
    ctx.lineTo(px,bottom)
    ctx.stroke()
    ctx.textAlign = 'center'
    ctx.fillText(i===4?'1s':i===0?'0s':String(i/4),px,h-6)
  }
  ctx.textAlign = 'right'
  for (let i=0; i<=1.5; i+=.5) {
    ctx.fillText(i*100+'%',left-7,y(i)+4)
    ctx.setLineDash(i===1?[4,4]:[])
    ctx.strokeStyle = i===1 ? textColor:grid
    ctx.beginPath()
    ctx.moveTo(left,y(i))
    ctx.lineTo(right,y(i))
    ctx.stroke()
  }
  ctx.setLineDash([])
  lines.forEach((color,i) => {
    const s = springFromRatio(+stiff.value/(i+1),+damp.value)
    s.t = 1
    ctx.lineWidth = 2.5
    ctx.strokeStyle = ctx.fillStyle = color
    ctx.beginPath()
    ctx.moveTo(left,bottom)
    let marker
    for(let n=1;n<=240;n++) {
      stepSpring(s,1/240)
      ctx.lineTo(x(n/240),y(s.x))
      if(n===Math.ceil(progress*240)) marker = [x(n/240),y(s.x)]
    }
    ctx.stroke()
    if(marker && progress<1) disc(ctx,...marker,5)
  })
  if(progress<1) chartFrame = requestAnimationFrame(graph)
}
function playTrace() {
  cancelAnimationFrame(chartFrame)
  chartStart = performance.now()
  graph(chartStart)
}
function replay() { period.select((period.getIndex()+1)%3) }
function tune() {
  period.setSpring(config())
  for (const input of [stiff,damp]) $('output[for='+input.id+']').value = input.value
  cancelAnimationFrame(chartFrame)
  graph(performance.now()+1000)
}
for(const input of [stiff,damp]) { input.oninput = tune; input.onchange = replay }
$('#replay').onclick = replay
$('#restore').onclick = () => {
  stiff.value = stiff.defaultValue
  damp.value = damp.defaultValue
  ranges.forEach(range=>range.sync())
  tune()
  replay()
}

// A cut-paper rosette built from nested curves. Every plate is reproducible.
const printCanvas = $('#print'), reverse = $('#reverse')
let plate = 0
function impression(ctx, w, h) {
  let [paper, ink, spot] = inks(printCanvas,['figure','field','spot'])
  if (reverse.checked) [paper,ink] = [ink,paper]
  ctx.fillStyle = paper
  ctx.fillRect(0,0,w,h)
  ctx.save()
  ctx.translate(w/2,h/2)
  const scale = Math.min(w,h)/1000
  ctx.scale(scale,scale)
  const count = [12,8,17,10,6,15,9][plate%7]
  const turn = tau/count
  ctx.rotate(plate*.27)
  for(let j=0;j<count;j++) {
    ctx.rotate(turn)
    const reach = 458 - (j%2 && !(count%2) ? 54:0)
    const spread = 1230/count
    const curl = Math.sin(plate*1.9+.74)*spread
    ctx.save()
    ctx.translate(0,-105)
    ctx.rotate(curl/420)
    for(let k=0;k<18;k++) {
      const f = 1-k/18
      ctx.fillStyle = k%2 ? paper : ink
      ctx.beginPath()
      ctx.moveTo(0,0)
      ctx.bezierCurveTo(-spread*f*.6,-70,-spread*f*1.45+curl,-reach*f*.82,curl,-reach*f*.82)
      ctx.bezierCurveTo(spread*f*1.38+curl,-reach*f*.82,spread*f*.55,-150*f,0,0)
      ctx.fill()
    }
    ctx.restore()
  }
  ctx.fillStyle = ink
  disc(ctx,0,0,130)
  ctx.fillStyle = spot
  disc(ctx,0,0,113)
  ctx.fillStyle = ink
  for(let i=0;i<300;i++) {
    const r = Math.sqrt(i)*6
    disc(ctx,r*Math.cos(i*2.4),r*Math.sin(i*2.4),1.4+r*.026)
  }
  ctx.restore()
}
function press() {
  if(!printCanvas.clientWidth) return
  const {ctx,w,h} = surface(printCanvas)
  $('.press').classList.toggle('inverse', reverse.checked)
  $('#number').textContent = $('.dyes [aria-pressed=true]').textContent + ' / ' + String(plate+1).padStart(3,'0')
  impression(ctx,w,h)
}
$('#variant').onclick = () => {plate++; press()}
reverse.onchange = press
for(const btn of all('.dyes button')) btn.onclick = () => {
  const pair = btn.dataset.mbPair
  $('#c .frame').dataset.mbPair = pair
  active('.dyes button','mbPair',pair)
  press()
}
$('#download').onclick = () => {
  const poster = el('canvas','')
  poster.width = poster.height = 1800
  impression(poster.getContext('2d'),1800,1800)
  const save = el('a','')
  save.href = poster.toDataURL()
  save.download = 'manaburn-'+$('#c .frame').dataset.mbPair+'-'+(plate+1)+'.png'
  save.click()
}

// Continuous rows of embers. Each grain keeps its place through a change of form.
const sea = $('#sea'), hold = $('#hold')
let paused = reduced.matches, clock = 0, previous = 0, animation
let shape = 0, blend = 1, origin = [], points = [], fire
const forms = mountSegment($('#forms'), {manageSelection:true,onSelect:i=>{
  if(i===shape) return
  origin = points
  points = []
  shape = i
  blend = paused ? 1 : 0
  wake()
}})
const pointer = { x:0, y:0, force:0 }
sea.onpointermove = sea.onpointerdown = event => {
  const box = sea.getBoundingClientRect()
  pointer.x = (event.clientX-box.left)/box.width
  pointer.y = (event.clientY-box.top)/box.height
  pointer.force = event.type==='pointerdown' ? 2 : 1
}
function wave(now) {
  if(!sea.clientWidth || document.hidden) return
  const dt = paused ? 0 : Math.max(0, Math.min(.05,(now-previous)/1000))
  previous = now
  clock += dt
  blend = Math.min(1,blend+dt*1.5)
  const mix = blend*blend*(3-2*blend)
  const {ctx,w,h} = surface(sea)
  const cols = Math.ceil(w/5), rows = 42
  let idx = 0
  pointer.force *= Math.exp(-dt*2.7)
  for(let j=0;j<rows;j++) {
    const v = j/(rows-1)
    const phase = clock*.64 + v*3
    ctx.fillStyle = fire[j%9===1 ? 2 : j%5===2 ? 1 : 0]
    ctx.globalAlpha = .52+.48*Math.sin(v*Math.PI)
    for(let i=0;i<=cols;i++,idx+=2) {
      const u = (i+.5*Math.sin(phase*2)+j%2*.4)/cols
      let x = u*w, y
      if(shape===1) {
        const angle = tau*u
        const radius = (.17+.18*v+.035*Math.sin(3*angle+phase))*Math.min(h,w)
        x = w/2 + Math.cos(angle)*radius
        y = h*.46 + Math.sin(angle)*radius
      } else if(shape===2) {
        y = h*(.31+.45*v+.16*Math.cos(10*u+phase)+.065*Math.sin(17*u-phase))
      } else {
        const edge = Math.abs(u-.5)
        y = h*(.37+v*.32+(.15+edge*.4)*Math.sin(6.5*u+phase)+.065*Math.cos(12*u-phase))
      }
      if(mix<1 && origin.length>idx) {
        x = origin[idx]+(x-origin[idx])*mix
        y = origin[idx+1]+(y-origin[idx+1])*mix
      }
      points[idx] = x
      points[idx+1] = y
      if(pointer.force>.01) {
        const dx = x-pointer.x*w, dy = y-pointer.y*h
        const kick = pointer.force*Math.exp(-(dx*dx+dy*dy)/6500)
        x += dx*kick
        y += dy*kick
      }
      const size = (w<600 ? 1.85:2.1) + .65*Math.sin(phase+u*14)
      ctx.fillRect(x,y,size,size)
    }
  }
  if(!paused) animation = requestAnimationFrame(wave)
}
function wake() {
  cancelAnimationFrame(animation)
  previous = performance.now()
  wave(previous)
}
function playback() {
  const label = paused ? 'Play' : 'Pause'
  hold.setAttribute('aria-label', label)
  hold.title = label
  hold.replaceChildren(createIcon(label.toLowerCase(),{size:20}))
  if(paused) blend = 1
  wake()
}
hold.onclick = () => {paused = !paused; playback()}
reduced.onchange = () => {paused = reduced.matches; playback(); tune()}
document.addEventListener('visibilitychange',wake)
function repaint() {
  fire = root.dataset.mbTheme === 'dark' ? ['#ff5425','#ff8c32','#ffd169'] : ['#dc3510','#ec6515','#ae1a09']
  chartColors = inks(trace,['line','muted','accent','accent-secondary'])
  tune()
  press()
  wake()
}
layout()
setTheme()
playback()
const resizeArt = new ResizeObserver(repaint)
for(const canvas of [trace,printCanvas,sea]) resizeArt.observe(canvas)
document.fonts.ready.then(()=>{ forms.sync(true); period.sync(true); repaint() })
