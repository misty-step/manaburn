import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { auditDesign } from '../src/lint-design.mjs'
import { checkSlop } from '../src/lint-slop.mjs'
import { initDesign, parseArgs } from '../bin/manaburn.mjs'

const example = fileURLToPath(new URL('../guide/app', import.meta.url))
/** The example app with some files added or replaced, audited. Returns "file rule" lines. */
function plant(t, files) {
  const dir = mkdtempSync(join(tmpdir(), 'mb-design-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  cpSync(example, dir, { recursive: true })
  for (const [name, change] of Object.entries({ 'package.json': '{"name":"@acme/tideline"}', ...files })) {
    mkdirSync(dirname(join(dir, name)), { recursive: true })
    writeFileSync(join(dir, name), typeof change === 'function' ? change(readFileSync(join(dir, name), 'utf8')) : change)
  }
  return { dir, rules: auditDesign(dir).findings.map(f => `${f.file} ${f.rule}`) }
}

test('outside design/, every way to draw your own look is rejected', t => {
  const escapes = {
    'raw-color': {
      css: ['a { color: #f00 }', 'a { color: rgb(1 2 3) }', 'a { background: hsl(20 50% 50%) }', 'a { color: white }', 'a { --x: #abcdef }', 'a { --mb: 0; color: #111111 } /* manaburn-allow-hex */'],
      tsx: ['<p style={{ color: "#f00" }} />', 'const c = "#0af"', 'ctx.fillStyle = "white"', 'el.style.color = "red"', 'const chart = { line: "rgb(1,2,3)" }', '<svg><path fill="white" /></svg>'],
      html: ['<p style="color:#f00">x</p>', '<style>p { color: navy }</style>', '<script>const c = "#00aaff"</script>'],
    },
    'typography': { css: ['a { font-family: Inter }', "a { font-family: 'Inter' }", 'a { font: 12px Arial }', 'a { font-size: 13px }', "@font-face { src: url('x.woff2') }"], tsx: ['<p style={{ fontSize: 13 }} />'] },
    'spacing': { css: ['a { padding: 13px }', 'a { gap: calc(var(--mb-space-2) + 1px) }', 'a { --g: 9px; margin: var(--g) }'], tsx: ["<p style={{ marginTop: 7 }} />", "el.style.setProperty('padding', '9px')"] },
    'motion': { css: ['a { transition: opacity .3s }'] },
    'token-override': { css: [':root { --mb-accent: var(--mb-ink) }'], tsx: ["root.style.setProperty('--mb-accent', 'var(--mb-ink)')"] },
    'component-style': {
      css: ['.promo { background: var(--mb-surface) }', '.promo { border-radius: var(--mb-card-radius) }', '.promo { @media (width > 1px) { box-shadow: var(--mb-shadow-float) } }', 'a { outline: none }'],
      tsx: ['<p className="bg-red-500" />', '<p className={`p-[7px]`} />', 'const B = styled.b`border: 1px solid var(--mb-ink);`', 'sheet.replaceSync(`.a { background: var(--mb-float) }`)'],
    },
    'raw-control': {
      html: ['<button>Go</button>', '<input>', '<select></select>', '<button class="mine">Go</button>', '<button class="mb-stack">Go</button>', '<button class="mb-pill-made-up">Go</button>', '<div role="button">Go</div>', '<div onclick="go()">Go</div>'],
      tsx: ['<button onClick={() => a > b}>Go</button>', 'document.createElement("button")', 'const t = `<textarea></textarea>`', "<p>Don't</p>\n<input value={x} />", '<span onClick={go}>Go</span>'],
    },
    'side-door': { tsx: ["import { secret } from '../design/secret.mjs'", "import { secret } from '@/design/secret'"] },
    'skin': { html: ['<div data-register="instrument"></div>'] },
  }
  for (const [rule, kinds] of Object.entries(escapes)) for (const [type, samples] of Object.entries(kinds)) for (const sample of samples) {
    const file = 'feature/x.' + type, { rules } = plant(t, { [file]: sample })
    assert.ok(rules.includes(`${file} design/${rule}`), `${rule}: ${sample}\n${rules}`)
  }
})

test('honest layout, addresses, numbers and Manaburn controls pass', t => {
  const { rules } = plant(t, {
    'feature/x.css': '.grid { display: grid; grid-template-columns: 200px 1fr; gap: var(--mb-gap-groups); padding: 0 var(--mb-space-4); margin: 0 auto; border: 0; border-block-end: var(--mb-hairline); color: var(--mb-muted); font: inherit; transition: opacity var(--mb-tint-time) var(--mb-ease-out) }\n@media (min-width: 40rem) { .grid:hover { opacity: .9 } }',
    'feature/x.tsx': `// was #fff
      import { JobRow } from '../design/kit'
      const a = document.querySelector('#add'), note = 'See #123 and PR #456', link = 'https://x.test/#abc'
      export const X = () => <><a href="#fade">Don't go</a><button className="mb-pill mb-pill-ghost" onClick={() => a > 1}>Save draft</button>
        <label className="mb-switch"><input type="checkbox" role="switch" /></label><input type="hidden" /><p style={{ display: 'grid', gap: 0 }}>red</p></>`,
    'feature/x.html': '<meta name="theme-color" content="#ffffff"><div class="mb-segment"><button role="tab">Day</button></div><code>#fff</code><!-- <button> --><div class="stepper"><button class="stepper">3</button></div>',
    'feature/x.test.mjs': 'const c = "#fff"',
  })
  assert.deepEqual(rules, [])
})

test('inside design/, nothing is added without a reason and a storyboard entry', t => {
  const brand = change => text => { const value = JSON.parse(text); change(value); return JSON.stringify(value) }
  const add = text => source => source + text
  for (const [files, expected] of [
    [{}, []],
    [{ 'design/kit.mjs': add('\nexport function Promo() {}\n') }, ['design/kit.mjs design/undocumented', 'design/kit.mjs design/undocumented']],
    [{ 'design/kit.mjs': add('\nexport default 1\n') }, ['design/kit.mjs design/undocumented']],
    [{ 'design/tokens.css': add('.promo { background: var(--mb-float) }') }, ['design/tokens.css design/undocumented']],
    [{ 'design/tokens.css': add(':root.mb { --mb-card-radius: 0 }') }, ['design/tokens.css design/undocumented']],
    [{ 'design/tokens.css': add('.stepper { color: rgb(1 2 3) }') }, ['design/tokens.css design/raw-color']],
    [{ 'design/tokens.css': add('.stepper { color: #123 }') }, ['design/tokens.css raw-color']],
    [{ 'design/brand.json': brand(b => { b.why.Stepper = 'Needed' }) }, ['design/kit.mjs design/undocumented']],
    [{ 'design/brand.json': brand(b => { b.why.Gone = 'One that was here and has since left.' }) }, ['design/brand.json design/stale']],
    [{ 'design/brand.json': brand(b => { b.register = 'neon' }) }, ['design/brand.json design/brand']],
  ]) assert.deepEqual(plant(t, files).rules, expected, JSON.stringify(Object.keys(files)))

  const { dir } = plant(t, {})
  rmSync(join(dir, 'design'), { recursive: true })
  assert.deepEqual(new Set(auditDesign(dir).findings.filter(f => f.file.startsWith('design/')).map(f => f.rule)), new Set(['design/missing']))
})

test('strict names the tells of a generated page, in design/ and out of it, and leaves honest code alone', t => {
  const tells = {
    'slop/pulsing-dot': { css: ['.live-dot { width: 8px; border-radius: 50%; animation: pulse 2s infinite }', '@keyframes zz { 50% { opacity: .3 } } .x { inline-size: 10px; border-radius: 9999px; animation: zz 1s infinite }'], tsx: ['<span className="h-2 w-2 rounded-full animate-pulse" />'] },
    'type/tabular-figures': { css: ['.run-counter { font: 500 2rem/1 var(--mb-sans) }', '.elapsed { font-variant-numeric: normal }'] },
    'copy/nav-ampersand': { html: ['<nav><a href="/a">Runs &amp; logs</a></nav>'], tsx: ['<nav><Link to="/a">Runs & logs</Link></nav>', "const navItems = [{ label: 'Runs & logs', href: '/r' }]"] },
    'mobile/touch-target': { css: ['.mb-pill { min-block-size: 36px }', ':root.mb { --mb-tap: 2.25rem }', '.save-button { height: 32px }'], tsx: ['<button className="mb-pill h-9">Save draft</button>'] },
    'design/raw-color': { tsx: ['const c = new Color(0xff8800)'] },
  }
  for (const [rule, kinds] of Object.entries(tells)) for (const [type, samples] of Object.entries(kinds)) for (const sample of samples) {
    assert.ok(plant(t, { ['feature/x.' + type]: sample }).rules.includes(`feature/x.${type} ${rule}`), `${rule}: ${sample}`)
  }
  assert.ok(plant(t, { 'design/tokens.css': css => css + '.stepper::after { width: 6px; border-radius: 50%; animation: pulse 1s infinite }' }).rules.includes('design/tokens.css slop/pulsing-dot'))
  assert.deepEqual(plant(t, {
    'design/tokens.css': css => css + `.stepper { border-radius: 4px; height: 14px; animation: breathe 2s infinite }
      .stepper output { font: 500 1rem/1 var(--mb-sans); font-variant-numeric: tabular-nums } @media (pointer: fine) { .stepper .mb-pill { min-block-size: 32px } }`,
    'feature/x.html': '<nav><a href="/a?x=1&amp;y=2">AT&amp;T</a></nav><p>Salt &amp; light</p><nav aria-label="Breadcrumb"><a href="/">Tea &amp; cake</a></nav>',
    'feature/x.tsx': "const books = [{ title: 'Pride & Prejudice', href: '/p' }]; const X = () => <button className=\"mb-pill md:h-9\">Save draft</button>",
    'feature/x.css': '.mb-bar-row { --mb-bar: 62 }',
  }).rules, [])
  // A round skeleton stands in for a face. It's large, or its size is for the rendered check to measure.
  const pulse = '@keyframes pulse { 50% { opacity: .4 } } ', quiet = {
    css: [pulse + '.face { border-radius: 50%; animation: pulse 2s infinite }', pulse + '.face { inline-size: 3em; border-radius: 50%; animation: pulse 2s infinite }', pulse + '.live-panel { animation: pulse 2s infinite }'],
    tsx: ['<div className="h-12 w-12 rounded-full animate-pulse" />', '<div className="h-4 w-full rounded-full animate-pulse" />', '<div className="size-[48px] rounded-full animate-pulse" />'],
  }
  for (const [type, samples] of Object.entries(quiet)) for (const sample of samples) checkSlop('x.' + type, sample, (_, rule) => assert.fail(rule + ': ' + sample))
})

test('init-design starts a kit that already passes and never overwrites one', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'mb-init-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  writeFileSync(join(dir, 'package.json'), '{"name":"@acme/harbor","dependencies":{"@misty-step/manaburn":"*"}}')
  assert.equal((await initDesign(dir)).length, 3)
  assert.equal(JSON.parse(readFileSync(join(dir, 'design/brand.json'))).name, 'harbor')
  assert.match(readFileSync(join(dir, 'design/kit.mjs'), 'utf8'), /from '@misty-step\/manaburn'/)
  assert.deepEqual(auditDesign(dir).findings, [])
  writeFileSync(join(dir, 'design/tokens.css'), 'mine')
  assert.deepEqual(await initDesign(dir), [])
  assert.equal(readFileSync(join(dir, 'design/tokens.css'), 'utf8'), 'mine')
  assert.deepEqual(parseArgs(['gallery', 'app', '--serve', '8080']), { command: 'storyboard', app: 'app', port: 8080 })
  assert.throws(() => parseArgs(['storyboard', '--nope']), /Unknown flag/)
})
