// @ts-check
import { cp, lstat, mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fence } from '../../src/lint-fence.mjs'
import { check } from '../../src/lint.mjs'

const here = fileURLToPath(new URL('.', import.meta.url))
const src = join(here, '../../src')
const files = ['brand.json', 'kit.mjs', 'tokens.css']
const registers = ['neutral', 'systems-schematic', 'quiet-stationery', 'cantrip-particles', 'hardware-instrument', 'teenage-engineering']
const record = value => value && typeof value === 'object' && !Array.isArray(value)
const words = value => typeof value === 'string' && value.trim()
function requireDesign(ok, message) {
  if (!ok) throw new Error('design/: ' + message)
}

function validate(brand) {
  requireDesign(words(brand?.name) && words(brand.why), 'give the brand a name and explain why')
  requireDesign(registers.includes(brand.register), 'choose a register: ' + registers.join(', '))
  const speed = brand.motion?.speed
  requireDesign(Number.isFinite(speed) && speed >= 0 && speed <= 2, 'motion.speed must be 0–2')
  const sound = brand.sound
  requireDesign(words(sound?.key) && Number.isInteger(sound.semis) && Math.abs(sound.semis) <= 12, 'provide sound.key and integer semis (-12–12)')
  requireDesign(record(brand.stories) && Object.keys(brand.stories).length, 'declare at least one story')
  for (const [name, story] of Object.entries(brand.stories)) {
    requireDesign(/^[A-Z]\w*$/.test(name) && words(story?.why), name + ': use a PascalCase export and explain why')
    requireDesign(record(story.states) && Object.keys(story.states).length && Object.keys(story.states).every(words), name + ': supply named states')
  }
}

// A tiny declaration language, not an exemption for arbitrary selectors.
function tokens(css) {
  const block = /^\s*:root\.mb\s*\{([^{}]*)\}\s*$/.exec(css)
  requireDesign(block, 'tokens.css must contain just :root.mb { … }')
  const roles = new Set()
  for (const row of block[1].split(';').filter(words)) {
    const match = /^\s*\/\*\s*why:\s*([^*]+)\*\/\s*--mb-(brand|accent|accent-text|cta-bg|cta-fg|canvas|surface|ink|muted|line)\s*:\s*(var\(--mb-[a-z-]+\)|#[\da-fA-F]{6}\s*\/\* manaburn-allow-hex \*\/)\s*$/.exec(row)
    requireDesign(match && words(match[1]) && !roles.has(match[2]), 'each unique semantic mapping needs /* why: … */ and a kit token: ' + row.trim())
    roles.add(match[2])
  }
  requireDesign(roles.has('brand') && roles.has('accent'), 'map --mb-brand and --mb-accent')
  return [...roles]
}

export async function init(root) {
  const dir = join(root, 'design')
  await mkdir(dir) // never merge with an existing kit
  await cp(join(here, 'starter'), dir, { recursive: true })
}

export async function readDesign(root) {
  const dir = join(root, 'design')
  requireDesign((await lstat(dir)).isDirectory(), 'expected a local directory')
  const entries = await readdir(dir, { withFileTypes: true })
  requireDesign(entries.length === files.length && entries.every(e => e.isFile() && files.includes(e.name)), 'expected exactly ' + files.join(', '))
  const sources = {}
  for (const name of files) {
    sources[name] = await readFile(join(dir, name), 'utf8')
    const issues = check(name, sources[name])
    if (name === 'kit.mjs') issues.push(...fence(sources[name], name, { design: true }))
    if (issues.length) throw new Error('design/' + name + ':' + issues[0].line + ' ' + issues[0].message)
  }
  const brand = JSON.parse(sources['brand.json'])
  validate(brand)
  const roles = tokens(sources['tokens.css'])
  return { brand, sources, roles }
}

// Only the browser executes consumer code. Resolve its package-root import
// to the same module as the gallery, without an inline import map.
export async function build({ brand, sources, roles }, out) {
  await mkdir(out, { recursive: true })
  await cp(src, join(out, 'manaburn'), { recursive: true, filter: path => !/\/lint[^/]*\.mjs$/.test(path) })
  for (const [name, source] of Object.entries(sources)) {
    await writeFile(join(out, name), name === 'kit.mjs'
      ? source.replace(/(\bfrom\s*['"])(?:@misty-step\/manaburn|\/manaburn\/kit\.mjs)(?=['"])/g, '$1./manaburn/kit.mjs') : source)
  }
  for (const name of await readdir(join(here, 'page'))) {
    const text = await readFile(join(here, 'page', name), 'utf8')
    await writeFile(join(out, name), text.replace('REGISTER', brand.register).replace('MAPPED_ROLES', JSON.stringify(roles)))
  }
}
