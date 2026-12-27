// Build the same searchable rail into each document from the actual catalog.
// A hard refresh, a modified click and a shared URL all have the same frame.
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const sections = [
  ['Primitives', [
    ['/motion/', 'Motion', 'play','ember current orbit activity'],
    ['/surfaces/', 'Surfaces', 'layers','webgl wave ring sphere'],
    ['/canvas-viz/', 'Canvas', 'grid'],
    ['/glyphs/', 'Glyphs', 'star'],
    ['/palettes/', 'Palettes', 'brush'],
    ['/docs/#tokens', 'Tokens', 'sliders'],
    ['/specimens/', 'Specimens', 'sidebar','whole pages'],
  ]],
  ['Studies', [
    ['/components/copy','Copy button'],
    ['/particles/','Particle systems'],
    ['/craft/','Craft lab'],
    ['/tune/','Page tuner'],
    ['/atlas/','Visual atlas'],
    ['/press/','Print studies'],
    ['/atlas/guide.html','Art direction'],
  ]],
  ['Reference', [
    ['/docs/','Installation'],
    ['/laws/','Design laws'],
    ['/changelog/','Release notes'],
    ['/examples/folio.html','Folio'],
    ['/examples/instrument.html','Instrument'],
  ]],
]
const escape = s => s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;')

export async function playground(out) {
  // Resolve the kit's relative imports after the package has been staged.
  const load = name => import(pathToFileURL(join(out, 'library', name + '.mjs')))
  const [{actions},{components},{brandExamples},{motions}] = await Promise.all(['actions','components','brand','motion'].map(load))
  const groups = Object.groupBy([...actions,...components,...brandExamples,...motions], item => item.group)
  const table = await readFile(join(out,'table-behaviors/index.html'), 'utf8')
  const demo = table.slice(table.indexOf('<section class="tb-workbench"'), table.indexOf('</main>'))
    .replace(/ *<a [^>]+>Try it in Components<\/a>\n/, '').trim()
  return (page,route) => {
    const library = route === '/components/' || route === '/library/'
    const group = (title, items) => `<section class="rail-group"><h2>${title}</h2>\n${items.join('\n')}</section>`
    const tools = ([title, items]) => group(title,items.map(([href,label,icon,tags='']) =>
      `<a href="${href}"${route===href?' aria-current="page"':''} data-search="${tags}">${icon?`<span data-rail-icon="${icon}"></span>`:''}${label}</a>`))
    const headings = { Actions: 'Components', Motion: 'Transitions' }
    const links = Object.entries(groups).map(([name,items]) => group(headings[name] ?? name,items.map(({id,name,source,description,group}) => {
      const badge = ['motion-glyph','custom-palette','toast'].includes(id) ? '<span class="mb-badge mb-badge-new">New</span>' : ''
      const base = group === 'Motion' ? '/library/' : '/components/'
      return `<a href="${library ? '' : base}#${id}" data-entry="${id}" data-search="${escape(id+' '+source+' '+description)}">${escape(name)}${badge}</a>`
    }))).join('\n')
    const rail = `<aside id="shelf">
      <nav id="catalog" aria-label="Playground">
        <label class="finder"><span data-rail-icon="search"></span>
          <input id="find" class="mb-input" type="search" aria-label="Search playground" placeholder="Search library" autocomplete="off">
          <kbd>/</kbd>
        </label>
        <div class="rail-scroll">
          ${tools(sections[0])}
          <div id="entries">${links}</div>
          ${sections.slice(1).map(tools).join('\n')}
          <p id="no-results" hidden>No matches. Try a shorter search.</p>
        </div>
      </nav>
    </aside>`
    const trigger = '<button id="browse" type="button" class="plain" aria-expanded="false" aria-controls="mobile-catalog">Library<span data-rail-icon="chevron"></span></button>'
    const mobile = '<div id="mobile-catalog" hidden></div>'
    const head = '<link rel="stylesheet" href="/shell/playground.css">\n  <script type="module" src="/shell/playground.mjs"></script>'
    page = page.replace('</head>', head + '\n</head>')
    if (library) return page.replace('<!-- rail -->', () => rail)
      .replace('<!-- table -->', () => demo)
    return page.replace(/<main [^>]*>/, tag => `<div class="layout">${rail}\n  ${tag}`)
      .replace(/<header class="opening"[\s\S]*?<\/header>/, match => match + trigger + mobile)
      .replace('</main>', '</main>\n  </div>')
  }
}
