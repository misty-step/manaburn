import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ROOM } from '../src/craft.mjs'
import worker from '../scripts/worker.mjs'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')

test('each semantic relationship is available directly on inline and vertical groups', () => {
  const tokens = JSON.parse(read('src/tokens.json'))
  const core = read('src/manaburn.css')
  const primitives = read('src/primitives.css')
  for (const [gap, length] of Object.entries(tokens.spacing.gap)) {
    assert.ok(core.includes('--mb-gap-' + gap + ': ' + length + ';'))
    assert.ok(primitives.includes(':is(.mb-stack, .mb-cluster)[data-gap=' + gap + '] { gap: var(--mb-gap-' + gap + '); }'))
  }
  assert.equal(tokens.layout.cardPadding, '16px')
  assert.match(core, /--mb-card-padding: 16px;/)
  assert.match(primitives, /\.mb-card \{\s+padding: var\(--mb-card-padding\)/)
  assert.match(primitives, /\.mb-quiet \{[^}]*background: var\(--mb-canvas\)/)
})

test('whatever lights up gets one shared allowance, and gives it back so the words stay in line', () => {
  const css = Object.fromEntries(['manaburn', 'primitives', 'navigation', 'controls', 'instruments'].map(name => [name, read(`src/${name}.css`)]))
  assert.match(css.manaburn, new RegExp(`--mb-room: ${ROOM.fill}px;`))
  assert.match(css.primitives, new RegExp(`:where\\(\\.mb :focus-visible\\) \\{[^}]*outline-offset: ${ROOM.ring}px`))
  for (const [file, rule] of [['primitives', '.mb-lit,'], ['primitives', '.mb-tabs a, .mb-tabs button {'], ['primitives', '.mb-accordion > details > summary {'], ['primitives', ':is(.mb-footer, .mb-footer-illustrated) a {'], ['primitives', '.mb-studio-footer a {'], ['navigation', ':is(.mb-drawer, .mb-capsule) a {'], ['controls', '.mb-modal-body {'], ['instruments', '.mb-signature nav a {']]) {
    const block = css[file].split(rule)[1]?.split('}')[0] ?? ''
    assert.match(block, /margin-inline: calc\(-1 \* var\(--mb-room\)\)/, rule)
    assert.match(block, /padding(?:-inline)?: [^;]*var\(--mb-room\)/, rule)
  }
})

test('the release probe reports the deployed revision without caching; other paths are assets', async () => {
  const env = { RELEASE: '123abc', ASSETS: { fetch: () => new Response('asset') } }
  const response = await worker.fetch(new Request('https://example.test/api/health'), env)
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  const { version } = JSON.parse(read('package.json'))
  assert.deepEqual(await response.json(), { ok: true, version: '123abc', commit_sha: '123abc', package_version: version })
  assert.equal(read('CHANGELOG.md').match(/^## (\S+)/m)[1], version)
  assert.ok(read('dist/changelog/index.html').includes('id="v' + version + '"'))
  assert.equal(await (await worker.fetch(new Request('https://example.test/'), env)).text(), 'asset')
})

test('docs and policies are one link away on every page, and each policy says how to reach us', () => {
  const footer = read('kit/shell/footer.html')
  assert.match(read('kit/shell/nav.html'), /href="\/docs\/"/)
  for (const slug of ['privacy', 'terms']) {
    assert.ok(footer.includes(`href="/${slug}"`))
    const html = read(`kit/${slug}.html`)
    assert.match(html, /mailto:hello@mistystep.io/)
    assert.match(html, /<!-- shell:footer -->/)
    assert.ok(html.indexOf('theme-init.js') < html.indexOf('rel="stylesheet"'))
  }
  assert.match(read('kit/privacy.html'), /theme preference/)
  assert.match(read('LICENSE'), /^MIT License/)
})
