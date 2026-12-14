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
  id: 'family', group: 'Brand', name: 'Product identities', source: 'Family studies',
  description: 'Try each identity on a working page fragment. Compare the kit marks with two new proposals per product, or hold the lettering steady across all three.',
  controls: [
    { key: 'product', label: 'Product', options: Object.keys(products) },
    { key: 'mark', label: 'Mark', options: ['Kit', 'Emblem', 'Monogram'] },
    { key: 'type', label: 'Lettering', options: ['Paired', 'Book', 'Sans', 'Mono'] },
  ],
  mount,
}
