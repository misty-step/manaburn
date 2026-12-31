// npm run test:foundation. Optional PROOF_DIR keeps the JSON-RPC exchange
// and both reference renders. Exercise the public executables, not mocks.
import assert from 'node:assert/strict'
import { spawn, execFile } from 'node:child_process'
import { cp, mkdir, mkdtemp, readFile, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { test, after } from 'node:test'
import { promisify } from 'node:util'
import { createServer } from 'node:http'
import { audit, chromium, openTarget, viewports } from '../bin/manaburn-audit.mjs'
import { auditExpression } from '../src/lint-ui.mjs'
import { REGISTERS } from '@misty-step/manaburn'

const skins = { neutral: '', ...Object.fromEntries(Object.entries(REGISTERS).map(([id, { attribute = 'data-register' }]) => [id, `${attribute}="${id}"`])),
  ...Object.fromEntries(Object.keys(JSON.parse(await readFile('src/tokens.json')).palettes).map(id => [id, `data-mb-palette="${id}"`])) }

const temp = await mkdtemp(join(tmpdir(), 'foundation-'))
after(() => rm(temp, { recursive: true, force: true }))
const proof = process.env.PROOF_DIR
if (proof) await mkdir(proof, { recursive: true })

async function plant(name, { body, css = '', imports = true }) {
  const file = join(temp, name + '.html')
  await writeFile(file, `<!doctype html><html class="mb" data-manaburn-register="cantrip-particles">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    ${imports ? '<link rel="stylesheet" href="/manaburn/all.css"><script type="module" src="/manaburn/index.mjs"></script>' : ''}
    <style>button{box-sizing:border-box; min-width:44px; min-height:44px} ${css}</style>
    <body>${body}</body></html>`)
  return file
}

const faults = JSON.parse(await readFile('test/faults.json'))
assert.equal(faults.length, 11)
for (const fault of faults) test('CLI kills ' + fault.name + ' → ' + fault.rule, async () => {
  const file = await plant(fault.name, fault)
  const result = await promisify(execFile)('bin/manaburn-audit.mjs', [file]).catch(e => e)
  assert.equal(result.code, 1, result.stderr)
  const report = JSON.parse(result.stdout)
  assert.equal(report.pass, false)
  assert.deepEqual([...new Set(report.findings.map(f => f.rule))], [fault.rule])
  const live = report.findings.filter(f => f.phase === 'live')
  assert.equal(live.length, fault.mobileOnly ? 2 : 4, result.stdout)
  if (fault.mobileOnly) assert.ok(live.every(f => f.viewport.startsWith('390x844')))
  if (proof) await writeFile(join(proof, fault.name + '.json'), result.stdout)
})

test('CLI accepts optional --json before or after target and rejects unknown flags', async () => {
  const cleanDir = 'guide/starter'
  for (const args of [[cleanDir, '--json'], ['--json', cleanDir]]) {
    const { stdout } = await promisify(execFile)('bin/manaburn-audit.mjs', args)
    const report = JSON.parse(stdout)
    assert.equal(report.pass, true)
    assert.equal(report.checks, 4)
    assert.deepEqual(report.findings, [])
  }
  const bad = await promisify(execFile)('bin/manaburn-audit.mjs', [cleanDir, '--bogus']).catch(e => e)
  assert.equal(bad.code, 2)
  assert.match(bad.stderr, /Unknown flag: --bogus/)
})

test('runtime errors, missing imports, small targets, top stripes and document overflow cannot pass', async () => {
  const file = await plant('other', {
    imports: false,
    css: 'article { width: 1600px; border-top: 2px solid red }',
    body: '<article><a href="/">Lost</a></article><script>console.error("test");throw Error("test")</script>',
  })
  const report = await audit(file)
  for (const rule of ['runtime/console-error', 'runtime/page-error', 'foundation/missing-import', 'mobile/touch-target', 'slop/colored-top-border', 'layout/horizontal-overflow']) {
    assert.ok(report.findings.some(f => f.phase === 'live' && f.rule === rule), rule)
  }
})

test('honest pages stay clean: readable fades, real zeros, two boxes, pictures and hidden words', async () => {
  const file = await plant('honest', {
    css: `body { background: white; color: black } .soft { opacity: .8 } .track { width: 200px; height: 10px } .bar-fill { display: block; width: 0%; height: 10px; background: teal }
      .box { border: 1px solid gray; border-radius: 8px; padding: 24px } .dark { background: black; color: white; opacity: .95 } .gone { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); color: white }`,
    body: `<p class="soft">Saved a moment ago</p><div class="track"><span class="bar-fill"></span></div><div class="box"><div class="box">Ready</div></div>
      <div class="dark">Night shift</div><span class="gone">For screen readers</span>
      <svg width="300" height="80"><rect width="300" height="80" fill="navy"/><text x="10" y="40" fill="white">On its own ground</text></svg>`,
  })
  assert.deepEqual((await audit(file)).findings, [])
})

// The brief brings no stylesheet, so whatever it shows is Manaburn's own doing.
test('one brief stays legible and in bounds in all 13 themes, two sizes, Light and Dark', { timeout: 120000 }, async t => {
  const browser = await chromium().launch()
  t.after(() => browser.close())
  assert.equal(Object.keys(skins).length, 13)
  const page = await readFile('guide/brief/index.html', 'utf8')
  await Promise.all(Object.entries(skins).map(async ([id, attribute]) => {
    const dir = join(temp, 'brief-' + id)
    await cp('guide/brief', dir, { recursive: true })
    await writeFile(join(dir, 'index.html'), page.replace('data-manaburn-register="systems-schematic"', attribute))
    const report = await audit(dir, { browser, screenshots: proof && join(proof, 'brief-' + id) })
    assert.deepEqual(report.findings, [], id)
  }))
})

const near = (a, b, by = 1.5) => Math.abs(a - b) <= by
for (const { width, height } of viewports) test(`the brief at ${width}: layout, a failed reading and its recovery, live theme and motion`, async t => {
  const browser = await chromium().launch()
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width, height }, colorScheme: 'light', reducedMotion: 'no-preference', hasTouch: width === 390, isMobile: width === 390 })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const entry = await openTarget('guide/brief')
  await page.route('**/*', entry.route)
  await page.goto(entry.url)
  const box = selector => page.locator(selector).first().boundingBox()

  // Bars keep the length of their number, and a share too small to draw still shows.
  const track = await box('.mb-bar-track')
  for (const [id, share] of [['valve', 1], ['right', .97], ['left', .62]]) assert.ok(near((await box('#bar-' + id)).width, track.width * share), id)
  assert.ok(near((await box('#bar-pilot')).width, 2, .6))
  // Even a stray rule from the page around it cannot make the fill inline.
  await page.addStyleTag({ content: '.mb .mb-bar-row span { display: inline }' })
  assert.ok((await box('#bar-left')).width > 40)

  const prose = await box('.mb-grid-marginalia > p:not(.mb-meta)'), note = await box('.mb-margin-note')
  if (width === 390) assert.ok(note.y >= prose.y + prose.height && near(note.x, prose.x), 'the note follows its paragraph')
  else assert.ok(note.x >= prose.x + prose.width && near(note.y, prose.y) && note.width <= 260, 'the note sits beside its paragraph')

  // Open, fail, recover, switch, close. Each state keeps its words readable.
  const tray = page.locator('#tray'), read = page.locator('#read'), reading = page.locator('#tray-reading')
  const clean = async state => assert.deepEqual(await page.evaluate(auditExpression()), [], state)
  const settle = () => page.waitForFunction(() => !document.getAnimations().some(a => a.playState === 'running'))
  assert.equal(await tray.isVisible(), false)
  await page.getByRole('button', { name: 'Left burner' }).click()
  await settle()
  assert.match(await reading.textContent(), /Last reading 62%/)
  await clean('open')
  await read.click(); await settle()
  assert.match(await reading.textContent(), /did not answer/)
  await clean('failed')
  await read.click(); await settle()
  assert.match(await reading.textContent(), /reads 62% now/)
  await clean('recovered')
  // Two quick turns end where the last one asked, never in between.
  await page.evaluate(() => { const [left, right] = document.querySelectorAll('#parts button'); right.click(); right.click(); left.click() })
  await settle()
  assert.equal(await page.locator('#tray-name').textContent(), 'Left burner')
  assert.equal(await tray.evaluate(el => getComputedStyle(el).opacity), '1')
  await page.locator('#close').click()
  await tray.waitFor({ state: 'hidden' })
  assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Left burner', 'focus goes back to the part')

  // Pressing answers with a small scale, and holds still when asked.
  await page.getByRole('button', { name: 'Right burner' }).click()
  await settle()
  const pressed = async () => {
    const at = await box('#read')
    await page.mouse.move(at.x + 20, at.y + 20)
    await page.mouse.down()
    await page.waitForTimeout(220)
    const scale = await read.evaluate(el => getComputedStyle(el).scale)
    await page.mouse.up()
    return scale
  }
  assert.equal(await pressed(), '0.97')
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
  assert.equal(await pressed(), 'none')
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' })

  // The stage stays put while the page scrolls at its own pace.
  await page.evaluate(() => scrollTo(0, document.querySelector('.mb-scrolly').offsetTop + 200))
  const stage = await box('.mb-scrolly-stage'), y = await page.evaluate(() => scrollY)
  await page.evaluate(() => scrollBy(0, 160))
  assert.equal(await page.evaluate(() => scrollY), y + 160)
  assert.ok(near((await box('.mb-scrolly-stage')).y, stage.y), 'sticky')

  // The canvas follows the theme, a register and the way back without being told.
  const tokens = () => page.evaluate(async () => (await import('/manaburn/index.mjs')).readVizTokens(document.getElementById('curve')))
  const pixels = () => page.locator('#curve').evaluate(async canvas => {
    // Settled means the same picture twice, a few frames apart.
    for (let last = '', now; ; last = now) {
      await new Promise(done => setTimeout(done, 120))
      now = canvas.toDataURL()
      if (now === last) return now
    }
  })
  const day = await tokens(), daylight = await pixels()
  assert.deepEqual([day.canvas, day.primary], ['rgb(250, 250, 250)', 'rgb(31, 95, 156)'])
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'no-preference' })
  const night = await tokens(), dark = await pixels()
  assert.deepEqual([night.canvas, night.primary, night.caution], ['rgb(6, 6, 6)', 'rgb(154, 199, 248)', 'rgb(227, 154, 88)'])
  assert.notEqual(dark, daylight)
  await page.evaluate(() => { document.documentElement.dataset.manaburnRegister = 'quiet-stationery' })
  assert.notEqual(await pixels(), dark)
  await page.evaluate(() => { document.documentElement.dataset.manaburnRegister = 'systems-schematic'; document.documentElement.dataset.mbTheme = 'light' })
  // The other register is set wider, so the page may rest on another step. Compare colors, not the picture.
  assert.notEqual(await pixels(), dark)
  assert.deepEqual(await tokens(), day, 'an explicit Light on a dark device matches the day')
  assert.equal(await page.evaluate(() => document.getAnimations().filter(a => a.effect.getKeyframes().some(k => 'floodColor' in k)).length), 0)
  assert.deepEqual(errors, [])
})

test('Manaburn loaded last leaves a product’s own buttons, links and container padding alone', async t => {
  const browser = await chromium().launch()
  t.after(() => browser.close())
  const page = await browser.newPage()
  const file = join(temp, 'late.html')
  await writeFile(file, `<!doctype html><html class="mb"><style>button { color: rgb(255, 255, 255); background: rgb(0, 0, 120) } a { color: rgb(0, 0, 200) } summary { cursor: help } input { color: rgb(120, 0, 0) }</style>
    <link rel="stylesheet" href="/manaburn/all.css">
    <body><button>Send</button><a href="#x">Read</a><details><summary>More detail</summary></details><input value="1">
    <div class="mb-container" id="plain"></div><div data-mb-density="compact"><div class="mb-container" id="compact"></div></div>
    <div class="mb-container" id="own"></div><div class="mb-container" id="tuned"></div><div data-mb-density="roomy" id="well"></div>
    <style>#own { --mb-inset: 10px } #tuned { --mb-inset-regular: 28px } #well { background: var(--mb-inset) }</style></body></html>`)
  const entry = await openTarget(file)
  await page.route('**/*', entry.route)
  await page.goto(entry.url)
  const style = (selector, name) => page.locator(selector).evaluate((el, name) => getComputedStyle(el)[name], name)
  assert.deepEqual([await style('button', 'color'), await style('button', 'backgroundColor'), await style('a', 'color'), await style('summary', 'cursor'), await style('input', 'color')],
    ['rgb(255, 255, 255)', 'rgb(0, 0, 120)', 'rgb(0, 0, 200)', 'help', 'rgb(120, 0, 0)'])
  for (const [id, size] of [['plain', '24px'], ['compact', '16px'], ['own', '10px'], ['tuned', '28px']]) assert.deepEqual([await style('#' + id, 'paddingTop'), await style('#' + id, 'rowGap')], [size, size], id)
  assert.equal(await style('#well', 'backgroundColor'), 'rgb(234, 234, 234)', 'density no longer hides the recessed surface')
})

async function exercise(browser, dir, name, viewport) {
  const mobile = viewport.width === 390
  const page = await browser.newPage({ viewport, hasTouch: mobile, isMobile: mobile, colorScheme: 'dark' })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
  const entry = await openTarget(dir)
  await page.route('**/*', entry.route)
  await page.goto(entry.url)
  await page.evaluate(() => {
    const [wave, sphere] = document.querySelectorAll('[role=tab]')
    sphere.click()
    wave.click()
    sphere.click()
  })
  await page.waitForSelector('#sphere:visible')
  await page.waitForFunction(() => !document.querySelector('.mb-route'))
  assert.equal(await page.locator('[role=tabpanel]:visible').count(), 1)
  assert.equal(await page.locator('[aria-selected=true]').textContent(), 'Sphere')
  await page.waitForTimeout(700)
  assert.deepEqual(await page.evaluate(auditExpression()), [])
  if (proof) await page.screenshot({ path: join(proof, name, viewport.width + '-sphere.png') })
  const grip = page.getByRole('separator')
  const dimension = mobile ? 'height' : 'width'
  const size = async () => (await page.locator('[data-stage]').boundingBox())[dimension]
  const before = await size()
  const box = await grip.boundingBox()
  const x = box.x + box.width / 2, y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + (mobile ? 0 : 32), y + (mobile ? 32 : 0))
  await page.mouse.up()
  assert.ok(Math.abs(before - await size() - 32) < 2)
  await grip.press('End')
  assert.equal(await grip.getAttribute('aria-valuenow'), '70')
  assert.ok(await size() > before)
  await grip.press('Home')
  const resized = await size()
  const toggle = page.locator('[data-stage-toggle]')
  await toggle.click()
  assert.equal(await page.locator('[data-stage]').isVisible(), false)
  await toggle.click()
  assert.equal(await size(), resized)
  await page.locator('[data-stage-screen]').click()
  assert.deepEqual(await page.locator('[data-stage]').boundingBox(), { x: 0, y: 0, ...viewport })
  await page.keyboard.press('Escape')
  assert.equal(await size(), resized)
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' })
  await page.getByRole('tab', { name: 'Sphere' }).press('ArrowLeft')
  assert.equal(await page.locator('#wave').isVisible(), true)
  assert.equal(await page.locator('.mb-route').count(), 0)
  assert.equal(await page.locator('#play').isVisible(), false)
  const pixels = () => page.locator('canvas').evaluate(c => c.toDataURL())
  const still = await pixels()
  await page.waitForTimeout(100)
  assert.equal(await pixels() === still, true)
  assert.deepEqual(errors, [])
  await page.close()
}

test('stdio MCP 2025-06-18: initialize, ping, list and call every tool; run the returned files', { timeout: 90000 }, async t => {
  const server = spawn('bin/manaburn-mcp', [], { stdio: ['pipe', 'pipe', 'inherit'] })
  t.after(() => server.kill())
  const lines = createInterface({ input: server.stdout })[Symbol.asyncIterator]()
  const exchange = []
  let serial = 0
  async function rpc(method, params, notification = false) {
    const id = notification ? undefined : ++serial
    const request = { jsonrpc: '2.0', method, params, id }
    exchange.push(request)
    server.stdin.write(JSON.stringify(request) + '\n')
    if (notification) return
    const response = JSON.parse((await lines.next()).value)
    exchange.push(response)
    assert.equal(response.id, id)
    assert.equal(response.jsonrpc, '2.0')
    assert.equal(response.error, undefined)
    return response.result
  }
  async function call(name, args = {}) {
    const result = await rpc('tools/call', { name, arguments: args })
    assert.ok(!result.isError, result.content[0].text)
    assert.deepEqual(JSON.parse(result.content[0].text), result.structuredContent)
    return result.structuredContent
  }
  const hello = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'proof', version: '1' } })
  assert.equal(hello.protocolVersion, '2025-06-18')
  await rpc('notifications/initialized', {}, true)
  assert.deepEqual(await rpc('ping'), {})
  assert.deepEqual((await rpc('tools/list')).tools.map(tool => tool.name), ['manaburn_catalog', 'manaburn_register', 'manaburn_starter', 'manaburn_audit'])
  const catalog = await call('manaburn_catalog')
  assert.ok(catalog.icons.includes('paperclip') && catalog.transitions.includes('mountViewTabs'))
  for (const name of catalog.registers) {
    const usage = await call('manaburn_register', { name })
    assert.ok(usage.tokens)
    assert.equal(usage.css, "import '@misty-step/manaburn/all.css'")
    assert.match(usage.js, /from '@misty-step\/manaburn'/)
  }
  const browser = await chromium().launch()
  t.after(() => browser.close())
  for (const name of ['cantrip-particles', 'teenage-engineering']) {
    const { files } = await call('manaburn_starter', { register: name })
    const dir = join(temp, name)
    await mkdir(dir)
    for (const [file, source] of Object.entries(files)) await writeFile(join(dir, file), source)
    const clean = await call('manaburn_audit', { target: dir })
    assert.deepEqual(clean, { pass: true, checks: 4, findings: [], target: dir })
    if (proof) {
      const captured = await audit(dir, { browser, screenshots: join(proof, name) })
      assert.deepEqual(captured, clean)
    }
    for (const viewport of viewports) await exercise(browser, dir, name, viewport)
    t.diagnostic(name + ' 4/4 clean; reversal, resize, collapse, fullscreen, Escape and reduced motion passed')
  }
  const remote = createServer((_, res) => {
    res.setHeader('Content-Type', 'text/html')
    res.end('<!doctype html><html data-manaburn-register="cantrip-particles"><button><svg width="16" height="16"></svg></button></html>')
  })
  await new Promise(resolve => remote.listen(0, '127.0.0.1', resolve))
  t.after(() => remote.close())
  const failed = await call('manaburn_audit', { target: 'http://127.0.0.1:' + remote.address().port })
  assert.equal(failed.pass, false)
  for (const phase of ['static', 'live']) assert.ok(failed.findings.some(f => f.phase === phase && f.rule === 'foundation/ad-hoc-icon'))
  if (proof) await writeFile(join(proof, 'mcp.jsonl'), exchange.map(row => JSON.stringify(row)).join('\n') + '\n')
  server.stdin.end()
})

test('marker comments and stub scripts are not imports', async () => {
  await writeFile(join(temp, 'stub.css'), '/* --mb-page-fold: --mb-body-leading: --mb-display-tracking: */')
  await writeFile(join(temp, 'stub.js'), '/* data-manaburn-icon st-passed */ export function createIcon() {}')
  const file = await plant('markers', { imports: false, body: `
    <!-- data-manaburn-icon st-passed -->
    <link rel="stylesheet" href="stub.css">
    <script type="module" src="stub.js"></script><p>Placeholder</p>` })
  const report = await audit(file)
  assert.equal(report.pass, false)
  assert.ok(report.findings.some(f => f.phase === 'live' && f.rule === 'foundation/missing-import' && f.message.includes('css + js')))
})

test('Stage CTA wins even inside the same base layer, in either load order and scheme', async t => {
  const browser = await chromium().launch()
  t.after(() => browser.close())
  const page = await browser.newPage()
  const kit = '<link rel="stylesheet" href="/manaburn/all.css">'
  // Give the parent exactly the button's background. A winning "inherit"
  // would now paint 1:1, even on devices with a different default theme.
  const product = '<style>body { color: #111 } @layer manaburn.base { .cta { background: #111; color: #fff } }</style>'
  for (const [order, head] of [['first', product + kit], ['last', kit + product]]) {
    const file = join(temp, 'stage-' + order + '.html')
    await writeFile(file, `<!doctype html><html class="mb">${head}<body>
      <button class="cta">Save draft</button><button>Plain</button><button class="mb-pill">Publish</button>`)
    const entry = await openTarget(file)
    await page.route('**/*', entry.route)
    await page.goto(entry.url)
    for (const colorScheme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme })
      const result = await page.evaluate(async () => {
        const { rgbContrast } = await import('/manaburn/index.mjs')
        const [cta, plain, pill] = [...document.querySelectorAll('button')].map(el => getComputedStyle(el))
        const channels = value => value.match(/\d+/g).map(Number)
        return [cta.color, cta.backgroundColor, rgbContrast(channels(cta.color), channels(cta.backgroundColor)), plain.minBlockSize, pill.display]
      })
      const [fg, bg, ratio, target, display] = result
      assert.deepEqual([fg, bg, target, display], ['rgb(255, 255, 255)', 'rgb(17, 17, 17)', '44px', 'inline-flex'])
      assert.ok(ratio > 18, ratio)
      t.diagnostic(`Product CSS ${order}, ${colorScheme}: ${fg} on ${bg} = ${ratio.toFixed(2)}:1`)
    }
    // Negative control: restore the old reset and reproduce the collision.
    await page.addStyleTag({ content: '@layer manaburn.base { .mb button { color: inherit } }' })
    assert.equal(await page.locator('.cta').evaluate(el => getComputedStyle(el).color), 'rgb(17, 17, 17)')
    await page.unroute('**/*', entry.route)
  }
})

test('the live gate rejects real fragments, changed vendor bytes and a split color budget', async t => {
  const browser = await chromium().launch()
  t.after(() => browser.close())
  const dir = join(temp, 'consumer')
  await mkdir(dir)
  await cp('src', join(dir, 'manaburn'), { recursive: true })
  const check = async expected => {
    const { findings } = await audit(dir, { browser })
    if (!expected) return assert.deepEqual(findings, [])
    const seen = new Set(findings.filter(f => f.rule === expected).map(f => f.viewport))
    assert.equal(seen.size, 4, JSON.stringify(findings))
    t.diagnostic(expected + ' rejected at 4/4 renders')
  }
  const write = (file, source) => writeFile(join(dir, file), source)
  const html = `<!doctype html><html class="mb"><meta name="viewport" content="width=device-width, initial-scale=1">
    <script src="/manaburn/theme-init.js"></script>
    <link rel="stylesheet" href="/manaburn/all.css">
    <link rel="stylesheet" href="brand.css">
    <script type="module" src="/manaburn/index.mjs"></script>
    <body>Ordered</body>`
  await write('brand.css', ':root { --mb-accent: light-dark(#176688, #77bbff); } /* manaburn-allow-hex */')
  await write('index.html', html.replace('all.css', 'manaburn.css').replace('index.mjs', 'icons.mjs'))
  await check('foundation/partial-import')
  await write('index.html', html.replace('<script type="module" src="/manaburn/index.mjs"></script>',
    '<link rel="modulepreload" href="/manaburn/index.mjs">'))
  await check('foundation/missing-import')
  await write('index.html', html)
  await check()
  await write('index.html', html.replace('<body>', '<style>:root { --mb-brand: #fed; } /* manaburn-allow-hex */</style><body>'))
  await check('raw-color')
  await write('index.html', html)
  await write('manaburn/table.css', '/* local copy missing the table */')
  await check('foundation/vendor-drift')
})

test('one mount wires the live theme, shared spring and opt-in sound; destroy releases them', async t => {
  const browser = await chromium().launch()
  t.after(() => browser.close())
  const page = await browser.newPage({ colorScheme: 'light', reducedMotion: 'no-preference' })
  const file = await plant('mount', { body: `
    <button class="mb-pill" data-mb-press data-craft-primary>Save note</button>
    <button class="mb-pill mb-icon" data-mb-sound></button>` })
  const entry = await openTarget(file)
  await page.route('**/*', entry.route)
  await page.goto(entry.url)
  assert.equal(await page.evaluate(async () => {
    const { mountManaburn } = await import('/manaburn/index.mjs')
    window.kit = mountManaburn()
    return kit.sound.on
  }), false)
  const toggle = page.getByRole('button', { name: 'Sound' })
  await page.getByRole('button', { name: 'Save note' }).click()
  const checks = await page.evaluate(async () => {
    const { checkCraft } = await import('/manaburn/index.mjs')
    return checkCraft(window, { only: ['press', 'sound'] })
  })
  assert.equal(checks.length, 2)
  for (const result of checks) assert.equal(result.pass, true, result.detail)
  assert.equal(await toggle.getAttribute('aria-pressed'), 'false')
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.waitForFunction(() => kit.theme.resolved === 'dark')
  await page.evaluate(() => kit.destroy())
  await toggle.click()
  assert.equal(await toggle.getAttribute('aria-pressed'), 'false')
})
