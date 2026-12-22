import { store, theme } from '/shell/shell.mjs'
import { mountTable, createSparkline } from '../../src/table.mjs'
import { createIcon } from '../../src/icons.mjs'
import { mountPrint } from '../../src/print.mjs'
import { mountWorkflow, mountSystemGraph, mountScrubber } from '../../src/instruments.mjs'
import { ridge } from './ridge.mjs'

const $ = selector => document.querySelector(selector)
const all = selector => [...document.querySelectorAll(selector)]
const cover = $('#surface .mb-plate')

function refresh() {
  const style = getComputedStyle(cover)
  const spot = getComputedStyle($('#surface [aria-pressed=true]'), '::before').backgroundColor
  ridge(cover.querySelector('canvas'), spot)
  const hex = color => '#' + color.match(/\d+/g).map(x => Number(x).toString(16).padStart(2,'0')).join('')
  $('.inks').textContent = [style.color,style.backgroundColor,spot].map(hex).join('  ·  ')
}
theme.subscribe(refresh)
new ResizeObserver(refresh).observe(cover)
// Without a pair of their own, the plates print in the site palette.
const own = $('[data-mb-pair=site]'), plates = all('.mb-plate, .mb-signature'), pairs = plates.map(plate => plate.dataset.mbPair)
function dye(palette) {
  const fresh = own.hidden === Boolean(palette); own.hidden = !palette
  plates.forEach((plate, i) => { if (plate !== cover) plate.dataset.mbPair = palette ? 'site' : pairs[i] })
  if (fresh) (palette ? own : $('[data-mb-pair=alpine][aria-pressed]')).click(); else refresh()
}
for (const button of all('.choices button')) button.onclick = () => {
  for (const other of button.parentElement.children) if (other.matches('button')) other.setAttribute('aria-pressed', other === button)
  if (button.dataset.mbPair) {
    cover.dataset.mbPair = button.dataset.mbPair
    refresh()
  } else print?.setProcess(button.dataset.process, button.dataset.process === 'am' ? 5 : 2)
}

store.subscribe(dye)
if (store.palette) dye(store.palette)

const stations = [
  ['Cascade', 14, 18, 1630, [2,3,3,2,4,3,6,8,7,10,9,13,16,15,14], 'Clear sky. West winds picked up after noon.'],
  ['Diablo', 21, 6, 366, [17,16,15,14,13,13,14,16,16,20,22,25,24,22,21], 'Low clouds lifted just before sunrise.'],
  ['Sourdough', 8, 34, 1861, [9,8,10,7,6,5,6,3,5,7,6,7,10,11,8], 'Gusts above the tree line. The north trail is closed.'],
  ['Rainy Pass', 12, 12, 1486, [8,6,7,6,8,8,7,9,12,14,13,16,14,13,12], 'Light rain stopped at noon. The boardwalk is wet.'],
  ['Hozomeen', 18, 9, 493, [15,14,15,12,12,10,11,13,11,15,14,18,21,20,18], 'Fog along the lake. Visibility is improving.'],
]
const compact = matchMedia('(max-width: 700px)').matches
if (compact) all('th:nth-child(n+5)').forEach(th => th.remove())
for (const [site,temp,wind,height,trend] of stations) {
  const row = $('tbody').insertRow()
  row.className = 'mb-table-row'
  row.dataset.rowId = site.replace(' ','-')
  const toggle = document.createElement('button')
  toggle.className = 'mb-table-expand'
  toggle.setAttribute('aria-label','Details for '+site)
  toggle.append(createIcon('chevron'))
  const cell = row.insertCell()
  cell.className = 'mb-table-cell-expand'
  cell.append(toggle)
  row.insertCell().textContent = site
  row.insertCell().textContent = temp
  row.insertCell().append(createSparkline(trend))
  if (!compact) {
    row.insertCell().textContent = wind
    row.insertCell().textContent = height
  }
}
mountTable($('table'), { cellFocus: true, renderDetail(id,row) {
  const note = document.createElement('p')
  const [, , wind, height, , report] = stations.find(([site]) => site === row.cells[1].textContent)
  note.textContent = (compact ? height + ' m · Wind ' + wind + ' km/h. ' : '') + report
  return note
} })

mountWorkflow($('#fork'), {
  nodes: [
    { id: 1, kind: 'code', label: 'Read sensors', detail: 'Five stations reported wind speed and temperature.' },
    { id: 2, kind: 'code', label: 'Check limits', detail: 'Sourdough crossed the 30 km/h wind threshold.' },
    { id: 3, kind: 'model', label: 'Read reports', detail: 'Two hikers reported fallen branches on the north trail.' },
    { id: 4, kind: 'owner', label: 'Review alert', detail: 'A ranger reviews both checks before sending the warning.' },
  ],
  edges: [[1,2],[1,3],[2,4],[3,4]],
})
const events = Array.from({length: 48}, (_,time) =>
  Array.from({length: 1+Math.round(9*Math.sin(time*.19)**2+2*Math.cos(time*2.7))}, () => ({time}))).flat()
mountScrubber($('#window'), {
  events, max: 47, start: 14, end: 29, noun: 'readings',
  format: t => String(Math.floor(t/2)).padStart(2,'0') + (t%2 ? ':30' : ':00'),
})
const steps = [
  ['code','Flag gusts','A wind sensor recorded 34 km/h at Sourdough.'],
  ['model','Draft notice','A language model prepares a trail closure notice.'],
  ['owner','Approve','The duty ranger approves closing the north trail.'],
  ['code','Publish','The closure appears on the public trail map.'],
]
mountSystemGraph($('#timeline'), {
  nodes: steps.map(([kind,label,detail],id) => ({ id, kind, label, detail })),
  edges: [[0,1],[1,2],[2,3]],
  frames: steps.map((_,id) => ({ id, time: '14:0'+id })),
})

let print
const moth = new Image()
moth.src = '../atlas/art/halftone-specimen.webp'
moth.onload = () => {
  const sample = document.createElement('canvas')
  sample.width = sample.height = 600
  const ctx = sample.getContext('2d')
  ctx.drawImage(moth,0,0,600,600)
  const {data} = ctx.getImageData(0,0,600,600)
  const canvas = $('#print canvas')
  let ratio = canvas.clientWidth/canvas.clientHeight
  new ResizeObserver(() => { ratio = canvas.clientWidth/canvas.clientHeight }).observe(canvas)
  const tone = (x,y) => {
    const u = Math.floor(300+(x-.5)*Math.max(1,ratio*.62)*600)
    const v = Math.floor(300+(y-.5)*Math.max(.62,1/ratio)*600)
    if (u<0 || u>=600 || v<0 || v>=600) return 0
    return (218-data[4*(v*600+u)+1])/205
  }
  const process = $('#print [aria-pressed=true]').dataset.process
  print = mountPrint(canvas, { tone, process, pitch: process === 'am' ? 5 : 2, paused: true })
}

const exampleImport = (names, file = 'instruments') =>
  `import { ${names} } from ${JSON.stringify('@misty-step/manaburn/' + file + '.mjs')}`
const usage = {
  surface: () => '<div class="mb-plate" data-mb-pair="'+cover.dataset.mbPair+'">\n  <canvas aria-hidden="true"></canvas>\n  <h2>Signal Ridge</h2>\n</div>\n/* Supply your own artwork. Choose alpine, grove or orchid. Use --mb-figure for text and --mb-spot for marks. */',
  table: () => `${exampleImport('mountTable, createSparkline', 'table')}

cell.append(createSparkline([3, 5, 4, 8]))
mountTable(table, { cellFocus: true, renderDetail: id => notes[id] })`,
  workflow: () => `${exampleImport('mountWorkflow', 'instruments')}

mountWorkflow(root, {
  nodes: [
    { id: 1, kind: 'code', label: 'Read', detail: 'Five sensors' },
    { id: 2, kind: 'model', label: 'Summarize' },
    { id: 3, kind: 'owner', label: 'Review' }
  ],
  edges: [[1,2], [1,3]]
})`,
  scrubber: () => `${exampleImport('mountScrubber', 'instruments')}

mountScrubber(root, {
  events: [{ time: 3 }, { time: 9 }, { time: 16 }],
  max: 24, start: 4, end: 12,
  onChange: selected => console.log(selected)
})`,
  graph: () => `${exampleImport('mountSystemGraph', 'instruments')}

mountSystemGraph(root, {
  nodes: [
    { id: 1, kind: 'code', label: 'Check' },
    { id: 2, kind: 'model', label: 'Draft' },
    { id: 3, kind: 'owner', label: 'Approve' }
  ],
  edges: [[1,2], [2,3]],
  frames: [{id:1,time:'14:00'}, {id:2,time:'14:01'}, {id:3,time:'14:02'}]
})`,
  print: () => `${exampleImport('mountPrint', 'print')}

mountPrint(canvas, {
  tone: (x,y) => Math.max(0, 1 - 2 * Math.hypot(x-.5,y-.5)),
  process: '${$('#print [aria-pressed=true]').dataset.process}', paused: true
})`,
  footer: () => `<!-- @misty-step/manaburn/instruments.css -->
<footer class="mb-signature" data-mb-pair="alpine">
  <strong>Thistle &amp; Rye</strong>
  <nav aria-label="Thistle &amp; Rye">
    <a href="#surface">Seed list</a>
    <a href="#table">Growing notes</a>
    <a href="#workflow">Orders</a>
    <a href="#top">Back to top</a>
  </nav>
</footer>`,
}
for (const section of all('.page section')) {
  const button = document.createElement('button')
  button.className = 'source'
  button.textContent = 'Code'
  button.setAttribute('aria-label', 'Code for '+section.querySelector('h2').textContent)
  button.onclick = () => {
    $('#usage').textContent = section.querySelector('h2').textContent
    const sheet = section.id === 'table' ? 'table' : 'instruments'
    const prefix = section.id === 'footer' ? '' : `/* @misty-step/manaburn/${sheet}.css */\n`
    $('pre').textContent = prefix + usage[section.id]()
    $('#copy').textContent = 'Copy code'
    $('dialog').showModal()
  }
  section.querySelector('h2').after(button)
}
$('#copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText($('pre').textContent)
    $('#copy').textContent = 'Copied'
  } catch {
    window.getSelection().selectAllChildren($('pre'))
    $('#copy').textContent = 'Select and copy'
  }
}
const links = all('.pagebar a')
function current() {
  const end = scrollY + innerHeight >= $('#footer').offsetTop + $('#footer').offsetHeight
  const index = end ? links.length - 1 : Math.max(0, all('main section').findLastIndex(s => s.getBoundingClientRect().top < 180))
  links.forEach((a, i) => { if (i === index) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current') })
}
window.addEventListener('scroll', current, { passive: true })
current()
