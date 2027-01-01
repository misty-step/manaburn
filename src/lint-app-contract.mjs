// One deliberately small, static grammar. Neither CI nor the generator imports consumer JS.
export const designFiles = ['kit.json', 'tokens.css', 'components.mjs', 'components.css']
const registers = ['neutral', 'instrument', 'editorial-ink', 'cantrip-particles', 'teenage-engineering',
  'hardware-instrument', 'systems-schematic', 'quiet-stationery']
const label = value => typeof value === 'string' && value.trim().length > 0
const range = (n, low, high) => Number.isFinite(n) && low <= n && n <= high
const clean = css => css.replace(/\/\*[\s\S]*?\*\//g, ' ').trim()

export function validateDesign(files) {
  const issues = []
  for (const file of designFiles) if (typeof files[file] !== 'string') issues.push('Missing design/' + file)
  for (const file of Object.keys(files)) if (!designFiles.includes(file)) issues.push('Undocumented design/' + file)
  if (issues.length) return issues
  let config
  try { config = JSON.parse(files['kit.json']) } catch { return ['Invalid design/kit.json'] }
  if (!label(config?.name) || !registers.includes(config.register) ||
      !range(config.motion?.duration, 1, 2000) || !range(config.motion.scale, 1, 1.5) ||
      !label(config.sound?.key) || !range(config.sound.semis, -12, 12) ||
      !Array.isArray(config.components) || !config.components.length) {
    return ['Specify name, register, motion {duration, scale}, sound {key, semis} and components in design/kit.json']
  }

  const stories = new Set()
  for (const story of config.components) {
    const { name, why, states } = story ?? {}
    if (!label(name) || !/^[A-Z][A-Za-z0-9]*$/.test(name) || stories.has(name) ||
        !label(why) || !Array.isArray(states) || !states.length || !states.every(label) || new Set(states).size !== states.length) {
      issues.push('Each storyboard needs a unique PascalCase name, why and distinct states: ' + JSON.stringify(name))
    }
    stories.add(name)
  }
  const code = files['components.mjs'].replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\[\s\S]|[^`\\])*`/g, ' ')
  if (/\bimport\b/.test(code)) issues.push('Keep factories self-contained. Pass kit helpers in the second argument.')
  for (const [, name] of files['components.mjs'].matchAll(/\bapp-([A-Z][\w-]*)/g)) {
    if (!stories.has(name)) issues.push('Undocumented component class: app-' + name)
  }
  const exports = new Set()
  for (const [, name] of code.matchAll(/\bexport\b(?:\s+function\s+([A-Z][A-Za-z0-9]*)\s*\()?/g)) {
    if (!name || !stories.has(name)) issues.push('Only export function Name with a matching storyboard and why: ' + (name || 'unsupported export'))
    exports.add(name)
  }
  for (const name of stories) if (!exports.has(name)) issues.push('Missing specimen factory: ' + name)

  // Flat rules only: no imports, nested selectors or unscoped selector-list branches.
  const css = clean(files['components.css'])
  const rest = css.replace(/([^{}]+)\{([^{}]*)\}/g, (_, selectors, body) => {
    for (const selector of selectors.split(',')) {
      const name = /^\.app-([A-Z][A-Za-z0-9]*)(?:\.mb-[\w-]+|:[a-z-]+|\[(?:aria|data)-[\w-]+(?:=["'][\w-]+["'])?\])*$/.exec(selector.trim())?.[1]
      if (!name || !stories.has(name)) issues.push('Scope CSS to a documented .app-Name: ' + selector.trim())
    }
    for (const declaration of body.split(';').map(s => s.trim()).filter(Boolean)) {
      if (!/^[a-z][a-z-]*\s*:\s*(?:var\(--mb-[a-z0-9-]+\)|0|auto|inherit|none|transparent|currentColor)(?:\s+(?:var\(--mb-[a-z0-9-]+\)|0|auto))*$/.test(declaration)) {
        issues.push('Use kit tokens in components.css: ' + declaration)
      }
    }
    return ''
  })
  if (rest.trim()) issues.push('Use flat .app-Name rules in components.css')

  const tokens = clean(files['tokens.css'])
  if (!/^:root(?:\.mb)?\s*\{[^{}]+\}$/.test(tokens) || !tokens.includes('--mb-brand:')) issues.push('Map --mb-brand on :root.mb in tokens.css')
  for (const declaration of tokens.slice(tokens.indexOf('{') + 1, -1).split(';').map(s => s.trim()).filter(Boolean)) {
    if (!/^--mb-(?:brand|accent|accent-text|accent-secondary|cta-bg|cta-fg)\s*:\s*var\(--mb-[a-z-]+\)$/.test(declaration) &&
        !/^--mb-(?:brand|accent)\s*:\s*light-dark\(\s*#[\da-fA-F]{6}\s*,\s*#[\da-fA-F]{6}\s*\)$/.test(declaration)) {
      issues.push('Map semantic roles to kit variables or a brand light-dark pair: ' + declaration)
    }
  }
  return issues
}
