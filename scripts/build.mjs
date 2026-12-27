// Only the public pages ship. The full collection of local regression fixtures
// uses the same shell, CSP and package in a separate, temporary build.
import { cp, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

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

/** Stamp the shared head, navigation and footer into every page, and mark where the reader is. */
async function dress(out) {
  const parts = {}
  for (const name of fragments) parts[name] = (await readFile(join(root, 'kit/shell', `${name}.html`), 'utf8')).trimEnd()
  const { version } = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
  for (const file of (await files(out)).filter(path => path.endsWith('.html'))) {
    const page = await readFile(file, 'utf8')
    const route = '/' + relative(out, file).split('\\').join('/').replace(/(?:index)?\.html$/, '')
    const above = route.replace(/[^/]+$/, '')
    const here = html => html.includes(`href="${route}"`) ? html.replaceAll(`href="${route}"`, `href="${route}" aria-current="page"`)
      : above === '/' ? html : html.replaceAll(`href="${above}"`, `href="${above}" aria-current="true"`)
    await writeFile(file, page.replaceAll('<!-- version -->', version).replace(/^ *<!-- shell:(head|nav|footer) -->$/gm, (_, name) => here(parts[name])))
  }
  for (const name of Object.keys(parts)) await rm(join(out, 'shell', `${name}.html`))
}

const PUBLIC = ['index.html', 'home', 'components', 'motion', 'surfaces', 'docs',
  'privacy.html', 'terms.html', '404.html', 'changelog', 'shell', 'interaction.mjs', '_redirects']

export async function build(out = join(root, 'dist'), kit = join(root, 'kit'), { lab = false } = {}) {
  const examplesDir = join(root, 'examples'), hasExamples = await stat(examplesDir).then((s) => s.isDirectory(), () => false)
  await requireFrame([[kit, ''], ...hasExamples ? [[examplesDir, 'examples/']] : []])
  await rm(out, { recursive: true, force: true })
  await mkdir(out, { recursive: true })
  if (lab) {
    await cp(kit, out, { recursive: true })
    await writeFile(join(out, '_redirects'), '/portal /library/#print 301\n/portal/ /library/#print 301\n/portal/* /library/#print 301\n')
  } else {
    for (const name of PUBLIC) await cp(join(kit, name), join(out, name), { recursive: true })
  }
  await cp(join(root, 'src'), join(out, 'src'), { recursive: true })
  for (const file of ['brand.json', 'BRAND.md']) {
    await cp(join(root, 'brand', file), join(out, 'brand', file))
  }
  for (const file of PAPERS) await cp(join(root, file), join(out, file))
  if (lab && hasExamples) await cp(examplesDir, join(out, 'examples'), { recursive: true })
  const news = join(out, 'changelog/index.html'), { body, jumps } = releaseNotes(await readFile(join(root, 'CHANGELOG.md'), 'utf8'))
  await writeFile(news, (await readFile(news, 'utf8')).replace('    <!-- changelog -->', () => body).replace('<!-- releases -->', () => jumps))
  if (!lab) {
    // Historical release notes mention experiments that now only run locally.
    const notes = await readFile(news, 'utf8')
    await writeFile(news, notes.replace(/<a href="\/[^"]+">([^<]+)<\/a>/g, '$1'))
  }
  await dress(out)
  const modules = (await files(out)).filter((file) => file.endsWith('.mjs'))
    .map((file) => '/' + relative(out, file).split('\\').join('/')).sort()
  const headers = [
    '/*',
    `  Content-Security-Policy: ${CSP}`,
    '  X-Content-Type-Options: nosniff',
    '  Referrer-Policy: no-referrer',
    ...modules.flatMap((path) => [path, '  Content-Type: text/javascript; charset=utf-8']),
    ...PAPERS.flatMap((file) => ['/' + file, '  Content-Type: text/plain; charset=utf-8']),
    '',
  ].join('\n')
  await writeFile(join(out, '_headers'), headers)
  return out
}

// Keep regression pages out of dist, including during simultaneous test runs.
export function buildLab() {
  const out = mkdtempSync(join(tmpdir(), 'manaburn-lab-'))
  process.on('exit', () => rmSync(out, { recursive: true, force: true }))
  return build(out, undefined, { lab: true })
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try { console.log(`Built ${relative(root, await build()) || '.'}/`) } catch (error) { console.error(error.message); process.exitCode = 1 }
}
