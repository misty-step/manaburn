// @ts-check
// Strict consumer source policy. Feature CSS arranges components, never skins
// them. Use a positive list so new CSS properties don't open styling holes.
const layout = /^(?:display|position|order|float|clear|box-sizing|overflow(?:-[xy])?|(?:grid|flex|align|justify|place)(?:-[a-z-]+)?|(?:min-|max-)?(?:width|height|inline-size|block-size)|aspect-ratio|z-index)$/
const spacing = /^(?:(?:scroll-)?(?:margin|padding|inset)(?:-[a-z-]+)?|(?:grid-)?(?:(?:column|row)-)?gap|top|bottom|left|right)$/
const step = /^(?:0|auto|var\(\s*--mb-(?:space-(?:[1-6]|8|12)|gap-(?:fact|label|siblings|groups|sections|regions)|gutter|inset-(?:compact|regular|roomy)|card-padding|quiet-inset)\s*\))$/

function stylesheet(source, report) {
  for (const match of source.matchAll(/[^{};]+(?=[{};]|$)/g)) {
    const part = match[0].trim()
    if (!part || source[match.index + match[0].length] === '{') continue
    if (/^@import\s+(?:url\(\s*)?["']?(?:\/?(?:\.{1,2}\/)*design\/|\/?manaburn\/|@misty-step\/manaburn\/)\w/.test(part)) continue
    const index = match.index + match[0].indexOf(part)
    const name = part.split(':', 1)[0].trim().toLowerCase()
    const value = part.slice(part.indexOf(':') + 1).trim().replace(/var\(\s*(--[\w-]+)\s*\)/g, 'var($1)')
    if (color.test(value)) report(index, colorMessage)
    else if (spacing.test(name)) {
      if (!value.split(/\s+/).every(token => step.test(token))) report(index, `Use Manaburn spacing tokens for ${name}.`)
    } else if (!layout.test(name)) report(index, `Move ${name} to design/ with a justified storyboard entry.`)
  }
}

const controls = {
  button: ['mb-pill', 'mb-key', 'mb-viewport'],
  input: ['mb-input'],
  textarea: ['mb-input'],
  select: ['mb-select'],
}
// Stop at a nested JSX expression rather than losing the opening control.
const tag = /<([a-z][\w:-]*)(?=[\s/>])((?:[^<>"']|"[^"]*"|'[^']*')*)/gi
const attribute = /([^\s"'=<>/]+)(?:\s*=\s*\{?\s*(?:"([^"]*)"|'([^']*)'|([^\s"'<>}]+)))?/g
const role = /^(?:button|switch|checkbox|radio|slider|combobox|textbox|tab|menuitem)\b/i
const utility = /(?:^|[\s:'"`])(?:(?:rounded|border|shadow|ring)(?=[\s'"`]|$)|(?:bg|text|font|shadow|rounded|border|ring|tracking|leading)-[\w\[]|(?:[pm][xytrblse]?|gap(?:-[xy])?|space-[xy])-(?:\d|\[|px\b))/
const controlMessage = 'Use a Manaburn control or a storyboarded component from design/.'
const styleMessage = 'Move custom styling to design/ with a justified storyboard entry.'

function markup(source, jsx, design, report) {
  for (const { 1: name, 2: attrs, index } of source.replaceAll('=>', '  ').matchAll(tag)) {
    const element = jsx && /^[A-Z][a-z]/.test(name) ? name : name.toLowerCase()
    const values = new Map()
    for (const [, key, quoted, single, bare] of attrs.matchAll(attribute)) {
      const field = key.toLowerCase()
      if (!values.has(field)) values.set(field, quoted ?? single ?? bare ?? '')
    }
    const classes = /\sclass(?:Name)?\s*=\s*(\{[^}]*\}|"[^"]*"|'[^']*'|[^\s>]+)/i.exec(attrs)
    if (classes && utility.test(classes[1])) report(index, styleMessage)
    for (const attr of ['fill', 'stroke', 'color', 'bgcolor', 'font-family', 'font-size']) {
      if (values.has(attr) && !/^(?:currentColor|none|inherit)$/i.test(values.get(attr))) report(index, styleMessage)
    }
    if (['style', 'css', 'sx'].some(attr => values.has(attr))) report(index, styleMessage)
    if (design) continue
    if (element === 'input' && values.get('type') === 'hidden') continue
    if (Object.hasOwn(controls, element)) {
      const list = values.get('class') ?? (jsx ? values.get('classname') : '') ?? ''
      if (!list.split(/\s+/).some(token => controls[element].includes(token))) report(index, controlMessage)
    } else if (role.test(values.get('role')) || (/^[a-z]/.test(element) && (element !== 'a' || !values.has('href')) && /\s(?:onClick|@click|on:click|v-on:click)\s*=/i.test(attrs))) {
      report(index, controlMessage)
    }
  }
}

// Keep quoted templates (they may be the UI) and preserve line offsets.
const comments = /<!--[\s\S]*?-->|\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\[\s\S]|[^`\\])*`/g
const colorMessage = 'Replace raw color with a Manaburn token in design/.'
const color = /#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})(?![\w-])|\b(?:rgba?|hsla?|hwb|(?:ok)?l(?:ab|ch))\s*\(/i
const styled = /<style\b|\bcreateElement\s*\(\s*['"`]style['"`]|\.\s*style\b|\b(?:CSSStyleSheet|insertRule|adoptedStyleSheets)\b|\bsetAttribute\s*\(\s*['"`](?:style|fill|stroke|color|bgcolor|font-family|font-size)['"`]|\b(?:css|styled(?:\.\w+|\([^)]*\))?)\s*`/gi
const property = /\b(?:font(?:-?(?:family|size|weight))?|letter-?spacing|line-?height|padding\w*|margin\w*|gap|border\w*|background\w*|box-?shadow|style|color)['"]?\s*:/gi
const create = /\b(?:createElement|jsx|jsxs|h)\s*\(\s*['"`](?:button|input|textarea|select)['"`]|\bsetAttribute\s*\(\s*['"]role['"]\s*,\s*['"](?:button|switch|checkbox|radio|slider|combobox|textbox|tab|menuitem)['"]/gi

// The design module can construct controls, not smuggle in a second skin.
export function fence(source, filename, { design = false } = {}) {
  const issues = []
  const report = (index, message) => issues.push({ index, message })
  const script = /\.[cm]?[jt]sx?$/i.test(filename)
  const css = /\.(?:[ps]?css|less|sass)$/i.test(filename)
  const text = source.replace(script ? comments : css ? /\/\*[\s\S]*?\*\//g : /<!--[\s\S]*?-->|\/\*[\s\S]*?\*\//g, token => {
    if (/^['"`]/.test(token)) return token
    return token.replace(/[^\n]/g, ' ')
  })
  if (css) stylesheet(text, report)
  else {
    markup(text, script || /\.astro$/i.test(filename), design, report)
    for (const match of text.matchAll(/(?:\.class(?:Name\s*=|List\s*\.\w+\s*\()|\bsetAttribute\s*\(\s*['"]class['"]\s*,)[^;\n]*/g)) {
      if (utility.test(match[0])) report(match.index, styleMessage)
    }
    for (const match of text.matchAll(new RegExp(color, 'gi'))) report(match.index, colorMessage)
    if (!design) for (const match of text.matchAll(create)) report(match.index, controlMessage)
    for (const rule of [styled, property]) for (const match of text.matchAll(rule)) report(match.index, styleMessage)
  }
  let line = 1, start = 0
  return issues.sort((a, b) => a.index - b.index).map(({ index, message }) => {
    for (; start < index; start++) if (source[start] === '\n') line++
    return { line, message }
  })
}
