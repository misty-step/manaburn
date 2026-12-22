import assert from 'node:assert/strict'
import { readFileSync, readdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { CSP, build } from '../scripts/build.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const list = (dir) => readdirSync(dir, { withFileTypes: true, recursive: true })
  .filter((e) => e.isFile()).map((e) => relative(dir, join(e.parentPath, e.name)).split('\\').join('/')).sort()

test('the committed dist/ is exactly a fresh build of kit/ and src/', async (t) => {
  const fresh = mkdtempSync(join(tmpdir(), 'manaburn-'))
  t.after(() => rmSync(fresh, { recursive: true, force: true }))
  await build(fresh)
  const dist = join(root, 'dist')
  assert.deepEqual(list(dist), list(fresh), 'run npm run build')
  for (const file of list(fresh)) assert.ok(readFileSync(join(dist, file)).equals(readFileSync(join(fresh, file))), `stale dist/${file}: run npm run build`)
})

test('the site publishes only public showcase assets with the strict CSP', () => {
  const dist = join(root, 'dist')
  const files = list(dist)
  assert.ok(files.includes('index.html') && files.includes('404.html'))
  const data = new Set(['brand/brand.json', 'brand/BRAND.md', 'IDENTITY.md', 'CHANGELOG.md'])
  for (const file of files.filter(path => !data.has(path))) assert.match(file, /^(?:craft\/(?:index\.html|craft\.css|(?:craft|letters|press)\.mjs|specimen\/(?:index\.html|specimen\.(?:css|mjs)))|specimens\/(?:index\.html|gallery\.(?:css|mjs)|ridge\.mjs)|privacy\.html|terms\.html|laws\/(?:index\.html|book\.css|book\.mjs)|table-behaviors\/(?:index\.html|demo\.(?:css|mjs))|_headers|_redirects|(?:interaction|identity)\.(?:css|mjs)|marks\/(?:family\/(?:studio|spellbook|overmind)-(?:emblem|monogram)|pass|knot|ember|sun|cut|seal|flight)\.svg|library\/(?:index\.html|register-init\.js|(?:library|components|motion|actions|brand|family|showcase)\.(?:mjs|css))|press\/(?:index\.html|print\.css|(?:plates|print|screen|switchyard)\.mjs)|atlas\/(?:(?:index|guide)\.html|atlas\.css|(?:atlas|studies|player|guide|appearance)\.mjs|motion\/[a-z]+\.mjs|(?:art|thumbs)\/[a-z]+-[a-z]+\.webp)|rider-(?:day|night)\.webp|404\.(?:html|css)|index\.html|share-theme\.js|kit\.(?:css|mjs)|design\.mjs|skills\.mjs|inbox\.mjs|ledger\.mjs|settings\.mjs|src\/.+|examples\/.+)$/, file)
  assert.ok(files.includes('examples/folio.html') && files.includes('examples/instrument.html'))
  for (const file of files.filter((f) => f.startsWith('examples/') && f.endsWith('.mjs'))) {
    const code = readFileSync(join(dist, file), 'utf8')
    const imports = [...code.matchAll(/\bfrom\s+["']([^"']+)["']/g)].map(([, target]) => target)
    assert.ok(imports.length > 0, file)
    for (const target of imports) assert.match(target, /^\.\.\/src\//, `${file} must import only from ../src/: ${target}`)
  }
  assert.ok(!files.some((f) => /^(?:test|intent|scripts|node_modules)\/|\.test\.|package\.json|AGENTS|README/.test(f)))
  const headers = readFileSync(join(dist, '_headers'), 'utf8')
  assert.ok(headers.startsWith(`/*\n  Content-Security-Policy: ${CSP}\n`))
  assert.match(CSP, /^default-src 'self';/)
  assert.doesNotMatch(CSP, /unsafe|\*|https?:/)
  for (const module of files.filter((f) => f.endsWith('.mjs'))) {
    assert.ok(headers.includes(`/${module}\n  Content-Type: text/javascript; charset=utf-8`), module)
  }
  // `npx wrangler deploy` serves exactly this directory, with the bespoke 404.
  const wrangler = JSON.parse(readFileSync(join(root, 'wrangler.jsonc'), 'utf8').replace(/^\s*\/\/.*$/gm, ''))
  assert.deepEqual(wrangler.routes, [{ pattern: 'manaburn.mistystep.io', custom_domain: true }])
  for (const entry of ['library/', 'press/', 'atlas/']) {
    assert.ok(files.includes(entry + 'index.html'))
    const page = entry === 'press/' ? 'atlas/index.html' : 'index.html'
    const path = entry === 'press/' ? '../press/' : entry
    assert.ok(readFileSync(join(dist, page), 'utf8').includes('href="' + path + '"'))
  }
  assert.deepEqual(wrangler.assets, { binding: 'ASSETS', run_worker_first: ['/api/health'], directory: './dist', not_found_handling: '404-page' })
  // The retired Brand Portal survives only as a permanent redirect to the print study.
  assert.ok(!files.some((f) => f.startsWith('portal/')))
  const redirects = readFileSync(join(dist, '_redirects'), 'utf8')
  for (const from of ['/portal', '/portal/', '/portal/*']) assert.match(redirects, new RegExp('^' + from.replace('*', '\\*') + ' /library/#print 301$', 'm'))
  const index = readFileSync(join(dist, 'index.html'), 'utf8')
  assert.ok(index.includes('id="kit"'), 'the site root reaches the playground at /#kit')
})
