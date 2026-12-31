// CI companion to Oxlint. Inspect text only; never load the app or its tests.

import { createUiRules, checkFoundation, checkIcon, checkDimensions, checkStripe } from './lint-ui.mjs'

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

// Look only at resource references, not example strings, selectors or comments.
// Standalone pre-paint scripts and non-UI exports are not fragments.
function fragment(path, index, report) {
  const part = /(?:^|\/)manaburn\/(?:src\/)?([^?#]+)/i.exec(path)?.[1]
  if (!part || !/\.(?:css|m?js)$/i.test(part) ||
      /^(?:all\.css|index\.mjs|(?:theme|palette)-init\.js|cf-edge-media\.mjs|guide\/.*)$/.test(part)) return
  report(index, 'foundation/partial-import', `Replace ${path} with @misty-step/manaburn/all.css and the @misty-step/manaburn root.`)
}

function scripts(source, report) {
  if (!source.includes('manaburn/')) return
  // Mask comments first so import /* ... */ 'path' still counts.
  const text = source.replace(jsLiteral, literal => /^\/[*\/]/.test(literal) ? blank(literal) : literal)
  for (const match of text.matchAll(jsLiteral)) {
    if (!/^['"`]/.test(match[0]) || !match[0].includes('manaburn/')) continue
    if (/(?:\b(?:import|from)|\b(?:import|require)\s*\()\s*$/.test(text.slice(0, match.index))) {
      fragment(match[0].slice(1, -1), match.index + 1, report)
    }
  }
}

const cssLiteral = /\/\*[\s\S]*?\*\/|'(?:\\[\s\S]|[^'\\])*'|"(?:\\[\s\S]|[^"\\])*"|\burl\(\s*(?![\s"'])(?:\\[\s\S]|[^)\\])*\)/gi
const hex = /(?<!\\)#(?:[\da-f]{6}(?:[\da-f]{2})?|[\da-f]{3,4})(?![\w\\-]|[^\x00-\x7f])/gi

function styles(source, report, policy) {
  const allowed = new Set() // offset of the newline preceding each opt-in
  const css = source.replace(cssLiteral, (text, index) => {
    if (/^\/\*[ \t]*manaburn-allow-hex[ \t]*\*\/$/.test(text)) allowed.add(source.lastIndexOf('\n', index))
    if (text.includes('manaburn/') && !text.startsWith('/*') && /@import\s*(?:url\(\s*)?$/i.test(source.slice(0, index))) {
      fragment(text.replace(/^url\(\s*|\s*\)$/gi, '').replace(/^['"]|['"]$/g, ''), index, report)
    }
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
    const name = declaration[1].toLowerCase()
    const value = part[0].slice(declaration[0].length).replace(/[;}]$/, '').trim().replace(/!important$/i, '').trim()
    const offset = part.index + part[0].indexOf(declaration[1])
    const pixels = /(?:^|\s)(\d+(?:\.\d+)?)px\b/i.exec(value)?.[1]
    for (const color of part[0].matchAll(hex)) {
      const index = part.index + color.index
      const marked = allowed.has(source.lastIndexOf('\n', index))
      if (policy.authoring) {
        // Manaburn defines the tokens and illustrates them in the playground.
        if (marked || name.startsWith('--mb-') || [5, 9].includes(color[0].length)) continue
      } else if (marked && ['--mb-brand', '--mb-accent'].includes(declaration[1]) && policy.remaining > 0) {
        policy.remaining--
        continue
      }
      const reason = marked ? ' manaburn-allow-hex is limited to two literals on --mb-brand or --mb-accent.' : ''
      report(index, 'raw-color', `Replace ${color[0]} with a color token.${reason}`)
    }
    if (name.startsWith('--mb-')) continue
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

function markup(source, report, policy, jsx) {
  let text = source.replace(ignoredMarkup, blank)
  if (jsx) text = text.replace(jsLiteral, (literal, i) => {
    // Preserve quoted attributes while masking examples inside JS strings.
    if (/^["'][^<>]*$/.test(literal) && /\s(?:d|value|type|width|height)\s*=\s*$/i.test(text.slice(Math.max(0, i - 40), i))) return literal
    return blank(literal)
  }).replace(/=>/g, '  ')
  if (!jsx) {
    checkFoundation(source, report)
    for (const match of text.matchAll(/<link\b[^>]*?\s(?:href|src)\s*=\s*["']?([^\s"'>]+)/gi)) {
      fragment(match[1], match.index, report)
    }
    for (const match of text.matchAll(/<[^<>]+?\sstyle\s*=\s*(["'])(.*?)\1/gis)) {
      const start = match.index + match[0].length - match[2].length - 1
      styles(match[2], (offset, ...args) => report(start + offset, ...args), policy)
    }
    for (const match of source.matchAll(ignoredMarkup)) {
      const tag = match[1]?.toLowerCase()
      if (tag !== 'style' && tag !== 'script') continue
      const start = match.index + match[0].indexOf('>') + 1
      const end = match.index + match[0].lastIndexOf('<')
      const at = (offset, ...args) => report(start + offset, ...args)
      if (tag === 'style') styles(source.slice(start, end), at, policy)
      else {
        const opening = source.slice(match.index, start)
        const src = /\ssrc\s*=\s*["']?([^\s"'>]+)/i.exec(opening)
        if (src) fragment(src[1], match.index, report)
        else scripts(source.slice(start, end), at)
      }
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
  if (/\.(?:html?|svg)$/i.test(file)) return markup
  if (/\.[jt]sx$/i.test(file)) return (source, report, policy) => {
    scripts(source, report)
    markup(source, report, policy, true)
  }
  if (/\.[cm]?[jt]s$/i.test(file)) return scripts
  if (/\.css$/i.test(file)) return styles
}

export function supports(file) {
  return Boolean(checker(file))
}

// Share a budget across all stylesheets and inline blocks of one product.
export const colorBudget = () => ({ remaining: 2 })

export function check(file, source, policy = colorBudget()) {
  const findings = []
  const issues = []
  checker(file)?.(source, (index, rule, message) => issues.push({ index, rule, message }), policy)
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
