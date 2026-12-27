// Run with Node 24. Only the generated HTML travels to Stage.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { actions } from '../../dist/library/actions.mjs'
import { components } from '../../dist/library/components.mjs'
import { brandExamples } from '../../dist/library/brand.mjs'
import { motions } from '../../dist/library/motion.mjs'
const read = name => readFileSync(new URL(name, import.meta.url), 'utf8')
const data = (name, type) => 'data:' + type + ';base64,' + readFileSync(new URL(name, import.meta.url)).toString('base64')
const catalog = [...actions, ...components, ...brandExamples, ...motions].map(({id, group, name, source}) =>
  [group === 'Motion' ? 'Motion' : 'Components', name, '/components/#' + id, group, source])
const pages = {
  Components: { 'Component library': 'components/', 'All examples': 'library/', 'Mix examples': 'components/#mix', 'Whole pages': 'specimens/', 'Copy button': 'components/copy', 'Table behaviors': 'table-behaviors/', 'Folio': 'examples/folio.html', 'Instrument': 'examples/instrument.html' },
  Motion: { 'Motion overview': 'motion/', 'Particles': 'particles/', 'Glyphs': 'glyphs/', 'Craft lab': 'craft/', 'Craft specimen': 'craft/specimen/' },
  Surfaces: { 'Surfaces overview': 'surfaces/', 'Canvas Viz': 'canvas-viz/', 'Living print': 'library/#print', 'Print studies': 'press/', 'Visual atlas': 'atlas/', 'Art guide': 'atlas/guide.html' },
  Palettes: { 'Tokens & palettes': 'palettes/', 'Custom palette': 'library/#custom-palette', 'Token registers': 'library/#registers', 'Tune a page': 'tune/', 'Tokens JSON': 'src/tokens.json' },
  Docs: { 'Getting started': 'docs/', 'Design laws': 'laws/', 'Release notes': 'changelog/', 'Privacy': 'privacy', 'Terms of Service': 'terms' },
}
const guides = Object.entries(pages).map(([section, routes]) => Object.entries(routes).map(([name,path]) => {
  const file = '../../dist/' + path.split('#')[0]
  if (![file.endsWith('/') ? file+'index.html' : file,file+'.html'].some(f => existsSync(new URL(f, import.meta.url)))) throw Error(path)
  return [section,name,'/'+path,'Guide']
}))
// Keep the five section entrances first, followed by live examples and secondary pages.
const directory = [...guides.map(group => group[0]), ...catalog, ...guides.flatMap(group => group.slice(1))]
const version = JSON.parse(read('../../package.json')).version
const css = read('../../src/manaburn.css').replace(/@font-face \{[^}]*Instrument Serif[^}]*\}/g,'')
  .replace(/url\('\.(.*?)'\)/g, (_, path) => 'url(' + data('../../src'+path, 'font/woff2') + ')')
  + read('../../src/primitives.css') + read('studio.css')
// These modules form a flat graph and have no side effects or name conflicts.
const lib = ['icons','springs','motion','range'].map(name => read('../../src/'+name+'.mjs')
  .replace(/^import .*$/gm,'').replace(/^export /gm,'')).join('\n')
const js = "(()=>{\n'use strict'\nconst directory = "+JSON.stringify(directory)+'\n'+lib+read('studio.js')+'\n})()'
const hash = str => "'sha256-"+createHash('sha256').update(str).digest('base64')+"'"
const result = read('page.html').replaceAll('MARK_URL',data('../../src/manaburn.svg','image/svg+xml'))
  .replaceAll('VERSION',version).replace('CSS_HASH',hash(css)).replace('JS_HASH',hash(js))
  .replace('/* CSS */',()=>css).replace('/* JS */',()=>js)
  .replace('NOTICES',()=>[read('../../LICENSE'), read('../../src/fonts/OFL-IBMPlex.txt')].join('\n'))
writeFileSync(new URL('index.html',import.meta.url),result)
console.log(catalog.length,'examples,',Buffer.byteLength(result),'bytes')
