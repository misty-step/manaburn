// The per-app design kit, as checks. design/ is the only folder that may decide how
// the app looks; everything outside it arranges what design/ and Manaburn provide.
// Text only: app code never runs here. `manaburn storyboard --check` runs the kit.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { REGISTERS } from './design.mjs'
import { blank, check, cssLiteral, supports, testFile } from './lint.mjs'
import { KIT_CLASSES, canonicalName, walkApp } from './lint-kit.mjs'
import { checkSlop, pulseNames } from './lint-slop.mjs'

const tokens = JSON.parse(readFileSync(new URL('./tokens.json', import.meta.url), 'utf8'))
const INIT = 'Run npx manaburn init-design.'
const slash = path => path.replaceAll('\\', '/')

// ---- The contract -----------------------------------------------------------
export const KIT_FILES = ['kit.mjs', 'kit.js', 'kit.tsx', 'kit.jsx', 'kit.ts']
/** Names kit.mjs may export without a storyboard entry: the specimens, and the one mount call. */
const PLUMBING = new Set(['storyboard', 'mountDesign'])
const SKINS = ['data-register', 'data-manaburn-register', 'data-mb-palette']

/** The nearest folder up from here that has a design kit, else a package, else where we began. */
export function appRoot(start = '.') {
  const from = resolve(start), base = existsSync(from) && statSync(from).isFile() ? dirname(from) : from
  for (const marker of ['design/brand.json', 'package.json']) for (let dir = base; ; dir = dirname(dir)) {
    if (existsSync(join(dir, marker))) return dir
    if (dir === dirname(dir)) break
  }
  return base
}

/** The attributes brand.json asks the app to put on <html>. */
export function skin({ register, palette }) {
  const canonical = register === 'hardware-instrument' ? 'teenage-engineering' : register
  return {
    ...register && { [REGISTERS[canonical].attribute ?? 'data-register']: register },
    ...palette && { 'data-mb-palette': palette },
  }
}

const reason = value => typeof value === 'string' && value.trim().split(/\s+/).length >= 5

/** What is wrong with a parsed brand.json, in words. */
export function brandFaults(brand) {
  if (!brand || typeof brand !== 'object' || Array.isArray(brand)) return ['brand.json must be an object.']
  const faults = [], known = ['name', 'summary', 'mark', 'register', 'palette', 'sound', 'why']
  const registers = [...Object.keys(REGISTERS), 'hardware-instrument'], palettes = Object.keys(tokens.palettes)
  for (const key of Object.keys(brand)) if (!known.includes(key)) faults.push(`"${key}" means nothing here. Use ${known.join(', ')}.`)
  for (const key of ['name', 'summary']) if (typeof brand[key] !== 'string' || !brand[key].trim()) faults.push(`"${key}" is missing.`)
  if (brand.mark != null && !/^[\w-]+\.(?:svg|png|webp)$/.test(brand.mark)) faults.push('"mark" names an image inside design/.')
  if (brand.register != null && !registers.includes(brand.register)) faults.push(`"register" is null or one of ${registers.join(', ')}.`)
  if (brand.palette != null && !palettes.includes(brand.palette)) faults.push(`"palette" is null or one of ${palettes.join(', ')}.`)
  if (brand.sound != null && !['app', 'game'].includes(brand.sound?.kind)) faults.push('"sound" is { "kind": "app" } (silent until asked) or { "kind": "game" }.')
  if (!brand.why || typeof brand.why !== 'object' || Array.isArray(brand.why)) faults.push('"why" maps each component and each --mb-* role you change to the reason it exists.')
  return faults
}

// Comments go, strings stay. Strings end at the line, so an apostrophe in JSX words can't swallow the file.
const jsPiece = /\/\*[\s\S]*?\*\/|(?<!:)\/\/[^\n]*|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\[\s\S]|[^`\\])*`/g
const isComment = text => text.startsWith('/*') || text.startsWith('//')
const uncomment = source => source.replace(jsPiece, text => isComment(text) ? blank(text) : text)
const mask = source => source.replace(jsPiece, blank)

/** Names a kit module exports, and where. Forms that hide a name are reported as '*' or 'default'. */
function exportsOf(source) {
  const code = mask(source), found = []
  for (const m of code.matchAll(/\bexport\s+(?:async\s+)?(?:function\s*\*?|class|const|let|var)\s+([\w$]+)/g)) found.push([m[1], m.index])
  for (const m of code.matchAll(/\bexport\s+(default\b|\*)/g)) found.push([m[1], m.index])
  for (const m of code.matchAll(/\bexport\s*\{([^}]*)\}/g)) for (const part of m[1].split(',')) {
    const name = part.trim().split(/\s+as\s+/).at(-1)
    if (name && !/^type\s/.test(part.trim())) found.push([name, m.index])
  }
  return found
}

/** Keys of the object literal that opens at `start`: name → offset just past it. */
function keysAt(source, code, start) {
  const keys = new Map()
  for (let i = start, depth = 0; i < code.length; i++) {
    if (/[{[(]/.test(code[i])) depth++
    else if (/[}\])]/.test(code[i]) && !--depth) break
    if (depth !== 1 || i !== start && code[i] !== ',') continue
    const key = /^\s*(?:'([^'\n]+)'|"([^"\n]+)"|([\w$]+))(?=\s*[:,(}])/.exec(source.slice(i + 1))
    if (key) keys.set(key[1] ?? key[2] ?? key[3], i + 1 + key[0].length)
  }
  return keys
}

/** Each component in the storyboard export, with how many states it shows. */
function storyboardOf(text) {
  const source = uncomment(text), code = mask(source), at = /\bexport\s+const\s+storyboard\b[\s\S]*?=\s*\{/.exec(code)
  if (!at) return
  const open = at.index + at[0].length - 1
  return new Map([...keysAt(source, code, open)].map(([name, after]) => {
    const value = after + (/^\s*:\s*/.exec(code.slice(after))?.[0].length ?? 0)
    return [name, code[value] === '{' ? keysAt(source, code, value).size : 0]
  }))
}

/** Selector text of a stylesheet, declarations and strings blanked. */
const bare = css => css.replace(cssLiteral, blank)
const classesOf = css => [...bare(css).matchAll(/[^{};]*(?=\{)/g)].flatMap(part =>
  [...part[0].matchAll(/\.(-?[a-z_][\w-]*)/gi)].map(m => [m[1], part.index + m.index]))

/** Hold design/ to its own contract. Returns the classes it makes available to the app. */
function checkContract(root, files, report) {
  const at = name => files.get('design/' + name)
  const classes = new Set()
  const brandText = at('brand.json')
  const kitName = KIT_FILES.find(name => at(name) !== undefined)
  for (const [name, held] of [['brand.json', brandText], ['tokens.css', at('tokens.css')], ['kit.mjs', kitName]]) {
    if (held === undefined) report('design/' + name, 0, 'design/missing', `An app on Manaburn describes itself in design/. ${name} isn't there. ${INIT}`)
  }
  let brand = null
  if (brandText !== undefined) try { brand = JSON.parse(brandText) } catch (error) { report('design/brand.json', 0, 'design/brand', error.message) }
  const faults = brand ? brandFaults(brand) : []
  for (const fault of faults) report('design/brand.json', 0, 'design/brand', fault)
  if (brand?.mark && !existsSync(join(root, 'design', brand.mark))) report('design/brand.json', 0, 'design/brand', `design/${brand.mark} isn't there.`)
  const why = brand?.why && typeof brand.why === 'object' ? brand.why : {}
  const explained = new Set()
  function explain(name, file, index, what) {
    explained.add(name)
    if (brand && !reason(why[name])) report(file, index, 'design/undocumented', `${what} needs a reason of at least five words under "why" in design/brand.json: what it does that Manaburn doesn't.`)
  }

  const scripts = [...files].filter(([path]) => path.startsWith('design/') && /\.[cm]?[jt]sx?$/.test(path))
  const words = new Set(scripts.flatMap(([, source]) => uncomment(source).match(/[\w-]+/g) ?? []))
  for (const [path, css] of files) {
    if (!path.startsWith('design/') || !path.endsWith('.css')) continue
    for (const [name, index] of classesOf(css)) {
      if (name === 'mb' || name.startsWith('mb-')) continue
      classes.add(name)
      if (!words.has(name)) report(path, index, 'design/undocumented', `.${name} is styled but no component in design/ uses it, so no storyboard shows it.`)
    }
    for (const m of bare(css).matchAll(/(?<=[{;]\s*)--mb-[\w-]+(?=\s*:)/g)) explain(m[0], path, m.index, m[0])
  }

  if (kitName) {
    const path = 'design/' + kitName, source = at(kitName), board = storyboardOf(source)
    if (!board) report(path, 0, 'design/undocumented', 'Export const storyboard = { Component: { State: () => element } } so every component can be seen.')
    const exported = new Set()
    for (const [name, index] of exportsOf(source)) {
      if (name === '*' || name === 'default') { report(path, index, 'design/undocumented', `export ${name} hides what the kit offers. Export each component by name.`); continue }
      exported.add(name)
      if (PLUMBING.has(name)) continue
      explain(name, path, index, name)
      if (board && !board.get(name)) report(path, index, 'design/undocumented', `${name} has no state in storyboard. Add one for each state a person can meet.`)
    }
    for (const name of board?.keys() ?? []) if (!exported.has(name)) report(path, 0, 'design/undocumented', `storyboard shows ${name}, which the kit doesn't export.`)
  }
  for (const name of Object.keys(why)) if (kitName && !explained.has(name)) report('design/brand.json', brandText.indexOf(JSON.stringify(name)), 'design/stale', `"${name}" is explained but design/ no longer has it.`)
  return { brand: faults.length ? null : brand, classes }
}

// ---- The fence --------------------------------------------------------------
const NAMED = 'aliceblue|antiquewhite|aqua|aquamarine|azure|beige|bisque|black|blanchedalmond|blue|blueviolet|brown|burlywood|cadetblue|chartreuse|chocolate|coral|cornflowerblue|cornsilk|crimson|cyan|dark(?:blue|cyan|goldenrod|gr[ae]y|green|khaki|magenta|olivegreen|orange|orchid|red|salmon|seagreen|slateblue|slategr[ae]y|turquoise|violet)|deeppink|deepskyblue|dimgr[ae]y|dodgerblue|firebrick|floralwhite|forestgreen|fuchsia|gainsboro|ghostwhite|gold|goldenrod|gr[ae]y|green|greenyellow|honeydew|hotpink|indianred|indigo|ivory|khaki|lavender|lavenderblush|lawngreen|lemonchiffon|light(?:blue|coral|cyan|goldenrodyellow|gr[ae]y|green|pink|salmon|seagreen|skyblue|slategr[ae]y|steelblue|yellow)|lime|limegreen|linen|magenta|maroon|medium(?:aquamarine|blue|orchid|purple|seagreen|slateblue|springgreen|turquoise|violetred)|midnightblue|mintcream|mistyrose|moccasin|navajowhite|navy|oldlace|olive|olivedrab|orange|orangered|orchid|pale(?:goldenrod|green|turquoise|violetred)|papayawhip|peachpuff|peru|pink|plum|powderblue|purple|rebeccapurple|red|rosybrown|royalblue|saddlebrown|salmon|sandybrown|seagreen|seashell|sienna|silver|skyblue|slateblue|slategr[ae]y|snow|springgreen|steelblue|tan|teal|thistle|tomato|turquoise|violet|wheat|white|whitesmoke|yellow|yellowgreen'
const HEX = '#(?:[\\da-f]{8}|[\\da-f]{6}|[\\da-f]{3,4})(?![\\w-])'
const MADE = '(?<![\\w-])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\\('
const named = new RegExp(`(?<![\\w-])(?:${NAMED})(?![\\w(-])`, 'i')
const literal = new RegExp(`${HEX}|${MADE}`, 'i')
const paints = /colou?r|background|border|outline|shadow|fill|stroke|image|decoration|^caret|^--/
const LENGTH = /(?<![\w.#-])(?:\d*\.)?\d+(?:px|r?em|pt|pc|in|cm|mm|ch|ex|r?lh)\b/gi
const rawLength = value => [...value.matchAll(LENGTH)].some(([size]) => parseFloat(size) !== 0)
const ownVar = /var\(\s*--(?!mb-)/
// Numbers a chart is drawn from. They are data, and say nothing about the look.
const READINGS = /^--mb-(?:bar|from|to|now)$/
const RESET = /^(?:inherit|initial|unset|revert|revert-layer)$/

/** Judge one declaration outside design/. Returns [rule, message] or nothing. */
export function judge(property, raw) {
  const name = property.toLowerCase(), value = raw.trim().replace(/\s*!important$/i, '').toLowerCase()
  if (READINGS.test(name)) return
  if (name.startsWith('--mb-')) return ['design/token-override', `${name} decides how the whole app looks. Set it in design/tokens.css.`]
  const color = literal.exec(value)?.[0] ?? (paints.test(name) ? named.exec(value)?.[0] : undefined)
  if (color) return ['design/raw-color', `${color}${color.endsWith('(') ? '…)' : ''} is a raw color. Use a Manaburn role, such as var(--mb-muted), or add the look to design/.`]
  if (RESET.test(value) || name.startsWith('--')) return
  if (name === 'font-family' && !/^var\(--mb-(?:sans|mono|display)\)$/.test(value) ||
      name === 'font' && (!/var\(--mb-(?:sans|mono|display)\)/.test(value) || rawLength(value)) ||
      /^(?:font-size|letter-spacing)$/.test(name) && (!/var\(--mb-/.test(value) || rawLength(value))) {
    return ['design/typography', `${name} is set by hand. Use a Manaburn text class such as .mb-title or .mb-meta, or define the style in design/.`]
  }
  if (/^(?:scroll-)?(?:margin|padding)(?:-|$)|^(?:row-|column-|grid-|grid-row-|grid-column-)?gap$/.test(name) && (rawLength(value) || ownVar.test(value))) {
    return ['design/spacing', `${name} is measured by hand. Use a step such as var(--mb-gap-groups) or var(--mb-space-4).`]
  }
  if (/^(?:transition|animation)(?:-|$)/.test(name) && /(?<![\w.-])(?:\d*\.)?\d*[1-9]\d*m?s\b|cubic-bezier|steps\(/.test(value)) {
    return ['design/motion', `${name} is timed by hand. Use var(--mb-lift-time) and var(--mb-ease-out), or move the motion to design/.`]
  }
  const paint = /^(?:background|border|outline)(?:-|$)|^(?:-webkit-)?(?:box-shadow|text-shadow|filter|backdrop-filter|mask|appearance)(?:-|$)|^accent-color$/.test(name) && !/^border-(?:collapse|spacing)$/.test(name)
  const cleared = !name.startsWith('outline') && /^(?:0(?:px)?|none|transparent)$/.test(value) || /^border/.test(name) && value === 'var(--mb-hairline)'
  if (paint && !cleared) return ['design/component-style', `${name} gives this element its own look. Outside design/, styles only arrange. Use a Manaburn class or add a component to design/.`]
}

function styles(source, report) {
  const css = bare(source)
  for (const m of css.matchAll(/(?<=^|[{};])(\s*)([\w-]+)\s*:([^;{}]*)(?=[;}]|$)/g)) {
    // Strings are blank by now; an all-blank font name is still a font name.
    const fault = judge(m[2], m[3])
    if (fault) report(m.index + m[1].length, ...fault)
  }
  for (const m of css.matchAll(/@font-face\b/g)) report(m.index, 'design/typography', 'Load fonts in design/, or use the ones Manaburn ships.')
}

// Kit classes that make a real control, and the hosts whose mounts dress the controls inside them.
const CONTROL = /^mb-(?:pill|key|input|select(?:-trigger)?|segment|rail-(?:item|toggle)|menu-item|option|listbox-option|tray-item|rule-row|table-(?:sort|expand|check|check-all|resizer)|node|swatch|lit|bin|steppable|action-labels|scrub|flipbook-turn|flipbook-source-toggle)$/
const HOST = /^mb-(?:segment|view-tabs|tabs|tabs-bar|switch|range|transport|scrub|rail|drawer|capsule|menu|popover|tray|table|table-wrap|options?|select|filmstrip|flipbook|flipbook-stage|flipbook-turns)$/
const VOID = new Set(['input', 'br', 'img', 'hr', 'meta', 'link', 'source', 'area', 'col', 'wbr', 'embed', 'track'])
const FAKE = /\srole\s*=\s*\{?["'](button|checkbox|switch|slider|radio|combobox|textbox|spinbutton|searchbox)["']/i

/** From `<name`, the attribute text up to the closing bracket. Braces and quotes may hold a >. */
function attributesAt(source, start) {
  let quote = '', depth = 0
  for (let i = start; i < source.length; i++) {
    const c = source[i]
    if (quote) { if (c === quote) quote = '' }
    else if (c === '"' || c === "'" || c === '`' && depth) quote = c
    else if (c === '{') depth++
    else if (c === '}') depth--
    else if (c === '>' && depth <= 0) return source.slice(start, i)
  }
  return source.slice(start)
}
const attribute = (attrs, name) => new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|\\{\\s*["'\`]([^"'\`]*)["'\`]\\s*\\}|([^\\s"'>{]+))`, 'i').exec(attrs)?.slice(1).find(v => v !== undefined)
const classText = attrs => {
  const at = /\sclass(?:Name)?\s*=\s*/i.exec(attrs)
  if (!at) return ''
  const rest = attrs.slice(at.index + at[0].length)
  return /^(?:"[^"]*"|'[^']*'|\{[\s\S]*\}|\S+)/.exec(rest)?.[0] ?? ''
}

function elements(source, report, { classes, want }) {
  const open = []
  for (const m of source.matchAll(/<(\/?)([a-z][\w-]*)(?=[\s/>])/g)) {
    const [all, closing, name] = m
    if (closing) { const i = open.findLastIndex(node => node.name === name); if (i >= 0) open.length = i; continue }
    const attrs = attributesAt(source, m.index + all.length), worn = classText(attrs).match(/[\w-]+/g) ?? []
    const from = m.index + all.length
    for (const attr of SKINS) {
      const value = want && attribute(attrs, attr)
      if (value !== undefined && value !== null && value !== want[attr]) report(from + attrs.indexOf(attr), 'design/skin', `${attr}="${value}" isn't what design/brand.json says (${want[attr] ?? 'none'}). Change it there, and here to match.`)
    }
    if (name !== 'meta') for (const c of attrs.matchAll(new RegExp(`\\s(fill|stroke|color|bgcolor|stop-color|flood-color)\\s*=\\s*["'](${HEX}|${MADE}|(?:${NAMED})["'])`, 'gi'))) {
      report(from + c.index + 1, 'design/raw-color', `${c[1]} is a raw color. Use currentColor or a class, or draw it in design/.`)
    }
    const inline = /\sstyle\s*=\s*("[^"]*"|'[^']*')/i.exec(attrs)
    if (inline) styles(inline[1].slice(1, -1), (i, ...fault) => report(from + inline.index + inline[0].length - inline[1].length + 1 + i, ...fault))

    const control = /^(?:button|input|select|textarea)$/.test(name)
    const approved = worn.some(c => classes.has(c) || CONTROL.test(c) && KIT_CLASSES.has(c)) || open.some(node => node.host)
    if (control && !approved && !/\stype\s*=\s*\{?["']?hidden\b/i.test(attrs)) {
      report(m.index, 'design/raw-control', `<${name}> has no approved look. Give it a Manaburn control class (.mb-pill, .mb-input), put it in its host (.mb-segment, .mb-switch), or use a component from design/.`)
    }
    const fake = !control && (FAKE.exec(attrs)?.[1] ?? (/^(?:div|span|li|p|section|article)$/.test(name) && /\s(?:on-?click|@click|on:click|contenteditable)(?=[\s=/]|$)/i.exec(attrs)?.[0].trim()))
    if (fake) report(m.index, 'design/raw-control', `<${name}> acts as a control through ${fake}. Use a real one from Manaburn or design/.`)
    if (!VOID.has(name) && !attrs.endsWith('/')) open.push({ name, host: worn.some(c => HOST.test(c) && KIT_CLASSES.has(c)) })
  }
}

const kebab = name => name.replace(/^(?:Webkit|webkit)(?=[A-Z])/, '-webkit').replace(/[A-Z]/g, c => '-' + c.toLowerCase())
/** Declarations in a JS style object: { paddingTop: 12, color: 'red' }. */
function styleObject(text, offset, report) {
  for (const m of text.matchAll(/(?<=^|[{,\s])(?:['"]([\w-]+)['"]|([a-zA-Z]+))\s*:\s*(?:(['"`])((?:\\.|(?!\3)[^\\])*)\3|(-?[\d.]+)(?![\w.]))/g)) {
    const name = m[1] ?? kebab(m[2]), number = m[5]
    const fault = judge(name, number === undefined ? m[4] : number === '0' ? '0' : number + 'px')
    if (fault) report(offset + m.index, ...fault)
  }
}
/** The text between a bracket at `start` and its partner. */
function enclosed(source, start) {
  const code = mask(source.slice(start))
  for (let i = 0, depth = 0; i < code.length; i++) {
    if (/[{(]/.test(code[i])) depth++
    else if (/[})]/.test(code[i]) && !--depth) return source.slice(start + 1, start + i)
  }
  return ''
}

const PALETTE = 'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose'
const UTILITY = new RegExp(`(?<![\\w-])(?:(?:bg|text|border|ring|outline|fill|stroke|from|to|via|decoration|accent|divide|shadow|caret|placeholder)-(?:(?:${PALETTE})-\\d{2,3}|white|black)|(?:rounded|shadow|text)-(?:xs|sm|md|base|lg|[2-9]?xl|full)|font-(?:sans|serif|mono)|(?:bg|text|border|rounded|shadow|font|ring|fill|stroke|gap|[mp][xytblrse]?|leading|tracking)-\\[[^\\]\\s]+\\])(?![\\w-])`, 'g')
const utilities = (text, offset, report) => {
  for (const m of text.matchAll(UTILITY)) report(offset + m.index, 'design/component-style', `${m[0]} styles by hand. Use a Manaburn class or a component from design/.`)
}

function script(source, report, context) {
  const code = uncomment(source)
  const seen = new Set(), once = (index, ...fault) => { if (!seen.has(index)) { seen.add(index); report(index, ...fault) } }
  elements(code, once, context)
  for (const m of code.matchAll(/(?<![\w$])(?:createElement(?:NS)?|h|jsxs?)\(\s*['"](button|input|select|textarea)['"]/g)) {
    once(m.index, 'design/raw-control', `This builds a <${m[1]}> by hand. Build it in design/, or write the markup with a Manaburn class.`)
  }
  for (const m of code.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi)) styles(m[1], (i, ...fault) => once(m.index + m[0].indexOf('>') + 1 + i, ...fault))
  for (const m of code.matchAll(/(?:\b(?:styled|css|createGlobalStyle|keyframes)\b[^`;\n]{0,120}|\b(?:replace|replaceSync|insertRule)\(\s*)([`'"])((?:\\[\s\S]|(?!\1)[^\\])*)\1/g)) {
    styles(m[2], (i, ...fault) => once(m.index + m[0].length - 1 - m[2].length + i, ...fault))
  }
  for (const m of code.matchAll(/\bstyle\s*=\s*\{\s*\{|\bObject\.assign\(\s*[\w$.?]+\.style\s*,\s*\{/g)) {
    const start = m.index + m[0].length - 1
    styleObject(enclosed(source, start), start + 1, once)
  }
  for (const m of code.matchAll(/\.style\.([a-zA-Z]+)\s*=(?!=)\s*(['"`])((?:\\.|(?!\2)[^\\])*)\2|\.style\.setProperty\(\s*['"]([\w-]+)['"]\s*,\s*(['"`])((?:\\.|(?!\5)[^\\])*)\5/g)) {
    const text = m[3] ?? m[6], start = m.index + m[0].lastIndexOf(text)
    if (m[1] === 'cssText') styles(text, (i, ...fault) => once(start + i, ...fault))
    else { const fault = judge(m[4] ?? kebab(m[1]), text); if (fault) once(m.index, ...fault) }
  }
  for (const m of code.matchAll(new RegExp(`\\b(?:fillStyle|strokeStyle|shadowColor)\\s*=\\s*['"\`](?:${NAMED})['"\`]`, 'gi'))) once(m.index, 'design/raw-color', 'Read canvas colors from Manaburn with readViz(), not a name.')
  for (const m of code.matchAll(/(?:\bColor\(|\bsetHex\(|\b\w*[cC]olor\s*[:=])\s*(0x[\da-f]{6})\b/gi)) once(m.index + m[0].lastIndexOf(m[1]), 'design/raw-color', `${m[1]} is a raw color. Read it from Manaburn with readVizTokens().`)
  // Any other string that spells a color: a constant, a chart option, a canvas fill.
  for (const m of code.matchAll(jsPiece)) {
    const text = m[0].slice(1, -1)
    utilities(text, m.index + 1, once)
    for (const c of text.matchAll(new RegExp(`${HEX}|${MADE}\\s*(?:from\\b|[\\d.])`, 'gi'))) {
      const before = text.slice(0, c.index), whole = text.trim() === c[0]
      if (c[0][0] === '#') {
        const styled = /(?:color|background|border|fill|stroke|shadow|gradient)[\w-]*\s*[:=(][^;{}]*$/i.test(before)
        // '#add' after querySelector( or href= is an address. #123 in a sentence is a number.
        const address = /(?:querySelector(?:All)?|closest|matches|\$|find|hash|href|to|id)\s*\)?\s*[(=:]+\s*\{?\s*$/.test(code.slice(Math.max(0, m.index - 40), m.index))
        if (!styled && (!whole || address) && !(c[0].length >= 7 && /[a-f]/i.test(c[0]) && !/[\w/&]$/.test(before))) continue
      }
      once(m.index + 1 + c.index, 'design/raw-color', `${c[0].replace(/\($/, '(…)')} is a raw color. Use a Manaburn role, or add the look to design/.`)
    }
  }
}

function page(source, report, context) {
  const text = source.replace(/<!--[\s\S]*?-->/g, blank)
  for (const m of text.matchAll(/<(style|script)\b((?:[^<>"']|"[^"]*"|'[^']*')*)>([\s\S]*?)<\/\1\s*>/gi)) {
    if (/\stype\s*=\s*["']?(?:application\/(?:ld\+)?json|importmap)/i.test(m[2])) continue
    const start = m.index + m[0].indexOf('>', m[1].length + 1 + m[2].length) + 1
    ;(m[1].toLowerCase() === 'style' ? styles : script)(m[3], (i, ...fault) => report(start + i, ...fault), context)
  }
  const markup = text.replace(/(<(style|script|pre|code)\b[^>]*>)([\s\S]*?)(?=<\/\2\s*>)/gi, (_, tag, name, body) => tag + blank(body))
  elements(markup, report, context)
  for (const m of markup.matchAll(/\sclass\s*=\s*("[^"]*"|'[^']*')/gi)) utilities(m[1], m.index + m[0].length - m[1].length, report)
}

function fenceFor(path) {
  if (/\.(?:css|scss|sass|less|pcss)$/i.test(path)) return styles
  if (/\.(?:html?|vue|svelte|astro|tmpl|gohtml|ejs|hbs|liquid|njk)$/i.test(path)) return page
  if (/\.[cm]?[jt]sx?$/i.test(path) && !/\.d\.[cm]?ts$/i.test(path)) return script
}

/** Feature code enters design/ through its front door, so nothing undocumented leaks out. */
function entrances(path, source, root, report) {
  const code = /\.(?:css|scss|sass|less|pcss)$/i.test(path) ? source.replace(/\/\*[\s\S]*?\*\//g, blank) : uncomment(source)
  for (const m of code.matchAll(/(?:\bfrom|\bimport|\brequire)\s*\(?\s*(['"])([^'"\n]+)\1/g)) {
    const inside = m[2].startsWith('.') ? /^design\/(.+)$/.exec(slash(relative(root, resolve(root, dirname(path), m[2])))) : /^(?:[@~]?\/|#)(?:src\/)?design\/(.+)$/.exec(m[2])
    if (inside && /^(?:kit(?:\.[cm]?[jt]sx?)?|brand\.json|.+\.css|.+\.(?:svg|png|webp))$/.test(inside[1]) === false) {
      report(m.index, 'design/side-door', `${m[2]} skips the kit. Export it from design/${KIT_FILES[0]} with a storyboard entry and import it from there.`)
    }
  }
}

/** Raw colors design/ writes as functions or names. Hex is counted by the kit contract. */
function designColors(source, report) {
  for (const m of bare(source).matchAll(/(?<=^|[{};])(\s*)([\w-]+)\s*:([^;{}]*)(?=[;}]|$)/g)) {
    const color = new RegExp(MADE, 'i').exec(m[3])?.[0] ?? (paints.test(m[2]) && !/^(?:mask|-webkit-mask)/.test(m[2]) ? named.exec(m[3])?.[0] : undefined)
    if (color) report(m.index + m[1].length, 'design/raw-color', `${color.replace('(', '(…)')} dodges the two-color budget. Mix a role with color-mix(), or mark a hex on --mb-brand or --mb-accent.`)
  }
}

/**
 * Hold one app to its design kit, text only. Returns { root, files, findings }, each
 * finding placed by file, line and column. A package inside this one that has its own
 * design/ answers to that one.
 */
export function auditDesign(start) {
  const root = resolve(start), files = new Map(), vendoredFiles = new Map(), findings = [], nested = []
  const place = (path, index, rule, message) => {
    const before = (files.get(path) ?? vendoredFiles.get(path)?.source ?? '').slice(0, Math.max(0, index)).split('\n')
    findings.push({ phase: 'design', file: path, line: before.length, column: before.at(-1).length + 1, rule, message })
  }
  walkApp(root, {
    enter(dir) {
      if (resolve(dir) === root || !existsSync(join(dir, 'package.json')) || !existsSync(join(dir, 'design/brand.json'))) return
      nested.push(dir)
      return false
    },
    visit(file, { vendored }) {
      const path = slash(relative(root, file))
      if (!vendored && !supports(file) && !fenceFor(path) && path !== 'design/brand.json') return
      const source = readFileSync(file, 'utf8')
      if (vendored) vendoredFiles.set(path, { source, vendored })
      else files.set(path, source)
    },
    report: (file, rule, message) => place(slash(relative(root, file)), 0, rule, message),
  })
  const lineAt = (path, index) => files.get(path).slice(0, index).split('\n').length
  const said = (path, index, rule) => findings.some(f => f.file === path && f.rule === rule && f.line === lineAt(path, index))
  const { brand, classes } = checkContract(root, files, place)
  const context = { classes, want: brand && skin(brand) }, budget = { used: 0 }
  for (const [path, { source, vendored }] of vendoredFiles) for (const fault of check(path, source, { vendored })) findings.push({ phase: 'design', ...fault })
  const pulses = new Set([...files.values()].flatMap(source => [...pulseNames(source)]))
  for (const [path, source] of files) {
    const within = path.startsWith('design/'), report = (index, ...fault) => place(path, index, ...fault)
    // Outside design/ no raw color is allowed, so the two marked ones have nothing to say there.
    if (supports(path)) for (const fault of check(path, source, { budget: within ? budget : { used: 0 } })) {
      if (within || !fault.rule.startsWith('raw-color')) findings.push({ phase: 'design', ...fault })
    }
    // A copy of a package file under another name is the package's.
    const copied = canonicalName(source)
    // These hold inside design/ too: a pulsing dot isn't a look anyone should own.
    if (!copied) checkSlop(path, source, (index, rule, message) => { if (!said(path, index, rule)) report(index, rule, message) }, { pulses })
    if (within) { if (path.endsWith('.css')) designColors(source, report); continue }
    if (testFile.test(path) || copied) continue
    fenceFor(path)?.(source, report, context)
    if (!/\.svg$/i.test(path)) entrances(path, source, root, report)
  }
  for (const dir of nested) {
    const inner = auditDesign(dir), prefix = slash(relative(root, dir)) + '/'
    findings.push(...inner.findings.map(f => ({ ...f, file: prefix + f.file })))
    for (const path of inner.files) files.set(prefix + path, '')
  }
  return { root, files: [...files.keys()], findings }
}

/** What design/ holds, for the storyboard. Throws when there is nothing to draw. */
export function readDesign(root) {
  const dir = join(root, 'design'), held = existsSync(dir) ? readdirSync(dir) : []
  const kit = KIT_FILES.find(name => held.includes(name))
  for (const [name, here] of [['brand.json', held.includes('brand.json')], ['tokens.css', held.includes('tokens.css')], ['kit.mjs', kit]]) {
    if (!here) throw new Error(`${join(dir, name)} isn't there. ${INIT}`)
  }
  const brand = JSON.parse(readFileSync(join(dir, 'brand.json'), 'utf8')), faults = brandFaults(brand)
  if (faults.length) throw new Error(`design/brand.json: ${faults.join(' ')}`)
  return { dir, kit, brand, sheets: held.filter(name => name.endsWith('.css')) }
}
