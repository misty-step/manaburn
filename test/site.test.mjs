import assert from 'node:assert/strict'
import { cpSync, existsSync, readFileSync, readdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { CSP, STANDS_ALONE, build } from '../scripts/build.mjs'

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

test('a page without the shared bar and footer does not build', async (t) => {
  const temp = mkdtempSync(join(tmpdir(), 'manaburn-'))
  t.after(() => rmSync(temp, { recursive: true, force: true }))
  const kit = join(temp, 'kit'), out = join(temp, 'out')
  cpSync(join(root, 'kit'), kit, { recursive: true })
  writeFileSync(join(kit, 'laws/new.html'), '<!doctype html>\n<title>New</title>\n  <!-- shell:nav -->\n')
  await assert.rejects(build(out, kit), /laws\/new\.html is missing <!-- shell:head -->, <!-- shell:footer -->/)
  writeFileSync(join(kit, 'shell/unframed.html'), '<!doctype html><title>New</title>')
  await assert.rejects(build(out, kit), /shell\/unframed\.html is missing/)
  assert.ok(!existsSync(out), 'a refused build writes nothing')
  // The pages that stand alone are exactly the ones named, no more and no fewer.
  const dist = join(root, 'dist'), bare = list(dist).filter(file => file.endsWith('.html') && !/data-shell="nav"[\s\S]*data-shell="footer"/.test(readFileSync(join(dist, file), 'utf8')))
  assert.deepEqual(bare, Object.keys(STANDS_ALONE).sort())
})

test('the site publishes only public showcase assets with the strict CSP', () => {
  const dist = join(root, 'dist')
  const files = list(dist)
  assert.ok(files.includes('index.html') && files.includes('404.html'))
  // Pages, their code and their pictures. Anything else has to be named here on purpose.
  const data = new Set(['brand/brand.json', 'brand/BRAND.md', 'IDENTITY.md', 'CHANGELOG.md', '_headers', '_redirects'])
  for (const file of files.filter(path => !data.has(path) && !path.startsWith('src/'))) assert.match(file, /^[a-z0-9/-]+\.(?:html|css|mjs|js|svg|webp)$/, file)
  assert.ok(!files.some(file => /^shell\/.+\.html$/.test(file)), 'shell fragments are stamped into pages, not served')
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
    assert.ok(readFileSync(join(dist, 'index.html'), 'utf8').includes('href="/' + entry + '"'))
  }
  assert.deepEqual(wrangler.assets, { binding: 'ASSETS', run_worker_first: ['/api/health'], directory: './dist', not_found_handling: '404-page' })
  // The retired Brand Portal survives only as a permanent redirect to the print study.
  assert.ok(!files.some((f) => f.startsWith('portal/')))
  const redirects = readFileSync(join(dist, '_redirects'), 'utf8')
  for (const from of ['/portal', '/portal/', '/portal/*']) assert.match(redirects, new RegExp('^' + from.replace('*', '\\*') + ' /library/#print 301$', 'm'))
})

test('every page wears the same navigation and closing footer, stamped in before it loads', () => {
  const dist = join(root, 'dist'), bare = new Set(['craft/specimen/index.html'])
  const strip = html => html.replace(/ aria-current="(?:page|true)"/g, '')
  const part = (html, tag, name) => strip(html.match(new RegExp(`<${tag} class="[^"]+" data-shell="${name}">[\\s\\S]*?</${tag}>`))?.[0] ?? '')
  const pages = list(dist).filter(file => file.endsWith('.html') && !bare.has(file))
  const home = readFileSync(join(dist, 'index.html'), 'utf8')
  for (const file of pages) {
    const html = readFileSync(join(dist, file), 'utf8')
    for (const [tag, name] of [['header', 'nav'], ['footer', 'footer']]) {
      assert.ok(part(html, tag, name), `${file} has the shared ${name}`)
      assert.equal(part(html, tag, name), part(home, tag, name), `${file} ${name}`)
    }
    assert.match(html, /<a href="\/terms"(?: aria-current="page")?>Terms of Service<\/a>/, file)
    assert.match(html, /id="content"/, `${file} gives the skip link a target`)
    assert.match(html, /<html[^>]* id="top"/, `${file} gives Back to top a target`)
  }
})

test('the labs, specimens and examples belong to no one product', () => {
  const pages = ['craft', 'specimens', 'laws', 'table-behaviors', 'press', 'atlas'].flatMap(dir => list(join(root, 'kit', dir)).map(file => `kit/${dir}/${file}`))
    .concat(list(join(root, 'examples')).map(file => 'examples/' + file), 'kit/404.html').filter(file => /\.(?:html|mjs)$/.test(file))
  for (const file of pages) assert.doesNotMatch(readFileSync(join(root, file), 'utf8'), /chrondle|overmind|spellbook|\bscry\b|cantrip|linejam/i, file)
})
