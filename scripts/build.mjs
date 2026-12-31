// Build the same public playground for preview, tests and deployment.
import { cp, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ICONS } from '../src/icons.mjs'
import { HOUSE } from '../kit/shell/colors.mjs'
import { createPalette, paletteCSS } from '../src/palette.mjs'
import { playground } from './playground.mjs'
import { studies } from '../kit/atlas/studies.mjs'
import { KIT_SHEETS } from '../src/lint-kit.mjs'

export const CSP = "default-src 'self'; base-uri 'none'; object-src 'none'; form-action 'none'; frame-ancestors 'self'"
// Also served as plain text, for agents and scripts.
const PAPERS = ['IDENTITY.md', 'CHANGELOG.md']
// Every page wears the shared bar and footer, or the build stops. Only these stand alone, on purpose.
export const STANDS_ALONE = {
  'craft/specimen/index.html': 'the game and the app inside the phone on the craft page',
}
const fragments = ['head', 'nav', 'footer']
const root = fileURLToPath(new URL('../', import.meta.url))

async function files(dir) {
  const out = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...await files(path))
    else out.push(path)
  }
  return out
}

const text = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;')
const inline = value => text(value.replace(/(?<!\()https:\/\/(?=[a-z])/g, ''))
  .replace(/`([^`]+)`/g, '<code>$1</code>')
  .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
  .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, href) => `<a href="${href.replace('https://manaburn.mistystep.io/', '/')}">${label}</a>`)

/** The changelog as a page like any other. It reads the few marks CHANGELOG.md uses. */
export function releaseNotes(markdown) {
  const releases = markdown.split(/^## /m).slice(1).map(part => {
    const [heading, ...lines] = part.split('\n'), [, version, date, tag] = heading.match(/^(\S+) — (\S+)(.*)$/)
    const blocks = lines.join('\n').trim().split(/\n{2,}/).flatMap(block => block.split(/\n(?=#)|(?<=^#.*)\n/)).map(block => {
      if (block.startsWith('### ')) return `<h3>${inline(block.slice(4))}</h3>`
      if (block.startsWith('- ')) return `<ul>${block.split(/\n(?=- )/).map(item => `<li>${inline(item.slice(2).replace(/\s*\n\s*/g, ' '))}</li>`).join('')}</ul>`
      return `<p>${inline(block.replace(/\s*\n\s*/g, ' '))}</p>`
    })
    const day = new Date(date + 'T00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    return { version, html: `    <section class="part prose" id="v${version}">
      <div class="part-head"><h2>${version}</h2><p><time datetime="${date}">${day}</time>${inline(tag)}</p></div>
      ${blocks.join('\n      ')}
    </section>` }
  })
  return { body: releases.map(release => release.html).join('\n'), jumps: releases.slice(0, 4).map(({ version }) => `<a href="#v${version}">${version}</a>`).join('') }
}

/** Refuse a page that arrives without the shared frame, before anything is written. */
async function requireFrame(dirs) {
  const bare = []
  for (const [dir, prefix] of dirs) for (const file of (await files(dir)).filter(path => path.endsWith('.html'))) {
    const name = prefix + relative(dir, file).split('\\').join('/')
    if (fragments.some(part => name === `shell/${part}.html`) || name in STANDS_ALONE) continue
    const page = await readFile(file, 'utf8'), missing = fragments.filter(part => !new RegExp(`^ *<!-- shell:${part} -->$`, 'm').test(page))
    if (missing.length) bare.push(`${name} is missing ${missing.map(part => `<!-- shell:${part} -->`).join(', ')}`)
  }
  if (bare.length) throw new Error(`Every page needs the shared bar and footer.\n  ${bare.join('\n  ')}\nAdd the lines, or name the page in STANDS_ALONE in scripts/build.mjs if it stands alone on purpose.`)
}

// Static controls get the same strokes as createIcon(), even before hydration.
function stampIcon(_, name, size = 16) {
  const parts = ICONS[name].map(([tag, attrs]) => {
    const attributes = Object.entries(attrs).map(([key, value]) => `${key}="${text(String(value))}"`).join(' ')
    return `<${tag} ${attributes}/>`
  })
  return `<svg data-manaburn-icon="${name}" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 16 16">${parts.join('')}</svg>`
}

/** Stamp the shared head, navigation and footer into every page, and mark where the reader is. */
async function dress(out) {
  const frame = await playground(out)
  const parts = {}
  for (const name of fragments) parts[name] = (await readFile(join(root, 'kit/shell', `${name}.html`), 'utf8')).trimEnd()
  const { version } = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
  for (const file of (await files(out)).filter(path => path.endsWith('.html'))) {
    let page = await readFile(file, 'utf8')
    const route = '/' + relative(out, file).split('\\').join('/').replace(/(?:index)?\.html$/, '')
    const section = {
      library: 'components', specimens: 'components', 'table-behaviors': 'components',
      particles: 'motion', glyphs: 'motion', craft: 'motion',
      'canvas-viz': 'surfaces', atlas: 'surfaces', press: 'surfaces',
      tune: 'palettes', laws: 'docs', changelog: 'docs', examples: 'docs',
    }[route.split('/')[1]]
    const area = route.split('/')[1]
    if (area && area !== 'examples' && (section || ['components','motion','surfaces','palettes','docs'].includes(area)) && !(relative(out,file) in STANDS_ALONE)) {
      page = frame(page, route)
    }
    const above = section ? '/' + section + '/' : route.replace(/[^/]+$/, '')
    const here = html => html.includes(`href="${route}"`) ? html.replaceAll(`href="${route}"`, `href="${route}" aria-current="page"`)
      : above === '/' ? html : html.replaceAll(`href="${above}"`, `href="${above}" aria-current="true"`)
    // The cover always opens in Manaburn's colors, even before the modules load.
    const head = route === '/' ? parts.head : '  <script src="/src/palette-init.js"></script>\n' + parts.head
    const dressed = page.replaceAll('<!-- version -->', version)
      .replace(/^ *<!-- shell:(head|nav|footer) -->$/gm, (_, name) => name === 'head' ? head : here(parts[name].replaceAll('<!-- version -->', version)))
      .replace(/<!-- icon:([a-z-]+)(?::(\d+))? -->/g, stampIcon)
    await writeFile(file, dressed)
  }
  for (const name of Object.keys(parts)) await rm(join(out, 'shell', `${name}.html`))
}

// Only the published catalog and the field guide can contribute atlas files.
// A local reference or a work in progress beside a finished plate stays private.
const atlas = new Set([
  'index.html', 'guide.html', 'atlas.css', 'atlas.mjs', 'appearance.mjs', 'guide.mjs',
  'player.mjs', 'studies.mjs', 'art', 'art/lantern-wake.webp', 'thumbs', 'motion',
])
for (const { id, plates } of studies) for (const subject of Object.keys(plates)) {
  const file = `${id}-${subject}.webp`
  atlas.add(`thumbs/${file}`)
  atlas.add(subject === 'motion' ? `motion/${id}.mjs` : `art/${file}`)
}

/** One stylesheet, one request. The parts stay the source; edit those and build. */
export async function kitCSS() {
  const parts = await Promise.all(KIT_SHEETS.map(name => readFile(join(root, 'src', name), 'utf8')))
  return `/* All of Manaburn, built from the parts beside it by npm run build. Link this one
   file before your own stylesheet and choose a register or palette inside it. */
${parts.map((css, i) => `\n/* ==== ${KIT_SHEETS[i]} ==== */\n${css.trim()}\n`).join('')}`
}

export async function build(out = join(root, 'dist'), kit = join(root, 'kit')) {
  const examplesDir = join(root, 'examples'), hasExamples = await stat(examplesDir).then((s) => s.isDirectory(), () => false)
  await requireFrame([[kit, ''], ...hasExamples ? [[examplesDir, 'examples/']] : []])
  await rm(out, { recursive: true, force: true })
  await mkdir(out, { recursive: true })
  await cp(kit, out, { recursive: true, filter(path) {
    const name = relative(kit, path).split('\\').join('/')
    return !name.startsWith('atlas/') || atlas.has(name.slice('atlas/'.length))
  } })
  // Both entry points load the same catalog. A redirect would break cached
  // /library/ → /components/ redirects and links with saved variations.
  await cp(join(out, 'library/index.html'), join(out, 'components/index.html'))
  // The linter reads the package from disk. It runs in CI, never on a page.
  await cp(join(root, 'src'), join(out, 'src'), { recursive: true, filter: path => !/^lint/.test(relative(join(root, 'src'), path)) })
  for (const file of ['brand.json', 'BRAND.md']) {
    await cp(join(root, 'brand', file), join(out, 'brand', file))
  }
  for (const file of PAPERS) await cp(join(root, file), join(out, file))
  if (hasExamples) await cp(examplesDir, join(out, 'examples'), { recursive: true })
  const news = join(out, 'changelog/index.html'), { body, jumps } = releaseNotes(await readFile(join(root, 'CHANGELOG.md'), 'utf8'))
  await writeFile(news, (await readFile(news, 'utf8')).replace('    <!-- changelog -->', () => body).replace('<!-- releases -->', () => jumps))
  // The mixer's initial swatches and exported CSS match the first paint.
  const shell = join(out,'shell/shell.css')
  const palette = paletteCSS(createPalette(HOUSE), ':root.mb:not([data-register],[data-manaburn-register],[data-mb-dye]) > body > :where(.shell-skip, .shell, .shell-end, main, .mb-page-main, div:has(> .pagebar))')
  await writeFile(shell, (await readFile(shell,'utf8')).replace('/* house palette */', palette))
  await dress(out)
  const headers = [
    '/*',
    `  Content-Security-Policy: ${CSP}`,
    '  X-Content-Type-Options: nosniff',
    '  Referrer-Policy: no-referrer',
    '  Cache-Control: public, max-age=0, must-revalidate',
    '/*.mjs',
    '  Content-Type: text/javascript; charset=utf-8',
    // Reserved for content-addressed files. Remove the inherited policy first.
    '/assets/hashed/*',
    '  ! Cache-Control',
    '  Cache-Control: public, max-age=31536000, immutable',
    ...PAPERS.flatMap((file) => ['/' + file, '  Content-Type: text/plain; charset=utf-8']),
    '',
  ].join('\n')
  const count = headers.split('\n').filter(line => /^[^\s#]/.test(line)).length
  if (count > 100) throw new Error(`Cloudflare _headers limit exceeded: ${count}/100`)
  if (count > 25) throw new Error(`_headers rule budget exceeded: ${count}/25`)
  await writeFile(join(out, '_headers'), headers)
  return out
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await writeFile(join(root, 'src/kit.css'), await kitCSS())
  try { console.log(`Built ${relative(root, await build()) || '.'}/`) } catch (error) { console.error(error.message); process.exitCode = 1 }
}
