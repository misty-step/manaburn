#!/usr/bin/env node
// An app's design kit: start one, see all of it.
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { cp, mkdir, readFile, readdir, realpath, rm, stat, writeFile } from 'node:fs/promises'
import { basename, extname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { appRoot, auditDesign, readDesign, skin } from '../src/lint-design.mjs'

const home = fileURLToPath(new URL('../', import.meta.url))
const USAGE = `Usage:
  manaburn init-design [app]     Start design/ in an app. Never overwrites a file.
  manaburn storyboard [app]      Draw every component and token in design/ as one page.
      --out <directory>          Where to write it. Default: <app>/.manaburn/storyboard
      --serve [port]             Keep it open at this port, rebuilt on each reload. Default: 4173
      --check                    Open it in Chromium, Light and Dark, 1440 and 390, and fail on any fault
      --screenshots <directory>  Save those four screens. Implies --check
  manaburn gallery               Another name for storyboard

Then run manaburn-audit --strict to keep the rest of the app inside the kit.`

const exists = path => stat(path).then(() => true, () => false)
const text = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;')
// However an app spells it, this is the whole kit.
const KIT = /((?:\bfrom|\bimport)\s*\(?\s*)(['"])(?:@misty-step\/manaburn|[^'"\n]*\/manaburn\/(?:src\/)?kit\.mjs)\2/g
const BARE = /(?:\bfrom|\bimport)\s*\(?\s*['"](?![./]|@misty-step\/manaburn['"])[^'"\n]+['"]/

export async function initDesign(app) {
  const dir = join(app, 'design'), source = join(home, 'guide/app/design'), written = []
  const manifest = await readFile(join(app, 'package.json'), 'utf8').then(JSON.parse, () => ({}))
  const installed = ['dependencies', 'devDependencies'].some(key => manifest[key]?.['@misty-step/manaburn'])
  const held = await readdir(dir).catch(() => [])
  await mkdir(dir, { recursive: true })
  for (const name of ['brand.json', 'tokens.css', 'kit.mjs']) {
    // A React app's kit.tsx is its kit. Don't add a second one.
    if (held.includes(name) || name === 'kit.mjs' && held.some(file => /^kit\.[jt]sx?$/.test(file))) continue
    let content = await readFile(join(source, name), 'utf8')
    if (name === 'brand.json') content = JSON.stringify({ ...JSON.parse(content), name: manifest.name?.replace(/^@[^/]+\//, '') ?? basename(app) }, null, 2) + '\n'
    if (name === 'kit.mjs' && installed) content = content.replace(KIT, "$1'@misty-step/manaburn'")
    await writeFile(join(dir, name), content, { flag: 'wx' })
    written.push(join('design', name))
  }
  return written
}

/** TypeScript, JSX and npm imports need a build. Use the one the app already has. */
async function bundle(app, entry, outfile) {
  let esbuild
  try { esbuild = createRequire(join(app, 'package.json'))('esbuild') } catch (error) {
    if (error.code !== 'MODULE_NOT_FOUND') throw error
    throw new Error(`${relative(app, entry)} needs a build step. Run npm i -D esbuild in the app, or write the kit as kit.mjs with no other imports.`)
  }
  await esbuild.build({
    entryPoints: [entry], outfile, bundle: true, format: 'esm', jsx: 'automatic', absWorkingDir: app, logLevel: 'silent',
    define: { 'process.env.NODE_ENV': '"production"' }, loader: { '.svg': 'dataurl', '.png': 'dataurl', '.webp': 'dataurl', '.css': 'empty' },
    plugins: [{ name: 'manaburn', setup: build => build.onResolve({ filter: /^@misty-step\/manaburn$|\/manaburn\/(?:src\/)?kit\.mjs$/ }, () => ({ path: '../manaburn/kit.mjs', external: true })) }],
  })
}

/** Write the storyboard of an app's design/ and return its folder. */
export async function buildStoryboard(app, out) {
  const { dir, kit, brand, sheets } = readDesign(app), own = join(app, '.manaburn/storyboard')
  out = out ? resolve(out) : own
  const held = await readdir(out).catch(() => [])
  if (held.length && !held.includes('storyboard.mjs')) throw new Error(`${out} already holds something else. Choose an empty folder.`)
  for (const name of ['design', 'manaburn']) await rm(join(out, name), { recursive: true, force: true })
  await mkdir(out, { recursive: true })
  if (out === own) await writeFile(join(app, '.manaburn/.gitignore'), '*\n')
  await cp(join(home, 'src'), join(out, 'manaburn'), { recursive: true, filter: path => !basename(path).startsWith('lint') })
  await cp(dir, join(out, 'design'), { recursive: true })

  const scripts = (await readdir(join(out, 'design'), { recursive: true })).filter(name => /\.m?js$/.test(name))
  const sources = await Promise.all(scripts.map(name => readFile(join(out, 'design', name), 'utf8')))
  if (!/\.m?js$/.test(kit) || sources.some(source => BARE.test(source.replace(/\/\*[\s\S]*?\*\//g, '')))) await bundle(app, join(dir, kit), join(out, 'design/kit.mjs'))
  else {
    for (const [i, name] of scripts.entries()) {
      const up = '../'.repeat(name.split(sep).length)
      await writeFile(join(out, 'design', name), sources[i].replace(KIT, `$1'${up}manaburn/kit.mjs'`))
    }
    if (kit !== 'kit.mjs') await writeFile(join(out, 'design/kit.mjs'), `export * from './${kit}'\n`)
  }

  const attributes = Object.entries(skin(brand)).map(([name, value]) => ` ${name}="${text(value)}"`).join('')
  const html = await readFile(join(home, 'guide/storyboard/index.html'), 'utf8')
  await writeFile(join(out, 'index.html'), html.replace('class="mb">', () => `class="mb"${attributes}>`).replace('<title>Storyboard', () => `<title>${text(brand.name)} storyboard`)
    .replace('<!-- design sheets -->', () => sheets.map(name => `<link rel="stylesheet" href="./design/${text(name)}">`).join('\n  ')))
  for (const name of ['storyboard.css', 'storyboard.mjs', 'cockpit.mjs']) await cp(join(home, 'guide/storyboard', name), join(out, name))
  await writeFile(join(out, 'film.mjs'), (await readFile(join(home, 'guide/film/film.mjs'), 'utf8')).replace(KIT, "$1'./manaburn/kit.mjs'"))
  return out
}

const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.webm': 'video/webm', '.mp4': 'video/mp4' }
async function serve(app, out, port) {
  const server = createServer(async (request, response) => {
    try {
      const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname), page = path === '/' || path === '/index.html'
      // The framed screens share the build their page just made.
      if (page && !request.url.includes('screen=')) await buildStoryboard(app, out)
      const file = await realpath(join(out, page ? 'index.html' : path))
      if (!file.startsWith(await realpath(out) + sep) || !types[extname(file)]) throw Object.assign(new Error('Not found'), { code: 'ENOENT' })
      response.writeHead(200, { 'Content-Type': types[extname(file)] + '; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Security-Policy': "default-src 'self'; img-src 'self' data:" }).end(await readFile(file))
    } catch (error) {
      response.writeHead(error.code === 'ENOENT' ? 404 : 500, { 'Content-Type': 'text/plain; charset=utf-8' }).end(error.message)
    }
  })
  await new Promise((done, fail) => server.once('error', fail).listen(port, '127.0.0.1', done))
  console.log(`Storyboard at http://127.0.0.1:${server.address().port}/  Reload after a change. Ctrl+C stops it.`)
}

export function parseArgs(argv) {
  const [command, ...rest] = argv, options = { command: command === 'gallery' ? 'storyboard' : command }
  if (!['init-design', 'storyboard'].includes(options.command)) throw new Error(USAGE)
  for (let i = 0; i < rest.length; i++) {
    const [flag, inline] = rest[i].split(/=(.*)/s)
    const value = () => { const next = inline ?? rest[++i]; if (!next || next.startsWith('-')) throw new Error(`${flag} needs a value.\n${USAGE}`); return next }
    if (!flag.startsWith('-')) { if (options.app !== undefined) throw new Error(USAGE); options.app = rest[i] }
    else if (options.command !== 'storyboard') throw new Error(`Unknown flag: ${flag}\n${USAGE}`)
    else if (flag === '--check') options.check = true
    else if (flag === '--out') options.out = value()
    else if (flag === '--screenshots') { options.screenshots = value(); options.check = true }
    else if (flag === '--serve') options.port = Number(inline ?? (/^\d+$/.test(rest[i + 1]) ? rest[++i] : 4173))
    else throw new Error(`Unknown flag: ${flag}\n${USAGE}`)
  }
  return options
}

async function main() {
  const { command, app: given, out, check, screenshots, port } = parseArgs(process.argv.slice(2))
  if (given && !await exists(given)) throw new Error(`${given} isn't there.`)
  if (command === 'init-design') {
    const app = resolve(given ?? '.'), written = await initDesign(app)
    console.log(written.length ? `Wrote ${written.join(', ')}.\nLink design/tokens.css after kit.css, make the kit yours, then run npx manaburn storyboard.` : 'design/ is already complete. Nothing changed.')
    return
  }
  const app = appRoot(given), folder = await buildStoryboard(app, out)
  console.log(`Storyboard written to ${relative(process.cwd(), folder) || '.'}`)
  const faults = auditDesign(app).findings.filter(fault => fault.file.startsWith('design/'))
  for (const { file, line, column, rule, message } of faults) console.error(`${file}:${line}:${column} ${rule}: ${message}`)
  if (check) {
    const { audit } = await import('./manaburn-audit.mjs')
    const report = await audit(folder, { screenshots, ready: '[data-storyboard]' })
    for (const { viewport, rule, selector, message } of report.findings) console.error(`${viewport} ${selector ?? 'page'} ${rule}: ${message}`)
    if (report.pass && !faults.length) console.log(`${report.checks} screens checked: no errors, and every word is readable.`)
    else process.exitCode = 1
  }
  if (port !== undefined) await serve(app, folder, port)
}

if (import.meta.main) main().catch(error => { console.error(error.message); process.exitCode = 2 })
