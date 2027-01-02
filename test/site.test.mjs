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
  const dist = join(root, 'dist')
  assert.ok(existsSync(join(dist, 'examples/folio.html')) && existsSync(join(dist, 'examples/instrument.html')))
  for (const file of list(dist).filter((f) => f.startsWith('examples/') && f.endsWith('.mjs'))) {
    const code = readFileSync(join(dist, file), 'utf8')
    const imports = [...code.matchAll(/\bfrom\s+["']([^"']+)["']/g)].map(([, target]) => target)
    assert.ok(imports.length > 0, file)
    for (const target of imports) assert.match(target, /^\.\.\/src\//, `${file} must import only from ../src/: ${target}`)
  }
  // The pages that stand alone are exactly the ones named, no more and no fewer.
  const bare = list(dist).filter(file => file.endsWith('.html') && !/data-shell="nav"[\s\S]*data-shell="footer"/.test(readFileSync(join(dist, file), 'utf8')))
  assert.deepEqual(bare, Object.keys(STANDS_ALONE).sort())
})

test('unlisted atlas studies and private references stay out of the release', async (t) => {
  const temp = mkdtempSync(join(tmpdir(), 'manaburn-'))
  t.after(() => rmSync(temp, { recursive: true, force: true }))
  const kit = join(temp, 'kit'), out = join(temp, 'out')
  cpSync(join(root, 'kit'), kit, { recursive: true })
  const privateFiles = ['reference.webp', 'art/draft.webp', 'thumbs/draft.webp', 'motion/draft.mjs']
  for (const file of privateFiles) writeFileSync(join(kit, 'atlas', file), 'unpublished')
  await build(out, kit)
  for (const file of privateFiles) assert.ok(!existsSync(join(out, 'atlas', file)), file)
  for (const file of ['art/woodblock-scene.webp', 'motion/woodblock.mjs', 'thumbs/woodblock-motion.webp']) {
    assert.ok(existsSync(join(out, 'atlas', file)), file)
  }
})

test('the site publishes only public showcase assets with the strict CSP', () => {
  const dist = join(root, 'dist')
  const files = list(dist)
  assert.ok(files.includes('index.html') && files.includes('404.html'))
  // Pages, their code and their pictures. Anything else has to be named here on purpose.
  const data = new Set(['brand/brand.json', 'brand/BRAND.md', 'IDENTITY.md', 'CHANGELOG.md', '_headers', '_redirects'])
  for (const file of files.filter(path => !data.has(path) && !path.startsWith('src/'))) assert.match(file, /^[a-z0-9/-]+\.(?:html|css|mjs|js|svg|webp)$/, file)
  assert.ok(!files.some(file => /^shell\/.+\.html$/.test(file)), 'shell fragments are stamped into pages, not served')
  assert.ok(!files.some((f) => /^(?:test|intent|scripts|node_modules)\/|\.test\.|package\.json|AGENTS|README/.test(f)))
  const headers = readFileSync(join(dist, '_headers'), 'utf8')
  assert.ok(headers.startsWith(`/*\n  Content-Security-Policy: ${CSP}\n`))
  assert.match(CSP, /^default-src 'self';/)
  assert.doesNotMatch(CSP, /unsafe|\*|https?:/)
  const rules = headers.split('\n').filter(line => /^[^\s#]/.test(line))
  assert.ok(rules.length <= 100, 'Cloudflare limit')
  assert.ok(rules.length <= 25, 'release budget')
  assert.ok(headers.includes('  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n  Cache-Control: public, max-age=0, must-revalidate'))
  assert.ok(headers.includes('/*.mjs\n  Content-Type: text/javascript; charset=utf-8'))
  assert.ok(headers.includes('/assets/hashed/*\n  ! Cache-Control\n  Cache-Control: public, max-age=31536000, immutable'))
  // `npx wrangler deploy` serves exactly this directory, with the bespoke 404.
  const wrangler = JSON.parse(readFileSync(join(root, 'wrangler.jsonc'), 'utf8').replace(/^\s*\/\/.*$/gm, ''))
  assert.deepEqual(wrangler.routes, [{ pattern: 'manaburn.mistystep.io', custom_domain: true }])
  for (const entry of ['components/', 'motion/', 'surfaces/', 'palettes/', 'docs/']) {
    assert.ok(files.includes(entry + 'index.html'))
    assert.ok(readFileSync(join(dist, 'index.html'), 'utf8').includes('href="/' + entry + '"'))
  }
  assert.deepEqual(wrangler.assets, { binding: 'ASSETS', run_worker_first: ['/api/health'], directory: './dist', not_found_handling: '404-page' })
  const read = file => readFileSync(join(dist, file), 'utf8')
  const home = read('index.html')
  assert.equal(home.match(/<nav /g).length, 1, 'one navigation for both widths')
  assert.equal(home.match(/<nav .*?<\/nav>/s)[0].match(/<a /g).length, 5)
  const jump = '<a class="kit-jump" href="#kit">'
  assert.ok(home.includes(jump) && home.includes('id="kit"'), 'the cover leads to the reference kit')
  assert.ok(home.replace(jump, '').match(/<a /g).length <= 14, 'keep the cover focused')
  assert.deepEqual(read('_redirects').trim().split('\n'), ['/portal', '/portal/', '/portal/*'].map(path => path + ' /library/#print 301'))
})

test('the public navigation leads to the full library and each original playground', () => {
  const dist = join(root, 'dist')
  const read = file => readFileSync(join(dist, file), 'utf8')
  const pages = new Map([
    ['components', ['specimens', 'table-behaviors', 'glyphs', 'palettes']],
    ['motion', ['library/#motion-press', 'particles', 'glyphs', 'craft']],
    ['surfaces', ['canvas-viz', 'press', 'atlas']],
    ['palettes', ['tune', 'docs/#tokens']],
    ['docs', ['laws', 'changelog', 'examples/folio.html', 'examples/instrument.html']],
  ])
  for (const [section, destinations] of pages) {
    const page = read(section + '/index.html')
    for (const target of destinations) {
      const url = target.includes('/') ? target : target + '/'
      const path = url.split('#')[0]
      assert.ok(page.includes('href="/' + url + '"'), section + ' → ' + url)
      assert.ok(existsSync(join(dist, path, path.endsWith('/') ? 'index.html' : '')), path)
    }
  }
  for (const entry of ['library', 'components']) {
    const page = read(entry + '/index.html')
    for (const id of ['find', 'entries', 'browse', 'controls', 'stage', 'notes', 'mix', 'replay', 'link']) {
      assert.ok(page.includes('id="' + id + '"'), entry + ' needs ' + id)
    }
    assert.ok(page.includes('src="/library/library.mjs"'))
  }
  for (const file of list(join(root, 'kit/library'))) assert.ok(existsSync(join(dist, 'library', file)), file)
})

test('every page wears the same navigation and closing footer, stamped in before it loads', () => {
  const dist = join(root, 'dist'), bare = new Set(['craft/specimen/index.html'])
  const strip = html => html.replace(/ aria-current="(?:page|true)"/g, '')
  const part = (html, tag, name) => strip(html.match(new RegExp(`<${tag} class="[^"]+" data-shell="${name}">[\\s\\S]*?</${tag}>`))?.[0] ?? '')
  const pages = list(dist).filter(file => file.endsWith('.html') && !bare.has(file))
  const home = readFileSync(join(dist, 'index.html'), 'utf8')
  const signature = part(home, 'footer', 'footer').match(/class="signature"[^>]*>\s*<img\b[^>]*>/)?.[0] ?? ''
  assert.match(signature, /\bwidth="64"/)
  assert.match(signature, /\bheight="64"/)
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
