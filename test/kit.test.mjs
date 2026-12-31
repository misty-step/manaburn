import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import * as kit from '@misty-step/manaburn'
import { check } from '@misty-step/manaburn/lint'
import { kitCSS } from '../scripts/build.mjs'
import { HEX_BUDGET, KIT_MODULES, KIT_SHEETS, missingSheets } from '../src/lint-kit.mjs'
import { inspectKit } from '../bin/manaburn-audit.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const read = path => readFileSync(join(root, path), 'utf8')
const src = readdirSync(join(root, 'src'))
const rules = findings => findings.map(f => f.rule)

function app(t, files) {
  const dir = mkdtempSync(join(tmpdir(), 'mb-kit-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  for (const [name, source] of Object.entries({ 'package.json': '{"name":"app"}', ...files })) {
    mkdirSync(dirname(join(dir, name)), { recursive: true })
    writeFileSync(join(dir, name), source)
  }
  return dir
}
function run(dir, ...args) {
  const { status, stderr } = spawnSync(process.execPath, [join(root, 'bin/manaburn-check'), ...args], { cwd: dir, encoding: 'utf8' })
  return { status, stderr, rules: stderr.trim().split('\n').filter(Boolean).map(line => line.split(' ')[1].slice(0, -1)) }
}

test('one stylesheet, one module and one head script carry the whole kit', async () => {
  const { exports } = JSON.parse(read('package.json'))
  assert.deepEqual([exports['.'], exports['./kit.css'], exports['./kit-init.js']], ['./src/kit.mjs', './src/kit.css', './src/kit-init.js'])
  assert.deepEqual([...KIT_SHEETS].sort(), src.filter(name => name.endsWith('.css') && name !== 'kit.css').sort())
  assert.equal(read('src/kit.css'), await kitCSS(), 'run npm run build')
  assert.ok(KIT_SHEETS.indexOf('navigation.css') < KIT_SHEETS.indexOf('instruments.css'), 'hardware tabs restyle the plain ones')

  // Everything a page can import on its own is on the root, and is the same thing.
  const others = { 'craft.mjs': ['contrast'], 'stage.mjs': ['mix'] }
  const modules = [...src.filter(name => name.endsWith('.mjs') && name !== 'kit.mjs' && !name.startsWith('lint')), 'primitives/optimistic-action.mjs']
  for (const name of modules) for (const [key, value] of Object.entries(await import('../src/' + name))) {
    if (!others[name]?.includes(key)) assert.equal(kit[key], value, `${name} ${key}`)
  }

  const init = read('src/kit-init.js')
  for (const name of ['theme-init.js', 'palette-init.js']) assert.ok(init.includes(read('src/' + name).split('*/\n')[1].trim()), name)
  const classes = [], dataset = {}
  const document = { documentElement: { classList: { add: (...names) => classes.push(...names) }, dataset }, querySelector: () => null, adoptedStyleSheets: [] }
  const saved = { 'manaburn.theme': 'dark', 'manaburn.palette': JSON.stringify({ code: 'AB-CD', css: ':root{}' }) }
  vm.runInNewContext(init, { document, localStorage: { getItem: key => saved[key] ?? null }, CSSStyleSheet: class { replaceSync(css) { this.css = css } } })
  assert.deepEqual([classes, { ...dataset }, document.adoptedStyleSheets[0].css], [['mb', 'mb-feedback'], { mbTheme: 'dark', mbDye: 'AB-CD' }, ':root{}'])
})

test('plain-element resets weigh nothing', () => {
  const css = read('src/primitives.css').replace(/\/\*[\s\S]*?\*\//g, '')
  const start = css.indexOf('@layer manaburn.base {') + 22, base = css.slice(start, css.indexOf('\n}\n', start))
  const selectors = [...base.matchAll(/(?:^|[{};])\s*([^{};@]+)\{/g)].map(m => m[1].trim())
  assert.ok(selectors.length >= 10)
  // Strip balanced :where(…) and the :not() that only holds one. Nothing may be left.
  for (const selector of selectors) {
    let rest = selector, last
    do { last = rest; rest = rest.replace(/:where\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)/g, '').replaceAll(':not()', '') } while (rest !== last)
    assert.equal(rest.trim(), '', selector)
  }
})

test('an app on the whole kit passes, with a register, a preloaded part and two marked colors', t => {
  const dir = app(t, {
    'index.html': '<html class="mb" data-manaburn-register="cantrip-particles"><script src="/manaburn/kit-init.js"></script><link rel="modulepreload" href="/manaburn/theme.mjs"><link rel="stylesheet" href="/manaburn/kit.css"><script type="module">import { mountKit } from "/manaburn/kit.mjs"; mountKit()</script></html>',
    'app.css': '@import "@misty-step/manaburn/kit.css";\n:root { --mb-accent: light-dark(#4A6A26, #9CBF6Aff) } /* manaburn-allow-hex */\n.ticket { color: var(--mb-accent-text) }',
    'app.ts': `import { mountTable } from '@misty-step/manaburn'\nimport tokens from "@misty-step/manaburn/tokens.json"\n// import { x } from '@misty-step/manaburn/table.mjs'\nconst sample = "import { x } from '@misty-step/manaburn/table.mjs'"\nimport feedback from './manaburn-notes/feedback.mjs'`,
    'worker.mjs': "import { edgeMedia } from '@misty-step/manaburn/cf-edge-media.mjs'",
  })
  assert.deepEqual(run(dir), { status: 0, stderr: '', rules: [] })
})

test('fragment picking fails in every way a file can load one', () => {
  const picks = {
    'app.css': ['@import "@misty-step/manaburn/primitives.css";', '@import"@misty-step/manaburn/primitives.css";', '@import url(/assets/manaburn/manaburn.css) layer(x);'],
    'app.html': [
      '<link rel="stylesheet" href="/manaburn/primitives.css">', "<link href=/manaburn/table.css?v=2 rel=stylesheet>",
      '<script src="../manaburn/theme-init.js"></script>', '<script type="module">import { pop } from "/manaburn/tactile.mjs"</script>',
      '<style>@import "/manaburn/controls.css";</style>',
    ],
    'app.mjs': [
      "import { pop } from '@misty-step/manaburn/tactile.mjs'", 'import "@misty-step/manaburn/manaburn.css"',
      "const m = await import('@misty-step/manaburn/particles.mjs')", 'const m = await import(`/manaburn/particles.mjs`)', 'const { mountOptimisticActions } = require("@misty-step/manaburn/optimistic-action.mjs")',
      "import {\n  mountTable,\n} from '../vendor/manaburn/src/table.mjs'", "export * from '@misty-step/manaburn/springs.mjs'",
    ],
    'app.tsx': ["import { createIcon } from '@misty-step/manaburn/icons.mjs'"],
  }
  for (const [file, sources] of Object.entries(picks)) for (const source of sources) {
    assert.deepEqual(rules(check(file, source)), ['foundation/fragment-import'], `${file}: ${source}`)
  }
  assert.match(check('a.css', picks['app.css'][0])[0].message, /primitives\.css is one part of Manaburn\. Load kit\.css/)
})

test('allowed colors come from one small budget that a second file cannot refill', t => {
  const line = '.a { --mb-brand: light-dark(#111111, #eeeeee) } /* manaburn-allow-hex */\n'
  assert.equal(HEX_BUDGET, 2)
  assert.deepEqual(check('app.css', line), [])
  const over = check('app.css', line.repeat(2))
  assert.deepEqual(over.map(f => [f.rule, f.line]), [['raw-color-budget', 2], ['raw-color-budget', 2]])

  const split = run(app(t, { 'a.css': line, 'c.html': `<style>${line}</style>` }))
  assert.deepEqual([split.status, split.rules], [1, ['raw-color-budget', 'raw-color-budget']])
  // Each app in a workspace has its own.
  assert.equal(run(app(t, { 'one/package.json': '{}', 'one/a.css': line, 'two/package.json': '{}', 'two/a.css': line })).status, 0)
})

test('a vendored copy is whole and unedited, under any folder name', t => {
  const whole = app(t, {}), copy = join(whole, 'public/manaburn')
  cpSync(join(root, 'src'), copy, { recursive: true })
  assert.deepEqual(run(whole), { status: 0, stderr: '', rules: [] })

  writeFileSync(join(copy, 'manaburn.css'), read('src/manaburn.css').replace('--mb-tap: 44px', '--mb-tap: 30px'))
  const drift = run(whole)
  assert.deepEqual([drift.status, drift.rules], [1, ['foundation/vendored-drift']])
  assert.match(drift.stderr, /public\/manaburn\/manaburn\.css:1:1 /)

  const some = Object.fromEntries(['manaburn.css', 'primitives.css', 'springs.mjs'].map(name => ['styles/base/' + name, read('src/' + name)]))
  const partial = run(app(t, some))
  assert.deepEqual([partial.status, partial.rules], [1, ['foundation/partial-kit']])
  assert.match(partial.stderr, /lacks \d+ files/)
  // The same rule holds when only the odd file is checked, or a script is edited.
  assert.deepEqual(rules(check('web/manaburn/springs.mjs', 'export const spring = 1')), ['foundation/vendored-drift'])
  assert.deepEqual(check('web/manaburn/springs.mjs', read('src/springs.mjs').replaceAll('\n', '\r\n')), [])
})

test('a bundle is judged by what it holds, not by what its file is called', () => {
  const all = KIT_SHEETS.map(name => read('src/' + name)).join('\n')
  const minified = all.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\[([\w-]+)='([\w-]+)'\]/g, '[$1=$2]')
  assert.deepEqual(missingSheets(minified), [])
  assert.deepEqual(missingSheets(read('src/manaburn.css') + read('src/primitives.css')), KIT_SHEETS.filter(name => !['manaburn.css', 'primitives.css'].includes(name)))
  assert.deepEqual(missingSheets(all.replaceAll('.mb-toast', '.toast')), ['controls.css'])
  // Bundled package styles spend none of the app's colors, however a minifier writes them.
  const squeezed = minified.replaceAll('transparent', '#0000').replace(/rgb\(0 0 0 \/ 0?\.2\)/g, '#0003').replace(/#([\da-f])\1([\da-f])\2([\da-f])\3\b/gi, '#$1$2$3')
  for (const css of [minified, squeezed]) assert.deepEqual(check('app.9f3c.css', css), [])
  // The marker is gone by then, so the role alone spends the budget. Nothing else slips through.
  const brand = ':root{--mb-accent:light-dark(#176688,#7bf)}'
  assert.deepEqual(check('app.9f3c.css', squeezed + brand), [])
  assert.deepEqual(rules(check('app.9f3c.css', squeezed + brand + ':root{--mb-brand:#fed}')), ['raw-color-budget'])
  assert.deepEqual(rules(check('app.9f3c.css', squeezed + '.a{color:#176688}:root{--mb-ink:#171717}')), ['raw-color', 'raw-color'])
  assert.deepEqual(rules(check('app.9f3c.css', squeezed + '.a{-webkit-text-fill-color:#123456;color:#abcdef00}')), ['raw-color', 'raw-color'])
})

test('a filename proves nothing: an app may own styles/kit.css, and an edited copy is still a copy', t => {
  const own = app(t, { 'styles/kit.css': '.ticket { color: var(--mb-ink) }', 'styles/theme.mjs': 'export const theme = 1', 'public/kit-init.js': read('src/kit-init.js') })
  assert.deepEqual(run(own), { status: 0, stderr: '', rules: [] })

  const edited = app(t, { 'public/kit-init.js': read('src/kit-init.js'), 'public/theme.mjs': 'export const theme = 1',
    'styles/kit.css': read('src/kit.css').replace('--mb-tap: 44px', '--mb-tap: 30px') })
  const drift = run(edited)
  assert.deepEqual(drift.rules, ['foundation/vendored-drift'])
  assert.match(drift.stderr, /styles\/kit\.css/)

  // A stray part is a finding. The app's own file beside it is not.
  const beside = run(app(t, { 'styles/primitives.css': read('src/primitives.css'), 'styles/kit.css': '.ticket { color: var(--mb-ink) }' }))
  assert.deepEqual(beside.rules, ['foundation/partial-kit'])

  // Bringing our package.json along does not turn a copy into the original.
  const whole = app(t, { 'vendor/manaburn/package.json': read('package.json') })
  cpSync(join(root, 'src'), join(whole, 'vendor/manaburn/src'), { recursive: true })
  assert.equal(run(whole).status, 0)
  writeFileSync(join(whole, 'vendor/manaburn/src/springs.mjs'), read('src/springs.mjs') + '\nexport const fork = 1')
  assert.deepEqual(run(whole).rules, ['foundation/vendored-drift'])
})

test('the audit wants a kit that ran, with every module beside it untouched', () => {
  const at = name => 'https://app.test/assets/' + name
  const file = (name, source = read('src/' + name)) => ({ url: at(name), asked: [at(name)], type: name.endsWith('.css') ? 'stylesheet' : 'script', source })
  const files = ['kit.css', 'kit.mjs', ...KIT_MODULES].map(name => file(name))
  const page = { files, executed: files.slice(1).map(f => f.url), sheets: [at('kit.css')], inline: [], applied: true, mounted: false }
  const found = change => rules(inspectKit({ ...page, ...change }))
  assert.deepEqual(found({}), [])
  const swap = (name, source) => files.map(f => f.url === at(name) ? file(name, source) : f)
  for (const name of ['springs.mjs', 'color.mjs', 'primitives/optimistic-action.mjs']) {
    assert.deepEqual(found({ files: swap(name, read('src/' + name) + '\n// fork') }), ['foundation/vendored-drift'], name)
  }
  assert.deepEqual(found({ files: files.filter(f => f.url !== at('springs.mjs')) }), ['foundation/vendored-drift'])
  // Downloaded is not run, and a part that ran is not the kit.
  assert.deepEqual(found({ executed: [] }), ['foundation/missing-import'])
  assert.deepEqual(found({ executed: [at('icons.mjs')] }), ['foundation/partial-kit'])
  assert.deepEqual(found({ sheets: [] }), ['foundation/missing-import'])
  // Bundled: one renamed script that ran mountKit(), one style element.
  assert.deepEqual(found({ files: [], executed: [], sheets: [], inline: [read('src/kit.css')], mounted: true }), [])
})
