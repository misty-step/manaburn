// The per-app design kit and the wall around it. Node only, and it reads text:
// neither the app nor its design/ folder is ever loaded.
//
//   design/design.json      name, purpose, register, sound and spring
//   design/tokens.css       the brand: every raw value in the app, one reason each
//   design/components.css   how the app's own components look, in tokens
//   design/components.mjs   what the app imports
//   design/storyboard.mjs   why each component exists and every state it has
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { REGISTERS } from './design.mjs'

const kit = readFileSync(fileURLToPath(new URL('./kit.css', import.meta.url)), 'utf8')
const { palettes } = JSON.parse(readFileSync(new URL('./tokens.json', import.meta.url)))
const slots = new Set([...kit.match(/--mb-[\w-]+/g), '--mb-brand'])

export const DESIGN_FILES = Object.freeze(['design.json', 'tokens.css', 'components.css', 'components.mjs', 'storyboard.mjs'])
const CONTROLS = 'button|input|select|textarea'
const blank = text => text.replace(/[^\n]/g, ' ')
const kebab = name => name.replace(/([a-z\d])([A-Z])|([A-Z])(?=[A-Z][a-z])/g, '$1$3-$2').toLowerCase()
const lineOf = (source, index) => source.slice(0, index).split('\n').length
const words = text => text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu)?.length ?? 0
const isReason = text => words(text ?? '') >= 3

// ---- Values ------------------------------------------------------------------
const NAMED = 'aliceblue|antiquewhite|aqua|aquamarine|azure|beige|bisque|black|blanchedalmond|blue|blueviolet|brown|burlywood|cadetblue|chartreuse|chocolate|coral|cornflowerblue|cornsilk|crimson|cyan|darkblue|darkcyan|darkgoldenrod|darkgr[ae]y|darkgreen|darkkhaki|darkmagenta|darkolivegreen|darkorange|darkorchid|darkred|darksalmon|darkseagreen|darkslateblue|darkslategr[ae]y|darkturquoise|darkviolet|deeppink|deepskyblue|dimgr[ae]y|dodgerblue|firebrick|floralwhite|forestgreen|fuchsia|gainsboro|ghostwhite|gold|goldenrod|gr[ae]y|green|greenyellow|honeydew|hotpink|indianred|indigo|ivory|khaki|lavender|lavenderblush|lawngreen|lemonchiffon|lightblue|lightcoral|lightcyan|lightgoldenrodyellow|lightgr[ae]y|lightgreen|lightpink|lightsalmon|lightseagreen|lightskyblue|lightslategr[ae]y|lightsteelblue|lightyellow|lime|limegreen|linen|magenta|maroon|mediumaquamarine|mediumblue|mediumorchid|mediumpurple|mediumseagreen|mediumslateblue|mediumspringgreen|mediumturquoise|mediumvioletred|midnightblue|mintcream|mistyrose|moccasin|navajowhite|navy|oldlace|olive|olivedrab|orange|orangered|orchid|palegoldenrod|palegreen|paleturquoise|palevioletred|papayawhip|peachpuff|peru|pink|plum|powderblue|purple|rebeccapurple|red|rosybrown|royalblue|saddlebrown|salmon|sandybrown|seagreen|seashell|sienna|silver|skyblue|slateblue|slategr[ae]y|snow|springgreen|steelblue|tan|teal|thistle|tomato|turquoise|violet|wheat|white|whitesmoke|yellow|yellowgreen'
const HEX = '#(?:[\\da-f]{8}|[\\da-f]{6}|[\\da-f]{3,4})(?![\\w-])'
const COLOR_CALL = '(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\\('
const rawColor = new RegExp(`${HEX}|(?<![\\w-])${COLOR_CALL}[^)]*\\)?|(?<![\\w.-])(?:${NAMED})(?![\\w(-])`, 'i')
const length = /(?<![\w#.-])-?(?:\d*\.)?\d+(?:px|r?em|pt|pc|cm|mm|in|q|ex|ch|lh|rlh)\b/gi
const time = /(?<![\w.-])(?:\d*\.)?\d+m?s\b|cubic-bezier\(|steps\(/gi
const some = (value, pattern) => [...value.matchAll(pattern)].some(([hit]) => !/^-?[0.]+\D*$/.test(hit))
// Resetting a property isn't painting with it.
const reset = /^(?:none|0(?:px)?|normal|auto|inherit|initial|unset|revert(?:-layer)?|transparent|currentcolor)$/i

const paints = /^(?:background(?:-color|-image|-blend-mode)?|border(?!-(?:collapse|spacing)).*|outline.*|box-shadow|text-shadow|(?:-webkit-)?(?:filter|backdrop-filter|appearance|mask(?:-image)?|text-stroke.*))$/
const divider = /^border-(?:top|right|bottom|left|(?:block|inline)(?:-start|-end)?)$/
const type = /^(?:font(?!-(?:variant|feature|kerning|synthesis|optical|display|palette)).*|letter-spacing|text-transform)$/
const inks = /^(?:color|fill|stroke|stop-color|flood-color|lighting-color|(?:accent|caret|text-decoration|text-emphasis|column-rule|scrollbar)-color|text-decoration|column-rule)$/
const spaces = /^(?:margin|padding|gap|row-gap|column-gap|grid-gap|scroll-margin|scroll-padding)(?:-.*)?$/
const moves = /^(?:transition|animation)(?:-duration|-delay|-timing-function)?$/
const control = new RegExp(`(?<![\\w.#-])(?:${CONTROLS})(?![\\w-])|\\[(?:class|type|role)\\b|(?:^|[\\s>+~])\\*$`, 'i')

// ---- Reading CSS and markup ---------------------------------------------------
/** Every declaration, with the selector it lands on. Nesting and @media included. */
function declarations(source) {
  const css = source.replace(/\/\*[\s\S]*?\*\/|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\burl\(\s*[^"')]*\)/g,
    text => text.startsWith('/*') ? blank(text) : text.replace(/[{};:]/g, '_'))
  const found = [], open = []
  for (const part of css.matchAll(/[^{};]*[;{}]|[^{};]+$/g)) {
    const end = part[0].at(-1)
    if (end === '{') { open.push(part[0].slice(0, -1).trim()); continue }
    const declaration = /^\s*(-{0,2}[a-z][\w-]*|--[\w-]+)\s*:\s*/i.exec(part[0])
    if (declaration) {
      const name = declaration[1].startsWith('--') ? declaration[1] : declaration[1].toLowerCase()
      found.push({
        name, value: part[0].slice(declaration[0].length).replace(/[;}]$/, '').replace(/!important\s*$/i, '').trim(),
        index: part.index + part[0].indexOf(declaration[1]), selector: open.filter(s => !s.startsWith('@')).join(' '),
        at: open.findLast(s => s.startsWith('@')) ?? '',
      })
    }
    if (end === '}') open.pop()
  }
  return found
}
const selectors = css => [...css.replace(/\/\*[\s\S]*?\*\//g, blank).matchAll(/([^{};]+)\{/g)].filter(m => !m[1].trim().startsWith('@'))
const classes = text => [...text.matchAll(/\.(-?[a-z_][\w-]*)/gi)].map(m => m[1])
const lastPart = selector => selector.trim().split(/[\s>+~]+(?![^([]*[)\]])/).pop()

/** Classes around which a bare control is already styled, as in `.mb-switch input`. */
function wrappers(css) {
  const found = new Set()
  for (const [, list] of selectors(css)) for (const selector of list.split(/,(?![^(]*\))/)) {
    const at = selector.search(new RegExp(`[\\s>+~(](?:${CONTROLS})(?![\\w-])`))
    if (at > 0) for (const name of classes(selector.slice(0, at))) found.add(name)
  }
  found.delete('mb'); found.delete('mb-feedback')
  return found
}
const kitWrappers = wrappers(kit)
const kitControls = new Set(['mb-input', 'mb-icon'])
for (const [, list, body] of kit.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{};]+)\{([^{}]*)\}/g)) {
  if (/cursor:\s*pointer|appearance:\s*none/.test(body)) for (const selector of list.split(',')) for (const name of classes(lastPart(selector))) kitControls.add(name)
}

/** Opening and closing tags, in HTML or JSX. Braces and quotes may hold a `>`. */
function* tags(code) {
  for (const { 0: start, 1: close, 2: name, index } of code.matchAll(/<(\/?)([a-z][\w:.-]*)(?=[\s/>])/gi)) {
    let i = index + start.length, quote = '', depth = 0
    for (; i < code.length; i++) {
      const c = code[i]
      if (quote) { if (c === quote && code[i - 1] !== '\\') quote = '' }
      else if (c === '"' || c === "'" || c === '`') quote = c
      else if (c === '{') depth++
      else if (c === '}') depth--
      else if (c === '>' && depth <= 0) break
    }
    yield { name, close: Boolean(close), index, at: index + start.length, attrs: code.slice(index + start.length, i) }
  }
}
/** The value of one attribute: text in quotes, or the whole expression in braces. */
function attribute(attrs, name) {
  const start = new RegExp(`(?:^|\\s)[:@]?(?:${name})\\s*=\\s*`, 'i').exec(attrs)
  if (!start) return
  const rest = attrs.slice(start.index + start[0].length)
  if (rest[0] !== '{') return /^(?:"([^"]*)"|'([^']*)'|([^\s>]+))/.exec(rest)?.slice(1).find(text => text !== undefined)
  let depth = 0, i = 0
  do depth += { '{': 1, '}': -1 }[rest[i]] ?? 0; while (++i < rest.length && depth)
  return rest.slice(0, i)
}
const named = text => text?.[0] === '{' ? (text.match(/(["'`])(?:\\.|(?!\1)[\s\S])*\1/g) ?? []).join(' ') : text ?? ''
const tokensIn = text => named(text).match(/[\w-]+/g) ?? []

// ---- The contract -------------------------------------------------------------
/** The nearest folder at or above `path` that holds design/design.json, within one checkout. */
export function designHome(path) {
  for (let dir = resolve(path); ; dir = dirname(dir)) {
    if (existsSync(join(dir, 'design/design.json'))) return dir
    if (existsSync(join(dir, '.git')) || dir === dirname(dir)) return
  }
}

function filesIn(dir, base = dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => entry.isDirectory()
    ? filesIn(join(dir, entry.name), base) : relative(base, join(dir, entry.name)).replaceAll('\\', '/'))
}

const script = /\.(?:[cm]?[jt]s|[jt]sx)$/i
const partOf = name => name === 'components.css' || name === 'components.mjs' || name.startsWith('components/')
const jsComments = source => source.replace(/\/\*[\s\S]*?\*\/|(?<![:"'`\\])\/\/[^\n]*/g, blank)
const inert = source => jsComments(source).replace(/(["'`])(?:\\[\s\S]|(?!\1)[^\\])*\1/g, text => text[0] + blank(text.slice(1, -1)) + text[0])

/** Names a module exports, with where. */
function exported(source) {
  const code = inert(source), found = []
  for (const m of code.matchAll(/\bexport\s+(?:default\s+)?(?:async\s+)?(?:function\s*\*?|class|const|let|var)\s+([\w$]+)/g)) found.push({ name: m[1], index: m.index })
  for (const m of code.matchAll(/\bexport\s*\{([^}]*)\}/g)) for (const item of m[1].split(',')) {
    const name = item.trim().split(/\s+as\s+/).pop()
    if (name) found.push({ name, index: m.index })
  }
  for (const m of code.matchAll(/\bexport\s*\*/g)) found.push({ name: '*', index: m.index })
  return found
}

/** Storyboard entries: `export const Name = { why: '…', states: { … } }`. */
function stories(source) {
  const code = inert(source), found = new Map()
  for (const m of code.matchAll(/\bexport\s+const\s+([\w$]+)\s*=\s*\{/g)) {
    let end = m.index + m[0].length, depth = 1
    const top = [] // text at the entry's own level, so a nested `why:` can't stand in
    for (const from = end; depth && end < code.length; end++) {
      depth += { '{': 1, '}': -1 }[code[end]] ?? 0
      top.push(depth === 1 || code[end] === '{' && depth === 2 ? code[end] : ' ')
      if (end - from > 2e5) break
    }
    const start = m.index + m[0].length, own = top.join('')
    const why = /(?:^|[\s,])why\s*:\s*(["'`])/.exec(own), states = /(?:^|[\s,])states\s*:\s*\{/.exec(own)
    const quote = why && start + why.index + why[0].length
    const names = states ? code.slice(start + states.index + states[0].length).match(/^\s*(?:["'][^"']*["']|[\w$]+|\[)\s*[:(,\]]/) : null
    found.set(m[1], { index: m.index, why: why ? source.slice(quote, source.indexOf(why[1], quote)) : '', states: Boolean(names) })
  }
  return found
}

/** Everything the wall needs to know about one app's design/ folder. */
export function readDesign(home) {
  const dir = join(home, 'design'), files = filesIn(dir), findings = []
  const sources = new Map(files.filter(name => script.test(name) || /\.(?:css|json)$/.test(name)).map(name => [name, readFileSync(join(dir, name), 'utf8')]))
  const say = (name, index, rule, message) => {
    const source = sources.get(name) ?? '', line = lineOf(source, index)
    findings.push({ file: join(dir, name), line, column: index - source.lastIndexOf('\n', index - 1), rule, message })
  }

  for (const name of DESIGN_FILES) if (!sources.has(name)) say(name, 0, 'design/incomplete', `design/${name} is missing. Run manaburn init in a new folder to see a whole kit.`)
  for (const name of sources.keys()) {
    if (!DESIGN_FILES.includes(name) && !partOf(name)) say(name, 0, 'design/unknown-file', `Put this in design/components/ or one of ${DESIGN_FILES.join(', ')}.`)
  }

  const config = readConfig(sources.get('design.json'), files, (index, message) => say('design.json', index, 'design/config', message))

  // Brand: custom properties only, each with its reason beside it.
  const tokens = [], brand = sources.get('tokens.css') ?? ''
  for (const { name, value, index, selector, at } of declarations(brand)) {
    if (at.startsWith('@font-face')) continue
    if (!name.startsWith('--')) {
      if (name !== 'color-scheme') say('tokens.css', index, 'design/tokens-only', `${name} styles an element. tokens.css holds custom properties; put this in components.css.`)
      continue
    }
    const end = brand.indexOf(';', index), why = /^;?[ \t]*\/\*\s*(.*?)\s*\*\//.exec(brand.slice(end < 0 ? brand.length : end))?.[1] ?? ''
    tokens.push({ name, value, selector, why, line: lineOf(brand, index) })
    if (!isReason(why)) say('tokens.css', index, 'design/undocumented-token', `Say why ${name} differs from Manaburn: ${name}: …; /* at least three words, on this line */`)
    if (name.startsWith('--mb-') && !slots.has(name)) say('tokens.css', index, 'design/unknown-slot', `Manaburn has no ${name}. Map to a slot in tokens.json, or give the brand color its own name.`)
  }

  const names = new Map(), own = new Set(), boards = stories(sources.get('storyboard.mjs') ?? '')
  const families = [...boards.keys()].map(kebab)
  const told = (name, index, what) => say(name, index, 'design/undocumented-component', `${what} has no entry in design/storyboard.mjs. Add one with why it exists and its states.`)
  for (const [name, source] of sources) {
    if (name === 'design.json' || name === 'tokens.css') continue
    if (name.endsWith('.css')) {
      for (const [list, , index] of selectors(source).map(m => [m[1], 0, m.index])) for (const found of classes(list)) {
        if (found.startsWith('mb-') || found === 'mb' || own.has(found)) continue
        own.add(found)
        if (!/^(?:is|has)-/.test(found) && !families.some(family => found === family || found.startsWith(family + '-') || found.startsWith(family + '_'))) told(name, index, `.${found}`)
      }
      for (const d of declarations(source)) {
        if (rawColor.test(bare(d.value)) && colored(d.name)) say(name, d.index, 'design/raw-color', `Name this color in design/tokens.css with a reason, then use it here with var().`)
        if (isFace(d)) say(name, d.index, 'design/font-family', 'Set typefaces in design/tokens.css on --mb-sans, --mb-mono or --mb-display.')
        if (d.name.startsWith('--mb-') && !slots.has(d.name)) say(name, d.index, 'design/unknown-slot', `Manaburn has no ${d.name}.`)
      }
      continue
    }
    if (!script.test(name)) continue
    scriptColors(source, index => say(name, index, 'design/raw-color', 'Name this color in design/tokens.css with a reason, then read it from there.'))
    const folder = dirname(join(dir, name)), code = jsComments(source)
    for (const m of code.matchAll(/(?<![\w$.])(?:from|import)\s*\(?\s*(["'])([^"'\n]+)\1/g)) {
      const path = m[2]
      const inside = path.startsWith('.') ? !relative(dir, join(folder, path)).startsWith('..') : /^@misty-step\/manaburn(?:$|\/)|^\/manaburn\/kit\.mjs$/.test(path) || /\.[jt]sx?$/.test(name)
      if (!inside) say(name, m.index, 'design/outside-import', `${path} lives outside design/. Pass it in as data so the gallery can show this component on its own.`)
    }
    if (name === 'storyboard.mjs') continue
    for (const { name: found, index } of exported(source)) {
      if (found === '*') { if (name === 'components.mjs') say(name, index, 'design/undocumented-component', 'Name each component here. export * hides what the app can use.'); continue }
      if (name !== 'components.mjs' && !/^[A-Z]/.test(found)) continue
      names.set(found, name)
      if (!boards.has(found)) told(name, index, found)
    }
  }
  for (const [name, { index, why, states }] of boards) {
    if (!isReason(why)) say('storyboard.mjs', index, 'design/undocumented-component', `${name} needs why: a sentence on what it does that Manaburn doesn’t.`)
    if (!states) say('storyboard.mjs', index, 'design/undocumented-component', `${name} needs states: { Resting: () => element, … }.`)
  }
  return {
    home, dir, files, config, tokens, findings, components: [...boards.keys()],
    names: new Set(tokens.map(token => token.name)),
    controls: [...new Set([...kitControls, ...own])],
    wrappers: [...new Set([...kitWrappers, ...[...sources].filter(([name]) => name.endsWith('.css') && name !== 'tokens.css').flatMap(([, css]) => [...wrappers(css)])])],
  }
}

const SHAPE = { name: 'string', purpose: 'string', register: 'string', palette: 'string', sound: 'string', spring: 'object', mark: 'string', voice: 'string' }
function readConfig(source, files, say) {
  if (source === undefined) return {}
  let config
  try { config = JSON.parse(source) } catch (error) { say(0, error.message); return {} }
  if (!config || typeof config !== 'object' || Array.isArray(config)) { say(0, 'Expected an object.'); return {} }
  const at = key => Math.max(0, source.indexOf(`"${key}"`))
  for (const [key, value] of Object.entries(config)) {
    if (!Object.hasOwn(SHAPE, key)) say(at(key), `Unknown key "${key}". Use ${Object.keys(SHAPE).join(', ')}.`)
    else if (typeof value !== SHAPE[key] || value === null) say(at(key), `"${key}" should be ${SHAPE[key] === 'object' ? 'an object' : 'a string'}.`)
  }
  if (!config.name?.trim?.()) say(0, '"name" is the product’s name.')
  if (!isReason(config.purpose)) say(at('purpose'), '"purpose" says in a sentence who the app is for and how it should feel.')
  const registers = ['neutral', ...Object.keys(REGISTERS)]
  if (!registers.includes(config.register)) say(at('register'), `"register" is one of ${registers.join(', ')}.`)
  if (config.palette !== undefined && !Object.hasOwn(palettes, config.palette)) say(at('palette'), `"palette" is one of ${Object.keys(palettes).join(', ')}.`)
  if (!['app', 'game'].includes(config.sound)) say(at('sound'), '"sound" is "app" (silent until asked) or "game" (on until muted).')
  for (const [key, value] of Object.entries(config.spring ?? {})) {
    if (!['leadingK', 'trailingK', 'dampingRatio'].includes(key) || !(value > 0)) say(at(key), '"spring" takes positive leadingK, trailingK and dampingRatio.')
  }
  if (config.mark !== undefined && !files.includes(String(config.mark).replace(/^\.\//, ''))) say(at('mark'), `"mark" names a file in design/. ${config.mark} isn’t there.`)
  return config
}

/** The attribute that puts a page in the kit's register. */
export function registerAttribute({ register, palette }) {
  const attributes = []
  if (register && register !== 'neutral') attributes.push([REGISTERS[register]?.attribute ?? 'data-register', register])
  if (palette) attributes.push(['data-mb-palette', palette])
  return attributes
}

// ---- The wall -----------------------------------------------------------------
const bare = value => value.replace(/"[^"]*"|'[^']*'|\burl\([^)]*\)/g, blank)
const colored = name => name.startsWith('--') || inks.test(name) || paints.test(name)
function isFace({ name, value, at }) {
  if (at?.startsWith('@font-face')) return name === 'font-family'
  if (name !== 'font' && name !== 'font-family' || reset.test(value)) return false
  return !/var\(--[\w-]+\)\s*$/.test(value)
}

const selectorContext = /(?:querySelector(?:All)?|closest|matches|getElementById|\$\$?|find|hash|href|to|push|replace|navigate|id)\s*[=:(!]*\s*[{(]?\s*$/i
/** Raw colors in script: canvas inks, style objects, CSS-in-JS and utility classes. */
function scriptColors(source, say) {
  const code = jsComments(source)
  const pattern = new RegExp(`(?<=(["'\`]))${HEX}(?=\\1)|(?<=(?:\\[|:\\s*|,\\s*|solid\\s+|dashed\\s+|gradient\\())${HEX}|(?<![\\w$.-])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\\((?=\\s*(?:[\\d.]|from\\b|\\$\\{))|(?<![\\w$.-])color\\((?=(?:srgb|display-p3|rec2020|a98|prophoto|xyz))`, 'gi')
  for (const m of code.matchAll(pattern)) {
    if (m[1] && selectorContext.test(code.slice(Math.max(0, m.index - 41), m.index - 1))) continue
    say(m.index, m[0])
  }
}

function wallCSS(source, design, report) {
  for (const { 0: text, index } of source.replace(/\/\*[\s\S]*?\*\//g, blank).matchAll(/@font-face\b/gi)) report(index, 'design/font-family', `${text} belongs in design/tokens.css.`)
  for (const { 0: text, index } of source.replace(/\/\*[\s\S]*?\*\//g, blank).matchAll(/@apply\b[^;}]*/g)) report(index, 'design/ad-hoc-component', `${text.trim()} styles this by hand. Use a Manaburn class or a component from design/.`)
  for (const { name, value, index, selector, at } of declarations(source)) {
    if (at.startsWith('@font-face')) continue
    const plain = bare(value)
    if (name.startsWith('--mb-')) { report(index, 'design/token-override', `Set ${name} in design/tokens.css, where its reason is on record.`); continue }
    if (colored(name) && rawColor.test(plain)) { report(index, 'design/raw-color', `Replace ${rawColor.exec(plain)[0]} with a token from design/tokens.css or Manaburn.`); continue }
    if (name.startsWith('--')) continue
    if (isFace({ name, value })) { report(index, 'design/font-family', 'Typefaces belong in design/tokens.css. Use var(--mb-sans), var(--mb-mono) or var(--mb-display).'); continue }
    if (reset.test(value) && !controlSelector(selector, design)) continue
    if (paints.test(name) && !(divider.test(name) && /^var\(--mb-hairline\)$/.test(value))) {
      report(index, 'design/ad-hoc-component', `${name} draws a surface. Use a Manaburn class, or make this a component in design/ with a storyboard entry.`); continue
    }
    if (controlSelector(selector, design) && (type.test(name) || inks.test(name) || moves.test(name) || /^(?:padding|opacity|transform|scale)/.test(name))) {
      report(index, 'design/control-override', `${selector.split(/\s+/).pop()} gets its look from the kit. Change ${name} in design/components.css.`); continue
    }
    if (type.test(name) && some(plain, length)) { report(index, 'design/raw-type', `${name}: ${value} sets its own size. Use .mb-title, .mb-meta or a type token.`); continue }
    if (spaces.test(name) && some(plain, length)) { report(index, 'design/raw-spacing', `${name}: ${value} is off the scale. Use --mb-gap-* or --mb-space-*.`); continue }
    if (moves.test(name) && some(plain, time)) { report(index, 'design/raw-motion', `${name}: ${value} has its own timing. Use --mb-tint-time, --mb-lift-time and --mb-ease-out.`); continue }
    if (inks.test(name) || type.test(name) || spaces.test(name) || moves.test(name)) for (const [, used] of plain.matchAll(/var\(\s*(--[\w-]+)/g)) {
      if (!slots.has(used) && !design.names.has(used)) report(index, 'design/unknown-token', `${used} isn’t in Manaburn or design/tokens.css.`)
    }
  }
}
function controlSelector(selector, design) {
  return selector.split(/,(?![^(]*\))/).some(one => {
    const last = lastPart(one)
    return control.test(last) || classes(last).some(name => name.startsWith('mb-') || design.controls.includes(name))
  })
}

// An element dressed as a control answers to the same rule as the real one.
const POSES = /^["'`]?(?:button|switch|checkbox|radio|slider|textbox|combobox|spinbutton|searchbox)["'`]?$/
const VOID = /^(?:area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/i
const utility = /(?<![\w-])(?:bg|text|border(?:-[trblxy])?|ring|fill|stroke|from|via|to|shadow|outline|decoration|divide|accent|caret|placeholder)-(?:black|white|(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3})\b|(?<![\w-])(?:font|text|bg|rounded(?:-\w+)?|shadow|border|[pm][trblxyse]?|gap(?:-[xy])?|leading|tracking)-\[[^\]]+\]/
function wallMarkup(code, design, report, { jsx } = {}) {
  const open = []
  for (const { name, close, index, at, attrs } of tags(code)) {
    if (close) { const from = open.findLastIndex(item => item.name === name); if (from >= 0) open.length = from; continue }
    const classText = attribute(attrs, 'class|className'), held = tokensIn(classText)
    const used = utility.exec(named(classText))
    if (used) report(index, 'design/ad-hoc-component', `${used[0]} styles this by hand. Use a Manaburn class or a component from design/.`)
    const role = attribute(attrs, 'role'), tag = jsx ? name : name.toLowerCase()
    const posing = tag === name.toLowerCase() && (POSES.test(named(role)) || /(?:^|\s)contenteditable(?![\w-])/i.test(attrs))
    if ((new RegExp(`^(?:${CONTROLS})$`).test(tag) || posing) && !(name === 'input' && /^["'{]*hidden/.test(attribute(attrs, 'type') ?? '')) &&
        !held.some(item => design.controls.includes(item)) && !open.some(item => item.classes.some(held => design.wrappers.includes(held)))) {
      report(index, 'design/raw-control', `<${name}${posing ? ` role="${named(role)}"` : ''}> has no look from the kit. Give it ${posing || name === 'button' ? 'class="mb-pill"' : name === 'select' ? 'class="mb-select"' : 'class="mb-input"'}, or use a component from design/.`)
    }
    for (const key of ['fill', 'stroke', 'stop-color', 'stopColor', 'color', 'bgcolor']) {
      const value = attribute(attrs, key)
      if (/^[a-z]/.test(name) && value && value[0] !== '{' && rawColor.test(value)) report(at, 'design/raw-color', `${key}="${value}" is a raw color. Use currentColor or a class from design/.`)
    }
    const style = attribute(attrs, 'style')
    if (style && !jsx) wallCSS(style, design, (_, ...rest) => report(at, ...rest))
    else if (style) for (const [, key, quoted, plain] of style.matchAll(/["']?([\w-]+)["']?\s*:\s*(?:["'`]([^"'`]*)["'`]|(-?[\d.]+)(?=\s*[,}]))/g)) {
      const property = key.startsWith('--') ? key : kebab(key), unitless = /^(?:font-weight|line-height|opacity|flex.*|order|z-index|--.*)$/.test(property)
      wallCSS(`x{${property}:${quoted ?? plain + (unitless || plain === '0' ? '' : 'px')}}`, design, (_, ...rest) => report(at, ...rest))
    }
    if (!VOID.test(name) && !attrs.trimEnd().endsWith('/')) open.push({ name, classes: held })
  }
}

// scriptColors has already reported these.
const HEXISH = new RegExp(`${HEX}|${COLOR_CALL}`, 'i')
function wallScript(source, design, report) {
  const code = jsComments(source)
  scriptColors(source, (index, color) => report(index, 'design/raw-color', `Replace ${color} with a token. On a canvas, readVizTokens() gives you the theme’s colors.`))
  wallMarkup(code, design, report, { jsx: true })
  const made = new RegExp(`(?:createElement(?:NS)?|\\bjsxs?|\\bh)\\(\\s*(?:[^,()"'\`]*,\\s*)?["'\`](${CONTROLS})["'\`]|\\bstyled(?:\\.|\\(\\s*["'])(${CONTROLS})\\b`, 'g')
  for (const m of code.matchAll(made)) {
    // Object.assign(document.createElement('button'), { className: 'mb-pill' }) and h('button', { class: 'mb-pill' }) say what they are.
    const from = Math.max(code.lastIndexOf('Object.assign(', m.index), 0), near = m.index - from < 60 && from ? from : m.index
    let depth = 0, end = code.indexOf('(', near)
    do depth += { '(': 1, ')': -1 }[code[end]] ?? 0; while (++end < code.length && depth)
    const props = /\bclass(?:Name)?\s*:\s*(["'`])((?:(?!\1)[\s\S])*)\1/.exec(code.slice(near, end))?.[2]
    if (!m[2] && tokensIn(props).some(item => design.controls.includes(item))) continue
    report(m.index, 'design/raw-control', `Building a <${m[1] ?? m[2]}> here hides it from the storyboard. Make it in design/components.mjs, or name its Manaburn class where it is created.`)
  }
  // Stylesheets written in script: constructed sheets, CSS-in-JS templates and whole style attributes.
  for (const m of code.matchAll(/(?:\b(?:replaceSync|replace|insertRule)\(\s*|\b(?:css|keyframes|createGlobalStyle|styled[\w.]*(?:\([^()]*\))?)(?=`)|(\.style\s*=(?!=)\s*|\.cssText\s*=(?!=)\s*|setAttribute\(\s*["']style["']\s*,\s*))(["'`])((?:\\[\s\S]|(?!\2)[^\\])*)\2/g)) {
    if (m[3].includes(':')) wallCSS(m[1] ? `x{${m[3]}}` : m[3], design, (_, rule, message) => { if (rule !== 'design/raw-color' || !HEXISH.test(m[3])) report(m.index, rule, message) })
  }
  for (const m of code.matchAll(/\.style\.(?!cssText\b)(\w+)\s*=(?!=)\s*|\.style\.setProperty\(\s*["'`]([\w-]+)["'`]\s*,\s*/g)) {
    const property = m[2] ?? kebab(m[1]), rest = /^(?:(["'`])((?:(?!\1)[\s\S])*)\1)?/.exec(code.slice(m.index + m[0].length))[2]
    if (rest !== undefined) wallCSS(`x{${property}:${rest}}`, design, (_, ...issue) => report(m.index, ...issue))
    else if (property.startsWith('--mb-') || paints.test(property) || inks.test(property) || type.test(property)) report(m.index, 'design/ad-hoc-component', `Setting ${property} from script skips the kit. Switch a class or a data attribute that design/components.css answers.`)
  }
}

const styleFile = /\.(?:css|scss|sass|less|pcss|styl)$/i, markupFile = /\.(?:html?|vue|svelte|astro|tmpl|gohtml|hbs|ejs)$/i
/** Files the wall can read, beyond those the ordinary scanner knows. */
export const fences = file => styleFile.test(file) || markupFile.test(file) || script.test(file)

/** Hold one file outside design/ to the kit. Returns the findings in source order. */
export function wall(file, source, design) {
  const findings = [], report = (index, rule, message) => findings.push({ index, rule, message })
  if (styleFile.test(file)) wallCSS(/\.css$/i.test(file) ? source : source.replace(/(?<![:"'])\/\/[^\n]*/g, blank), design, report)
  else if (script.test(file)) wallScript(source, design, report)
  else if (markupFile.test(file)) {
    const inside = []
    const text = source.replace(/<!--[\s\S]*?-->|<(script|style|pre|code|textarea)\b((?:[^>"']|"[^"]*"|'[^']*')*)>([\s\S]*?)<\/\1\s*>/gi, (all, name, attrs, body, index) => {
      if (!name) return blank(all)
      const start = all.indexOf('>', name.length + 1 + attrs.length) + 1
      if (/^(?:script|style)$/i.test(name)) inside.push([name.toLowerCase(), body, index + start])
      return all.slice(0, start) + blank(all.slice(start, start + body.length)) + all.slice(start + body.length)
    })
    for (const [name, body, start] of inside) (name === 'style' ? wallCSS : wallScript)(body, design, (index, ...rest) => report(start + index, ...rest))
    wallMarkup(text, design, report)
  }
  return findings.sort((a, b) => a.index - b.index).map(({ index, rule, message }) => ({
    file, line: lineOf(source, index), column: index - source.lastIndexOf('\n', index - 1), rule, message,
  }))
}
export const isTest = file => /(?:^|[/.])(?:test|spec)\.[cm]?[jt]sx?$|(?:^|\/)(?:__tests__|tests?)\/.*\.[cm]?[jt]sx?$/i.test(file.replaceAll('\\', '/'))
