// npm run test:foundation. Optional PROOF_DIR keeps the JSON-RPC exchange
// and both reference renders. Exercise the public executables, not mocks.
import assert from 'node:assert/strict'
import { spawn, execFile } from 'node:child_process'
import { mkdir, mkdtemp, readFile, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { test, after } from 'node:test'
import { promisify } from 'node:util'
import { createServer } from 'node:http'
import { audit, chromium, openTarget, viewports } from '../bin/manaburn-audit.mjs'
import { inspectUI } from '../src/lint-ui.mjs'

const temp = await mkdtemp(join(tmpdir(), 'foundation-'))
after(() => rm(temp, { recursive: true, force: true }))
const proof = process.env.PROOF_DIR
if (proof) await mkdir(proof, { recursive: true })

async function plant(name, { body, css = '', imports = true }) {
  const file = join(temp, name + '.html')
  await writeFile(file, `<!doctype html><html class="mb" data-manaburn-register="cantrip-particles">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    ${imports ? '<link rel="stylesheet" href="/manaburn/manaburn.css"><script type="module" src="/manaburn/icons.mjs"></script>' : ''}
    <style>button{box-sizing:border-box; min-width:44px; min-height:44px} ${css}</style>
    <body>${body}</body></html>`)
  return file
}

const faults = JSON.parse(await readFile('test/faults.json'))
assert.equal(faults.length, 6)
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
  assert.deepEqual(await page.evaluate(inspectUI), [])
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
  for (const name of catalog.registers) assert.ok((await call('manaburn_register', { name })).tokens)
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
