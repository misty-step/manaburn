// CI companion to Oxlint. Inspect text only; never load the app or its tests.

const testFile = /(?:^|[/.])(?:test|spec)\.[cm]?[jt]sx?$|(?:^|\/)(?:__tests__|tests?)\/.*\.[cm]?[jt]sx?$/i
const cssFile = /\.css$/i
const tokenCssFile = /^(?:manaburn|tokens|palettes)\.css$/i
const coreTokenCssFile = /^(?:manaburn|tokens)\.css$/i
const markupFile = /\.(?:html?|jsx|tsx|vue|svelte)$/i
const scriptFile = /\.[cm]?[jt]sx?$/i
const markdownFile = /\.md$/i

export const RULE_FAMILIES = Object.freeze({
  core: Object.freeze(['focused-test', 'raw-color']),
  'ux-writing': Object.freeze([
    'ux-vague-cta',
    'ux-generic-error',
    'ux-unnamed-confirm',
    'ux-dead-empty-state',
  ]),
  'ui-slop': Object.freeze([
    'slop-emoji-tofu',
    'slop-tab-weight-shift',
    'slop-tab-strip-overflow',
    'slop-inline-hex',
  ]),
})

export const RULE_CATALOG = Object.freeze([
  Object.freeze({
    id: 'focused-test',
    family: 'core',
    title: 'Focused test call',
    summary: 'Blocks it.only, test.only, describe.only, fit and fdescribe in test suites.',
    fix: 'Remove .only / f-prefix so the full test suite executes in CI.',
    allowComment: null,
  }),
  Object.freeze({
    id: 'raw-color',
    family: 'core',
    title: 'Raw CSS hex color',
    summary: 'Flags raw 3/6-digit hex colors in CSS declarations outside --mb-* tokens.',
    fix: 'Replace with a semantic var(--mb-*) role token, or mark artwork with /* manaburn-allow-hex */.',
    allowComment: 'manaburn-allow-hex',
  }),
  Object.freeze({
    id: 'ux-vague-cta',
    family: 'ux-writing',
    title: 'Vague button or link label',
    summary: 'Flags vague CTAs (Submit, OK, Click here, Learn more) that hide the action or object.',
    fix: 'Name the concrete verb and target object (e.g., "Save palette", "Publish release").',
    allowComment: 'manaburn-allow-ux',
  }),
  Object.freeze({
    id: 'ux-generic-error',
    family: 'ux-writing',
    title: 'Recovery-free generic error',
    summary: 'Flags dead-end error copy ("Something went wrong", "An error occurred") with no next step.', // manaburn-allow-ux
    fix: 'State what failed and give a concrete recovery action (retry, check connection, edit input).',
    allowComment: 'manaburn-allow-ux',
  }),
  Object.freeze({
    id: 'ux-unnamed-confirm',
    family: 'ux-writing',
    title: 'Unnamed destructive confirmation',
    summary: 'Flags bare confirmations ("Are you sure?", "Delete this?") that omit what is affected.', // manaburn-allow-ux
    fix: 'Name the exact item and consequence (e.g., "Delete draft Q4 Plan?").',
    allowComment: 'manaburn-allow-ux',
  }),
  Object.freeze({
    id: 'ux-dead-empty-state',
    family: 'ux-writing',
    title: 'Dead empty state',
    summary: 'Flags bare empty messages ("No results", "No items") with no explanation or next action.',
    fix: 'Explain why the view is empty and guide the next step (clear filters or create an item).',
    allowComment: 'manaburn-allow-ux',
  }),
  Object.freeze({
    id: 'slop-emoji-tofu',
    family: 'ui-slop',
    title: 'Raw emoji or PUA tofu risk',
    summary: 'Flags Unicode emojis, dingbats and Private Use Area glyphs in UI markup and CSS content.',
    fix: 'Replace with a crisp inline SVG icon so headless Linux and every OS render identically.',
    allowComment: 'manaburn-allow-slop',
  }),
  Object.freeze({
    id: 'slop-tab-weight-shift',
    family: 'ui-slop',
    title: 'Font-weight shift on active tab',
    summary: 'Flags font-weight changes on active/selected tabs that cause sibling horizontal jitter.',
    fix: 'Keep font-weight constant across states and mark selection via color, underline, or ink bar.',
    allowComment: 'manaburn-allow-slop',
  }),
  Object.freeze({
    id: 'slop-tab-strip-overflow',
    family: 'ui-slop',
    title: 'Unbounded or clipped tab strip',
    summary: 'Flags horizontal tab strips that hide overflow (silent clip) or omit overflow-x: auto / wrap.',
    fix: 'Add overflow-x: auto; overscroll-behavior-x: contain; (or flex-wrap: wrap) so 390px screens never clip.',
    allowComment: 'manaburn-allow-slop',
  }),
  Object.freeze({
    id: 'slop-inline-hex',
    family: 'ui-slop',
    title: 'Raw inline hex bypassing --mb-* tokens',
    summary: 'Flags raw #hex colors in inline HTML/JSX style attributes, <style> blocks and non-token CSS.',
    fix: 'Move styling to a stylesheet using var(--mb-*) semantic tokens so Light and Dark both hold contrast.',
    allowComment: 'manaburn-allow-hex',
  }),
])

const VALID_FAMILIES = new Set(Object.keys(RULE_FAMILIES))

export function resolveFamilies(options) {
  if (!options) return new Set(['core'])
  const out = new Set()
  const raw = options.families ?? options.rules
  if (raw !== undefined) {
    const items = Array.isArray(raw) ? raw : String(raw).split(',')
    for (const item of items) {
      const name = String(item).trim().toLowerCase()
      if (!name) continue
      if (name === 'all') {
        for (const key of VALID_FAMILIES) out.add(key)
      } else if (VALID_FAMILIES.has(name)) {
        out.add(name)
      } else {
        throw new Error(`Unknown rule family "${name}". Expected one of: core, ux-writing, ui-slop, all.`)
      }
    }
  }
  if (options.all) {
    for (const key of VALID_FAMILIES) out.add(key)
  }
  if (options.core) out.add('core')
  if (options.uxWriting || options['ux-writing']) {
    out.add('core')
    out.add('ux-writing')
  }
  if (options.uiSlop || options['ui-slop']) {
    out.add('core')
    out.add('ui-slop')
  }
  return out.size ? out : new Set(['core'])
}

// Keep offsets and newlines intact for diagnostics, even across block comments.
const blank = text => text.replace(/[^\n]/g, ' ')
// Match comments before literals; a regex opener cannot start a comment.
const jsLiteral = /\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:\\[\s\S]|[^'\\])*'|"(?:\\[\s\S]|[^"\\])*"|`(?:\\[\s\S]|[^`\\])*`|(?<=[=(:,!;?{}[\n]|^)[ \t]*\/(?![*/])(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n[])+\/[dgimsuvy]*/g
const focus = /(?<![\w$])(?:(?:it|test|describe|suite|context|specify|bench|t)(?:\s*\.\s*\w+)*?\s*\.\s*only(?:\s*\.\s*each)?|fit|fdescribe)(?=\s*\()/g

function lineStartOf(source, index) {
  return source.lastIndexOf('\n', index)
}

function collectLineAllows(source, pattern) {
  const allowed = new Set()
  for (const match of source.matchAll(pattern)) {
    allowed.add(lineStartOf(source, match.index))
  }
  return allowed
}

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

const cssLiteral = /\/\*[\s\S]*?\*\/|'(?:\\[\s\S]|[^'\\])*'|"(?:\\[\s\S]|[^"\\])*"|\burl\(\s*(?![\s"'])(?:\\[\s\S]|[^)\\])*\)/gi
const hex = /(?<!\\)#(?:[\da-f]{6}|[\da-f]{3})(?![\w\\-]|[^\x00-\x7f])/gi

function scanCssHex(source, report, ruleName, baseOffset = 0, reportedHexOffsets = null) {
  const allowed = new Set()
  const css = source.replace(cssLiteral, (text, index) => {
    if (/^\/\*[ \t]*manaburn-allow-(?:hex|slop)[ \t]*\*\/$/.test(text)) {
      allowed.add(lineStartOf(source, index))
    }
    return blank(text)
  })
  for (const part of css.matchAll(/[^{};]+(?:[;{}]|$)/g)) {
    if (part[0].endsWith('{')) continue
    const declaration = /^\s*([\w-]+)\s*:/.exec(part[0])
    if (!declaration || declaration[1].startsWith('--mb-')) continue
    for (const color of part[0].matchAll(hex)) {
      const index = part.index + color.index
      const absIndex = baseOffset + index
      if (reportedHexOffsets?.has(absIndex)) continue
      if (!allowed.has(lineStartOf(source, index))) {
        reportedHexOffsets?.add(absIndex)
        report(absIndex, ruleName, `Replace ${color[0]} with a color token.`)
      }
    }
  }
}

function styles(source, report, reportedHexOffsets) {
  scanCssHex(source, report, 'raw-color', 0, reportedHexOffsets)
}

// --- Shift-left family: ux-writing ---

const uxAllowComment = /(?:\/\*[ \t]*manaburn-allow-(?:ux|vague-cta|error|confirm|empty)[ \t]*\*\/|\/\/[ \t]*manaburn-allow-(?:ux|vague-cta|error|confirm|empty)\b|<!--[ \t]*manaburn-allow-(?:ux|vague-cta|error|confirm|empty)[ \t]*-->)/g

const VAGUE_BUTTON_LABELS = new Set([
  'submit',
  'ok',
  'okay',
  'click here',
  'tap here',
  'press here',
  'here',
  'go',
  'yes',
  'proceed',
])

const VAGUE_LINK_LABELS = new Set([
  'click here',
  'tap here',
  'press here',
  'here',
  'learn more',
  'read more',
  'more info',
  'this link',
  'link',
])

const GENERIC_ERROR_RE = /\b(?:something went wrong|an?\s+(?:unexpected|unknown)\s+error\s+occurred|unknown\s+error|unexpected\s+error|operation\s+failed|request\s+failed|failed\s+to\s+load|error\s+loading|oops[!,.]?)\b/i
const ERROR_RECOVERY_RE = /\b(?:try\s+again|retry|reload|refresh|check\s+(?:your|the)|contact|reconnect|sign\s+in|log\s+in|clear\s+|reset\s+|verify\s+|offline|timed\s+out|permission|quota|invalid\s+|missing\s+|must\s+be|expected\s+|cannot\s+connect|network|press\s+|click\s+|choose\s+|select\s+|open\s+|switch\s+|re-?enter|inspect\s+)\b/i

const UNNAMED_CONFIRM_RE = /\b(?:are\s+you\s+sure(?:\s+you\s+want\s+to\s+(?:continue|proceed|delete(?:\s+this)?|remove(?:\s+this)?|do\s+this))?\s*\?|confirm\s+(?:this\s+)?action\s*\?|do\s+you\s+want\s+to\s+(?:continue|proceed)\s*\?|(?:delete|remove)\s+(?:this|item)\s*\?)/i
const CONFIRM_CALL_BARE_RE = /^\s*(?:are\s+you\s+sure(?:\s+you\s+want\s+to\s+(?:continue|proceed|delete(?:\s+this)?|remove(?:\s+this)?|do\s+this))?\s*\??|confirm(?:\s+this)?(?:\s+action|\s+delete)?\s*\??|proceed\s*\??|(?:delete|remove)\s+(?:this|item)\s*\??)\s*$/i

const DEAD_EMPTY_RE = /^(?:no\s+(?:results?|items?|data|records?|entries?|matches?|files?|messages?|tasks?|notifications?)(?:\s+found|\s+available|\s+yet)?|nothing\s+(?:here|to\s+show|found)(?:\s+yet)?|list\s+is\s+empty|0\s+(?:results?|items?))[.!]*$/i
const EMPTY_ACTION_CUE_RE = /\b(?:clear|create|add|adjust|try|import|filter|search|start|upload|connect|press|click|new\s+|reset|broaden|browse|invite)\b/i

function normalizeUiLabel(raw) {
  return raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.!?…>→]+$/g, '')
    .trim()
    .toLowerCase()
}

function stripHtmlNonVisible(source) {
  // Blank HTML comments, <script>...</script>, and <style>...</style> keeping exact offsets.
  return source
    .replace(/<!--[\s\S]*?-->/g, blank)
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, blank)
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, blank)
}

function checkUxText(text, index, source, allowed, report, context = 'text') {
  if (allowed.has(lineStartOf(source, index))) return
  const clean = text.replace(/\s+/g, ' ').trim()
  if (!clean) return

  if (GENERIC_ERROR_RE.test(clean) && !ERROR_RECOVERY_RE.test(clean)) {
    const snippet = clean.length > 56 ? clean.slice(0, 53) + '...' : clean
    report(index, 'ux-generic-error', `Generic recovery-free error "${snippet}". Explain what failed and offer a concrete next step.`)
    return
  }

  if (UNNAMED_CONFIRM_RE.test(clean) && !/\$\{[^}]+\}/.test(clean)) {
    const snippet = clean.length > 56 ? clean.slice(0, 53) + '...' : clean
    report(index, 'ux-unnamed-confirm', `Unnamed confirmation "${snippet}". Name the specific item and consequence.`)
    return
  }

  if (context === 'empty' && DEAD_EMPTY_RE.test(clean) && !EMPTY_ACTION_CUE_RE.test(clean)) {
    report(index, 'ux-dead-empty-state', `Dead empty state "${clean}". Explain why it is empty and guide the user to a next action.`)
  }
}

function scanMarkupUx(source, report, baseOffset = 0) {
  const allowed = collectLineAllows(source, uxAllowComment)
  const visible = stripHtmlNonVisible(source)

  // 1. Buttons: <button ...>label</button>
  for (const m of visible.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/gi)) {
    const label = normalizeUiLabel(m[2])
    if (VAGUE_BUTTON_LABELS.has(label) && !allowed.has(lineStartOf(source, m.index))) {
      const shown = m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
      report(baseOffset + m.index, 'ux-vague-cta', `Vague button label "${shown}". Name the verb and target object.`)
    }
  }

  // 2. Input buttons: <input type="submit|button" value="Submit">
  for (const m of visible.matchAll(/<input\b[^>]*>/gi)) {
    const tag = m[0]
    if (!/\btype\s*=\s*["'](?:submit|button)["']/i.test(tag)) continue
    const val = /\bvalue\s*=\s*["']([^"']*)["']/i.exec(tag)
    if (!val) continue
    const label = normalizeUiLabel(val[1])
    if (VAGUE_BUTTON_LABELS.has(label) && !allowed.has(lineStartOf(source, m.index))) {
      report(baseOffset + m.index + val.index, 'ux-vague-cta', `Vague button label "${val[1].trim()}". Name the verb and target object.`)
    }
  }

  // 3. Links: <a ...>Click here</a>
  for (const m of visible.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
    const label = normalizeUiLabel(m[2])
    if (VAGUE_LINK_LABELS.has(label) && !allowed.has(lineStartOf(source, m.index))) {
      const shown = m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
      report(baseOffset + m.index, 'ux-vague-cta', `Vague link label "${shown}". Describe the destination instead.`)
    }
  }

  // 4. Text inside common UI blocks for generic errors, unnamed confirms, and dead empty states
  for (const m of visible.matchAll(/<(p|div|span|li|td|h[1-6]|section|output|dialog)\b([^>]*)>([^<]+)<\/\1>/gi)) {
    const tag = m[1].toLowerCase()
    const attrs = m[2]
    const body = m[3]
    const trimmed = body.replace(/\s+/g, ' ').trim()
    if (!trimmed) continue
    const contentOffset = m.index + m[0].indexOf(m[3])

    // Check generic error & unnamed confirm on every text block
    checkUxText(trimmed, contentOffset, source, allowed, (idx, rule, msg) => report(baseOffset + idx, rule, msg), 'text')

    // Check dead empty state when text itself is a bare empty phrase and no sibling CTA sits right next to it
    if (DEAD_EMPTY_RE.test(trimmed) && !EMPTY_ACTION_CUE_RE.test(trimmed)) {
      const lookahead = visible.slice(m.index + m[0].length, m.index + m[0].length + 220)
      const hasNextAction = /<(?:button|a)\b/i.test(lookahead) && !/<\/(?:section|main|article|dialog|table)\b/i.test(lookahead.split(/<(?:button|a)\b/i)[0])
      const isOptionOrCode = tag === 'option' || /\brole\s*=\s*["']presentation["']/i.test(attrs)
      if (!hasNextAction && !isOptionOrCode && !allowed.has(lineStartOf(source, contentOffset))) {
        report(baseOffset + contentOffset, 'ux-dead-empty-state', `Dead empty state "${trimmed}". Explain why it is empty and guide the user to a next action.`)
      }
    }
  }
}

function scanScriptUx(source, report, baseOffset = 0) {
  const allowed = collectLineAllows(source, uxAllowComment)

  // Skip comments and regex literals, inspect string & template literals only.
  for (const m of source.matchAll(jsLiteral)) {
    const tok = m[0]
    if (tok.startsWith('//') || tok.startsWith('/*') || tok.startsWith('/')) continue
    const quote = tok[0]
    if (quote !== "'" && quote !== '"' && quote !== '`') continue
    const inner = tok.slice(1, -1)
    const idx = m.index
    if (allowed.has(lineStartOf(source, idx))) continue

    const before = source.slice(Math.max(0, idx - 64), idx)

    // 1. confirm("Are you sure?")
    if (/(?:window\.)?\bconfirm\s*\(\s*$/.test(before)) {
      if (CONFIRM_CALL_BARE_RE.test(inner) && !/\$\{[^}]+\}/.test(inner)) {
        report(baseOffset + idx, 'ux-unnamed-confirm', `Unnamed confirmation "${inner.trim()}". Name the specific item and consequence.`)
        continue
      }
    }

    // 2. Explicit CTA/button label properties
    if (/\b(?:buttonText|buttonLabel|ctaLabel|ctaText|submitLabel|confirmLabel|actionLabel)\s*[:=]\s*$/.test(before)) {
      const norm = normalizeUiLabel(inner)
      if (VAGUE_BUTTON_LABELS.has(norm)) {
        report(baseOffset + idx, 'ux-vague-cta', `Vague button label "${inner.trim()}". Name the verb and target object.`)
        continue
      }
    }

    // 3. Empty state defaults/assignments: empty(token, nextMessage = 'No results.') or emptyText = 'No items'
    const isEmptyContext = /(?:\bempty\s*\([^)]*$|(?:\b(?:emptyText|emptyMessage|emptyState|noResults|emptyLabel|defaultEmpty)\s*[:=]\s*$))/.test(before)
    if (isEmptyContext && DEAD_EMPTY_RE.test(inner.trim()) && !EMPTY_ACTION_CUE_RE.test(inner)) {
      report(baseOffset + idx, 'ux-dead-empty-state', `Dead empty state "${inner.trim()}". Explain why it is empty and guide the user to a next action.`)
      continue
    }

    // 4. Generic error or unnamed confirm string literals (skip internal regex/diagnostic templates)
    if (inner.length <= 240 && !inner.includes('\n')) {
      checkUxText(inner, idx, source, allowed, (i, rule, msg) => report(baseOffset + i, rule, msg), 'text')
    }
  }
}

function uxWriting(file, source, report) {
  const path = file.replaceAll('\\', '/')
  if (testFile.test(path)) return

  if (markdownFile.test(path)) {
    for (const block of source.matchAll(/```(html?|jsx|tsx)\r?\n([\s\S]*?)```/gi)) {
      const lang = block[1].toLowerCase()
      const bodyOffset = block.index + block[0].indexOf(block[2])
      scanMarkupUx(block[2], report, bodyOffset)
      if (lang === 'jsx' || lang === 'tsx') scanScriptUx(block[2], report, bodyOffset)
    }
    return
  }

  if (markupFile.test(path)) {
    scanMarkupUx(source, report, 0)
    // Also scan inline <script> blocks inside HTML/Vue/Svelte for confirm()/errors
    if (/\.(?:html?|vue|svelte)$/i.test(path)) {
      for (const s of source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) {
        const offset = s.index + s[0].indexOf(s[1])
        scanScriptUx(s[1], report, offset)
      }
    }
  }

  if (scriptFile.test(path)) {
    scanScriptUx(source, report, 0)
    // Also inspect HTML-bearing template literals in JS/TS modules (e.g. Workers/vanilla DOM).
    for (const tok of source.matchAll(jsLiteral)) {
      if (tok[0][0] === "`" && /<(?:button|a|input|p|div|span|section|dialog)/i.test(tok[0])) {
        scanMarkupUx(tok[0].slice(1, -1), report, tok.index + 1)
      }
    }
  }
}

// --- Shift-left family: ui-slop ---

const slopAllowComment = /(?:\/\*[ \t]*manaburn-allow-(?:slop|emoji|tab-weight|tab-overflow|hex)[ \t]*\*\/|\/\/[ \t]*manaburn-allow-(?:slop|emoji|tab-weight|tab-overflow|hex)\b|<!--[ \t]*manaburn-allow-(?:slop|emoji|tab-weight|tab-overflow|hex)[ \t]*-->)/g

// Supplementary emoji/pictographs, dingbats/misc symbols, VS16, and Private Use Area tofu ranges.
// Excludes standard Latin-1 punctuation (©, ®, ™) and standard typographic arrows (↔, →).
const EMOJI_OR_PUA_CLUSTER = /(?:[\u{1F000}-\u{1FAFF}\u2600-\u27BF\uE000-\uF8FF\u{F0000}-\u{FFFFD}\u{100000}-\u{10FFFD}](?:[\uFE0F\u200D][\u{1F000}-\u{1FAFF}\u2600-\u27BF\uFE0F]?)*)|\uFE0F/gu

function classifyGlyph(cluster) {
  const cp = cluster.codePointAt(0)
  if ((cp >= 0xE000 && cp <= 0xF8FF) || (cp >= 0xF0000 && cp <= 0xFFFFD) || (cp >= 0x100000 && cp <= 0x10FFFD)) {
    return { kind: 'PUA', code: 'U+' + cp.toString(16).toUpperCase().padStart(4, '0') }
  }
  return { kind: 'emoji', code: 'U+' + cp.toString(16).toUpperCase().padStart(4, '0') }
}

function scanEmojiInText(slice, allowed, report, baseOffset = 0, rootSource = slice) {
  for (const m of slice.matchAll(EMOJI_OR_PUA_CLUSTER)) {
    const absIndex = baseOffset + m.index
    if (allowed.has(lineStartOf(rootSource, absIndex))) continue
    const { kind, code } = classifyGlyph(m[0])
    report(absIndex, 'slop-emoji-tofu', `Raw ${kind} glyph (${code}) risks tofu boxes or OS drift. Replace with an inline SVG icon.`)
  }
}

const TAB_ITEM_SELECTOR_RE = /(?:\.(?:[\w-]+-)?tab(?:s-item|-item|-btn|-button|-link)?(?![a-z])|\[role\s*=\s*['"]?tab['"]?\]|\.mb-tabs\b|\.mb-segment\b)/i
const TAB_ACTIVE_STATE_RE = /(?:\.(?:is-)?active\b|:active\b|\[aria-selected\s*=\s*['"]?true['"]?\]|\[aria-current\b|\[data-active(?:\s*=\s*['"]?true['"]?)?\]|\[data-state\s*=\s*['"]?active['"]?\])/i
const TAB_STRIP_SELECTOR_RE = /(?:\.(?:[\w-]+-)?(?:tabs|tabbar|tablist|tabstrip|tab-bar|tab-list|tab-strip|tab-row|tab-nav|mb-tabs)(?![a-z])|\[role\s*=\s*['"]?tablist['"]?\])/i
const TAB_STRIP_NON_CONTAINER_RE = /(?:\s+(?:a|button|li|span|svg|\.(?:[\w-]+-)?tab(?![a-z]))\b|::(?:before|after)|:(?:hover|focus|active)|-panel\b|-content\b|-tabs-bar\b|-indicator\b|-ink\b)/i

function extractCssBlocks(cssText) {
  const blocks = []
  let i = 0
  const n = cssText.length
  const skipQuote = (quote) => {
    i++
    while (i < n && cssText[i] !== quote) {
      if (cssText[i] === '\\') i++
      i++
    }
    if (i < n) i++
  }
  while (i < n) {
    while (i < n && /\s/.test(cssText[i])) i++
    if (i >= n) break

    const start = i
    while (i < n && cssText[i] !== '{' && cssText[i] !== ';' && cssText[i] !== '}') {
      if (cssText[i] === '"' || cssText[i] === "'") skipQuote(cssText[i])
      else i++
    }
    if (i >= n) break
    if (cssText[i] === ';' || cssText[i] === '}') {
      i++
      continue
    }

    const header = cssText.slice(start, i).trim()
    const bodyStart = i + 1
    let depth = 1
    i++
    while (i < n && depth > 0) {
      if (cssText[i] === '"' || cssText[i] === "'") skipQuote(cssText[i])
      else {
        if (cssText[i] === '{') depth++
        else if (cssText[i] === '}') depth--
        i++
      }
    }
    const bodyEnd = i - 1
    const body = cssText.slice(bodyStart, bodyEnd)

    if (/^@(?:media|supports|layer|container)\b/i.test(header)) {
      // Recurse into conditional group rules preserving offsets
      for (const child of extractCssBlocks(body)) {
        blocks.push({
          selector: child.selector,
          selectorOffset: bodyStart + child.selectorOffset,
          body: child.body,
          bodyOffset: bodyStart + child.bodyOffset,
        })
      }
    } else if (!header.startsWith('@')) {
      blocks.push({ selector: header, selectorOffset: start, body, bodyOffset: bodyStart })
    }
  }
  return blocks
}

function scanCssSlop(cssSource, report, baseOffset = 0, { includeHex = false, reportedHexOffsets = null } = {}) {
  const allowed = collectLineAllows(cssSource, slopAllowComment)

  // Check CSS content:"..." strings for emoji / PUA tofu
  for (const m of cssSource.matchAll(cssLiteral)) {
    const tok = m[0]
    if (tok[0] === "'" || tok[0] === '"') {
      const before = cssSource.slice(Math.max(0, m.index - 24), m.index)
      if (/\bcontent\s*:\s*$/i.test(before)) {
        scanEmojiInText(tok, allowed, (idx, rule, msg) => report(baseOffset + idx, rule, msg), m.index, cssSource)
      }
    }
  }

  if (includeHex) {
    scanCssHex(cssSource, report, 'slop-inline-hex', baseOffset, reportedHexOffsets)
  }

  const stripped = cssSource.replace(/\/\*[\s\S]*?\*\//g, blank)
  const blocks = extractCssBlocks(stripped)

  // Track base tab font-weights and later overflow/wrap overrides by selector
  const baseTabWeights = new Map()
  const stripHasSafeOverflow = new Set()

  for (const block of blocks) {
    const selectors = block.selector.split(',').map(s => s.trim()).filter(Boolean)
    const fw = /\bfont-weight\s*:\s*([^;}\n]+)/i.exec(block.body)
    const hasSafeOverflow = /\bflex-wrap\s*:\s*wrap\b/i.test(block.body) || /\boverflow(?:-x)?\s*:\s*(?:auto|scroll)\b/i.test(block.body)
    for (const sel of selectors) {
      if (TAB_ITEM_SELECTOR_RE.test(sel) && !TAB_ACTIVE_STATE_RE.test(sel) && fw) {
        baseTabWeights.set(sel, fw[1].trim().toLowerCase())
      }
      if (hasSafeOverflow) stripHasSafeOverflow.add(sel)
    }
  }

  for (const block of blocks) {
    const selectors = block.selector.split(',').map(s => s.trim()).filter(Boolean)

    // 1. Font-weight shift on active tab
    const fwMatch = /\bfont-weight\s*:\s*([^;}\n]+)/i.exec(block.body)
    if (fwMatch) {
      const weightVal = fwMatch[1].trim().toLowerCase()
      const fwAbsIndex = baseOffset + block.bodyOffset + fwMatch.index
      if (weightVal !== 'inherit' && !allowed.has(lineStartOf(cssSource, block.bodyOffset + fwMatch.index))) {
        const activeTabSel = selectors.find(sel => TAB_ITEM_SELECTOR_RE.test(sel) && TAB_ACTIVE_STATE_RE.test(sel))
        if (activeTabSel) {
          const baseKey = activeTabSel.replace(TAB_ACTIVE_STATE_RE, '').trim()
          const baseWeight = baseTabWeights.get(baseKey)
          if (!baseWeight || baseWeight !== weightVal) {
            report(
              fwAbsIndex,
              'slop-tab-weight-shift',
              `Changing font-weight on active tab "${activeTabSel}" causes horizontal layout jitter. Keep weight constant and use color or border instead.`,
            )
          }
        }
      }
    }

    // 2. Narrow tab strip overflow / hidden clip check
    const containerSel = selectors.find(sel =>
      TAB_STRIP_SELECTOR_RE.test(sel) &&
      !TAB_STRIP_NON_CONTAINER_RE.test(sel) &&
      !/scroll\s*>\s*/i.test(sel),
    )
    if (containerSel) {
      const body = block.body
      if (/\bflex-direction\s*:\s*column\b/i.test(body)) continue
      const hiddenMatch = /\boverflow(?:-x)?\s*:\s*(?:hidden|clip)\b/i.exec(body)
      if (hiddenMatch) {
        const idx = block.bodyOffset + hiddenMatch.index
        if (!allowed.has(lineStartOf(cssSource, idx))) {
          report(
            baseOffset + idx,
            'slop-tab-strip-overflow',
            `Tab strip "${containerSel}" hides overflow and silently clips tabs on narrow viewports. Use overflow-x: auto or flex-wrap: wrap.`,
          )
        }
        continue
      }

      const isHorizontalStrip = /\bdisplay\s*:\s*(?:inline-)?flex\b/i.test(body) || /\bwhite-space\s*:\s*nowrap\b/i.test(body)
      const hasWrap = /\bflex-wrap\s*:\s*wrap\b/i.test(body)
      const hasScroll = /\boverflow(?:-x)?\s*:\s*(?:auto|scroll)\b/i.test(body)
      if (isHorizontalStrip && !hasWrap && !hasScroll && !stripHasSafeOverflow.has(containerSel)) {
        if (!allowed.has(lineStartOf(cssSource, block.selectorOffset))) {
          report(
            baseOffset + block.selectorOffset,
            'slop-tab-strip-overflow',
            `Horizontal tab strip "${containerSel}" lacks overflow-x: auto or flex-wrap: wrap and risks overflowing 390px viewports.`,
          )
        }
      }
    }
  }
}

function scanInlineStyleHex(slice, allowed, report, baseOffset = 0, rootSource = slice) {
  // HTML inline attribute: style="color: #fff; background: #123456"
  for (const attr of slice.matchAll(/(?<![\w$-])style\s*=\s*(["'])([\s\S]*?)\1/gi)) {
    const val = attr[2]
    const valOffset = attr.index + attr[0].indexOf(val)
    for (const color of val.matchAll(hex)) {
      const absIndex = baseOffset + valOffset + color.index
      if (!allowed.has(lineStartOf(rootSource, absIndex))) {
        report(absIndex, 'slop-inline-hex', `Inline hex ${color[0]} bypasses --mb-* tokens. Use a var(--mb-*) semantic token in CSS.`)
      }
    }
  }

  // JSX style={{ color: '#fff', backgroundColor: "#112233" }}
  for (const jsx of slice.matchAll(/(?<![\w$-])style\s*=\s*\{\{([\s\S]*?)\}\}/gi)) {
    const body = jsx[1]
    const bodyOffset = jsx.index + jsx[0].indexOf(body)
    for (const str of body.matchAll(/(['"`])([^'"`]*)\1/g)) {
      const inner = str[2]
      const innerOffset = bodyOffset + str.index + 1
      for (const color of inner.matchAll(hex)) {
        const absIndex = baseOffset + innerOffset + color.index
        if (!allowed.has(lineStartOf(rootSource, absIndex))) {
          report(absIndex, 'slop-inline-hex', `Inline JSX hex ${color[0]} bypasses --mb-* tokens. Use a var(--mb-*) semantic token.`)
        }
      }
    }
  }
}

function uiSlop(file, source, report, reportedHexOffsets) {
  const path = file.replaceAll('\\', '/')
  if (testFile.test(path)) return

  if (cssFile.test(path)) {
    const includeHex = !tokenCssFile.test(path.split('/').pop())
    scanCssSlop(source, report, 0, { includeHex, reportedHexOffsets })
    return
  }

  if (markdownFile.test(path)) {
    for (const block of source.matchAll(/```(html?|css|jsx|tsx)\r?\n([\s\S]*?)```/gi)) {
      const lang = block[1].toLowerCase()
      const bodyOffset = block.index + block[0].indexOf(block[2])
      if (lang === 'css') {
        scanCssSlop(block[2], report, bodyOffset, { includeHex: true, reportedHexOffsets })
      } else {
        const allowed = collectLineAllows(block[2], slopAllowComment)
        scanEmojiInText(stripHtmlNonVisible(block[2]), allowed, (idx, rule, msg) => report(bodyOffset + idx, rule, msg), 0, block[2])
        scanInlineStyleHex(block[2], allowed, (idx, rule, msg) => report(bodyOffset + idx, rule, msg), 0, block[2])
      }
    }
    return
  }

  if (markupFile.test(path)) {
    const allowed = collectLineAllows(source, slopAllowComment)

    // 1. Raw emoji/PUA in visible markup
    scanEmojiInText(stripHtmlNonVisible(source), allowed, report, 0)

    const noScriptOrComment = /\.(?:html?|vue|svelte)$/i.test(path)
      ? source.replace(/<!--[\s\S]*?-->/g, blank).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, blank)
      : source

    // 2. Inline HTML/JSX hex colors bypassing --mb-* tokens (excluding <script> strings & comments)
    scanInlineStyleHex(noScriptOrComment, allowed, report, 0, source)

    // 3. Inline <style> blocks inside HTML/Vue/Svelte (excluding <script> strings & comments)
    if (/\.(?:html?|vue|svelte)$/i.test(path)) {
      for (const block of noScriptOrComment.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) {
        const cssBody = block[1]
        const cssOffset = block.index + block[0].indexOf(cssBody)
        scanCssSlop(cssBody, report, cssOffset, { includeHex: true, reportedHexOffsets })
      }
      // Also scan inline <script> template strings for raw emoji/PUA
      for (const s of source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) {
        const jsBody = s[1]
        const jsOffset = s.index + s[0].indexOf(jsBody)
        const jsAllowed = collectLineAllows(jsBody, slopAllowComment)
        for (const tok of jsBody.matchAll(jsLiteral)) {
          if (tok[0][0] === "'" || tok[0][0] === '"' || tok[0][0] === '`') {
            scanEmojiInText(tok[0], jsAllowed, (idx, rule, msg) => report(jsOffset + idx, rule, msg), tok.index, jsBody)
          }
        }
      }
    }
    return
  }

  if (scriptFile.test(path)) {
    const allowed = collectLineAllows(source, slopAllowComment)
    for (const tok of source.matchAll(jsLiteral)) {
      if (tok[0][0] === "'" || tok[0][0] === '"' || tok[0][0] === '`') {
        scanEmojiInText(tok[0], allowed, report, tok.index, source)
      }
    }
  }
}

// --- Original-Can-Win Visual Gate (Wave 2 E6 commit-best contract) ---

const DEFAULT_GATE_POLICY = Object.freeze({
  maxVisionDefectProb: 0.15,
  minVisionImprovement: 0.10,
  maxTabShiftPx: 0.5,
  minTouchTargetPx: 44,
})

function mechanicalIssues(snapshot, policy) {
  const issues = []
  if ((snapshot.staticErrors ?? 0) > 0) issues.push(`static-lint:${snapshot.staticErrors}`)
  if ((snapshot.consoleErrors ?? 0) > 0) issues.push(`console-errors:${snapshot.consoleErrors}`)
  if ((snapshot.cspErrors ?? 0) > 0) issues.push(`csp-errors:${snapshot.cspErrors}`)
  if ((snapshot.overflowPx ?? 0) > 0) issues.push(`overflow:${snapshot.overflowPx}px`)
  if ((snapshot.clippedTabs ?? 0) > 0) issues.push(`clipped-tabs:${snapshot.clippedTabs}`)
  if ((snapshot.tabShiftPx ?? 0) > policy.maxTabShiftPx) issues.push(`tab-shift:${snapshot.tabShiftPx}px`)
  if ((snapshot.tofuCount ?? 0) > 0) issues.push(`tofu-glyphs:${snapshot.tofuCount}`)
  if ((snapshot.contrastFails ?? 0) > 0) issues.push(`contrast-fails:${snapshot.contrastFails}`)
  if (snapshot.minTargetPx !== undefined && snapshot.minTargetPx < policy.minTouchTargetPx) {
    issues.push(`small-target:${snapshot.minTargetPx}px`)
  }
  return issues
}

function visionPeakDefect(snapshot) {
  if (typeof snapshot.visionDefectProb === 'number') return snapshot.visionDefectProb
  if (snapshot.visionDefects && typeof snapshot.visionDefects === 'object') {
    const vals = Object.values(snapshot.visionDefects).filter(v => typeof v === 'number')
    return vals.length ? Math.max(...vals) : 0
  }
  return 0
}

/**
 * Pure Original-Can-Win commit-best visual gate (from Wave 2 E6).
 * Pairs deterministic static + Chrome DOM checks with optional blind vision probabilities
 * (e.g. google/gemini-decision-2) so clean baselines experience 0% false-positive churn.
 */
export function evaluateVisualGate({ baseline, candidate, policy = {} }) {
  const cfg = { ...DEFAULT_GATE_POLICY, ...policy }
  const baseIssues = mechanicalIssues(baseline ?? {}, cfg)
  const candIssues = mechanicalIssues(candidate ?? {}, cfg)
  const baseVision = visionPeakDefect(baseline ?? {})
  const candVision = visionPeakDefect(candidate ?? {})
  const visionDelta = Number((baseVision - candVision).toFixed(4))

  const baseClean = baseIssues.length === 0 && baseVision <= cfg.maxVisionDefectProb
  const candClean = candIssues.length === 0 && candVision <= cfg.maxVisionDefectProb

  // Reject any candidate that introduces mechanical regressions
  const newMechanical = candIssues.filter(issue => !baseIssues.includes(issue))
  if (candIssues.length > baseIssues.length || (baseIssues.length === 0 && candIssues.length > 0)) {
    return {
      winner: 'original',
      verdict: baseClean ? 'KEEP_ORIGINAL' : 'BLOCK_BOTH',
      reasons: [`Candidate introduced mechanical regression(s): ${newMechanical.join(', ') || candIssues.join(', ')}.`],
      baseline: { mechanicalIssues: baseIssues, visionPeakDefect: baseVision, clean: baseClean },
      candidate: { mechanicalIssues: candIssues, visionPeakDefect: candVision, clean: candClean },
      delta: { mechanicalFixed: baseIssues.length - candIssues.length, visionDrop: visionDelta },
    }
  }

  // Reject any candidate that worsens blind vision defect probability materially
  if (candVision > baseVision + 0.03) {
    return {
      winner: 'original',
      verdict: baseClean ? 'KEEP_ORIGINAL' : 'BLOCK_BOTH',
      reasons: [`Candidate increased blind vision defect probability (${baseVision.toFixed(3)} -> ${candVision.toFixed(3)}).`],
      baseline: { mechanicalIssues: baseIssues, visionPeakDefect: baseVision, clean: baseClean },
      candidate: { mechanicalIssues: candIssues, visionPeakDefect: candVision, clean: candClean },
      delta: { mechanicalFixed: baseIssues.length - candIssues.length, visionDrop: visionDelta },
    }
  }

  // Original-Can-Win guard: clean baseline stays untouched unless candidate delivers strict non-trivial gain
  if (baseClean && visionDelta < cfg.minVisionImprovement) {
    return {
      winner: 'original',
      verdict: 'KEEP_ORIGINAL',
      reasons: ['Baseline already passes mechanical and blind vision gates; Original-Can-Win blocks unnecessary churn.'],
      baseline: { mechanicalIssues: baseIssues, visionPeakDefect: baseVision, clean: baseClean },
      candidate: { mechanicalIssues: candIssues, visionPeakDefect: candVision, clean: candClean },
      delta: { mechanicalFixed: 0, visionDrop: visionDelta },
    }
  }

  // Candidate fixed mechanical defects or meaningfully lowered visual defect probability with no regressions
  if (candIssues.length < baseIssues.length || visionDelta >= cfg.minVisionImprovement) {
    const reasons = []
    if (candIssues.length < baseIssues.length) {
      reasons.push(`Fixed ${baseIssues.length - candIssues.length} mechanical defect(s).`)
    }
    if (visionDelta >= cfg.minVisionImprovement) {
      reasons.push(`Reduced blind vision peak defect probability by ${visionDelta.toFixed(3)} (${baseVision.toFixed(3)} -> ${candVision.toFixed(3)}).`)
    }
    return {
      winner: 'candidate',
      verdict: candClean ? 'ADOPT_CANDIDATE' : 'ADOPT_PARTIAL',
      reasons,
      baseline: { mechanicalIssues: baseIssues, visionPeakDefect: baseVision, clean: baseClean },
      candidate: { mechanicalIssues: candIssues, visionPeakDefect: candVision, clean: candClean },
      delta: { mechanicalFixed: baseIssues.length - candIssues.length, visionDrop: visionDelta },
    }
  }

  return {
    winner: 'original',
    verdict: baseClean ? 'KEEP_ORIGINAL' : 'BLOCK_BOTH',
    reasons: ['Candidate did not improve upon baseline defects; Original wins.'],
    baseline: { mechanicalIssues: baseIssues, visionPeakDefect: baseVision, clean: baseClean },
    candidate: { mechanicalIssues: candIssues, visionPeakDefect: candVision, clean: candClean },
    delta: { mechanicalFixed: baseIssues.length - candIssues.length, visionDrop: visionDelta },
  }
}

// --- File dispatch & public check() / supports() ---

function coreChecker(file) {
  const path = file.replaceAll('\\', '/')
  if (testFile.test(path)) return tests
  if (cssFile.test(file) && !coreTokenCssFile.test(path.split('/').pop())) return styles
  return null
}

export function supports(file, options) {
  const families = resolveFamilies(options)
  const path = file.replaceAll('\\', '/')
  if (families.has('core') && coreChecker(file)) return true
  if (families.has('ux-writing') && !testFile.test(path) && (markupFile.test(path) || scriptFile.test(path) || markdownFile.test(path))) {
    return true
  }
  if (families.has('ui-slop') && !testFile.test(path) && (cssFile.test(path) || markupFile.test(path) || scriptFile.test(path) || markdownFile.test(path))) {
    return true
  }
  return false
}

export function check(file, source, options) {
  const families = resolveFamilies(options)
  const rawFindings = []
  const reportedHexOffsets = new Set()
  const report = (index, rule, message) => {
    rawFindings.push({ index, rule, message })
  }

  if (families.has('core')) {
    coreChecker(file)?.(source, report, reportedHexOffsets)
  }
  if (families.has('ux-writing')) {
    uxWriting(file, source, report)
  }
  if (families.has('ui-slop')) {
    uiSlop(file, source, report, reportedHexOffsets)
  }

  rawFindings.sort((a, b) => a.index - b.index || a.rule.localeCompare(b.rule))

  // Compute 1-based line and column in a single linear pass.
  const findings = []
  let line = 1
  let start = 0
  let newline = source.indexOf('\n')
  for (const { index, rule, message } of rawFindings) {
    while (newline !== -1 && newline < index) {
      line++
      start = newline + 1
      newline = source.indexOf('\n', start)
    }
    findings.push({ file, line, column: index - start + 1, rule, message })
  }
  return findings
}
