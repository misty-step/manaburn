// CI companion to Oxlint. Inspect text only; never load the app or its tests.

import { createUiRules, checkFoundation, checkIcon, checkDimensions, checkStripe } from './lint-ui.mjs'
import { HEX_BUDGET, HEX_ROLES, canonicalName, checkImport, driftMessage, isCanonical, kitColors, vendoredName } from './lint-kit.mjs'

const { evaluateCubicOvershoot, interactiveState, vagueControl } = createUiRules()

const testFile = /(?:^|[/.])(?:test|spec)\.[cm]?[jt]sx?$|(?:^|\/)(?:__tests__|tests?)\/.*\.[cm]?[jt]sx?$/i

// Keep offsets and newlines intact for diagnostics, even across block comments.
const blank = text => text.replace(/[^\n]/g, ' ')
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
const cssLiteral = /\/\*[\s\S]*?\*\/|'(?:\\[\s\S]|[^'\\])*'|"(?:\\[\s\S]|[^"\\])*"|\burl\(\s*(?![\s"'])(?:\\[\s\S]|[^)\\])*\)/gi
const hex = /(?<!\\)#(?:[\da-f]{6}(?:[\da-f]{2})?|[\da-f]{3,4})(?![\w\\-]|[^\x00-\x7f])/gi

// Only composition belongs in feature CSS. Do not try to enumerate all the
// properties that can paint a component (or their vendor-prefixed spellings).
const layout = /^(?:display|position|overflow(?:-[xy])?|grid(?!-(?:column-|row-)?gap$)(?:-[a-z-]+)?|flex(?:-[a-z-]+)?|order|(?:align|justify|place)-(?:items|content|self)|(?:min-|max-)?(?:width|height|inline-size|block-size))$/
const spacing = /^(?:(?:row-|column-)?gap|(?:margin|padding|inset)(?:-[a-z-]+)?)$/
const rhythm = /^(?:(?:0|auto|var\(\s*--mb-(?:space-\d+|gutter)\s*\))\s*)+$/

// Keep strings visible here: template HTML, JSX attributes and JS color
// literals are just as real as HTML files.
function fence(file, source, report, feature) {
  if (/\.(?:css|scss|less)$/i.test(file)) return // styles() handles declarations, not selectors
  const code = /\.[cm]?[jt]sx?$/i.test(file)
    ? source.replace(jsLiteral, literal => /^\/[*\/]/.test(literal) ? blank(literal) : literal)
    : source.replace(/<!--[\s\S]*?-->|<(?:pre|code)\b[^>]*>[\s\S]*?<\/(?:pre|code)>/gi, blank)
  for (const match of code.matchAll(/#(?:[\da-f]{6}(?:[\da-f]{2})?|[\da-f]{3,4})(?![\w-])|\b(?:rgba?|hsla?|hwb|oklch|oklab|lch|lab|color)\s*\(/gi)) {
    report(match.index, 'design/color', 'Define colors on semantic roles in design/tokens.css.')
  }
  for (const match of code.matchAll(/\b(?:style|css|sx)\s*=|\.style\b|\b(?:font-?family|style|backgroundColor|fontSize|borderRadius|padding|margin|gap)\s*:|\b(?:setAttribute\s*\(\s*['"]style['"]|CSSStyleSheet|insertRule|styled\s*[.(]|css\s*\x60)|<style\b/gi)) {
    report(match.index, 'design/style', 'Use token-based classes in design/components.css instead of local styling.')
  }
  for (const match of code.matchAll(/(?:\bsetAttribute\s*\(\s*["'](?:fill|stroke|color|bgcolor)["']\s*,|\s(?:fill|stroke|color|bgcolor)\s*=\s*\{?)\s*["'\x60]([^"'\x60]+)["'\x60]/gi)) {
    if (!/^(?:currentColor|none|transparent|inherit|url\(#.+\)|var\(--mb-[\w-]+\))$/i.test(match[1])) {
      report(match.index, 'design/color', 'Use currentColor or a semantic kit variable.')
    }
  }
  if (!feature) return
  const hint = 'Use a Manaburn control or export a component from design/ with a storyboard and justification.'
  for (const match of code.matchAll(/\b(?:createElement|jsx[s]?)\s*\(\s*["'\x60](?:button|input|textarea|select|style)["'\x60]/gi)) {
    report(match.index, 'design/control', hint)
  }
  for (const match of code.matchAll(/(?:\bsetAttribute\s*\(\s*["']role["']\s*,|\.role\s*=)\s*["'\x60](?:button|switch|checkbox|radio|textbox)["'\x60]/gi)) {
    report(match.index, 'design/control', hint)
  }
  // Inspect utility tokens inside class helpers and DOM mutations too, not
  // just the first quoted value of a JSX className.
  for (const match of code.matchAll(/(?:\bclass(?:Name)?\s*=|\b(?:clsx|classNames|cn|classList\.(?:add|replace|toggle))\s*\(|\bsetAttribute\s*\(\s*["']class["']\s*,)[^;>]+/gi)) {
    if (/(?:^|[\s:"'\x60])(?:(?:shadow|rounded|border|ring)\b|(?:bg|text|font|p[xytrbl]?|m[xytrl]?|mb(?=-[0-9])|gap)-)/.test(match[0])) {
      report(match.index, 'design/style', 'Use kit classes instead of feature styling utilities.')
    }
  }
  for (const match of code.replace(/=>/g, '  ').matchAll(element)) {
    const tagName = /^<([\w:-]+)/.exec(match[0])[1]
    const name = tagName.toLowerCase()
    const attrs = match[1]
    if (name === 'input' && /\stype\s*=\s*["']hidden["']/i.test(attrs)) continue
    const role = /\srole\s*=\s*\{?\s*["']?(?:button|switch|checkbox|radio|textbox)\b/i.test(attrs)
    const control = /^(?:button|input|textarea|select)$/.test(name)
    const classes = /\sclass(?:Name)?\s*=\s*\{?\s*["'\x60]([^"'\x60]*)["'\x60]/i.exec(attrs)?.[1]?.split(/\s+/) ?? []
    if (/^[A-Z]/.test(tagName) && /\.(?:jsx|tsx|mdx|astro|svelte|vue)$/i.test(file)) continue
    const click = /\sonclick\s*=/i.test(attrs) && name !== 'a'
    if (!control && !role && !click) continue
    const approved = name === 'select' ? ['mb-select'] : /^(?:input|textarea)$/.test(name) ? ['mb-input'] : ['mb-pill', 'mb-key']
    if (!classes.some(token => approved.includes(token))) report(match.index, 'design/control', hint)
  }
}

function styles(source, report, budget) {
  for (const match of source.replace(/\/\*[\s\S]*?\*\//g, blank).matchAll(cssImport)) checkImport(match[1], match.index, report)
  const kit = budget.upstream ? undefined : kitColors(source)
  const allowed = new Set() // offset of the newline preceding each opt-in
  const css = source.replace(cssLiteral, (text, index) => {
    if (/^\/\*[ \t]*manaburn-allow-hex[ \t]*\*\/$/.test(text)) allowed.add(source.lastIndexOf('\n', index))
    // Keep literal aria-selected values for state matching.
    return /^["']true["']$/i.test(text) ? text : blank(text)
  })
  // Keep nested selectors in scope across declarations and @media blocks.
  const states = []
  for (const part of css.matchAll(/[^{};]*[;{}]|[^{};]+$/g)) {
    const end = part[0].at(-1)
    if (end === '{') {
      const parent = states.at(-1)
      const selector = part[0].slice(0, -1).trim()
      states.push({
        selector,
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
    if (budget.feature && !layout.test(name) && !(spacing.test(name) && rhythm.test(value))) {
      report(offset, 'design/style', name + ' belongs in design/components.css with a storyboard and justification. Use --mb-space-* for layout spacing.')
    }
    if (role) continue
    const pixels = /(?:^|\s)(\d+(?:\.\d+)?)px\b/i.exec(value)?.[1]
    checkDimensions(name, value, scope, offset, report)
    checkStripe(name, value, pixels, scope.selector, offset, report)
    if (scope.active && ((name === 'font-weight' && !/^inherit$/i.test(value)) ||
        (/^border(?:-top|-right|-bottom|-left|-inline-start)?(?:-width)?$/.test(name) && pixels >= 2 && !/\bnone\b/i.test(value)))) {
      report(offset, 'layout/cls-layout-shift', 'Keep text weight and border width steady across interactive states.')
    }
  }
}

// Literal controls only. Dynamic labels, visibility, CSS sizing and actual
// column positions belong to the rendered check. Never interpret app code.
const ignoredMarkup = /<!--[\s\S]*?-->|<(script|style|pre|code|textarea)\b[^>]*>[\s\S]*?<\/\1\s*>/gi
const tag = /<(button|\/button|a|summary|input|path|svg|\/svg)(?=[\s/>])((?:[^<>"']|"[^"]*"|'[^']*')*)>/gi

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

function markup(source, report, budget, { jsx, art } = {}) {
  let text = source.replace(ignoredMarkup, blank)
  if (jsx) text = text.replace(jsLiteral, (literal, i) => {
    // Preserve quoted attributes while masking examples inside JS strings.
    if (/^["'][^<>]*$/.test(literal) && /\s(?:d|value|type|width|height)\s*=\s*$/i.test(text.slice(Math.max(0, i - 40), i))) return literal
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
      continue
    }
    let label
    if (name === 'input') {
      if (!/\stype\s*=\s*["'](?:submit|button)["']/i.test(attrs)) continue
      label = /\svalue\s*=\s*["']([^"']+)["']/i.exec(attrs)?.[1]
    } else {
      const start = match.index + match[0].length
      const body = /^([^<{}]+)<\/(button|a|summary)\s*>/i.exec(text.slice(start))
      if (body?.[2].toLowerCase() === name) label = body[1]
    }
    const suggestion = label && vagueControl(label)
    if (suggestion) report(match.index, 'ux/vague-or-fluff-copy', `Vague label "${label.trim().replace(/\s+/g, ' ')}". ${suggestion}.`)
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
 * each file gets its own. zone: feature (layout only) or component (factory JS).
 * `vendored` names the package file this one is a copy of.
 */
export function check(file, source, { budget = { used: 0 }, vendored = vendoredName(file), zone } = {}) {
  const findings = []
  const issues = []
  if (vendored) {
    if (!isCanonical(vendored, source)) issues.push({ index: 0, rule: 'foundation/vendored-drift', message: driftMessage(vendored) })
  } else if (budget.upstream || !canonicalName(source)) {
    const report = (index, rule, message) => issues.push({ index, rule, message })
    if (zone) fence(file, source, report, zone === 'feature')
    const inspect = zone && /\.(?:scss|less)$/i.test(file) ? styles : checker(file)
    inspect?.(source, report, zone === 'feature' ? { ...budget, feature: true } : budget)
  }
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
