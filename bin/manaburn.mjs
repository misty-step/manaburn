#!/usr/bin/env node
import { createServer } from 'node:http'
import { cp, mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises'
import { basename, dirname, extname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { audit } from './manaburn-audit.mjs'
import { designHome, readDesign, registerAttribute } from '../src/lint-design.mjs'
import { appOf } from '../src/lint-kit.mjs'
import { REGISTERS } from '../src/design.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const USAGE = `Usage:
  manaburn init [app] [--name "Tideline"] [--register ${['neutral', ...Object.keys(REGISTERS)].join('|')}]
      Start the app's design/ kit. Never overwrites one.
  manaburn gallery [app] [--out directory] [--screenshots directory] [--no-verify]
      Build the storyboard gallery, then check it in Chromium in Light and Dark at 1440 and 390.
  manaburn gallery [app] --serve [--port 4400]
      Build it and keep it open. Reload the page to see an edit.`
const exists = path => stat(path).then(() => true, error => { if (error.code !== 'ENOENT') throw error; return false })
const quote = text => String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;')

async function init(target, { name, register = 'neutral' }) {
  if (register !== 'neutral' && !Object.hasOwn(REGISTERS, register)) throw new Error(`Unknown register: ${register}\n${USAGE}`)
  const home = resolve(target), dir = join(home, 'design')
  if (await exists(dir)) throw new Error(`${dir} already exists. Nothing was changed.`)
  if (!await exists(home)) throw new Error(`${home} doesn’t exist.`)
  const manifest = await readFile(join(home, 'package.json'), 'utf8').then(JSON.parse, () => ({}))
  const title = name ?? (manifest.name ?? basename(home)).replace(/^@[^/]+\//, '').replace(/[-_]+/g, ' ').replace(/^./, c => c.toUpperCase())
  await cp(join(root, 'guide/design'), dir, { recursive: true, errorOnExist: true, force: false })
  const config = JSON.parse(await readFile(join(dir, 'design.json'), 'utf8'))
  await writeFile(join(dir, 'design.json'), JSON.stringify({ ...config, name: title, register }, null, 2) + '\n')
  const attributes = registerAttribute({ register }).map(([key, value]) => ` ${key}="${value}"`).join('')
  console.log(`Started ${title}’s design kit in ${relative('', dir) || dir}.

1. Put <html class="mb"${attributes}> on each page, and load these after kit.css:
     design/tokens.css, then design/components.css
2. Import components from design/components.mjs.
3. Replace the sample color, purpose and component with your own. Keep a reason beside each token.
4. See it:   npx manaburn gallery
   Hold it:  npx manaburn-check && npx manaburn-audit <page> --app .`)
}

// An app names the package, or serves it at /manaburn/. The gallery carries its own copy beside design/.
function relink(source, depth) {
  return source.replace(/((?<![\w$.])(?:from|import)\s*\(?\s*)(["'])(?:@misty-step\/manaburn|\/manaburn\/kit\.mjs)\2/g, (_, start, mark) => `${start}${mark}${'../'.repeat(depth)}manaburn/kit.mjs${mark}`)
}

const MARK = 'gallery.json'
/** Write one app's gallery: plain files, relative links, no build step for the app. */
export async function build(home, out) {
  const design = readDesign(home)
  if (design.findings.length) throw new Error('This kit isn’t finished:\n' + design.findings.map(item => `  ${relative('', item.file)}:${item.line}:${item.column} ${item.rule}: ${item.message}`).join('\n'))
  // Only ever replace a gallery. Any other folder is someone's work.
  if (await exists(out) && (await readdir(out)).length && !await exists(join(out, MARK))) throw new Error(`${out} holds something other than a gallery. Choose another --out.`)
  const next = out + '.next'
  await rm(next, { recursive: true, force: true })
  await mkdir(next, { recursive: true })
  const skipped = name => basename(name).startsWith('lint')
  await cp(join(root, 'src'), join(next, 'manaburn'), { recursive: true, filter: path => !skipped(path) })
  await cp(design.dir, join(next, 'design'), { recursive: true })
  for (const name of design.files.filter(name => /\.[cm]?js$/.test(name))) {
    const path = join(next, 'design', name)
    await writeFile(path, relink(await readFile(path, 'utf8'), name.split('/').length))
  }
  const { config, tokens, components } = design, attributes = registerAttribute(config).map(([key, value]) => ` ${key}="${quote(value)}"`).join('')
  for (const name of await readdir(join(root, 'guide/gallery'))) {
    const source = await readFile(join(root, 'guide/gallery', name), 'utf8')
    await writeFile(join(next, name), name.endsWith('.html') ? source.replace(' data-register-here', () => attributes).replaceAll('{{name}}', () => quote(config.name)) : source)
  }
  await writeFile(join(next, MARK), JSON.stringify({ config, tokens, components }, null, 2) + '\n')
  await rm(out, { recursive: true, force: true })
  await rename(next, out)
  return design
}

/** Both pages, four ways each. The board is where the components are; the index frames it. */
export async function verify(out, design, { browser, screenshots } = {}) {
  const pages = await Promise.all([['index.html', false], ['board.html', true]].map(([page, fullPage]) =>
    audit(join(out, page), { browser, design, fullPage, screenshots: screenshots && join(screenshots, basename(page, '.html')) })))
  return pages.flatMap(({ findings }, i) => findings.map(item => ({ page: ['index.html', 'board.html'][i], ...item })))
}

const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' }
function serve(home, out, port) {
  // Rebuild only after an edit, one build at a time, so a page never loads half of each.
  let built, queue = Promise.resolve()
  const stamp = async () => JSON.stringify(await Promise.all((await readdir(join(home, 'design'), { recursive: true })).map(async name => [name, (await stat(join(home, 'design', name))).mtimeMs])))
  const refresh = () => queue = queue.catch(() => {}).then(async () => {
    const now = await stamp()
    if (now !== built) { await build(home, out); built = now }
  })
  const server = createServer(async (request, response) => {
    const path = decodeURIComponent(new URL(request.url, 'http://gallery').pathname).slice(1) || 'index.html'
    try {
      if (path.endsWith('.html')) await refresh()
      const file = resolve(out, path)
      if (!file.startsWith(out + sep)) throw Object.assign(new Error('Not here'), { code: 'ENOENT' })
      const body = await readFile(file)
      response.writeHead(200, { 'content-type': (types[extname(file)] ?? 'application/octet-stream') + '; charset=utf-8', 'cache-control': 'no-store' }).end(body)
    } catch (error) {
      if (error.code !== 'ENOENT') console.error(error.message)
      response.writeHead(error.code === 'ENOENT' ? 404 : 500, { 'content-type': 'text/plain; charset=utf-8' }).end(error.code === 'ENOENT' ? 'Not here' : error.message)
    }
  })
  server.listen(port, '127.0.0.1', () => console.log(`Gallery at http://127.0.0.1:${server.address().port}/`))
  server.on('error', error => { console.error(error.message); process.exitCode = 2 })
}

async function gallery(target, { out, serve: open, port = '4400', screenshots, 'no-verify': quick }) {
  const start = resolve(target), home = designHome(start)
  if (!home || appOf(home).upstream) throw new Error(`No design/design.json at or above ${start}. Run manaburn init first.`)
  const folder = resolve(out ?? join(home, '.manaburn/gallery'))
  if ((home + sep).startsWith(folder + sep) || (folder + sep).startsWith(join(home, 'design') + sep)) throw new Error('Choose an --out beside the app’s own files, not over them.')
  await mkdir(dirname(folder), { recursive: true })
  const design = await build(home, folder)
  console.log(`Built ${design.config.name}’s gallery: ${design.components.length} ${design.components.length === 1 ? 'component' : 'components'}, ${design.tokens.length} tokens. ${relative('', folder) || folder}`)
  if (open) return serve(home, folder, Number(port))
  if (quick) return console.log('Not checked in a browser.')
  const findings = await verify(folder, design, { screenshots })
  for (const { page, viewport, selector, rule, message } of findings) console.error(`${page} ${viewport} ${selector ?? ''} ${rule}: ${message}`)
  if (findings.length) process.exitCode = 1
  else console.log('Checked in Light and Dark at 1440 and 390: words clear their contrast floor and the console is clean.')
}

if (import.meta.main) {
  try {
    const text = { type: 'string' }, flag = { type: 'boolean' }, [command, ...argv] = process.argv.slice(2)
    const options = { init: { name: text, register: text }, gallery: { out: text, screenshots: text, port: text, serve: flag, 'no-verify': flag } }[command]
    if (!options) throw new Error(USAGE)
    const { values, positionals } = parseArgs({ args: argv, options, allowPositionals: true })
    if (positionals.length > 1) throw new Error(USAGE)
    await (command === 'init' ? init : gallery)(positionals[0] ?? '.', values)
  } catch (error) {
    console.error(error.message)
    process.exitCode = 2
  }
}
