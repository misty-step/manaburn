#!/usr/bin/env node
import { cp, mkdir, readdir, readFile, lstat, writeFile, rm, rename, mkdtemp } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import { readDesign } from '../src/lint-app.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const usage = 'Usage: manaburn init [app] | manaburn gallery [app] [--verify] [--serve]'

const vendor = dir => cp(join(root, 'src'), join(dir, 'manaburn'), {
  recursive: true, filter: path => !/[/\\]lint[^/\\]*\.mjs$/.test(path),
})

async function gallery(app, serve, verify) {
  const { files, findings } = readDesign(app)
  if (findings.length) throw new Error(findings.map(f => f.file + ': ' + f.message).join('\n'))

  execFileSync(process.execPath, ['--input-type=module', '--check'], { input: files['components.mjs'] })
  const build = join(app, '.manaburn')
  await mkdir(build, { recursive: true })
  if ((await lstat(build)).isSymbolicLink()) throw new Error('Refusing linked output: ' + build)
  const out = join(build, 'gallery')
  const stage = await mkdtemp(join(build, 'stage-'))
  await cp(join(root, 'guide/gallery'), stage, { recursive: true })
  await vendor(stage)
  await mkdir(join(stage, 'specimens'))
  for (const [name, source] of Object.entries(files)) await writeFile(join(stage, 'specimens', name), source)
  await rm(out, { recursive: true, force: true })
  await rename(stage, out)
  console.log(join(out, 'index.html'))
  if (verify) {
    const { audit } = await import('./manaburn-audit.mjs')
    for (const page of ['index.html', 'story.html']) {
      const report = await audit(join(out, page))
      if (!report.pass) throw new Error(JSON.stringify(report.findings, null, 2))
      console.log(page + ': ' + report.checks + ' browser checks passed')
    }
  }
  if (!serve) return
  const types = { html: 'text/html', mjs: 'text/javascript', js: 'text/javascript', css: 'text/css',
    svg: 'image/svg+xml', woff2: 'font/woff2', json: 'application/json' }
  const paths = new Set(await readdir(out, { recursive: true }))
  const server = createServer(async (req, res) => {
    const path = req.url.split('?')[0].slice(1) || 'index.html'
    const type = types[path.split('.').pop()]
    if (paths.has(path) && type) {
      let data
      if (path.startsWith('specimens/')) {
        try {
          const design = readDesign(app)
          if (design.findings.length) throw new Error(design.findings[0].message)
          data = design.files[path.slice('specimens/'.length)]
        } catch (error) {
          console.error(error.message)
          return res.writeHead(422).end()
        }
      } else data = await readFile(join(out, path)).catch(() => null)
      if (data != null) return res.writeHead(200, { 'Content-Type': type, 'Content-Security-Policy': "default-src 'self'" }).end(data)
    }
    res.writeHead(404).end()
  })
  server.listen(Number(process.env.PORT || 4173), '127.0.0.1', () => console.log('Gallery listening on port ' + server.address().port))
}

try {
  const args = process.argv.slice(2)
  const serve = args.includes('--serve')
  const verify = args.includes('--verify')
  const [command, dir = '.', ...extra] = args.filter(arg => arg !== '--serve' && arg !== '--verify')
  if (extra.length || dir.startsWith('-')) throw new Error(usage)
  const app = resolve(dir)
  if (command === 'init' && !serve && !verify) {
    await mkdir(app, { recursive: true })
    const empty = !(await readdir(app)).length
    const design = join(app, 'design')
    await mkdir(design) // never merge with or overwrite someone's kit
    await cp(join(root, 'guide/app/design'), design, { recursive: true })
    if (empty) {
      for (const name of ['index.html', 'main.mjs']) await cp(join(root, 'guide/app', name), join(app, name))
      await vendor(app)
    }
    console.log('Created ' + design + '. Run manaburn gallery --serve in the app.')
  } else if (command === 'gallery') await gallery(app, serve, verify)
  else throw new Error(usage)
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
