#!/usr/bin/env node
import { createRequire } from 'node:module'
import { readFile, realpath, stat, mkdir, lstat } from 'node:fs/promises'
import { basename, dirname, extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { check } from '../src/lint.mjs'
import { auditExpression } from '../src/lint-ui.mjs'
import { missingSheets, vendoredName } from '../src/lint-kit.mjs'

const src = fileURLToPath(new URL('../src/', import.meta.url))
const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url)))
const modules = new Set(Object.values(manifest.exports).map(path => basename(path)))
const origin = 'http://manaburn.test'
const types = { '.html': 'text/html', '.htm': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json' }

// Playwright is a development tool, never a dependency of the browser package.
export function chromium() {
  for (const base of [import.meta.url, resolve('package.json'), resolve(dirname(process.execPath), '../lib/node_modules/playwright/package.json')]) {
    try { return createRequire(base)('playwright').chromium } catch (error) {
      if (error.code !== 'MODULE_NOT_FOUND') throw error
    }
  }
  throw new Error('Install Playwright in the project: npm i -D playwright && npx playwright install chromium')
}

// No listening socket, local scripts run in Chromium, never in the MCP process.
// Only the entry directory and package assets are mounted; no symlink escapes.
export async function openTarget(target) {
  if (/^https?:\/\//i.test(target)) return { url: new URL(target).href }
  const path = await realpath(target)
  const entry = (await stat(path)).isDirectory() ? join(path, 'index.html') : path
  if (!/\.html?$/i.test(entry) || !(await stat(entry)).isFile()) throw new Error('Expected a directory with index.html, HTML file or HTTP(S) URL')
  // A vendored directory must stand on its own. Never silently repair
  // missing or fake assets in the target using the runner's own copy.
  const vendored = await lstat(join(dirname(entry), 'manaburn')).catch(error => {
    if (error.code !== 'ENOENT') throw error
  })
  return {
    url: origin + '/' + encodeURIComponent(basename(entry)),
    async route(route) {
      try {
        const url = new URL(route.request().url())
        if (url.origin !== origin) return await route.abort()
        const rel = decodeURIComponent(url.pathname.slice(1))
        const vendor = !vendored && rel.startsWith('manaburn/')
        const root = vendor ? resolve(src) : dirname(entry)
        const file = await realpath(resolve(root, vendor ? rel.slice(9) : rel))
        const type = types[extname(file)]
        if (!type || !file.startsWith(root + sep)) return await route.abort()
        await route.fulfill({ path: file, contentType: type + (type.startsWith('text/') ? '; charset=utf-8' : '') })
      } catch { await route.abort() }
    },
  }
}

// Match module contents even when the asset filename is fingerprinted.
// Marker strings in comments, inert literals or stub functions prove nothing.
const scripts = new Map(await Promise.all(Object.values(manifest.exports).filter(name => name.endsWith('.mjs'))
  .map(async path => [(await readFile(new URL('../' + path, import.meta.url), 'utf8')).trim(), basename(path)])))

async function inspectSource(response, budget) {
  const type = response.request().resourceType()
  if (!['document', 'stylesheet', 'script'].includes(type) || !response.ok()) return
  const url = new URL(response.url())
  const file = url.pathname
  const source = await response.text()
  const name = basename(file)
  const js = type === 'script' && scripts.get(source.trim())
  const canonical = js || type === 'stylesheet' && modules.has(name) && name.endsWith('.css') &&
    source.trim() === (await readFile(join(src, name), 'utf8')).trim()
  const css = type === 'stylesheet' && ['--mb-page-fold', '--mb-body-leading', '--mb-display-tracking']
    .every(token => source.includes(token))
  const extension = type === 'document' ? '.html' : type === 'stylesheet' ? '.css' : ''
  const findings = canonical ? [] : check(file.endsWith(extension) ? file : file + extension, source, { budget, vendored: vendoredName(file) })
  // Styles can also sit in the page itself, for instance after critical CSS is inlined.
  const styles = type === 'stylesheet' ? source : type === 'document' ? [...source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi)].map(m => m[1]).join('\n') : ''
  return { css, js, styles, findings }
}

export const viewports = [{ width: 1440, height: 900 }, { width: 390, height: 844 }]
async function runPage(browser, target, viewport, colorScheme, screenshots) {
  const key = viewport.width + 'x' + viewport.height + '-' + colorScheme
  const page = await browser.newPage({ viewport, colorScheme, hasTouch: viewport.width === 390, isMobile: viewport.width === 390, serviceWorkers: 'block' })
  const findings = [], sources = [], budget = { used: 0 }
  const fail = (rule, message) => findings.push({ rule, message })
  try {
    if (target.route) await page.route('**/*', target.route)
    page.on('pageerror', e => fail('runtime/page-error', e.message))
    page.on('console', msg => { if (msg.type() === 'error') fail('runtime/console-error', msg.text()) })
    page.on('requestfailed', req => fail('runtime/request-failed', req.url()))
    page.on('response', response => {
      if (response.status() >= 400) fail('runtime/http-error', response.status() + ' ' + response.url())
      sources.push(inspectSource(response, budget).catch(e => fail('runtime/source-error', e.message)))
    })
    await page.goto(target.url, { timeout: 20000 })
    await page.evaluate(async () => {
      await document.fonts.ready
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    })
    findings.push(...await page.evaluate(auditExpression()))
    if (screenshots) await page.screenshot({ path: join(screenshots, key + '.png') })
    const files = (await Promise.all(sources)).filter(Boolean)
    for (const file of files) for (const issue of file.findings) findings.push({ ...issue, phase: 'static' })
    const applied = await page.evaluate(() => {
      const style = getComputedStyle(document.body)
      return ['--mb-page-fold', '--mb-body-leading', '--mb-display-tracking']
        .every(token => style.getPropertyValue(token).trim())
    })
    const missing = []
    if (!applied || !files.some(file => file.css)) missing.push('css')
    if (!files.some(file => file.js)) missing.push('js')
    if (missing.length) fail('foundation/missing-import', 'Missing Manaburn ' + missing.join(' + ') + ' in loaded resources')
    // All of Manaburn or none of it. What arrived is read by content, so renamed,
    // merged and minified stylesheets are held to the same contract.
    const parts = applied && files.some(file => file.css) ? missingSheets(files.map(file => file.styles).join('\n')) : []
    if (parts.length) fail('foundation/partial-kit', 'Loaded without all of ' + parts.join(', ') + '. Link kit.css and keep it whole')
    const loaded = new Set(files.map(file => file.js).filter(Boolean))
    if (loaded.size && !loaded.has('kit.mjs')) fail('foundation/partial-kit', 'Loaded ' + [...loaded].join(', ') + ' without kit.mjs. Import every name from the kit')
  } catch (error) {
    fail('runtime/audit-error', error.message)
  } finally { await page.close() }
  return findings.map(item => ({ viewport: key, phase: 'live', ...item }))
}

export async function audit(target, { browser, screenshots } = {}) {
  const entry = await openTarget(target)
  if (screenshots) await mkdir(screenshots, { recursive: true })
  const instance = browser ?? await chromium().launch()
  try {
    const findings = []
    for (const viewport of viewports) for (const scheme of ['light', 'dark']) {
      findings.push(...await runPage(instance, entry, viewport, scheme, screenshots))
    }
    return { target, pass: !findings.length, checks: viewports.length * 2, findings }
  } finally { if (!browser) await instance.close() }
}

const USAGE = 'Usage: manaburn-audit <directory|file.html|URL> [--json] [--screenshots directory]'

export function parseArgs(argv) {
  let target, screenshots
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--json') continue
    if (arg === '--screenshots') {
      const value = argv[++i]
      if (screenshots !== undefined || !value || value.startsWith('-')) throw new Error(USAGE)
      screenshots = value
      continue
    }
    if (arg.startsWith('--screenshots=')) {
      const value = arg.slice('--screenshots='.length)
      if (screenshots !== undefined || !value) throw new Error(USAGE)
      screenshots = value
      continue
    }
    if (arg.startsWith('-')) throw new Error(`Unknown flag: ${arg}\n${USAGE}`)
    if (target !== undefined) throw new Error(USAGE)
    target = arg
  }
  if (!target) throw new Error(USAGE)
  return { target, screenshots, json: true }
}

if (import.meta.main) {
  try {
    const { target, screenshots } = parseArgs(process.argv.slice(2))
    const report = await audit(target, { screenshots })
    console.log(JSON.stringify(report, null, 2))
    if (!report.pass) process.exitCode = 1
  } catch (error) {
    console.error(error.message)
    process.exitCode = 2
  }
}
