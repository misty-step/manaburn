// The all-or-nothing contract, as checks. Node only: it compares an app with the
// package beside it, so run the checker from the same revision the app installs.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { basename, dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const src = fileURLToPath(new URL('./', import.meta.url))
/** The parts of kit.css in cascade order: hardware tabs restyle the plain ones, so navigation comes first. */
export const KIT_SHEETS = Object.freeze(['manaburn', 'palettes', 'primitives', 'navigation', 'controls', 'instruments', 'table', 'feedback', 'flipbook'].map(name => name + '.css'))

const slash = path => path.replaceAll('\\', '/')
const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)))

/** One brand color and one accent, each in Light and Dark. Everything else is a token. */
export const HEX_BUDGET = 4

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

/** Which package file this path claims to be, when it sits in a folder named manaburn. */
export function vendoredName(path) {
  const name = /(?:^|\/)manaburn\/(?:src\/)?((?:primitives\/)?[^/]+)$/.exec(slash(path))?.[1]
  return sources.has(name) ? name : undefined
}

// Any --mb-* name the package reads or sets. Inventing one is not a way past the color rule.
const roles = new Set([...sources.values()].join('\n').match(/--mb-[\w-]+/g))
export const isRole = name => roles.has(name)

export const isCanonical = (name, source) => sources.has(name) && text(sources.get(name)) === text(source)

export const driftMessage = name => `${name} differs from Manaburn ${version}. Restore the package file and change the look with --mb-* roles.`

/**
 * A folder that holds a copy of Manaburn, under any name. `own(file)` names the
 * package file it is a copy of. `missing` lists what the copy left out.
 */
export function vendoredFolder(dir) {
  const holds = name => existsSync(join(dir, name))
  if (!holds('manaburn.css') && !holds('kit.css') && !(basename(dir) === 'manaburn' && [...fragments].some(holds))) return
  return {
    own: file => { const name = slash(relative(dir, file)); return sources.has(name) ? name : undefined },
    missing: [...sources.keys()].filter(name => !holds(name)),
  }
}

// Names a stylesheet defines. They survive bundling, minifying and fingerprinting.
const names = css => new Set(css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/["']/g, '')
  .match(/\.mb-[\w-]+|--mb-[\w-]+(?=\s*:)|\[data-(?:mb|manaburn)-[\w-]+=[\w-]+/g))
const signatures = KIT_SHEETS.map(name => [name, names(sources.get(name))])

/** Parts of kit.css that never arrived in the page's stylesheets, whatever the files are called. */
export function missingSheets(css) {
  const loaded = names(css)
  return signatures.filter(([, wanted]) => [...wanted].some(name => !loaded.has(name))).map(([name]) => name)
}

/** The app a file belongs to: the nearest package.json. Upstream is where these parts are made, not a consumer. */
export function appOf(path) {
  for (let dir = path; ; dir = dirname(dir)) {
    let manifest
    try { manifest = readFileSync(join(dir, 'package.json'), 'utf8') } catch (error) {
      if (!['ENOENT', 'ENOTDIR'].includes(error.code)) throw error
    }
    if (manifest) return { dir, upstream: JSON.parse(manifest).name === '@misty-step/manaburn' }
    if (dir === dirname(dir)) return { dir, upstream: false }
  }
}
