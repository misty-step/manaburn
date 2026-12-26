#!/usr/bin/env node
// Calibrated 18-rule headless-Chrome UI Unslop gate for Manaburn.
// Zero dependencies: drives Chrome over DevTools Protocol (CDP) against the local
// preview server (or a supplied URL) across Desktop (1440x900) and Mobile (390x844)
// in both Light and Dark themes.
//
// Usage:
//   npm run check:unslop [-- <url>] [--json] [--shots <dir>] [--routes=/,/library/]
//   ONLY=neutral,editorial npm run check:unslop
// Starts only on a Boat box unless --on-this-computer is passed explicitly.
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  CLS_OBSERVER_BOOTSTRAP,
  RULE_META,
  UNSLOP_THRESHOLDS,
  buildBrowserAuditExpression,
  evaluateAuditGate,
} from './unslop-probe.mjs'

const args = process.argv.slice(2)
if (!existsSync('/etc/ascii/identity/vm') && !args.includes('--on-this-computer')) {
  console.error(`The UI Unslop check did not start: this computer is not a Boat box, and the check opens Chrome.

Run it on a new box, from the root of this checkout:
  boat run --push . -- npm run check:unslop

Put settings before the --, for example: boat run --push . -e ONLY=neutral -- npm run check:unslop

Agents: stop here. Only the person who owns this computer may allow it, one run at a time:
  npm run check:unslop -- --on-this-computer`)
  process.exit(1)
}

const jsonMode = args.includes('--json')
const shotsIdx = args.indexOf('--shots')
const shotsDir = shotsIdx >= 0 ? args[shotsIdx + 1] : null
if (shotsDir) mkdirSync(shotsDir, { recursive: true })
const routesArg = args.find((a) => a.startsWith('--routes='))?.slice('--routes='.length)
const onlySet = process.env.ONLY ? new Set(process.env.ONLY.split(',').map((s) => s.trim()).filter(Boolean)) : null
const want = (section) => !onlySet || onlySet.has(section)

const urlArg = args.find((a, i) => !a.startsWith('--') && (shotsIdx < 0 || i !== shotsIdx + 1))

const root = fileURLToPath(new URL('../', import.meta.url))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const children = []
const profile = mkdtempSync(join(tmpdir(), 'manaburn-unslop-'))
let cleaned = false
const cleanup = () => {
  if (cleaned) return
  cleaned = true
  for (const child of children) {
    try { child.kill('SIGTERM') } catch {}
  }
  try { rmSync(profile, { recursive: true, force: true, maxRetries: 5 }) } catch {}
}
process.on('exit', cleanup)
for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => { cleanup(); process.exit(1) })
}

async function waitFor(fn, what, ms = 20000) {
  const end = Date.now() + ms
  for (;;) {
    try {
      const v = await fn()
      if (v) return v
    } catch {}
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}`)
    await sleep(100)
  }
}

class CdpPage {
  constructor(port, targetId, wsUrl) {
    this.port = port
    this.targetId = targetId
    this.wsUrl = wsUrl
    this.ws = null
    this.seq = 0
    this.pending = new Map()
    this.events = new Map()
    this.consoleErrors = []
    this.pageErrors = []
    this.failedRequests = []
  }

  async connect() {
    this.ws = new WebSocket(this.wsUrl)
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('CDP WebSocket timeout')), 10000)
      this.ws.addEventListener('open', () => { clearTimeout(timer); resolve() }, { once: true })
      this.ws.addEventListener('error', (err) => { clearTimeout(timer); reject(err) }, { once: true })
    })
    this.ws.addEventListener('message', ({ data }) => {
      const msg = JSON.parse(data)
      if (msg.id) {
        const entry = this.pending.get(msg.id)
        if (!entry) return
        this.pending.delete(msg.id)
        if (msg.error) entry.reject(new Error(msg.error.message || JSON.stringify(msg.error)))
        else entry.resolve(msg.result)
        return
      }
      if (msg.method === 'Runtime.consoleAPICalled' && msg.params?.type === 'error') {
        const text = (msg.params.args || []).map((a) => a.value ?? a.description ?? '').join(' ')
        this.consoleErrors.push(text)
      } else if (msg.method === 'Runtime.exceptionThrown') {
        const d = msg.params?.exceptionDetails
        this.pageErrors.push(d?.exception?.description || d?.text || 'page exception')
      } else if (msg.method === 'Network.responseReceived') {
        const { status, url } = msg.params?.response || {}
        if (status >= 400 && !String(url).includes('favicon')) {
          this.failedRequests.push(`${status} ${url}`)
        }
      }
      const list = this.events.get(msg.method)
      if (list) for (const fn of list) fn(msg.params)
    })
  }

  send(method, params = {}) {
    const id = ++this.seq
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id)
        reject(new Error(`CDP timeout: ${method}`))
      }, 20000)
      this.pending.set(id, {
        resolve: (v) => { clearTimeout(timer); resolve(v) },
        reject: (e) => { clearTimeout(timer); reject(e) },
      })
      this.ws.send(JSON.stringify({ id, method, params }))
    })
  }

  once(event, timeoutMs = 15000) {
    return new Promise((resolve) => {
      const timer = setTimeout(() => resolve(false), timeoutMs)
      const list = this.events.get(event) || []
      const fn = (params) => {
        clearTimeout(timer)
        this.events.set(event, (this.events.get(event) || []).filter((f) => f !== fn))
        resolve(params)
      }
      list.push(fn)
      this.events.set(event, list)
    })
  }

  async goto(targetUrl, { waitMs = 550 } = {}) {
    const loaded = this.once('Page.loadEventFired', 15000)
    await this.send('Page.navigate', { url: targetUrl })
    await loaded
    await this.evaluate('document.fonts ? document.fonts.ready.then(() => true) : true')
    await sleep(waitMs)
  }

  async evaluate(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression: `(async () => { return (${expression}); })()`,
      returnByValue: true,
      awaitPromise: true,
    })
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text || 'evaluate error')
    }
    return res.result?.value
  }

  async screenshot(path) {
    const { data } = await this.send('Page.captureScreenshot', { format: 'png' })
    writeFileSync(path, Buffer.from(data, 'base64'))
  }

  async close() {
    try { this.ws?.close() } catch {}
    try { await fetch(`http://127.0.0.1:${this.port}/json/close/${this.targetId}`) } catch {}
  }
}

async function openPage(cdpPort, { width, height, colorScheme }) {
  const res = await fetch(`http://127.0.0.1:${cdpPort}/json/new?about:blank`, { method: 'PUT' })
  if (!res.ok) throw new Error(`CDP /json/new failed: ${res.status}`)
  const target = await res.json()
  const page = new CdpPage(cdpPort, target.id, target.webSocketDebuggerUrl)
  await page.connect()
  await page.send('Page.enable')
  await page.send('Runtime.enable')
  await page.send('DOM.enable')
  await page.send('Network.enable')
  await page.send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: width <= 480,
  })
  await page.send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-color-scheme', value: colorScheme }],
  })
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: CLS_OBSERVER_BOOTSTRAP })
  return page
}

async function auditUrl(cdpPort, targetUrl, { width, height, colorScheme, waitMs = 550, shotPath = null }) {
  const page = await openPage(cdpPort, { width, height, colorScheme })
  try {
    await page.goto(targetUrl, { waitMs })
    const report = await page.evaluate(buildBrowserAuditExpression())
    if (shotPath) await page.screenshot(shotPath)
    report.runtime = {
      consoleErrors: page.consoleErrors,
      pageErrors: page.pageErrors,
      failedRequests: page.failedRequests.slice(0, 10),
    }
    return report
  } finally {
    await page.close()
  }
}

// Launch local preview server if no external URL was supplied
let baseUrl = urlArg
if (!baseUrl) {
  const port = 4300 + Math.floor(Math.random() * 500)
  children.push(spawn(process.execPath, [join(root, 'scripts/serve.mjs')], {
    env: { ...process.env, PORT: String(port) },
    stdio: 'ignore',
  }))
  baseUrl = `http://127.0.0.1:${port}/`
  await waitFor(() => fetch(baseUrl).then((r) => r.ok), 'the preview server')
}
baseUrl = baseUrl.replace(/#.*$/, '').replace(/\/$/, '')

// Launch headless Chrome
const cdpPort = 9500 + Math.floor(Math.random() * 400)
const chromeBin = process.env.CHROME ?? 'google-chrome'
children.push(spawn(chromeBin, [
  '--user-agent=Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 MistyStep-Unslop/1.0',
  ...(process.env.HEADED ? [] : ['--headless=new']),
  '--no-sandbox',
  '--disable-gpu',
  '--disable-dev-shm-usage',
  '--disable-background-networking',
  '--disable-default-apps',
  '--disable-extensions',
  '--disable-sync',
  '--no-first-run',
  '--no-default-browser-check',
  '--mute-audio',
  `--remote-debugging-port=${cdpPort}`,
  `--user-data-dir=${profile}`,
  'about:blank',
], { stdio: 'ignore' }))

await waitFor(async () => (await fetch(`http://127.0.0.1:${cdpPort}/json/version`)).json(), 'Chrome')

const VIEWPORTS = [
  { key: 'desktop-light', width: 1440, height: 900, colorScheme: 'light' },
  { key: 'desktop-dark', width: 1440, height: 900, colorScheme: 'dark' },
  { key: 'mobile-light', width: 390, height: 844, colorScheme: 'light' },
  { key: 'mobile-dark', width: 390, height: 844, colorScheme: 'dark' },
]

const DEFAULT_NEUTRAL_ROUTES = [
  // Cover wordmark intentionally sets 208px Instrument Serif on neutral #F5F5F5 canvas (score 35 < 40, 0 triggers)
  { route: '/', maxBroadsheetScore: 35 },
  { route: '/library/', maxBroadsheetScore: 0 },
  { route: '/craft/', maxBroadsheetScore: 0 },
  { route: '/particles/', maxBroadsheetScore: 0 },
  { route: '/laws/', maxBroadsheetScore: 0 },
  { route: '/table-behaviors/', maxBroadsheetScore: 0 },
  { route: '/palettes/', maxBroadsheetScore: 0 },
  { route: '/glyphs/', maxBroadsheetScore: 0 },
  { route: '/specimens/', maxBroadsheetScore: 0 },
  { route: '/tune/', maxBroadsheetScore: 0 },
  { route: '/atlas/', maxBroadsheetScore: 0 },
  { route: '/press/', maxBroadsheetScore: 0 },
  { route: '/atlas/guide.html', maxBroadsheetScore: 0 },
  { route: '/changelog/', maxBroadsheetScore: 0 },
]

const neutralRoutes = routesArg
  ? routesArg.split(',').map((r) => r.trim()).filter(Boolean).map((route) => ({ route, maxBroadsheetScore: route === '/' ? 35 : 0 }))
  : DEFAULT_NEUTRAL_ROUTES

const results = []
let failedChecks = 0

function record(label, pass, summary, details = []) {
  results.push({ label, pass, summary, details })
  if (!pass) failedChecks++
  if (!jsonMode) {
    const mark = pass ? 'PASS' : 'FAIL'
    console.log(`[${mark}] ${label} — ${summary}`)
    for (const d of details) console.log(`       ${d}`)
  }
}

try {
  // 1. Default neutral (:root) showcase across 1440x900 & 390x844 in Light & Dark
  if (want('neutral')) {
    for (const { route, maxBroadsheetScore } of neutralRoutes) {
      for (const vp of VIEWPORTS) {
        const slug = route === '/' ? 'home' : route.replace(/^\/|\/$/g, '').replace(/\//g, '-')
        const shotPath = shotsDir && (route === '/' || route === '/library/' || route === '/laws/')
          ? join(shotsDir, `${slug}-${vp.key}.png`)
          : null
        const report = await auditUrl(cdpPort, `${baseUrl}${route}`, { ...vp, shotPath })
        const gate = evaluateAuditGate(report, {
          mode: 'neutral',
          maxBroadsheetScore,
          maxCls: UNSLOP_THRESHOLDS.clsError,
        })
        const m = report.metrics
        const summary = `err=${m.errors} warn=${m.warnings} broadsheet=${m.broadsheetScore} ovf=${m.overflowPx}px cls=${m.cls}`
        const details = gate.pass
          ? []
          : gate.failures.concat(report.findings.map((f) => `[${f.severity}] ${f.rule}: ${f.message}`))
        record(`neutral ${route} [${vp.key}]`, gate.pass, summary, [...new Set(details)])
      }
    }
  }

  // 2. Explicit editorial-ink opt-in + instrument opt-in + nested .mb-neutral isolation
  if (want('editorial')) {
    // 2a. /examples/folio.html (explicit editorial-ink opt-in)
    for (const vp of VIEWPORTS) {
      const shotPath = shotsDir ? join(shotsDir, `folio-${vp.key}.png`) : null
      const report = await auditUrl(cdpPort, `${baseUrl}/examples/folio.html`, { ...vp, shotPath })
      const gate = evaluateAuditGate(report, {
        mode: 'editorial-ink',
        minBroadsheetScore: vp.colorScheme === 'light' ? 60 : 35,
        maxCls: UNSLOP_THRESHOLDS.clsError,
      })
      const extraFails = []
      if (report.metrics.register !== 'editorial-ink') {
        extraFails.push(`expected data-register="editorial-ink", got ${JSON.stringify(report.metrics.register)}`)
      }
      if (!report.metrics.isSerifH1) {
        extraFails.push(`expected Instrument Serif h1 on explicit editorial-ink opt-in, got ${report.metrics.h1Font}`)
      }
      const pass = gate.pass && extraFails.length === 0
      const m = report.metrics
      record(
        `editorial-ink /examples/folio.html [${vp.key}]`,
        pass,
        `register=${m.register} broadsheet=${m.broadsheetScore} serifH1=${m.isSerifH1} ovf=${m.overflowPx}px cls=${m.cls}`,
        [...gate.failures, ...extraFails],
      )
    }

    // 2b. /examples/instrument.html (explicit instrument opt-in)
    for (const vp of VIEWPORTS) {
      const report = await auditUrl(cdpPort, `${baseUrl}/examples/instrument.html`, vp)
      const gate = evaluateAuditGate(report, {
        mode: 'neutral',
        maxBroadsheetScore: 0,
        maxCls: UNSLOP_THRESHOLDS.clsError,
      })
      const extraFails = report.metrics.register === 'instrument' ? [] : [`expected data-register="instrument", got ${JSON.stringify(report.metrics.register)}`]
      const pass = gate.pass && extraFails.length === 0
      const m = report.metrics
      record(
        `instrument /examples/instrument.html [${vp.key}]`,
        pass,
        `register=${m.register} broadsheet=${m.broadsheetScore} ovf=${m.overflowPx}px cls=${m.cls}`,
        [...gate.failures, ...extraFails],
      )
    }

    // 2c. Live /library/#registers?register=Editorial%20ink&scope=Whole%20library
    // Verifies explicit editorial-ink opt-in activates on <html> AND nested .mb-neutral stays neutral!
    for (const colorScheme of ['light', 'dark']) {
      const page = await openPage(cdpPort, { width: 1440, height: 900, colorScheme })
      try {
        await page.goto(`${baseUrl}/library/#registers?register=Editorial%20ink&scope=Whole%20library`, { waitMs: 650 })
        const checkState = await page.evaluate(`(() => {
          const root = document.documentElement;
          const rootBg = getComputedStyle(document.documentElement).backgroundColor;
          const rootH1Font = getComputedStyle(document.querySelector('#title') || document.querySelector('h1')).fontFamily;
          const rootRegister = root.dataset.register;

          // Switch specimen to single Neutral example while library stays on editorial-ink
          for (const [key, value] of [['scope', 'This example'], ['view', 'Single'], ['register', 'Neutral']]) {
            const ctrl = document.getElementById('control-' + key);
            if (ctrl) {
              ctrl.value = value;
              ctrl.dispatchEvent(new Event('change', { bubbles: true }));
            }
          }
          const sheet = document.querySelector('.rg-sheet');
          const sheetBg = sheet ? getComputedStyle(sheet).backgroundColor : '';
          const sheetTitle = sheet ? getComputedStyle(sheet.querySelector('.mb-title')) : null;
          const sheetPill = sheet ? getComputedStyle(sheet.querySelector('.mb-pill')) : null;

          return {
            rootRegister,
            rootBg,
            rootH1Font,
            afterRootRegister: root.dataset.register,
            sheetCount: document.querySelectorAll('.rg-sheet').length,
            sheetHasNeutralClass: Boolean(sheet?.classList.contains('mb-neutral')),
            sheetBg,
            sheetTitleFont: sheetTitle?.fontFamily || '',
            sheetTitleWeight: sheetTitle?.fontWeight || '',
            sheetPillRadius: sheetPill?.borderTopLeftRadius || '',
          };
        })()`)

        if (shotsDir) {
          await page.screenshot(join(shotsDir, `library-nested-neutral-in-editorial-${colorScheme}.png`))
        }

        const expectedRootBg = colorScheme === 'light' ? 'rgb(236, 231, 219)' : 'rgb(14, 17, 21)'
        const expectedNeutralSurface = colorScheme === 'light' ? 'rgb(255, 255, 255)' : 'rgb(22, 22, 22)'
        const fails = []
        if (checkState.rootRegister !== 'editorial-ink') fails.push(`root register=${checkState.rootRegister}`)
        if (checkState.rootBg !== expectedRootBg) fails.push(`editorial-ink body bg=${checkState.rootBg}, expected ${expectedRootBg}`)
        if (!/Instrument Serif/i.test(checkState.rootH1Font)) fails.push(`editorial-ink heading font=${checkState.rootH1Font}`)
        if (checkState.afterRootRegister !== 'editorial-ink') fails.push(`root register changed to ${checkState.afterRootRegister}`)
        if (checkState.sheetCount !== 1 || !checkState.sheetHasNeutralClass) fails.push(`expected 1 .rg-sheet.mb-neutral, got count=${checkState.sheetCount} hasClass=${checkState.sheetHasNeutralClass}`)
        if (checkState.sheetBg !== expectedNeutralSurface) fails.push(`nested neutral bg=${checkState.sheetBg}, expected ${expectedNeutralSurface}`)
        if (!/IBM Plex Sans/i.test(checkState.sheetTitleFont) || checkState.sheetTitleWeight !== '500') fails.push(`nested neutral title=${checkState.sheetTitleFont} w=${checkState.sheetTitleWeight}`)
        if (checkState.sheetPillRadius !== '8px') fails.push(`nested neutral pill radius=${checkState.sheetPillRadius}, expected 8px`)

        record(
          `nested-neutral-in-editorial-ink [${colorScheme}]`,
          fails.length === 0,
          `root=${checkState.rootRegister} (${checkState.rootBg}) | nested=.mb-neutral (${checkState.sheetBg}, IBM Plex Sans ${checkState.sheetTitleWeight}, pill ${checkState.sheetPillRadius})`,
          fails,
        )
      } finally {
        await page.close()
      }
    }
  }
} finally {
  cleanup()
}

const payload = {
  rules: Object.keys(RULE_META).length,
  checked: results.length,
  passed: results.length - failedChecks,
  failed: failedChecks,
  results,
}

if (jsonMode) {
  console.log(JSON.stringify(payload, null, 2))
} else {
  console.log(`\nUI Unslop summary (${payload.rules} calibrated rules): ${payload.passed}/${payload.checked} checks passed, ${payload.failed} failed.`)
}

if (failedChecks > 0) process.exit(1)
