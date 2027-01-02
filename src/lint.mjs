// CI companion to Oxlint. Inspect text only; never load the app or its tests.

import { createUiRules, checkFoundation, checkIcon, checkDimensions, checkStripe } from './lint-ui.mjs'
import { HEX_BUDGET, HEX_ROLES, canonicalName, checkImport, driftMessage, isCanonical, kitColors, vendoredName } from './lint-kit.mjs'

const { evaluateCubicOvershoot, interactiveState, vagueControl } = createUiRules()

export const testFile = /(?:^|[/.])(?:test|spec)\.[cm]?[jt]sx?$|(?:^|\/)(?:__tests__|tests?)\/.*\.[cm]?[jt]sx?$/i

// Keep offsets and newlines intact for diagnostics, even across block comments.
export const blank = text => text.replace(/[^\n]/g, ' ')
// Match comments before literals; a regex opener cannot start a comment.
const jsLiteral = /\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:\\[\s\S]|[^'\\])*'|"(?:\\[\s\S]|[^"\\])*"|`(?:\\[\s\S]|[^`\\])*`|(?<=[=(:,!;?{}[\n]|^)[ \t]*\/(?![*/])(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n[])+\/[dgimsuvy]*/g
const focus = /(?<![\w$])(?:(?:it|test|describe|suite|context|specify|bench|t)(?:\s*\.\s*\w+)*?\s*\.\s*only(?:\s*\.\s*each)?|fit|fdescribe)(?=\s*\()/g

function tests(source, report) {
  const code = source.replace(jsLiteral, blank)
  for (const match of code.matchAll(focus)) {
    if (match[0].startsWith('f')) {
      if (/(?:\bfunction|\.)\s*$/.test(code.slice(0, match.index))) continue
      if (/^\s*\([^()]*\)\s*\{/.test(code.slice(match.index + match[0].length))) continue
    }
    report(match.index, 'focused-test', 'Remove test focus so the full suite runs.')
  }
}

// A specifier is a string right after from, import or require. Comments and
// code samples inside other strings never count.
function imports(source, report) {
  const code = source.replace(jsLiteral, blank)
  for (const { 0: literal, index } of source.matchAll(jsLiteral)) {
    const call = literal[0] === '`' // a template can only name a module inside import() or require()
    if (!/^['"`]/.test(literal) || call && !/\(\s*$/.test(code.slice(Math.max(0, index - 80), index))) continue
    if (/(?:(?<![\w$.])(?:from|import)\s*\(?|(?<![\w$.])require\s*\()\s*$/.test(code.slice(Math.max(0, index - 80), index))) {
      checkImport(literal.slice(1, -1), index, report)
    }
  }
}

const cssImport = /@import\s*(?:url\(\s*)?["']?([^"')\s;]+)/gi
export const cssLiteral = /\/\*[\s\S]*?\*\/|'(?:\\[\s\S]|[^'\\])*'|"(?:\\[\s\S]|[^"\\])*"|\burl\(\s*(?![\s"'])(?:\\[\s\S]|[^)\\])*\)/gi
const hex = /(?<!\\)#(?:[\da-f]{6}(?:[\da-f]{2})?|[\da-f]{3,4})(?![\w\\-]|[^\x00-\x7f])/gi

// Look at the target, not its children or a wrapper matching :has(> .mb-rule-row).
function rowTarget(selector) {
  if (!selector.includes('row') && !selector.includes('list')) return false
  let direct = selector.replace(/\[role\s*=\s*["']?button["']?\s*\]/gi, '[role=button]')
    .replace(/>\s*:(?:is|where)\((?:a|button)\b[^()]*\)/gi, '>button')
  while (/:[\w-]+\([^()]*\)/.test(direct)) direct = direct.replace(/:[\w-]+\([^()]*\)/g, '')
  return direct.split(',').some(part => {
    const target = part.trim().split(/[\s>+~]+/).at(-1)
    if (/[()]|::/.test(target)) return false
    const action = /^(?:button|a|summary|label)(?![\w-])|\[role=button\]/.test(target)
    if (/\.(?:mb-(?:rule|keyline|lit|list)|interactive)-row(?![\w-])/.test(target)) return action || target.startsWith('.')
    return action && (/\.(?:list|rule)-row(?![\w-])/.test(target) || /\.mb-(?:rule-)?list\s*>\s*(?:li\s*>\s*)?[^\s>]+$/.test(part.trim()))
  })
}

function px(length) {
  if (length === 'var(--mb-tap)') return 44
  const match = /^(\d*\.?\d+)(px|rem)$/.exec(length)
  return length === '0' ? 0 : match ? Number(match[1]) * (match[2] === 'rem' ? 16 : 1) : NaN
}

// Keep the last setting on each side: padding: 0; padding-inline: var(--mb-row-pad-x) is fine.
function rowSize(row, name, value, index) {
  if (/^(?:min-|max-)?(?:height|block-size)$/.test(name)) {
    row[name.replace('block-size', 'height')] = { size: px(value), index }
  } else if (name === 'padding' || name === 'padding-inline') {
    const parts = value.match(/(?:var|calc)\([^()]*\)|\S+/g) ?? []
    const [start, end] = name === 'padding' ? [parts[3] ?? parts[1] ?? parts[0], parts[1] ?? parts[0]] : parts
    row.start = { size: px(start), index }
    row.end = { size: px(end ?? start), index }
  } else if (/^padding-(?:left|right|inline-start|inline-end)$/.test(name)) {
    row[/left|start/.test(name) ? 'start' : 'end'] = { size: px(value), index }
  }
}

const roomMessage = 'Leave at least 12px on each side of the row. Use padding-inline: var(--mb-row-pad-x).'
function checkRow(row, report) {
  const short = [row['min-height'], row.height, row['max-height']].find(d => d?.size < 44)
  if (short && !(row['min-height']?.size >= 44)) {
    report(short.index, 'mobile/touch-target', 'Keep interactive rows at least 44px tall with min-block-size: var(--mb-tap).')
  }
  const tight = [row.start, row.end].find(d => d?.size < 12)
  if (tight) report(tight.index, 'layout/row-padding', roomMessage)
}

function checkType(value, index, report) {
  for (const [, floor, preferred] of value.matchAll(/\bclamp\(\s*([\d.]+)(?:rem|px|em)?\s*,\s*([^,]+),/gi)) {
    if (!/\d(?:vw|cqi)\b/i.test(preferred) || /\bvar\(/i.test(preferred)) continue
    const bases = [...preferred.matchAll(/([\d.]+)r?em\b/gi)].map(m => Number(m[1]))
    if (bases.some(base => base > 0)) continue
    if (Number(floor) === 0 || bases.includes(0)) {
      report(index, 'type/zoom-safe', 'Give fluid type a rem floor or add a rem base to the preferred size so text can zoom.')
    }
  }
}

function styles(source, report, budget) {
  for (const match of source.replace(/\/\*[\s\S]*?\*\//g, blank).matchAll(cssImport)) checkImport(match[1], match.index, report)
  const kit = budget.upstream ? undefined : kitColors(source)
  const allowed = new Set() // offset of the newline preceding each opt-in
  const css = source.replace(cssLiteral, (text, index) => {
    if (/^\/\*[ \t]*manaburn-allow-hex[ \t]*\*\/$/.test(text)) allowed.add(source.lastIndexOf('\n', index))
    // Keep literal aria-selected and role values for selector matching.
    return /^["'](?:true|button)["']$/i.test(text) ? text : blank(text)
  })
  // Keep nested selectors in scope across declarations and @media blocks.
  const states = [], rows = []
  for (const part of css.matchAll(/[^{};]*[;{}]|[^{};]+$/g)) {
    const end = part[0].at(-1)
    if (end === '{') {
      const parent = states.at(-1)
      const selector = part[0].slice(0, -1).trim()
      const row = rowTarget(selector) ? {} : null
      if (row) rows.push(row)
      states.push({
        selector, row,
        active: parent?.active || (!selector.startsWith('@') && interactiveState(selector)),
        mobile: parent?.mobile || /^@media.*max-width:\s*(?:39\d|[4-9]\d\d)px/i.test(selector),
      })
      continue
    }
    const scope = states.at(-1) ?? {}
    if (end === '}') states.pop()
    const declaration = /^\s*([\w-]+)\s*:\s*/.exec(part[0])
    if (!declaration) continue
    const role = declaration[1].startsWith('--mb-')
    for (const color of part[0].matchAll(hex)) {
      const index = part.index + color.index
      const marked = allowed.has(source.lastIndexOf('\n', index))
      if (budget.upstream) {
        // Manaburn defines the tokens and draws its own artwork, alpha inks included.
        if (marked || role || [5, 9].includes(color[0].length)) continue
      } else if (kit?.(declaration[1], color[0])) continue
      // A build strips comments, so inside a bundle the role alone spends the budget.
      else if ((marked || kit) && HEX_ROLES.includes(declaration[1])) {
        if (++budget.used > HEX_BUDGET) report(index, 'raw-color-budget', `${color[0]} is raw color ${budget.used}. An app may mark ${HEX_BUDGET}, on ${HEX_ROLES.join(' or ')}. Use a register, a palette or a token.`)
        continue
      }
      report(index, 'raw-color', `Replace ${color[0]} with a color token.${marked ? ` manaburn-allow-hex works only on ${HEX_ROLES.join(' or ')}.` : ''}`)
    }
    const name = declaration[1].toLowerCase()
    const value = part[0].slice(declaration[0].length).replace(/[;}]$/, '').trim().replace(/!important$/i, '').trim()
    const offset = part.index + part[0].indexOf(declaration[1])
    if (scope.row) rowSize(scope.row, name, value, offset)
    if (name === '--mb-row-pad-x' && px(value) < 12) report(offset, 'layout/row-padding', roomMessage)
    if (role) continue
    if (name === 'font-size' || name === 'font') checkType(value, offset, report)
    const pixels = /(?:^|\s)(\d+(?:\.\d+)?)px\b/i.exec(value)?.[1]
    checkDimensions(name, value, scope, offset, report)
    checkStripe(name, value, pixels, scope.selector, offset, report)
    if (scope.active && ((name === 'font-weight' && !/^inherit$/i.test(value)) ||
        (/^border(?:-top|-right|-bottom|-left|-inline-start)?(?:-width)?$/.test(name) && pixels >= 2 && !/\bnone\b/i.test(value)))) {
      report(offset, 'layout/cls-layout-shift', 'Keep text weight and border width steady across interactive states.')
    }
  }
  for (const row of rows) checkRow(row, report)
}

// Literal controls only. Dynamic labels, visibility, CSS sizing and actual
// column positions belong to the rendered check. Never interpret app code.
const ignoredMarkup = /<!--[\s\S]*?-->|<(script|style|pre|code|textarea)\b[^>]*>[\s\S]*?<\/\1\s*>/gi
const tag = /<(button|\/button|path|svg|\/svg)(?=[\s/>])((?:[^<>"']|"[^"]*"|'[^']*')*)>/gi

const element = /<[a-z][\w:-]*((?:[^<>"']|"[^"]*"|'[^']*')*)>/gi
const attribute = /([^\s"'=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/dg

/** Colors written straight onto an element: style="…" in HTML, style={{ … }} in JSX. */
function inline(source, report, budget, jsx) {
  if (jsx) {
    const code = source.replace(/\/\*[\s\S]*?\*\/|(?<!:)\/\/[^\n]*/g, blank)
    for (const { 0: open, index } of code.matchAll(/\sstyle\s*=\s*\{\s*\{/g)) {
      const start = index + open.length
      let end = start
      for (let depth = 1; depth && end < code.length; end++) depth += { '{': 1, '}': -1 }[code[end]] ?? 0
      for (const color of code.slice(start, end).matchAll(hex)) report(start + color.index, 'raw-color', `Replace ${color[0]} with a color token.`)
    }
    return
  }
  // Keep the opening tag of a pre or textarea; only its contents are inert.
  const text = source.replace(ignoredMarkup, all => {
    const open = all.startsWith('<!--') ? 0 : all.search(/(?<=^(?:[^>"']|"[^"]*"|'[^']*')*)>/) + 1
    return all.slice(0, open) + blank(all.slice(open))
  })
  for (const tag of text.matchAll(element)) for (const part of tag[1].matchAll(attribute)) {
    const group = [2, 3, 4].find(i => part[i] !== undefined)
    if (part[1].toLowerCase() !== 'style' || !group) continue
    const start = tag.index + tag[0].length - 1 - tag[1].length + part.indices[group][0]
    styles(part[group], (offset, ...args) => report(start + offset, ...args), budget)
  }
}

const reference = /<(link|script)\b((?:[^<>"']|"[^"]*"|'[^']*')*)>/gi

const voidTag = /^(?:area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)$/
const internalId = /\b(?:run|cast|need|eval)_[a-zA-Z0-9][\w-]*\b/g

// Track text nodes rather than searching attributes, hrefs or JSX expressions.
// Sibling controls share a deck; a standalone Yes or No can be a valid answer.
function checkCopy(text, report) {
  const stack = [{ choices: 0 }], controls = []
  let start = 0
  for (const match of text.matchAll(/<(\/?[a-z][\w.:-]*)((?:[^<>"']|"[^"]*"|'[^']*')*)>/gi)) {
    const parent = stack.at(-1), name = match[1].toLowerCase(), attrs = match[2]
    if (stack.length > 1 && !parent.hidden) {
      const copy = text.slice(start, match.index)
      if (parent.control) parent.control.label += copy
      if (!parent.trace) for (const id of copy.replace(/\{[^{}]*\}/g, blank).matchAll(internalId)) {
        report(start + id.index, 'ux/internal-id', 'Show the name or outcome. Move the internal ID into <details> or a technical trace.')
      }
    }
    start = match.index + match[0].length
    if (name.startsWith('/')) {
      if (parent.name === name.slice(1)) stack.pop()
      continue
    }
    const hidden = parent.hidden || /\shidden(?=[\s=/]|$)/i.test(attrs) || name === 'template' || name === 'svg'
    const trace = parent.trace || name === 'details' || /\sdata-(?:mb-)?(?:technical-)?trace(?=[\s=/]|$)|\sclass(?:Name)?\s*=\s*["'][^"']*\btrace\b/i.test(attrs)
    const input = name === 'input' && /\stype\s*=\s*["'](?:submit|button)["']/i.test(attrs)
    let control = parent.control
    if (!hidden && (input || ['button', 'a', 'summary'].includes(name) || /\srole\s*=\s*["']button["']/i.test(attrs))) {
      const label = input ? /\svalue\s*=\s*["']([^"']+)["']/i.exec(attrs)?.[1] : ''
      control = { parent, label, index: match.index }
      parent.choices++
      controls.push(control)
    }
    if (!attrs.endsWith('/') && !voidTag.test(name)) stack.push({ name, hidden, trace, control, choices: 0 })
  }
  for (const { parent, label, index } of controls) {
    if (!label) continue
    const copy = label.trim().replace(/\s+/g, ' ')
    const suggestion = /^(yes|no)$/i.test(copy)
      ? parent.choices > 1 && 'Name each choice with a verb and object, e.g. “Keep draft”'
      : vagueControl(copy)
    if (suggestion) report(index, 'ux/vague-or-fluff-copy', `Vague label "${copy}". ${suggestion}.`)
  }
}

function markup(source, report, budget, { jsx, art } = {}) {
  let text = source.replace(ignoredMarkup, blank)
  if (jsx) text = text.replace(jsLiteral, (literal, i) => {
    // Preserve quoted attributes while masking examples inside JS strings.
    if (/^["'][^<>]*$/.test(literal) && /\s(?:d|value|type|width|height|className|role)\s*=\s*$/i.test(text.slice(Math.max(0, i - 40), i))) return literal
    return blank(literal)
  }).replace(/=>/g, '  ')
  // Exported artwork keeps its own inks.
  if (!art) inline(source, report, budget, jsx)
  if (!jsx) {
    checkFoundation(source, report)
    // Preloading a part the kit is about to load is fine. Applying one is not.
    for (const { 1: name, 2: attrs, index } of source.replace(/<!--[\s\S]*?-->/g, blank).matchAll(reference)) {
      if (name.toLowerCase() === 'link' && !/\srel\s*=\s*["']?[^"'>]*\bstylesheet\b/i.test(attrs)) continue
      const url = /\s(?:href|src)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i.exec(attrs)
      if (url) checkImport(url[1] ?? url[2] ?? url[3], index, report)
    }
    for (const match of source.matchAll(ignoredMarkup)) {
      const inside = { style: styles, script: imports }[match[1]?.toLowerCase()]
      if (!inside) continue
      const start = match.index + match[0].indexOf('>') + 1
      const end = match.index + match[0].lastIndexOf('<')
      inside(source.slice(start, end), (offset, ...args) => report(start + offset, ...args), budget)
    }
  }
  if (!art) checkCopy(text, report)
  let button = false
  for (const label of text.matchAll(/<label\b[^>]*>[\s\S]*?<\/label>/gi)) {
    if (!/<input\b/i.test(label[0])) continue
    for (const svg of label[0].matchAll(/<svg\b([^>]*)>/gi)) checkIcon(svg[1], label.index + svg.index, report)
  }
  const icons = []
  for (const match of text.matchAll(tag)) {
    const name = match[1].toLowerCase()
    const attrs = match[2]
    if (name === 'button' || name === '/button') button = name === 'button' && !attrs.endsWith('/')
    if (name === 'svg') {
      if (button) checkIcon(attrs, match.index, report)
      // Ignore explicit icon sizes. Chrome can also resolve CSS dimensions.
      const width = /\swidth\s*=\s*["'{](\d+)(?:px)?["'}]/i.exec(attrs)?.[1]
      const height = /\sheight\s*=\s*["'{](\d+)(?:px)?["'}]/i.exec(attrs)?.[1]
      if (!attrs.endsWith('/')) icons.push(width < 120 || height < 60)
      continue
    }
    if (name === '/svg') {
      icons.pop()
      continue
    }
    if (name === 'path') {
      if (icons.at(-1)) continue
      const d = /\sd\s*=\s*["']([^"']+)["']/i.exec(attrs)?.[1]
      if (!d || !/[csq]/i.test(d) || (/z\s*$/i.test(d) && !/\sdata-chart-curve\b/i.test(attrs))) continue
      const result = evaluateCubicOvershoot(d)
      if (result.overshoots) {
        report(match.index, 'viz/chart-curve-overshoot', `Curve exceeds its endpoints by ${result.overshootPx} on segment ${result.segmentIndex}. Use monotone interpolation.`)
      }
    }
  }
}

function checker(file) {
  const path = file.replaceAll('\\', '/')
  if (testFile.test(path)) return tests
  if (/\.html?$/i.test(file)) return markup
  if (/\.svg$/i.test(file)) return (source, report, budget) => markup(source, report, budget, { art: true })
  if (/\.[jt]sx$/i.test(file)) return (source, report, budget) => { imports(source, report); markup(source, report, budget, { jsx: true }) }
  if (/\.[cm]?[jt]s$/i.test(file)) return imports
  if (/\.css$/i.test(file)) return styles
}

export function supports(file) {
  return Boolean(vendoredName(file) || checker(file))
}

/**
 * `budget` is shared by every file of one app, `{ used: 0 }` to start. Without it
 * each file gets its own. `vendored` names the package file this one is a copy of.
 */
export function check(file, source, { budget = { used: 0 }, vendored = vendoredName(file) } = {}) {
  const findings = []
  const issues = []
  if (vendored) {
    if (!isCanonical(vendored, source)) issues.push({ index: 0, rule: 'foundation/vendored-drift', message: driftMessage(vendored) })
  } else if (budget.upstream || !canonicalName(source)) checker(file)?.(source, (index, rule, message) => issues.push({ index, rule, message }), budget)
  // Independent passes report in source order. Count each newline just once.
  let line = 1
  let start = 0
  let newline = source.indexOf('\n')
  for (const { index, rule, message } of issues.sort((a, b) => a.index - b.index)) {
    while (newline !== -1 && newline < index) {
      line++
      start = newline + 1
      newline = source.indexOf('\n', start)
    }
    findings.push({ file, line, column: index - start + 1, rule, message })
  }
  return findings
}

// A rendered audit has selectors and viewport information instead of source
// locations. Keep the showcase's register policy out of consumer checks.
const pageRules = new Set([
  'layout/sidebar-column-alignment', 'layout/card-row-baseline-drift',
  'layout/cls-layout-shift', 'viz/chart-curve-overshoot',
  'slop/colored-left-border', 'ux/vague-or-fluff-copy',
  'surface/contrast-and-edge-collapse', 'surface/nested-card-soup', 'viz/zero-width-bar',
])

export function checkPage({ findings }) {
  return findings.filter(f => pageRules.has(f.rule))
}
