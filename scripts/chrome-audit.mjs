// Shared by the showcase and manaburn-check --url. No Chrome on import.
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { CLS_OBSERVER_BOOTSTRAP, buildBrowserAuditExpression } from './unslop-probe.mjs'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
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
    const { errorText } = await this.send('Page.navigate', { url: targetUrl })
    if (errorText) throw new Error(errorText)
    if (!await loaded) throw new Error('Timed out loading the page')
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

const VIEWPORTS = [
  { key: 'desktop-light', width: 1440, height: 900, colorScheme: 'light' },
  { key: 'desktop-dark', width: 1440, height: 900, colorScheme: 'dark' },
  { key: 'mobile-light', width: 390, height: 844, colorScheme: 'light' },
  { key: 'mobile-dark', width: 390, height: 844, colorScheme: 'dark' },
]

export { VIEWPORTS, waitFor }

export async function startChrome({ local = false, command = 'npm run check:unslop' } = {}) {
  if (!existsSync('/etc/ascii/identity/vm') && !local) {
    throw new Error(`The UI check opens Chrome. Run it on a Boat box:
  boat run --push . -- ${command}

Only the person who owns this computer may add --on-this-computer for one local run.`)
  }
  const profile = mkdtempSync(join(tmpdir(), 'manaburn-unslop-'))
  let chrome
  let cleaned = false
  const cleanup = () => {
    if (cleaned) return
    cleaned = true
    chrome?.kill()
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 5 }) } catch {}
  }
  process.on('exit', cleanup)
  for (const sig of ['SIGINT', 'SIGTERM']) {
    process.on(sig, () => { cleanup(); process.exit(1) })
  }

  try {
    const chromeBin = process.env.CHROME ?? 'google-chrome'
    chrome = spawn(chromeBin, [
      '--user-agent=Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 MistyStep-Unslop/1.0',
      ...(process.env.HEADED ? [] : ['--headless=new']),
      '--disable-gpu',
      '--disable-dev-shm-usage',
      '--disable-background-networking',
      '--disable-default-apps',
      '--disable-extensions',
      '--disable-sync',
      '--no-first-run',
      '--no-default-browser-check',
      '--mute-audio',
      '--remote-debugging-port=0',
      `--user-data-dir=${profile}`,
      'about:blank',
    ], { stdio: 'ignore' })

    let launchError
    chrome.once('error', error => { launchError = error })
    const portFile = join(profile, 'DevToolsActivePort')
    await waitFor(() => launchError || chrome.exitCode !== null || existsSync(portFile), 'Chrome')
    if (launchError) throw launchError
    if (chrome.exitCode !== null) throw new Error('Chrome exited before the audit started')
    const cdpPort = Number.parseInt(readFileSync(portFile, 'utf8'), 10)

    return {
      cleanup,
      openPage: vp => openPage(cdpPort, vp),
      auditUrl: (url, vp) => auditUrl(cdpPort, url, vp),
    }
  } catch (error) {
    cleanup()
    throw error
  }
}
