// npm run test:foundation runs this beside prove-foundation.mjs. Chromium's own
// computed styles and the public audit decide, never a reading of the source.
import assert from 'node:assert/strict'
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, after, before } from 'node:test'
import { audit, auditStrict, chromium, openTarget } from '../bin/manaburn-audit.mjs'
import { buildStoryboard } from '../bin/manaburn.mjs'
import { auditExpression, createUiRules } from '../src/lint-ui.mjs'
import { inspectSlop } from '../src/lint-slop.mjs'
import { ICON_NAMES } from '../src/icons.mjs'
import { KIT_MODULES, KIT_SHEETS } from '../src/lint-kit.mjs'

const { contrast } = createUiRules()
const temp = await mkdtemp(join(tmpdir(), 'kit-'))
const source = name => readFile(new URL('../src/' + name, import.meta.url), 'utf8')
let browser
before(async () => { browser = await chromium().launch() })
after(async () => { await browser?.close(); await rm(temp, { recursive: true, force: true }) })

async function plant(name, files) {
  const dir = join(temp, name)
  await mkdir(dir)
  for (const [file, text] of Object.entries(files)) await writeFile(join(dir, file), text)
  return dir
}
const HEAD = '<!doctype html><html lang="en" class="mb"><head><meta name="viewport" content="width=device-width, initial-scale=1">'
const KIT = '<script src="/manaburn/kit-init.js"></script><link rel="stylesheet" href="/manaburn/kit.css">'
const JS = '<script type="module" src="/manaburn/kit.mjs"></script>'

// One class, two declarations, set before Manaburn arrives. Every place the kit
// styles links or buttons of its own gets one of each.
const CTA = '.cta { background: #111; color: #fff }'
const pair = '<button class="cta">Book a seat</button> <a class="cta" href="#seat">See the seats</a>'
const places = ['<main>_</main>', '<p>_</p>', '<div class="mb-card">_</div>', '<div class="mb-stack">_</div>', '<footer class="mb-footer"><nav>_</nav><span class="mb-credit">_</span></footer>',
  '<footer class="mb-footer-illustrated"><header><nav>_</nav></header></footer>', '<footer class="mb-studio-footer"><nav>_</nav></footer>',
  '<dialog class="mb-drawer" open>_</dialog>', '<nav class="mb-capsule">_</nav>', '<section class="mb-signature"><nav>_</nav></section>', '<div class="mb-toast" data-visible>_</div>',
  '<div class="mb-tray">_</div>', '<div class="mb-well">_</div>', '<div class="mb-table-wrap"><table class="mb-table"><tbody><tr class="mb-table-row"><td>_</td></tr></tbody></table></div>']
const stage = places.map(place => place.replaceAll('_', pair)).join('\n')

const rgb = value => { const [r, g, b, a = 1] = value.match(/[\d.]+/g).map(Number); return { r, g, b, a } }
/** Contrast of every .cta at rest, focused and hovered, each named by where it sits. */
async function measure(page) {
  const paint = () => page.locator('.cta').evaluateAll(all => all.map(el => {
    const css = getComputedStyle(el)
    return { where: el.localName + ' in ' + (el.closest('[class^=mb-]')?.className ?? el.parentElement.localName), ink: css.color, ground: css.backgroundColor }
  }))
  // Reading a state means forcing it through the protocol: some of these places cover each other.
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('DOM.enable'); await cdp.send('CSS.enable')
  const { root } = await cdp.send('DOM.getDocument'), { nodeIds } = await cdp.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: '.cta' })
  const readings = []
  for (const state of [[], ['hover'], ['focus', 'focus-visible']]) {
    for (const nodeId of nodeIds) await cdp.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: state })
    for (const { where, ink, ground } of await paint()) readings.push({ where: where + ' ' + (state[0] ?? 'rest'), ratio: contrast(rgb(ink), rgb(ground)) })
  }
  return readings
}

// How the kit reaches a page: as shipped, through a build that drops cascade
// layers, and pulled into the same layer as the product's own styles.
const flat = css => css.replace(/@layer [\w., ]+;/g, '').replace(/@layer [\w.]+ \{/g, '@media all {')
const deliveries = {
  'as shipped': `<style>${CTA}</style>${KIT}`,
  'without layers': `<style>${CTA}</style><link rel="stylesheet" href="flat.css">`,
  'in the product’s layer': `<style>@import url(flat.css) layer(app); @layer app { ${CTA} }</style>`,
}
for (const [name, head] of Object.entries(deliveries)) test(`a .cta keeps its own contrast everywhere on an .mb page, ${name}`, async () => {
  const sheet = flat((await Promise.all(KIT_SHEETS.map(source))).join('\n'))
  assert.doesNotMatch(sheet, /@layer/)
  const dir = await plant('cta-' + name.replace(/\W/g, ''), { 'flat.css': sheet, 'index.html': `${HEAD}${head}</head><body>${stage}</body></html>` })
  const entry = await openTarget(dir)
  for (const colorScheme of ['light', 'dark']) {
    const page = await browser.newPage({ colorScheme, reducedMotion: 'reduce' })
    await page.route('**/*', entry.route)
    await page.goto(entry.url)
    assert.equal(await page.evaluate(() => getComputedStyle(document.body).getPropertyValue('--mb-tap').trim()), '44px', 'the kit is on')
    const readings = await measure(page)
    assert.equal(readings.length, (places.length + 1) * 2 * 3)
    assert.deepEqual(readings.filter(r => r.ratio < 18.8), [], colorScheme)

    // The control: the reset this replaces does collapse the same buttons to nothing.
    await page.addStyleTag({ content: '.mb a, .mb button { color: inherit } body { color: #111 }' })
    assert.ok((await measure(page)).some(r => r.where === 'button in main rest' && r.ratio < 1.01), 'the old reset would have failed')
    await page.close()
  }
})

test('unclassed controls bring their own ink and ground', async () => {
  const dir = await plant('plain', { 'index.html': `${HEAD}${KIT}</head><body><main style="color: rgb(1, 2, 3)"><button>Send note</button><input><select></select><textarea></textarea><a href="#x">Read</a></main></body></html>` })
  const entry = await openTarget(dir), page = await browser.newPage({ colorScheme: 'light' })
  await page.route('**/*', entry.route)
  await page.goto(entry.url)
  const look = await page.locator('main > *').evaluateAll(all => all.map(el => {
    const { color, backgroundColor, minBlockSize, fontFamily } = getComputedStyle(el)
    return [el.localName, color, backgroundColor, minBlockSize, fontFamily.split(',')[0]]
  }))
  const box = ['rgb(255, 255, 255)', '44px', '"IBM Plex Sans"'], own = 'rgb(1, 2, 3)'
  assert.deepEqual(look, [
    ...['button', 'input', 'select', 'textarea'].map(name => [name, 'rgb(23, 23, 23)', ...box]),
    ['a', own, 'rgba(0, 0, 0, 0)', '0px', box[2]],
  ])
  await page.close()
})

test('words stay readable on a dark panel in Light, and focus rings survive a product reset', async () => {
  const dir = await plant('panel', { 'index.html': `${HEAD}<style>* { outline: 0 } .panel { background: #111; color: #fff }</style>${KIT}</head>
    <body><section class="panel"><textarea class="note">Bring a coat</textarea><button>Send note</button><input value="Ada"><select><option>Port</select><textarea>Plain</textarea></section></body></html>` })
  const entry = await openTarget(dir)
  for (const colorScheme of ['light', 'dark']) {
    const page = await browser.newPage({ colorScheme })
    await page.route('**/*', entry.route)
    await page.goto(entry.url)
    const read = () => page.locator('.panel > *').evaluateAll(all => all.map(el => { const css = getComputedStyle(el); return [el.className || el.localName, css.color, css.backgroundColor] }))
    for (const [name, ink, ground] of await read()) assert.ok(contrast(rgb(ink), rgb(ground)) >= 7, [colorScheme, name, ink, ground].join(' '))
    assert.equal((await read())[1][1], colorScheme === 'light' ? 'rgb(23, 23, 23)' : await page.evaluate(() => getComputedStyle(document.body).color), '--mb-ink')
    await page.keyboard.press('Tab'); await page.keyboard.press('Tab')
    assert.equal(await page.evaluate(() => document.activeElement.localName + ' ' + getComputedStyle(document.activeElement).outlineStyle), 'button solid')
    await page.close()
  }
})

test('mountKit presses every marked button, now or later, and lets go on destroy', async () => {
  const dir = await plant('press', { 'index.html': `${HEAD}${KIT}</head><body><button class="mb-pill" data-mb-press>Save note</button><button class="mb-pill" id="plain">Plain</button></body></html>` })
  const entry = await openTarget(dir), page = await browser.newPage({ reducedMotion: 'no-preference' })
  await page.route('**/*', entry.route)
  await page.goto(entry.url)
  await page.evaluate(async () => {
    window.kit = (await import('/manaburn/kit.mjs')).mountKit()
    document.body.append(Object.assign(document.createElement('button'), { className: 'mb-key', id: 'late', textContent: 'Later' }))
    document.querySelector('#late').dataset.mbPress = ''
  })
  const scale = selector => page.locator(selector).evaluate(el => { const css = getComputedStyle(el); return { scale: css.scale === 'none' ? 1 : Number(css.scale), transform: css.transform } })
  const press = async selector => { await page.locator(selector).hover(); await page.mouse.down() }
  for (const selector of ['[data-mb-press].mb-pill', '#late']) {
    await press(selector)
    await page.waitForFunction(s => getComputedStyle(document.querySelector(s)).scale === '0.97', selector)
    assert.equal((await scale(selector)).transform, 'none', 'one press, not two')
    await page.mouse.up()
    await page.waitForFunction(s => getComputedStyle(document.querySelector(s)).scale === 'none', selector)
  }
  // The keyboard gets the same curve, a switch to reduced motion stops it, and an unmarked button keeps its CSS press.
  await page.locator('#late').focus(); await page.keyboard.down('Space')
  await page.waitForFunction(() => parseFloat(getComputedStyle(document.querySelector('#late')).scale) < .98)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.waitForFunction(() => getComputedStyle(document.querySelector('#late')).scale === 'none')
  await page.keyboard.up('Space')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await press('#plain')
  await page.waitForFunction(() => getComputedStyle(document.querySelector('#plain')).scale === '0.97')
  await page.mouse.up()
  await page.evaluate(() => kit.destroy())
  await press('[data-mb-press].mb-pill')
  await page.waitForTimeout(120)
  assert.equal((await scale('[data-mb-press].mb-pill')).scale, 1)
  assert.equal(await page.evaluate(() => Symbol.for('manaburn.kit') in document), false)
  await page.close()
})

test('mountKit keeps theme, palette and sound in step from the first frame', async () => {
  const dir = await plant('mount', { 'index.html': `${HEAD.replace(' class="mb"', '')}${KIT}</head><body><button id="go">Send note</button></body></html>` })
  const entry = await openTarget(dir), page = await browser.newPage({ colorScheme: 'light' })
  await page.route('**/*', entry.route)
  await page.goto(entry.url)
  const state = () => page.evaluate(() => ({ classes: document.documentElement.className, theme: document.documentElement.dataset.mbTheme, dye: Boolean(document.documentElement.dataset.mbDye), canvas: getComputedStyle(document.documentElement).backgroundColor }))
  assert.deepEqual(await state(), { classes: 'mb mb-feedback', theme: undefined, dye: false, canvas: 'rgb(245, 245, 245)' })
  assert.deepEqual(await page.evaluate(async () => {
    const { mountKit } = await import('/manaburn/kit.mjs')
    const kit = window.kit = mountKit(), played = []
    kit.sound.play = name => played.push([name, kit.sound.on])
    const quiet = kit.sound.on
    kit.theme.set('dark')
    kit.palette.set({ paper: '#F6E7C8', ink: '#2B1A3D', accent: '#E0457B', second: '#1F7A6B' })
    kit.sound.set(true)
    document.querySelector('#go').click()
    return { quiet, played }
  }), { quiet: false, played: [['tap', true]] })
  const chosen = await state()
  assert.deepEqual([chosen.theme, chosen.dye], ['dark', true])
  // A reload with no module at all: the head script alone brings back the same page.
  await page.reload()
  assert.deepEqual(await state(), chosen)
  await page.close()
})

const BODY = '<body><main><h1>Night ferry</h1><p>Boards at nine.</p></main></body></html>'
async function auditPage(name, head, files = {}) {
  const report = await audit(await plant(name, { ...files, 'index.html': `${HEAD}${head}</head>${BODY}` }), { browser })
  assert.equal(report.pass, !report.findings.length)
  return [...new Set(report.findings.map(f => f.phase + ' ' + f.rule))].sort()
}
const PARTIAL = 'live foundation/partial-kit', PICKED = 'static foundation/fragment-import'

test('the audit passes a page on the whole kit, linked or bundled', async () => {
  const bundle = (await Promise.all(KIT_SHEETS.map(source))).join('\n').replace(/\/\*[\s\S]*?\*\//g, '').replaceAll("url('./fonts/", "url('/manaburn/fonts/")
  const results = await Promise.all([
    auditPage('whole', KIT + JS),
    auditPage('bundled', `<link rel="stylesheet" href="app.4be1.css">${JS}`, { 'app.4be1.css': bundle }),
    auditPage('preloaded', `<link rel="modulepreload" href="/manaburn/theme.mjs">${KIT}${JS}`),
    // What a bundler leaves: no comment, no filename and no byte-for-byte module of ours.
    auditPage('all-bundled', '<style>' + bundle + '</style><script type="module" src="app.mjs"></script>', {
      ...Object.fromEntries(await Promise.all(['kit.mjs', ...KIT_MODULES].map(async name => ['x-' + name.replace('/', '-'), (await source(name)).replace(/\/\*\*[\s\S]*?\*\//g, '')
        .replace(/from '\.\.?\/([^']+)'/g, (_, path) => `from './x-${path.replace('/', '-')}'`) + '\n;']))),
      'app.mjs': "import { mountKit } from './x-kit.mjs'\nmountKit()",
    }),
  ])
  assert.deepEqual(results, [[], [], [], []])
})

test('the audit rejects fragments, partial bundles, edited copies and spent color budgets', async () => {
  const two = (await source('manaburn.css') + await source('primitives.css')).replaceAll("url('./fonts/", "url('/manaburn/fonts/")
  const ink = '.a { --mb-brand: light-dark(#111111, #eeeeee) } /* manaburn-allow-hex */\n'
  const results = await Promise.all([
    auditPage('picked', '<link rel="stylesheet" href="/manaburn/manaburn.css"><link rel="stylesheet" href="/manaburn/primitives.css"><script type="module" src="/manaburn/icons.mjs"></script>'),
    auditPage('picked-in-js', `${KIT}<script type="module" src="app.mjs"></script>`, { 'app.mjs': "import { pop } from '/manaburn/tactile.mjs'\npop" }),
    auditPage('half-bundled', `<link rel="stylesheet" href="app.77aa.css">${JS}`, { 'app.77aa.css': two }),
    auditPage('spent', `${KIT}<link rel="stylesheet" href="a.css"><link rel="stylesheet" href="b.css">${JS}`, { 'a.css': ink, 'b.css': ink }),
  ])
  assert.deepEqual(results, [[PARTIAL, PICKED], [PARTIAL, PICKED], [PARTIAL], ['static raw-color-budget']])

  assert.deepEqual(await Promise.all([
    auditPage('downloaded', `${KIT}<link rel="modulepreload" href="/manaburn/kit.mjs">`),
    auditPage('unmounted', `${KIT}<script type="module">document[Symbol.for('manaburn.kit')] = {}</script>`),
    auditPage('print-only', `<link rel="stylesheet" media="print" href="/manaburn/kit.css">${JS}`),
    auditPage('hexes', `${KIT}<link rel="stylesheet" href="tokens.css"><link rel="stylesheet" href="styles.css">${JS}`, { 'tokens.css': ':root { --mb-line-strong: #789 }', 'styles.css': 'p { outline-color: #fedcba99 }' }),
    auditPage('own-kit', `${KIT}<link rel="stylesheet" href="kit.css">${JS}`, { 'kit.css': 'h1 { letter-spacing: 0 }' }),
  ]), [['live foundation/missing-import'], ['live foundation/missing-import'], ['live foundation/missing-import'], ['static raw-color'], []])

  // A copy under another name, with one edited module behind a genuine entry.
  const renamed = await plant('renamed', { 'index.html': `${HEAD}${KIT}${JS}</head>${BODY}`.replaceAll('/manaburn/', '/mb/') })
  await cp(new URL('../src/', import.meta.url), join(renamed, 'mb'), { recursive: true })
  assert.deepEqual((await audit(renamed, { browser })).findings, [])
  await writeFile(join(renamed, 'mb/springs.mjs'), await source('springs.mjs') + '\n// softer')
  assert.deepEqual([...new Set((await audit(renamed, { browser })).findings.map(f => f.rule))], ['foundation/vendored-drift'])

  // A vendored folder stands on its own, so an edit inside it shows.
  const dir = await plant('edited', { 'index.html': `${HEAD}${KIT}${JS}</head>${BODY}` })
  await cp(new URL('../src/', import.meta.url), join(dir, 'manaburn'), { recursive: true })
  assert.equal((await audit(dir, { browser })).pass, true)
  await writeFile(join(dir, 'manaburn/kit.css'), (await source('kit.css')).replace('border-radius: 32px', 'border-radius: 8px'))
  const { findings } = await audit(dir, { browser })
  assert.deepEqual([...new Set(findings.map(f => f.rule))], ['foundation/vendored-drift'])
})

test('the example app passes the strict audit, and its storyboard is live in every screen', async () => {
  const app = join(temp, 'tideline'), ready = '[data-storyboard]', screenshots = process.env.PROOF_DIR && join(process.env.PROOF_DIR, 'storyboard')
  await cp('guide/app', app, { recursive: true })
  const strict = await auditStrict(app, { browser })
  assert.deepEqual([strict.pass, strict.checks, strict.findings], [true, 4, []])
  const folder = await buildStoryboard(app), { pass, findings } = await audit(folder, { browser, ready, screenshots })
  assert.deepEqual([pass, findings], [true, []])

  const entry = await openTarget(folder), page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' }), errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
  await page.route('**/*', entry.route)
  await page.goto(entry.url)
  await page.waitForSelector(ready, { state: 'attached' })
  await page.getByRole('button', { name: 'Run: Publish tide tables' }).click()
  await page.waitForSelector('.job-row[data-state=running] >> text=Publish tide tables')
  await page.getByRole('tab', { name: 'Dark', exact: true }).click()
  await page.getByRole('tab', { name: 'All four screens' }).click()
  await page.locator('iframe').nth(3).waitFor()
  const seen = []
  for (const frame of await page.locator('iframe').elementHandles()) {
    const inner = await frame.contentFrame()
    await inner.waitForSelector(ready, { state: 'attached' })
    seen.push(await inner.evaluate(() => [innerWidth, document.documentElement.dataset.mbTheme, document.querySelectorAll('.job-row').length]))
  }
  assert.deepEqual(seen, [[1440, 'light', 4], [1440, 'dark', 4], [390, 'light', 4], [390, 'dark', 4]])
  assert.equal(await page.evaluate(() => localStorage['manaburn.theme']), 'dark', 'a framed screen leaves the saved theme alone')
  assert.deepEqual(errors, [])
  await page.close()
})

test('strict catches slop as it renders, and a reorder interrupted mid-flight never jumps', async () => {
  const dir = await plant('slop', { 'index.html': `${HEAD}${KIT}${JS}<style>.x { display: block; width: 8px; height: 8px; border-radius: 50%; background: teal; animation: a 1s infinite } @keyframes a { 50% { opacity: .2 } } time { font: 1rem 'Instrument Serif', serif }</style></head>
    <body><nav><a class="mb-pill" href="#x">Runs &amp; logs</a></nav><i class="x"></i><time>11:18</time><ol id="list"><li>1</li><li>2</li><li>3</li></ol></body></html>` })
  const rules = ({ findings }) => [...new Set(findings.map(f => f.rule))].sort()
  const [plain, strict] = await Promise.all([audit(dir, { browser }), audit(dir, { browser, strict: true })])
  assert.deepEqual([rules(plain), rules(strict)], [[], ['copy/nav-ampersand', 'slop/pulsing-dot', 'type/tabular-figures']])
  const entry = await openTarget(dir), page = await browser.newPage({ reducedMotion: 'no-preference' })
  await page.route('**/*', entry.route)
  await page.goto(entry.url)
  assert.deepEqual(await page.evaluate(async () => {
    const { flip } = await import('/manaburn/kit.mjs'), list = document.querySelector('#list'), tops = () => [...list.children].sort((a, b) => a.textContent - b.textContent).map(node => node.getBoundingClientRect().top)
    const rest = tops(), reverse = () => flip(list, () => list.append(...[...list.children].reverse()))
    reverse()
    await new Promise(done => setTimeout(done, 90))
    const before = tops(); reverse(); const after = tops()
    await new Promise(done => setTimeout(done, 900))
    return { moving: before.some((top, i) => Math.abs(top - rest[i]) > 1), jump: Math.max(...before.map((top, i) => Math.abs(top - after[i]))) > .1, home: tops().every((top, i) => top === rest[i]), left: document.getAnimations().filter(run => run.effect.target.localName === 'li').length }
  }), { moving: true, jump: false, home: true, left: 0 })
  await page.close()
})

test('the storyboard fails on faint brand words and on a state that cannot draw', async () => {
  const app = join(temp, 'faint')
  await cp('guide/app', app, { recursive: true })
  const css = join(app, 'design/tokens.css'), kit = join(app, 'design/kit.mjs')
  await writeFile(css, (await readFile(css, 'utf8')).replace('#0b63b8', '#ffee88'))
  await writeFile(kit, (await readFile(kit, 'utf8')).replace('Resting: () =>', 'Broken: () => missing(), Resting: () =>'))
  const { findings } = await audit(await buildStoryboard(app), { browser, ready: '[data-storyboard]' })
  const said = findings.map(f => f.message).join('\n')
  assert.match(said, /--mb-accent-text reaches 1\.\d+:1 in light/)
  assert.match(said, /Stepper, Broken: missing is not defined/)
})

test('all controls have a single token-driven press; disabled and reduced motion stay still', async t => {
  const entry = await openTarget(await plant('depth', { 'index.html': `${HEAD}${KIT}</head>
    <body><button>Plain</button><button class="mb-pill">Pill</button>
    <div class="mb-tabs"><button role="tab">Tab</button><a href="#details">Link</a></div>
    <button class="mb-select-trigger">Trigger</button><button class="mb-flipbook-turn">Turn</button>
    <button aria-disabled="true">Unavailable</button></body>` }))
  const page = await browser.newPage()
  t.after(() => page.close())
  await page.route('**/*', entry.route)
  await page.goto(entry.url)
  for (const reducedMotion of ['no-preference', 'reduce']) {
    await page.emulateMedia({ reducedMotion })
    for (const control of await page.locator('button, a').all()) {
      await control.hover()
      await page.mouse.down()
      const [scale, timing, transform] = await control.evaluate(async el => {
        const css = getComputedStyle(el)
        const timing = css.transition
        await Promise.all(el.getAnimations().map(a => a.finished))
        return [css.scale, timing, css.transform]
      })
      const moves = reducedMotion === 'no-preference' && !await control.getAttribute('aria-disabled')
      assert.equal(scale, moves ? '0.97' : 'none', await control.textContent())
      if (moves) assert.match(timing, /scale 0\.16s cubic-bezier\(0\.23, 1, 0\.32, 1\)/)
      assert.equal(transform, 'none')
      await page.mouse.up()
    }
  }
})

test('every row keeps its words clear, lines up with its neighbours and stays under the finger', async t => {
  const entry = await openTarget(await plant('rows', { 'index.html': `${HEAD}${KIT}</head><body><main class="mb-gutters">
    <div class="mb-rule-list" id="mixed"><div class="mb-rule-row" id="told"><span>Told</span><span>Done</span></div><button>Plain button</button>
      <a href="#a">Plain link</a><button class="mb-rule-row"><span>Release checks</span><span>Verified</span></button></div>
    <ul class="mb-rule-list" data-density="dense"><li id="fact">A fact</li><li><a href="#b">Review run</a></li><li><button>Retry run</button></li>
      <li><button class="mb-keyline-row" data-mb-press>Open trace</button></li></ul>
    <a href="#c" class="mb-lit mb-lit-row">All runs</a>
    <details><summary>Details</summary></details>
    <div class="mb-accordion"><details><summary>History</summary></details></div>
    <details class="mb-disclose"><summary><span>How it was checked</span></summary></details>
    <details class="mb-receipt"><summary class="mb-receipt-line"><span></span><span>Shipped</span></summary></details>
    </main><ul class="mb-rule-list" id="flush"><li class="mb-rule-row"><span>Only told</span><span>Done</span></li><li><button class="mb-pill" id="pill">Pill</button></li></ul>
    <div role="button" tabindex="0" class="mb-lit mb-lit-row" id="outer">Row <button id="inner">Inside</button></div></body>` }))
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'no-preference' })
  t.after(() => page.close())
  await page.route('**/*', entry.route)
  await page.goto(entry.url)
  await page.evaluate(async () => { (await import('/manaburn/kit.mjs')).mountKit(); document.addEventListener('click', e => { window.hit = e.target.closest('a, button, summary') }) })
  const settle = row => row.evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)))
  for (const row of await page.locator('main :is(button, a, summary)').all()) {
    const label = await row.textContent()
    const [left, right, offset, ring] = await row.evaluate(el => {
      el.focus({ focusVisible: true })
      const css = getComputedStyle(el)
      return [parseFloat(css.paddingInlineStart), parseFloat(css.paddingInlineEnd), parseFloat(css.outlineOffset), css.outlineStyle]
    })
    assert.equal(ring, 'solid', label)
    assert.ok(left === right && left >= 12 && left <= 16 && left + Math.min(0, offset) >= 10, `${label}: ${left}px and ${right}px, ring at ${offset}px`)
    const box = await row.boundingBox(), rest = await row.evaluate(el => getComputedStyle(el).backgroundColor)
    if (await row.evaluate(el => !!el.closest('.mb-rule-list'))) assert.ok(box.height >= 44, `${label} is ${box.height}px tall`)
    await page.mouse.move(box.x + 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.waitForTimeout(60); await settle(row)
    assert.deepEqual(await row.boundingBox(), box, label + ' stays under the pointer')
    assert.notEqual(await row.evaluate(el => getComputedStyle(el).backgroundColor), rest, label + ' answers')
    await page.mouse.up()
    assert.ok(await row.evaluate(el => window.hit === el), label + ' takes a click 2px from its end')
  }
  const starts = selector => page.evaluate(s => [...document.querySelectorAll(s)].map(el => { const r = document.createRange(); r.selectNode(document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode()); return Math.round(r.getClientRects()[0].left) }), selector)
  for (const list of ['#mixed > *', 'ul[data-density] > li']) assert.equal(new Set(await starts(list)).size, 1, list + ' starts on one line')
  // A list that only tells stays flush, and a pill alone in an li is still a pill.
  assert.equal(await page.locator('#flush > :first-child').evaluate(el => getComputedStyle(el).paddingInlineStart), '0px')
  assert.ok((await page.locator('#pill').boundingBox()).width < 200)
  // The row holds still. The button inside it does not.
  await page.locator('#inner').hover(); await page.mouse.down(); await page.waitForTimeout(60); await settle(page.locator('#inner'))
  assert.equal(await page.locator('#inner').evaluate(el => getComputedStyle(el).scale), '0.97')
  assert.match(await page.locator('#outer').evaluate(el => getComputedStyle(el).scale), /^(1|none)$/)
  await page.mouse.up()
})

test('the public reference keeps its rails, inspector, icon sizes and motion usable in both themes and widths', async t => {
  const entry = await openTarget('dist')
  for (const width of [1440, 390]) for (const colorScheme of ['light', 'dark']) {
    const mobile = width === 390
    const page = await browser.newPage({ viewport: { width, height: mobile ? 844 : 900 }, colorScheme, isMobile: mobile, hasTouch: mobile })
    t.after(() => page.close())
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', e => { if (e.type() === 'error') errors.push(e.text()) })
    await page.route('**/*', entry.route)
    await page.goto(entry.url + '#kit')
    await page.evaluate(() => document.fonts.ready)
    const clean = async () => {
      assert.deepEqual(await page.evaluate(auditExpression()), [])
      assert.deepEqual(await page.evaluate(inspectSlop), [])
    }
    await clean()
    const rows = page.locator('#kit-rows .mb-rule-row')
    const edges = await rows.locator('.mb-badge').evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().right))
    assert.equal(edges.length, 5)
    assert.equal(new Set(edges).size, 1)
    for (const [i, mark] of ['●', '✓', '◆', '✕', '◌'].entries()) {
      // Hold near the end: a row that shrank would leave the pointer behind.
      await rows.nth(i).click({ position: { x: 3, y: 24 }, delay: 200 })
      const badge = page.locator('#kit-badge')
      assert.ok(await badge.isVisible())
      assert.ok((await badge.evaluate(el => getComputedStyle(el, '::before').content)).includes(mark))
      assert.ok(parseFloat(await page.locator('#badge-ratio').textContent()) >= 4.5)
      if (mobile) await page.keyboard.press('Escape')
    }
    // Measure the painted rows: the words keep 12px from the highlight and 8px from the focus ring.
    for (const row of await page.locator('#kit-rows .mb-rule-row, #kit-room summary').all()) {
      const { name, room, ring } = await row.evaluate(node => {
        node.focus({ focusVisible: true })
        const edge = node.getBoundingClientRect(), inside = document.createRange(), now = getComputedStyle(node)
        inside.selectNodeContents(node)
        const room = Math.min(...[...inside.getClientRects()].filter(box => box.width).flatMap(box => [box.left - edge.left, edge.right - box.right]))
        return { name: node.textContent.trim(), room, ring: now.outlineStyle === 'solid' ? room + Math.min(0, parseFloat(now.outlineOffset)) : 0 }
      })
      assert.ok(room >= 11.5, `${name}: ${room}px beside the words`)
      assert.ok(ring >= 7.5, `${name}: ${ring}px inside the ring`)
    }
    assert.equal(await page.locator('#room-clear').textContent(), '12 px')
    await page.locator('#room-text').click()
    assert.equal(await page.locator('#room-clear').textContent(), '12 px', 'larger text keeps the same space')
    await page.locator('[aria-controls=icon-specimen]').click()
    await clean()
    assert.equal(await page.locator('#icon-grid button').count(), ICON_NAMES.length)
    await page.locator('#icon-search').fill('radar')
    assert.equal(await page.locator('#icon-grid button:visible').count(), 1)
    for (const size of [16, 20, 24]) {
      await page.locator(`#icon-size [value="${size}"]`).click()
      assert.equal((await page.locator('#icon-grid button:visible svg').boundingBox()).width, size)
    }
    await page.locator('#icon-grid button:visible').click()
    assert.match(await page.locator('#icon-code').textContent(), /'radar-off', \{ size: 24 \}/)
    await clean()
    if (mobile) await page.keyboard.press('Escape')
    await page.locator('[aria-controls=press-controls]').click()
    await clean()
    await page.locator('[aria-controls=motion-curves]').click()
    await clean()
    await page.locator('#replay-curve').click()
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.locator('#replay-curve:disabled').waitFor()
    assert.equal(await page.locator('#curve-tracks').evaluate(el => el.getAnimations({ subtree: true }).length), 0)
    assert.deepEqual(errors, [])
    await page.close()
  }
})

test('badge modifiers and normalized tones paint the same five readable, distinct pairs', async t => {
  const tones = ['live', 'good', 'warn', 'bad', 'quiet']
  const badges = tones.map(tone => `<span class="mb-badge-${tone === 'good' ? 'ok' : tone}">Label</span>
    <span class="mb-badge" data-tone="${tone}">Label</span>`).join('')
  const entry = await openTarget(await plant('badges', { 'index.html': `${HEAD}${KIT}</head><body>${badges}</body>` }))
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  t.after(() => page.close())
  await page.route('**/*', entry.route)
  await page.goto(entry.url)
  for (const colorScheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme })
    const looks = await page.locator('span').evaluateAll(elements => elements.map(el => {
      const css = getComputedStyle(el)
      return [css.color, css.backgroundColor, getComputedStyle(el, '::before').content]
    }))
    for (const [i, tone] of tones.entries()) assert.deepEqual(looks[2 * i], looks[2 * i + 1], tone)
    for (const pos of [0, 1, 2]) assert.equal(new Set(looks.map(pair => pair[pos])).size, 5)
    assert.deepEqual(await page.evaluate(auditExpression()), [], colorScheme)
  }
})
