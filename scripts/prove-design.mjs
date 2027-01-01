// npm run test:foundation, beside prove-kit.mjs. One sample app goes through the
// public commands: it passes, its gallery works, and each way out of design/ fails.
// PROOF_DIR keeps the screenshots.
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { appendFile, cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { audit, chromium, openTarget } from '../bin/manaburn-audit.mjs'
import { scan } from '../src/lint-scan.mjs'

const root = fileURLToPath(new URL('../', import.meta.url)), sample = join(root, 'scripts/fixtures/tideline')
const temp = await mkdtemp(join(tmpdir(), 'design-')), proof = process.env.PROOF_DIR
const run = (bin, ...args) => promisify(execFile)(process.execPath, [join(root, 'bin', bin), ...args]).then(({ stdout, stderr }) => ({ code: 0, stdout, stderr }), error => error)
let browser
before(async () => { browser = await chromium().launch() })
after(async () => { await browser?.close(); await rm(temp, { recursive: true, force: true }) })

let apps = 0
/** A copy of the sample with files added, or appended to when the name starts with +. */
async function app(files = {}) {
  const dir = join(temp, 'app-' + ++apps)
  await cp(sample, dir, { recursive: true, filter: path => !path.includes('.manaburn') })
  for (const [name, text] of Object.entries(files)) {
    const path = join(dir, name.replace(/^\+/, ''))
    await mkdir(dirname(path), { recursive: true })
    await (name[0] === '+' ? appendFile : writeFile)(path, text)
  }
  return dir
}
const rules = findings => [...new Set(findings.map(item => item.rule))].sort()

test('the sample passes, and its gallery is clean and live in both themes and sizes', async () => {
  const dir = await app()
  assert.deepEqual((await audit(dir, { browser })).findings, [])
  const made = await run('manaburn.mjs', 'gallery', dir, ...proof ? ['--screenshots', proof] : [])
  assert.equal(made.code, 0, made.stderr)
  assert.match(made.stdout, /3 components, 19 tokens/)

  const entry = await openTarget(join(dir, '.manaburn/gallery')), page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' }), errors = []
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/*', entry.route)
  await page.goto(entry.url)
  const board = page.frameLocator('#board'), frame = () => page.frames().find(item => item.url().endsWith('board.html'))
  await board.locator('#TideGauge').waitFor()
  assert.equal(await board.locator('[data-mb-specimen] > *:first-child').count(), 10, 'nine states and the button row')
  const look = () => frame().evaluate(() => ({ width: innerWidth, paper: getComputedStyle(document.documentElement).backgroundColor }))
  const day = await look()
  await page.getByRole('tab', { name: 'Dark' }).click()
  await page.getByRole('tab', { name: /^Phone/ }).click()
  await frame().waitForFunction(() => innerWidth === 390 && document.documentElement.dataset.mbTheme === 'dark')
  assert.deepEqual([day.width, (await look()).paper !== day.paper], [1440, true])
  const ratios = await board.locator('.board-pair strong').allTextContents()
  assert.ok(ratios.length === 11 && ratios.every(text => parseFloat(text) >= 4.5), ratios.join())
  await board.locator('#PlaceButton button').first().click()
  await board.locator('#PlaceButton button').first().and(board.locator('[aria-pressed=true]')).waitFor()
  await board.locator('#sound').click()
  await board.getByText('Sound is on.').waitFor()
  assert.deepEqual(errors, [])
  await page.close()
})

test('a new app starts clean, and init and gallery never write over someone’s work', async () => {
  const dir = join(temp, 'fresh')
  await mkdir(join(dir, 'photos'), { recursive: true })
  await writeFile(join(dir, 'package.json'), '{"name":"@misty-step/field-notes"}')
  await writeFile(join(dir, 'photos/one.txt'), 'mine')
  await writeFile(join(dir, 'index.html'), '<!doctype html><html lang="en" class="mb"><meta name="viewport" content="width=device-width"><script src="/manaburn/kit-init.js"></script><link rel="stylesheet" href="/manaburn/kit.css"><script type="module" src="/manaburn/kit.mjs"></script><body><h1>Notes</h1></body></html>')
  assert.deepEqual(rules((await audit(dir, { browser })).findings), ['design/missing-kit'])
  assert.equal((await run('manaburn.mjs', 'init', dir, '--register', 'instrument')).code, 0)
  assert.equal(JSON.parse(await readFile(join(dir, 'design/design.json'))).name, 'Field notes')
  assert.deepEqual(scan(dir), [])
  // The page hasn't loaded the kit it now has.
  assert.deepEqual(rules((await audit(dir, { browser })).findings), ['design/not-loaded', 'design/register-mismatch'])
  const made = await run('manaburn.mjs', 'gallery', dir)
  assert.equal(made.code, 0, made.stderr)
  assert.equal((await run('manaburn.mjs', 'init', dir)).code, 2)
  assert.equal((await run('manaburn.mjs', 'gallery', dir, '--out', join(dir, 'photos'))).code, 2)
  assert.equal(await readFile(join(dir, 'photos/one.txt'), 'utf8'), 'mine')
})

const escapes = {
  'hex in a stylesheet': [{ '+app.css': '.a { color: #c0ffee }' }, 'design/raw-color'],
  'the two marked colors an app without a kit may keep': [{ '+app.css': ':root { --mb-accent: #c0ffee } /* manaburn-allow-hex */' }, 'design/token-override'],
  'rgb, hsl, oklch and named colors': [{ 'a.css': '.a { color: rgb(1 2 3) }', 'b.css': '.a { --x: hsl(1 2% 3%) }', 'c.css': '.a { fill: oklch(.5 .1 20) }', 'd.css': '.a { color: tomato }' }, 'design/raw-color', 4],
  'color behind a token fallback': [{ 'a.css': '.a { color: var(--mb-ink, #111) }' }, 'design/raw-color'],
  'color in Sass': [{ 'a.scss': '// note\n.a { .b { color: #123456 } }' }, 'design/raw-color'],
  'color on a canvas and in JSX': [{ 'a.js': "pen.fillStyle = '#ff0044'", 'b.tsx': "export const B = () => <p style={{ color: 'red' }}>Hi</p>" }, 'design/raw-color', 2],
  'a typeface': [{ 'a.css': ".a { font-family: 'Comic Sans MS' }", 'b.css': '.b { font: 400 1em Georgia, serif }' }, 'design/font-family', 2],
  'a type size': [{ 'a.css': '.a { font-size: 13px }' }, 'design/raw-type'],
  'spacing off the scale': [{ 'a.css': '.a { padding: 13px }', 'b.css': '.a { gap: calc(var(--mb-gap-label) + 3px) }' }, 'design/raw-spacing', 2],
  'its own timing': [{ 'a.css': '.a { transition: opacity 90ms linear }' }, 'design/raw-motion'],
  'a homemade card, even in tokens': [{ 'a.css': '.tile { background: var(--mb-surface) }', 'b.css': '.tile { border-radius: var(--mb-card-radius) }', 'c.jsx': 'export const C = () => <div className="bg-slate-100">Hi</div>' }, 'design/ad-hoc-component', 3],
  'restyling a control': [{ 'a.css': 'main button { color: var(--mb-muted) }', 'b.css': '.place-button { padding: 0 }', 'c.css': '.mb-pill { letter-spacing: 0 }' }, 'design/control-override', 3],
  'a token nobody defined': [{ 'a.css': '.a { --gap: 13px; gap: var(--gap) }' }, 'design/unknown-token'],
  'a bare control in HTML': [{ 'a.html': '<button>Save trip</button>', 'b.html': '<div class="mb-card"><input name="x"></div>' }, 'design/raw-control', 2],
  'a bare control in JSX': [{ 'a.tsx': "export const A = () => <><p>Don't</p><button onClick={() => go(1 > 0)}>Save trip</button></>", 'b.tsx': 'export const B = ({ c }) => <select className={c} />' }, 'design/raw-control', 2],
  'a bare control from script': [{ 'a.mjs': "const b = document.createElement('button')", 'b.mjs': 'host.innerHTML = `<textarea></textarea>`' }, 'design/raw-control', 2],
  'something posing as a control': [{ 'a.html': '<DIV role="button">Save trip</DIV>', 'b.jsx': 'export const B = () => <div contentEditable>Hi</div>', 'c.html': '<BUTTON>Save trip</BUTTON>' }, 'design/raw-control', 3],
  'a stylesheet written in script': [{ 'a.mjs': "sheet.replaceSync('.a { background: red }')", 'b.ts': "const B = styled.div`border-radius: 4px;`", 'c.js': "el.setAttribute('style', 'box-shadow: var(--mb-shadow)')", 'd.css': '.a { @apply rounded p-4; }' }, ['design/ad-hoc-component', 'design/raw-color'], 4],
  'a second package.json to hide behind': [{ 'ui/package.json': '{"name":"ui"}', 'ui/a.css': '.a { color: #123 }' }, 'design/raw-color'],
  'a token with no reason': [{ '+design/tokens.css': ':root { --tide-foam: #fff; }' }, 'design/undocumented-token'],
  'a slot Manaburn doesn’t have': [{ '+design/tokens.css': ':root { --mb-acent: var(--tide-deep); /* The hull color again */ }' }, 'design/unknown-slot'],
  'a raw color beside a component': [{ '+design/components.css': '.place-button-x { color: #123 }' }, 'design/raw-color'],
  'a component with no storyboard entry': [{ '+design/components.mjs': 'export function FareTable() {}', '+design/components.css': '.fare { margin: 0 }' }, 'design/undocumented-component', 2],
  'a storyboard entry with no reason or states': [{ '+design/storyboard.mjs': "export const Fare = { why: '', states: {} }" }, 'design/undocumented-component', 2],
  'a stylesheet slipped into design/': [{ 'design/more.css': '.tide-gauge { margin: 0 }' }, 'design/unknown-file'],
}
test('every way out of design/ fails with its own rule', async t => {
  for (const [name, [files, rule, count = 1]] of Object.entries(escapes)) await t.test(name, async () => {
    const found = scan(await app(files))
    assert.deepEqual([rules(found), found.length], [[rule].flat(), count], found.map(item => `${item.where} ${item.rule}: ${item.message}`).join('\n'))
  })
})

test('honest feature code passes', async () => {
  const found = scan(await app({
    'a.css': '/* #fff */ .a { color: var(--mb-muted); border-top: var(--mb-hairline); margin: 0 auto; padding: var(--mb-gap-groups); width: 320px; background: none; transition: opacity var(--mb-tint-time) var(--mb-ease-out) }\n@media (min-width: 40rem) { .a { grid-template-columns: 1fr 2fr } }\n#add:target { order: 1 }',
    'b.tsx': "// color: #fff\nexport const B = () => <><a href=\"#add\">Don't miss issue #123</a><button className=\"mb-pill\" onClick={() => go(a > b)}>Save trip</button><label className=\"mb-switch\"><input type=\"checkbox\" />Remind me</label><input type=\"hidden\" /><p style={{ order: 2 }}>x</p></>",
    'c.mjs': "document.querySelector('#add')\nconst b = Object.assign(document.createElement('button'), { className: 'mb-pill', textContent: 'Save trip' })\nb.addEventListener('input', () => {})\n",
  }))
  assert.deepEqual(found.map(item => `${item.where} ${item.rule}: ${item.message}`), [])
})

test('the public audit rejects an escape from source and from the running page', async () => {
  const dir = await app({ '+app.css': '.a { color: #123456 }', '+app.mjs': "\nconst make = tag => document.createElement(tag)\ndocument.querySelector('main').append(Object.assign(make('button'), { textContent: 'Buy fare' }))" })
  const result = await run('manaburn-audit.mjs', dir)
  assert.equal(result.code, 1)
  const { findings } = JSON.parse(result.stdout)
  assert.ok(findings.some(item => item.phase === 'source' && item.rule === 'design/raw-color'))
  assert.equal(findings.filter(item => item.phase === 'live' && item.rule === 'design/raw-control').length, 4)
  // A state that throws can't pass as a picture.
  const broken = await app({ '+design/storyboard.mjs': "\nexport const Broken = { why: 'Fails on purpose for this test.', states: { Down: () => { throw new Error('no tide') } } }" })
  const made = await run('manaburn.mjs', 'gallery', broken)
  assert.equal(made.code, 1)
  assert.match(made.stderr, /Broken, Down: no tide/)
})
