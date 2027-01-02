// The tells of a generated interface, as checks. manaburn-audit --strict runs these over
// an app's sources, design/ included, and over the rendered page. Each one needs the whole
// pattern before it speaks: a pulse is fine on a skeleton, and a small button on a mouse-only screen.
import { blank, cssLiteral, testFile } from './lint.mjs'

const MESSAGE = {
  pulse: 'A dot that pulses says nothing about the work. Show the state with a shape and a word: .mb-rail-track-state, .mb-badge or a real reading.',
  figures: 'These digits can change width as they count. Keep font-variant-numeric: tabular-nums, or set them in var(--mb-mono).',
  ampersand: 'Name one destination, or write “and”. An ampersand in navigation joins two places that should be one or two.',
  target: 'A primary button needs 44px under a thumb. Keep var(--mb-tap), or shrink it only inside @media (pointer: fine).',
}
const px = value => { const m = /^(-?[\d.]+)(px|rem)$/.exec(value.trim()); return m ? m[1] * (m[2] === 'rem' ? 16 : 1) : NaN }
const words = text => text.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z0-9]+/)

// ---- Stylesheets --------------------------------------------------------------
const BEATS = /(?:^|[;{\s])(?:opacity|scale|box-shadow|filter)\s*:|transform\s*:[^;}]*scale/i
const BEAT_NAMES = /^(?:pulse|pulsing|ping|blink|blinking|breathe|breathing|throb|beacon|glow|heartbeat)$/
const DOT_NAMES = /^(?:dot|dots|ping|pulse|beacon|blip|live|led|indicator)$/
const COUNTERS = /^(?:counter|count|timer|elapsed|stopwatch|countdown|telemetry|ticker|latency|uptime|metric|kpi)$/
const PRIMARY = /^button(?![\w-])|\.mb-(?:pill|key)(?![\w-])|\[type=["']?submit|\.(?:[\w-]+-)?(?:btn|button|cta|submit)(?:-(?:primary|secondary|accent|main|solid|sm|md|lg))?(?![\w-])/i
const ROUND = /^(?:50%|100%|9{3,}px|999rem|var\(--mb-pill-radius\))$/
// A rule only a mouse or a wide screen ever sees.
const DESKTOP = /@media[^{]*(?:\(\s*(?:any-)?pointer\s*:\s*fine|\(\s*(?:min-width\s*:\s*|width\s*>=?\s*)(?:(?:[5-9]\d\d|\d{4,})px|(?:3[2-9]|[4-9]\d|\d{3,})(?:\.\d+)?r?em))/i

/** Names of keyframes that only fade, grow or glow in place. */
export function pulseNames(css) {
  const found = new Set()
  for (const { 1: name, 2: body } of css.replace(/\/\*[\s\S]*?\*\//g, blank).matchAll(/@(?:-webkit-)?keyframes\s+([\w-]+)\s*\{((?:[^{}]|\{[^{}]*\})*)\}/g)) if (BEATS.test(body)) found.add(name)
  return found
}

function sheet(source, report, pulses) {
  // Keep attribute values: [type='submit'] is a selector worth reading.
  const css = source.replace(cssLiteral, text => /^['"][\w-]*['"]$/.test(text) ? text : blank(text)), open = []
  for (const part of css.matchAll(/[^{};]*[;{}]|[^{};]+$/g)) {
    const end = part[0].at(-1), lead = part[0].length - part[0].trimStart().length
    if (end === '{') { open.push({ selector: part[0].slice(0, -1).trim(), set: new Map() }); continue }
    const declaration = /^\s*(-?-?[a-z][\w-]*)\s*:\s*([\s\S]*?)\s*(?:!important\s*)?[;}]?$/i.exec(part[0])
    if (declaration) open.at(-1)?.set.set(declaration[1].toLowerCase(), { value: declaration[2], index: part.index + lead })
    if (end === '}') judge(open.pop(), open)
  }
  function judge(rule, around) {
    if (!rule || rule.selector.startsWith('@')) return
    const get = name => rule.set.get(name)?.value.toLowerCase() ?? ''
    const last = rule.selector.split(',').map(part => part.trim().split(/[\s>+~]+/).at(-1) ?? ''), names = words(last.join(' ').replace(/::?[\w-]+(?:\([^)]*\))?/g, ' '))

    const loop = rule.set.get('animation') ?? rule.set.get('animation-name')
    if (loop && /\binfinite\b/i.test(get('animation') + ' ' + get('animation-iteration-count'))) {
      const beats = loop.value.split(/[\s,()]+/).some(word => pulses.has(word) || words(word).some(piece => BEAT_NAMES.test(piece)))
      const size = Math.max(...['width', 'inline-size', 'height', 'block-size'].map(name => px(get(name))).filter(Number.isFinite))
      // A size this can't read, such as 3em or none at all, is left to the rendered check.
      const small = size > 0 && size <= 24
      const dot = small && (ROUND.test(get('border-radius')) || names.some(name => DOT_NAMES.test(name))) || names.some(name => name === 'dot' || name === 'dots' || name === 'beacon')
      if (beats && dot) report(loop.index, 'slop/pulsing-dot', MESSAGE.pulse)
    }

    if (names.some(name => COUNTERS.test(name)) && !/tabular-nums|--mb-figures/.test(get('font-variant-numeric')) && !/tnum/.test(get('font-feature-settings'))) {
      // The font shorthand quietly resets the figures it inherits.
      const font = rule.set.get('font'), figures = rule.set.get('font-variant-numeric')
      const mono = /mono/i.test(get('font') + get('font-family'))
      if (figures && /^(?:normal|proportional-nums)$/i.test(figures.value)) report(figures.index, 'type/tabular-figures', MESSAGE.figures)
      else if (font && !mono && !/^(?:inherit|unset|revert|revert-layer)$/i.test(font.value)) report(font.index, 'type/tabular-figures', MESSAGE.figures)
    }

    if (around.some(outer => DESKTOP.test(outer.selector))) return
    const tap = rule.set.get('--mb-tap')
    if (tap && px(tap.value) < 44) report(tap.index, 'mobile/touch-target', `--mb-tap: ${tap.value} shrinks every control at once. ${MESSAGE.target}`)
    if (last.some(part => PRIMARY.test(part))) for (const name of ['height', 'block-size', 'min-height', 'min-block-size', 'max-height', 'max-block-size']) {
      const held = rule.set.get(name), size = held && px(held.value)
      // min-height: 0 undoes a floor for a reason of its own; the rendered check measures the result.
      if (size > 0 && size < 44) report(held.index, 'mobile/touch-target', `${name}: ${held.value}. ${MESSAGE.target}`)
    }
  }
}

// ---- Markup and scripts ---------------------------------------------------------
const JOINED = /\s(?:&|&amp;|&#38;)\s/
const attributes = '(?:[^<>"\'{}]|"[^"]*"|\'[^\']*\'|\\{(?:[^{}]|\\{[^{}]*\\})*\\})*'

/** Tailwind sizes of 24px or less. A round skeleton for a face or a line of text is larger. */
function tiny(classes) {
  const sizes = classes.map(name => /^(?:w|h|size)-(.+)$/.exec(name)?.[1]).filter(Boolean)
  return sizes.length > 0 && sizes.every(size => (size === 'px' ? 1 : size[0] === '[' ? px(size.slice(1, -1)) : size * 4) <= 24)
}

function markup(source, report) {
  for (const nav of source.matchAll(new RegExp(`<nav\\b(${attributes})>([\\s\\S]*?)</nav\\s*>`, 'gi'))) {
    if (/breadcrumb|footer/i.test(nav[1])) continue
    const start = nav.index + nav[0].indexOf('>', 4 + nav[1].length) + 1
    for (const text of nav[2].matchAll(/>([^<>{}]*)(?=<)/g)) if (JOINED.test(text[1])) report(start + text.index + 1 + text[1].search(JOINED) + 1, 'copy/nav-ampersand', MESSAGE.ampersand)
  }
  for (const tag of source.matchAll(new RegExp(`<([a-z][\\w.]*)\\b(${attributes})/?>`, 'gi'))) {
    const worn = /\sclass(?:Name)?\s*=\s*(?:"([^"]*)"|'([^']*)'|\{\s*["'`]([^"'`]*)["'`]\s*\})/.exec(tag[2])?.slice(1).find(Boolean)
    if (!worn) continue
    const classes = worn.split(/\s+/), at = tag.index + tag[0].indexOf(worn)
    if (classes.includes('animate-ping') || classes.includes('animate-pulse') && classes.includes('rounded-full') && tiny(classes)) report(at, 'slop/pulsing-dot', MESSAGE.pulse)
    // Tailwind counts in quarters of a rem. A variant such as md: applies somewhere else.
    const small = /^button$/i.test(tag[1]) && classes.find(name => /^(?:min-h|h|size)-(?:\d|10)(?:\.5)?$/.test(name) && !/-0$/.test(name))
    if (small) report(at, 'mobile/touch-target', `${small} is ${small.split('-').at(-1) * 4}px. ${MESSAGE.target}`)
  }
}

/** A list of destinations written as data: const nav = [{ label: 'Runs & logs', href: '/runs' }]. */
function destinations(source, report) {
  for (const list of source.matchAll(/\b(?:const|let|var)\s+(\w+)\s*(?::[^=\n]+)?=\s*\[((?:[^[\]]|\[[^[\]]*\])*)\]/g)) {
    if (!words(list[1]).some(word => /^(?:nav|navigation|menu|tabs|routes)$/.test(word))) continue
    for (const label of list[2].matchAll(/\b(?:label|name|title|text)\s*:\s*(['"`])((?:\\.|(?!\1)[^\\])*)\1/g)) {
      if (JOINED.test(label[2])) report(list.index + list[0].length - 1 - list[2].length + label.index, 'copy/nav-ampersand', MESSAGE.ampersand)
    }
  }
}

/** Read one file for the patterns above. `pulses` holds keyframe names from the whole app. */
export function checkSlop(path, source, report, { pulses = pulseNames(source) } = {}) {
  if (testFile.test(path)) return
  if (/\.(?:css|scss|sass|less|pcss)$/i.test(path)) return sheet(source, report, pulses)
  if (/\.(?:html?|vue|svelte|astro|tmpl|gohtml|ejs|hbs|liquid|njk)$/i.test(path)) {
    const text = source.replace(/<!--[\s\S]*?-->/g, blank)
    for (const style of text.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi)) sheet(style[1], (index, ...fault) => report(style.index + style[0].indexOf('>') + 1 + index, ...fault), pulses)
    return markup(text.replace(/(<(style|script|pre|code)\b[^>]*>)([\s\S]*?)(?=<\/\2\s*>)/gi, (_, tag, name, body) => tag + blank(body)), report)
  }
  if (!/\.[cm]?[jt]sx?$/i.test(path) || /\.d\.[cm]?ts$/i.test(path)) return
  const code = source.replace(/\/\*[\s\S]*?\*\/|(?<![:'"`\w])\/\/[^\n]*/g, blank)
  markup(code, report)
  destinations(code, report)
  for (const css of code.matchAll(/`([^`]*)`/g)) if (/\{[^{}]*:/.test(css[1]) && !/<[a-z]/i.test(css[1])) sheet(css[1].replace(/\$\{[^{}]*\}/g, blank), (index, ...fault) => report(css.index + 1 + index, ...fault), pulses)
}

// ---- The rendered page ------------------------------------------------------------
/** Runs in the page, so it stands alone. Returns findings shaped like the audit's own. */
export function inspectSlop() {
  const findings = []
  const selector = el => el.id ? '#' + CSS.escape(el.id) : !el.parentElement ? el.localName
    : selector(el.parentElement) + ' > ' + el.localName + ':nth-child(' + (Array.prototype.indexOf.call(el.parentElement.children, el) + 1) + ')'
  const fail = (el, rule, message) => findings.push({ rule, selector: selector(el), message })
  const shown = el => el.checkVisibility({ opacityProperty: false, visibilityProperty: true })

  // A small round thing, looping for ever, that only fades, grows or glows.
  const caught = new Set()
  for (const run of document.getAnimations()) {
    const el = run.effect?.target, timing = run.effect?.getComputedTiming()
    if (!el || caught.has(el) || !(timing.iterations > 20) || !shown(el)) continue
    const frames = run.effect.getKeyframes(), varies = name => new Set(frames.map(frame => frame[name]).filter(value => value !== undefined)).size > 1
    const grows = frames.some(frame => /scale|matrix/.test(frame.transform ?? '')) && varies('transform')
    if (!grows && !['opacity', 'scale', 'boxShadow', 'filter', 'r'].some(varies)) continue
    const css = getComputedStyle(el, run.effect.pseudoElement), round = el.matches('circle,ellipse')
    const width = round ? el.getBBox().width : parseFloat(css.width), height = round ? el.getBBox().height : parseFloat(css.height)
    const corner = parseFloat(css.borderTopLeftRadius) * (css.borderTopLeftRadius.endsWith('%') ? width / 100 : 1)
    if (!(width > 0 && width <= 24 && Math.abs(width - height) <= 2) || !round && corner < width / 2 - .5) continue
    caught.add(el)
    fail(el, 'slop/pulsing-dot', Math.round(width) + 'px dot pulsing for ever. Show the state with a shape and a word instead')
  }

  // Digits on their own that count, clock or measure must all be one width.
  const pen = document.createElement('canvas').getContext('2d')
  const counts = /(?:^|[-_\s])(?:counter|count|timer|elapsed|stopwatch|countdown|telemetry|ticker|latency|uptime|metric|kpi)(?:$|[-_\s])/i
  const reading = /^[~≈+−-]?[$€£]?\d[\d.,:\s/]*(?:ms|[smhdkx%]|[KMGT]B|fps|tok\/s)?$/i
  for (const el of document.body.querySelectorAll('*')) {
    if (el.childElementCount || !reading.test(el.textContent.trim()) || !shown(el) || el.closest('svg,code,pre,input,textarea')) continue
    if (!el.matches('output,time,[role=timer],[data-counter]') && !el.closest('[aria-live]:not([aria-live=off]),[role=timer],[role=status]') && ![el, el.parentElement].some(node => counts.test(node.getAttribute('class') ?? ''))) continue
    const css = getComputedStyle(el)
    if (css.fontVariantNumeric.includes('tabular-nums') || /tnum/.test(css.fontFeatureSettings)) continue
    pen.font = [css.fontStyle, css.fontWeight, css.fontSize, css.fontFamily].join(' ')
    if (Math.abs(pen.measureText('1111').width - pen.measureText('8888').width) > .5) fail(el, 'type/tabular-figures', '“' + el.textContent.trim().slice(0, 20) + '” will jitter as it counts. Set font-variant-numeric: tabular-nums')
  }

  for (const el of document.querySelectorAll(':is(nav,[role=navigation],.mb-rail,.mb-tabs,.mb-view-tabs) :is(a,button)')) {
    if (el.closest('footer,[role=contentinfo],[aria-label*=breadcrumb i]') || !shown(el)) continue
    const label = el.textContent.trim().replace(/\s+/g, ' ')
    if (/\s&\s/.test(label)) fail(el, 'copy/nav-ampersand', '“' + label.slice(0, 40) + '”. Name one destination, or write “and”')
  }
  return findings
}
