import { createProductMark, PRODUCT_MARKS } from '../src/brand.mjs'
import { SKILLS } from '../skills.mjs'
import { inbox, detail, STATUS } from '../inbox.mjs'

const products = {
  Studio: {
    label: 'Misty Step', page: 'studio', heading: 'Selected work', rows: portfolio,
    faces: { Kit: 'Book', Emblem: 'Book', Monogram: 'Sans' },
  },
  Spellbook: {
    label: PRODUCT_MARKS.spellbook.label, page: 'spellbook', heading: 'Skills', rows: skills,
    faces: { Kit: 'Book', Emblem: 'Book', Monogram: 'Mono' },
  },
  Overmind: {
    label: PRODUCT_MARKS.overmind.label, page: 'inbox', heading: 'Run history', rows: runs,
    faces: { Kit: 'Book', Emblem: 'Sans', Monogram: 'Mono' },
  },
}

function element(tag, className, ...children) {
  const el = document.createElement(tag)
  el.className = className
  el.append(...children)
  return el
}

function link(className, href, ...children) {
  const a = element('a', className, ...children)
  a.href = href
  return a
}

function artwork(product, mark) {
  return '../marks/family/' + product.toLowerCase() + '-' + mark.toLowerCase() + '.svg'
}

function markAt(product, mark, size) {
  function image(src, cls) {
    const img = element('img', cls)
    img.alt = ''
    img.src = src
    img.width = img.height = size
    return img
  }
  if (mark !== 'Kit') return image(artwork(product, mark), 'fm-ink')
  if (product !== 'Studio') return createProductMark(product.toLowerCase(), { size })
  return element('span', 'fm-studio',
    image('../src/mark.svg', 'br-day'), image('../src/mark-dark.svg', 'br-night'))
}

function portfolio() {
  return [
    link('fm-row', '../#kit/inbox', 'Overmind', element('span', '', 'Agent run history')),
    link('fm-row', '../#kit/spellbook', 'Spellbook', element('span', '', 'Open-source agent skills')),
  ]
}

function disclosure(title, meta, body) {
  const summary = element('summary', 'fm-row', title, element('span', '', meta))
  return element('details', '', summary, element('p', '', body))
}

function skills() {
  return ['design', 'verify'].map(name => {
    const skill = SKILLS.find(item => item.name === name)
    return disclosure('/' + name, skill.shelf, skill.summary)
  })
}

function runs() {
  return inbox().runs.slice(0, 2).map(run => {
    const evidence = detail(run)
    return disclosure(run.title, STATUS[run.status].label,
      [run.repo, run.time, evidence.duration, evidence.cost].join(' · '))
  })
}

function mount(stage, { product, mark, type }) {
  const item = products[product]
  const nav = element('nav', 'fm-switch br-choices')
  nav.setAttribute('aria-label', 'Product studies')
  for (const [name, target] of Object.entries(products)) {
    const query = new URLSearchParams({ product: name, mark, type })
    const choice = link('br-link', '#family?' + query, markAt(name, mark, 16), target.label)
    if (name === product) choice.setAttribute('aria-current', 'true')
    nav.append(choice)
  }

  const wordmark = element('div', 'fm-name', markAt(product, mark, 80), element('span', '', item.label))
  wordmark.dataset.face = type === 'Paired' ? item.faces[mark] : type
  const work = element('div', 'fm-work', element('h2', '', item.heading), ...item.rows())
  const sheet = element('div', 'fm-sheet', wordmark, work)
  const label = mark === 'Kit' ? (product === 'Studio' ? 'Studio original' : 'Kit concept') : mark + ' proposal'
  const line = element('div', 'fm-caption', element('span', 'mb-meta', label),
    link('br-link', '../#kit/' + item.page, 'Page example'))
  if (mark !== 'Kit') {
    const download = link('br-link', artwork(product, mark), 'Mark SVG')
    download.download = product.toLowerCase() + '-' + mark.toLowerCase() + '.svg'
    line.append(download)
  }
  const study = element('div', 'fm-study', nav, sheet, line)
  study.dataset.product = product
  stage.append(study)
}

export const family = {
  id: 'family', group: 'Brand', name: 'Reference studies', source: 'Family studies',
  description: 'Earlier sketches from the studio. Compare the same lettering across three products. Use Identity kit for your own project.',
  controls: [
    { key: 'product', label: 'Product', options: Object.keys(products) },
    { key: 'mark', label: 'Mark', options: ['Kit', 'Emblem', 'Monogram'] },
    { key: 'type', label: 'Lettering', options: ['Paired', 'Book', 'Sans', 'Mono'] },
  ],
  mount,
}

// The specimen is local to this tab. Only the three design choices travel in a link.
let name = 'Wayfinder'
let mark
let generation = 0

const prints = {
  Meadow: ['gouache-ending', 'a warm landscape in gouache'],
  Garden: ['tapestry-ending', 'woven leaves and a small running hare'],
  Ocean: ['cyanotype-ending', 'a deep blue cyanotype of a whale'],
}

function identityProof(stage, { type, print, ink }, signal) {
  const paper = element('div','fm-sheet')
  const study = element('div','fm-study fm-proof')
  study.dataset.ink = ink
  study.dataset.print = print
  const input = element('input','mb-input')
  input.autocomplete = 'off'
  input.type = 'text'
  input.id = 'proof-name'
  input.maxLength = 40
  input.value = name
  const file = element('input','')
  file.hidden = true
  file.type = 'file'
  file.accept = 'image/png,image/jpeg,image/webp'
  const attach = element('button','br-link','Choose mark')
  attach.onclick = () => file.click()
  const clear = element('button','br-link','Remove mark')
  const status = element('span','fm-status')
  status.setAttribute('role','status')
  const controls = element('div','fm-inputs',element('label','', 'Product name',input),attach,clear,file)
  const line = element('div','fm-caption')
  const download = link('br-link','#','Download brief')
  download.download = 'identity-brief.md'
  line.append(element('span','mb-meta','Name and file stay local'),download)
  const hero = element('div','fm-name')
  hero.dataset.face = type
  const header = element('div','fm-header')
  header.dataset.face = type
  const sample = element('div','fm-work',element('h2','','Page header'),header)
  paper.append(hero,sample)
  study.append(controls,status,paper,line)
  stage.append(study)
  let url
  function paint(size) {
    if (!mark) return element('span','fm-swatch')
    const canvas = element('canvas','')
    canvas.width = canvas.height = size * 2
    canvas.setAttribute('aria-hidden','true')
    const k = canvas.width / Math.max(mark.width,mark.height)
    const w = mark.width*k, h = mark.height*k
    canvas.getContext('2d').drawImage(mark,(canvas.width-w)/2,(canvas.height-h)/2,w,h)
    return canvas
  }
  function render() {
    const text = name.trim() || 'Your product'
    clear.hidden = !mark
    attach.textContent = mark ? 'Change mark' : 'Choose mark'
    hero.replaceChildren(paint(128),element('span','',text))
    header.replaceChildren(paint(16),element('span','',text))
    const brief = [
      '# ' + text + ' · identity brief',
      'Develop the identity in the product repository. Read the product intent and DESIGN.md first.',
      'Describe a task people return for, a physical object or gesture in it, and the feeling after it is done.',
      'Draw three original silhouettes from that observation. Try a literal object, a negative-space cut and a letterform. Test each in one ink at 16, 32 and 96 px.',
      'Pair the mark with ' + ({Book:'upright Instrument Serif',Sans:'IBM Plex Sans',Mono:'IBM Plex Mono'})[type] + '. Adjust the space after the mark optically. Check the full name in a real phone header.',
      'Try ' + ink + ' as the product ink. Use the Manaburn canvas, surface, text and focus tokens in both themes. Verify text and control contrast.',
      'Study ' + prints[print][1] + ' for the ending. Replace its subject with something from the product. Keep the text on clear paper.',
      'Compare the same task with each direction. Keep native controls, keyboard focus and reduced motion. Save the chosen mark, wordmark and usage rules with the product.',
      'Reference print · ' + new URL('../atlas/art/'+prints[print][0]+'.webp',location.href),
      'Reopen the settings · ' + new URL('#identity-kit?' + new URLSearchParams({type,print,ink}),location.href),
      'The local image is omitted. Attach the original separately if needed.',
    ].join('\n\n')
    if (url) URL.revokeObjectURL(url)
    url = URL.createObjectURL(new Blob([brief],{type:'text/markdown'}))
    download.href = url
  }
  input.oninput = () => { name = input.value; render() }
  clear.onclick = () => {
    generation++
    mark?.close()
    mark = undefined
    file.value = ''
    render()
    status.textContent = 'Mark removed.'
    attach.focus()
  }
  file.onchange = async () => {
    const image = file.files[0]
    if (!image) return
    const turn = ++generation
    try {
      if (!file.accept.split(',').includes(image.type)) throw new Error()
      const bitmap = await createImageBitmap(image)
      if (signal.aborted || turn !== generation) return bitmap.close()
      mark?.close()
      mark = bitmap
      status.textContent = ''
      render()
    } catch {
      if (turn === generation) status.textContent = 'Choose a PNG, WebP or JPEG image.'
    } finally { file.value = '' }
  }
  signal.addEventListener('abort',()=>URL.revokeObjectURL(url))
  render()
}

export const proof = {
  id: 'identity-kit', group: 'Brand', name: 'Identity kit', source: 'Product brief',
  description: 'Try your name and mark at two sizes. Choose lettering, ink and a print, then take the brief into your product.',
  controls: [
    { key: 'type', label: 'Lettering', options: ['Book','Sans','Mono'] },
    { key: 'ink', label: 'Ink', options: ['Vermilion','Jade','Cobalt'] },
    { key: 'print', label: 'Print', options: Object.keys(prints) },
  ], mount: identityProof,
}
