// Assemble the public playground as plain static files: the kit at the site
// root, the package under /src/, isolated package-only consumer proofs under
// /examples/, and a _headers file carrying the same strict CSP the preview
// server sends. Nothing else (tests, intent, scripts) ships.
import { cp, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

export const CSP = "default-src 'self'; base-uri 'none'; object-src 'none'; form-action 'none'; frame-ancestors 'self'"
// Linked from the craft page and read as plain text.
const PAPERS = ['IDENTITY.md', 'CHANGELOG.md']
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

/** Stamp the shared head, navigation and footer into a page, and mark where the reader is. */
async function dress(out) {
  const parts = {}
  for (const name of ['head', 'nav', 'footer']) parts[name] = (await readFile(join(root, 'kit/shell', `${name}.html`), 'utf8')).trimEnd()
  for (const file of (await files(out)).filter(path => path.endsWith('.html'))) {
    const page = await readFile(file, 'utf8')
    if (!page.includes('<!-- shell:')) continue
    const route = '/' + relative(out, file).split('\\').join('/').replace(/(?:index)?\.html$/, '')
    const here = html => html.replaceAll(`href="${route}"`, `href="${route}" aria-current="page"`)
    await writeFile(file, page.replace(/^ *<!-- shell:(head|nav|footer) -->$/gm, (_, name) => here(parts[name])))
  }
  for (const name of Object.keys(parts)) await rm(join(out, 'shell', `${name}.html`))
}

export async function build(out = join(root, 'dist')) {
  await rm(out, { recursive: true, force: true })
  await mkdir(out, { recursive: true })
  await cp(join(root, 'kit'), out, { recursive: true })
  // Rewrite kit/*.mjs sibling imports from ../src/ to ./src/ for the flat dist root.
  for (const entry of await readdir(out, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.mjs')) continue
    const file = join(out, entry.name)
    const text = await readFile(file, 'utf8')
    const rewritten = text.replaceAll("from '../src/", "from './src/").replaceAll('from "../src/', 'from "./src/')
    if (rewritten !== text) await writeFile(file, rewritten)
  }
  await cp(join(root, 'src'), join(out, 'src'), { recursive: true })
  for (const file of ['brand.json', 'BRAND.md']) {
    await cp(join(root, 'brand', file), join(out, 'brand', file))
  }
  for (const file of PAPERS) await cp(join(root, file), join(out, file))
  const examplesDir = join(root, 'examples')
  if (await stat(examplesDir).then((s) => s.isDirectory(), () => false)) {
    await cp(examplesDir, join(out, 'examples'), { recursive: true })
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

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log(`Built ${relative(root, await build()) || '.'}/`)
}
