// The all-or-nothing contract, as checks. Node only: it compares an app with the
// package beside it, so run the checker from the same revision the app installs.
import { existsSync, lstatSync, readdirSync, readFileSync, realpathSync } from 'node:fs'
import { basename, dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const src = fileURLToPath(new URL('./', import.meta.url))
/** The parts of kit.css in cascade order: hardware tabs restyle the plain ones, so navigation comes first. */
export const KIT_SHEETS = Object.freeze(['manaburn', 'palettes', 'primitives', 'navigation', 'controls', 'instruments', 'table', 'feedback', 'flipbook', 'cockpit'].map(name => name + '.css'))

const home = realpathSync(fileURLToPath(new URL('../', import.meta.url)))
const slash = path => path.replaceAll('\\', '/')
const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)))

/** Raw colors one app may mark, and the only roles that may carry them. Everything else is a token. */
export const HEX_BUDGET = 2
export const HEX_ROLES = Object.freeze(['--mb-brand', '--mb-accent'])

// Every source a vendored copy must carry, by path inside src/. The linter stays in CI.
const sources = new Map(readdirSync(src, { recursive: true }).map(slash)
  .filter(name => /\.(?:css|m?js)$/.test(name) && !name.startsWith('lint')).map(name => [name, readFileSync(join(src, name), 'utf8')]))
const text = source => source.replace(/^\uFEFF/, '').replaceAll('\r\n', '\n').trim()

// The media helper runs in a Worker, so it never joins the page's kit.
const whole = new Set(['kit.css', 'kit.mjs', 'kit-init.js', 'cf-edge-media.mjs'])
const fragments = new Set([...sources.keys()].map(name => basename(name)).filter(name => !whole.has(name)))

/** The package file an import or URL picks out on its own, or undefined. */
export function fragment(specifier) {
  const name = /(?:^|\/)manaburn\/(?:src\/)?(?:primitives\/)?([\w-]+\.(?:css|m?js))(?:[?#].*)?$/.exec(slash(specifier))?.[1]
  return fragments.has(name) ? name : undefined
}

export function checkImport(specifier, index, report) {
  const name = fragment(specifier)
  if (!name) return
  const instead = name.endsWith('.css') ? 'kit.css' : name.endsWith('-init.js') ? 'kit-init.js' : 'the kit (@misty-step/manaburn or kit.mjs)'
  report(index, 'foundation/fragment-import', `${name} is one part of Manaburn. Load ${instead} and choose a register inside it.`)
}

/** What these exact bytes are, whatever the file is called. */
const canonical = new Map([...sources].map(([name, source]) => [text(source), name]))
export const canonicalName = source => canonical.get(text(source))

/** Every package file `kit.mjs` pulls in, however deep, as paths beside it. */
export const KIT_MODULES = Object.freeze([...(function follow(name, found = new Set()) {
  for (const [, path] of sources.get(name).matchAll(/^(?:import|export)\b[^'"\n]* from '(\.[^']+)'/gm)) {
    const next = new URL(path, 'file:///' + name).pathname.slice(1)
    if (!found.has(next)) follow(next, found.add(next))
  }
  return found
})('kit.mjs')])

/** Which package file this path claims to be, when it sits in a folder named manaburn. */
export function vendoredName(path) {
  const name = /(?:^|\/)manaburn\/(?:src\/)?((?:primitives\/)?[^/]+)$/.exec(slash(path))?.[1]
  return sources.has(name) ? name : undefined
}

export const isCanonical = (name, source) => sources.has(name) && text(sources.get(name)) === text(source)

export const driftMessage = name => `${name} differs from Manaburn ${version}. Restore the package file and change the look with --mb-* roles.`

// These three work on their own. Every other file needs the rest beside it.
const alone = new Set(['kit.css', 'kit-init.js', 'cf-edge-media.mjs'])
const lines = source => new Set(text(source).split('\n').map(line => line.trim()).filter(line => line.length > 12))
const shared = (wanted, held) => [...wanted].filter(item => held.has(item)).length >= wanted.size / 2

/** Whether a file is this package file, perhaps edited. A matching filename proves nothing. */
function resembles(name, source) {
  if (isCanonical(name, source)) return true
  return name.endsWith('.css') ? shared(names(sources.get(name)), names(source)) : shared(lines(sources.get(name)), lines(source))
}

/**
 * A folder that holds a copy of Manaburn: one named manaburn, or one whose files
 * read like ours. `own(file)` names the package file it is a copy of. `missing`
 * lists what the copy left out.
 */
export function vendoredFolder(dir) {
  const named = /(?:^|\/)manaburn(?:\/src)?$/.test(slash(dir))
  const held = [...sources.keys()].filter(name => existsSync(join(dir, name)))
  const copies = named ? held : held.filter(name => resembles(name, readFileSync(join(dir, name), 'utf8')))
  if (!copies.length) return
  const missing = copies.every(name => alone.has(basename(name))) ? [] : [...sources.keys()].filter(name => !held.includes(name))
  // A complete set is ours down to the last name. Beside a stray copy, the app's own files stay its own.
  const ours = new Set(named || held.length === sources.size ? held : copies)
  return { own: file => { const name = slash(relative(dir, file)); return ours.has(name) ? name : undefined }, missing }
}

// Names a stylesheet defines. They survive bundling, minifying and fingerprinting.
const names = css => new Set(css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/["']/g, '')
  .match(/\.mb-[\w-]+|--mb-[\w-]+(?=\s*:)|\[data-(?:mb|manaburn)-[\w-]+=[\w-]+/g))
const signatures = KIT_SHEETS.map(name => [name, names(sources.get(name))])

/** Every class the kit styles. */
export const KIT_CLASSES = new Set([...names(sources.get('kit.css'))].filter(name => name[0] === '.').map(name => name.slice(1)))

/** Parts of kit.css that never arrived in the page's stylesheets, whatever the files are called. */
export function missingSheets(css) {
  const loaded = names(css)
  return signatures.filter(([, wanted]) => [...wanted].some(name => !loaded.has(name))).map(([name]) => name)
}

// Colors as a minifier may rewrite them: rgb(0 0 0 / .2), black and #0003 are one.
const colorToken = /(?<!\\)#(?:[\da-f]{6}(?:[\da-f]{2})?|[\da-f]{3,4})\b|\brgba?\([^()]*\)|(?<![\w-])(?:black|white)(?![\w-])/gi
function rgba(token) {
  const color = { black: '#000', white: '#fff' }[token.toLowerCase()] ?? token.toLowerCase()
  if (color[0] === '#') {
    const digits = color.length < 6 ? color.slice(1).replace(/./g, '$&$&') : color.slice(1)
    return digits.padEnd(8, 'f')
  }
  const [r, g, b, a = 1] = color.match(/[\d.]+%?/g).map(part => part.endsWith('%') ? parseFloat(part) / 100 : Number(part))
  return [r, g, b, a * 255].map(channel => Math.round(channel).toString(16).padStart(2, '0')).join('')
}
// Minifiers merge and split ordinary properties, so only a custom one counts by name.
const colorKey = (property, token) => (property.startsWith('--') ? property : '') + ' ' + rgba(token)
const colors = new Map()
for (const [, property, value] of sources.get('kit.css').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(?<=[{};]\s*)([\w-]+)\s*:([^;{}]*)/g)) {
  for (const [token] of value.matchAll(colorToken)) colors.set(colorKey(property, token), (colors.get(colorKey(property, token)) ?? 0) + 1)
}

/**
 * A bundled stylesheet carries Manaburn's own colors beside the app's. For a sheet
 * that holds a part of the kit, returns a test for one declared color at a time.
 * Each color is good for as many uses as the kit makes of it, so setting a role
 * again to another register's color still shows. Any other sheet returns undefined.
 */
export function kitColors(css) {
  if (!css.includes('--mb-') || missingSheets(css).length === KIT_SHEETS.length) return
  const left = new Map(colors)
  return (property, hex) => {
    const key = colorKey(property, hex), count = left.get(key) ?? 0
    // A build writes transparent as #0000, and repeats our masks with a prefix.
    if (rgba(hex) === '00000000' || property.startsWith('-webkit-mask') && colors.has(key)) return true
    if (count) left.set(key, count - 1)
    return count > 0
  }
}

/** The app a file belongs to: the nearest package.json. Upstream is this very
 * package. A copy that brought our package.json along is still a copy. */
export function appOf(path) {
  for (let dir = path; ; dir = dirname(dir)) {
    let manifest
    try { manifest = readFileSync(join(dir, 'package.json'), 'utf8') } catch (error) {
      if (!['ENOENT', 'ENOTDIR'].includes(error.code)) throw error
    }
    if (manifest) return { dir, upstream: realpathSync(dir) === home, copy: JSON.parse(manifest).name === '@misty-step/manaburn' }
    if (dir === dirname(dir)) return { dir, upstream: false, copy: false }
  }
}

const excluded = new Set(['node_modules', '.git', '.next', '.nuxt', '.output', '.wrangler', '.manaburn', 'build', 'coverage', 'dist'])

/**
 * Every file an app owns. `visit(file, { app, vendored })` gets each one, `vendored`
 * naming the package file it is a copy of. `report` hears about incomplete copies.
 * `enter(dir)` may return false to leave a folder out.
 */
export function walkApp(file, { visit, report, enter }, app = appOf(resolve(file)), copy) {
  const stat = lstatSync(file)
  if (!stat.isDirectory()) {
    // Undefined when no copy surrounds the file: then its own path decides.
    if (stat.isFile()) visit(file, { app, vendored: copy?.own(resolve(file)) })
    return
  }
  if (enter?.(file) === false) return
  const entries = readdirSync(file)
  if (entries.includes('package.json')) app = appOf(resolve(file))
  if (!app.upstream) {
    // Of a whole checkout, an app loads src/ alone. The playground around it is ours.
    if (app.copy && entries.includes('package.json')) return walkApp(join(file, 'src'), { visit, report, enter }, app)
    const found = vendoredFolder(resolve(file))
    copy = found ?? copy
    if (found?.missing.length) {
      report(file, 'foundation/partial-kit', `This copy of Manaburn lacks ${found.missing.length} files: ${found.missing.slice(0, 5).join(', ')}${found.missing.length > 5 ? ' and more' : ''}. Vendor src/ whole or install the package.`)
    }
  }
  for (const entry of entries) if (!excluded.has(entry)) walkApp(join(file, entry), { visit, report, enter }, app, copy)
}
