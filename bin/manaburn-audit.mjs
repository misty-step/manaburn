#!/usr/bin/env node
import { createRequire } from 'node:module'
import { readFile, realpath, stat, mkdir, lstat } from 'node:fs/promises'
import { basename, dirname, extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { check, colorBudget } from '../src/lint.mjs'
import { auditExpression } from '../src/lint-ui.mjs'

const src = fileURLToPath(new URL('../src/', import.meta.url))
const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url)))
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

// The two native entry points are also the manifest. Trust bytes, not a few
// token names or matching filenames. Every relative import must be present at
// the URL that the entry actually names, from this same package revision.
const assets = new Map()
for (const path of Object.values(manifest.exports)) {
  if (path.startsWith('./src/') && /\.(?:css|m?js)$/.test(path)) {
    const name = path.slice('./src/'.length)
    assets.set(name, await readFile(join(src, name), 'utf8'))
  }
}
const names = new Map([...assets].map(([name, text]) => [text, name]))
const entries = [manifest.exports['./all.css'], manifest.exports['.']].map(path => basename(path))
const dependencies = new Map(entries.map(name => [
  name, new Set(Array.from(assets.get(name).matchAll(/(?:@import|\bfrom)\s+['"]\.\/([^'"]+)['"]/g), m => m[1])),
]))

export function inspectSources(files, active) {
  const findings = []
  const budget = colorBudget()
  const byURL = new Map(files.map(file => [file.url, file]))
  const missing = [], drift = new Set()
  let partial = false
  for (const [entry, imports] of dependencies) {
    const css = entry.endsWith('.css')
    const root = files.find(file => active.has(file.url) && file.source === assets.get(entry) && file.type === (css ? 'stylesheet' : 'script'))
    if (!root) {
      missing.push(css ? 'css' : 'js')
      if (files.some(file => imports.has(names.get(file.source)))) partial = true
      continue
    }
    for (const name of imports) {
      const url = new URL(name, root.url).href
      if (byURL.get(url)?.source !== assets.get(name)) drift.add(url)
    }
  }
  for (const { url, type, source } of files) {
    const path = new URL(url).pathname
    const vendor = /\/manaburn\/(?:src\/)?(.+)$/.exec(path)?.[1]
    if (assets.has(vendor) && assets.get(vendor) !== source) drift.add(url)
    if (names.has(source)) continue
    const ext = { document: '.html', stylesheet: '.css', script: '.js' }[type]
    for (const issue of check(path + ext, source, budget)) {
      findings.push({ ...issue, file: path, phase: 'static' })
    }
  }
  for (const url of drift) findings.push({ rule: 'foundation/vendor-drift', message: `Missing or modified ${url}. Refresh the complete Manaburn package.` })
  if (missing.length) findings.push({
    rule: partial ? 'foundation/partial-import' : 'foundation/missing-import',
    message: 'Missing Manaburn ' + missing.join(' + ') + '. Load @misty-step/manaburn/all.css and @misty-step/manaburn.',
  })
  return findings
}

export const viewports = [{ width: 1440, height: 900 }, { width: 390, height: 844 }]
async function runPage(browser, target, viewport, colorScheme, screenshots) {
  const key = viewport.width + 'x' + viewport.height + '-' + colorScheme
  const page = await browser.newPage({ viewport, colorScheme, hasTouch: viewport.width === 390, isMobile: viewport.width === 390, serviceWorkers: 'block' })
  const findings = [], sources = []
  const fail = (rule, message) => findings.push({ rule, message })
  try {
    if (target.route) await page.route('**/*', target.route)
    page.on('pageerror', e => fail('runtime/page-error', e.message))
    page.on('console', msg => { if (msg.type() === 'error') fail('runtime/console-error', msg.text()) })
    page.on('requestfailed', req => fail('runtime/request-failed', req.url()))
    page.on('response', response => {
      if (response.status() >= 400) fail('runtime/http-error', response.status() + ' ' + response.url())
      const type = response.request().resourceType()
      if (['document', 'stylesheet', 'script'].includes(type) && response.ok() && response.frame() === page.mainFrame()) {
        sources.push(response.text().then(source => ({ url: response.url(), type, source }))
          .catch(e => fail('runtime/source-error', e.message)))
      }
    })
    // A preload is a network response too. Count executed JS, not downloads.
    await page.coverage.startJSCoverage()
    await page.goto(target.url, { timeout: 20000 })
    await page.evaluate(async () => {
      await document.fonts.ready
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    })
    findings.push(...await page.evaluate(auditExpression()))
    if (screenshots) await page.screenshot({ path: join(screenshots, key + '.png') })
    const files = (await Promise.all(sources)).filter(Boolean)
    const active = new Set(await page.evaluate(() => {
      const style = getComputedStyle(document.body)
      const tokens = ['--mb-page-fold', '--mb-body-leading', '--mb-display-tracking']
      if (!tokens.every(token => style.getPropertyValue(token).trim())) return []
      const sheets = new Set()
      function visit(sheet) {
        if (!sheet || sheet.disabled || sheets.has(sheet.href) || !matchMedia(sheet.media.mediaText).matches) return
        if (sheet.href) sheets.add(sheet.href)
        // Follow same-origin @imports as well as direct links.
        try {
          for (const rule of sheet.cssRules) if (rule instanceof CSSImportRule) visit(rule.styleSheet)
        } catch { /* Cross-origin rules are opaque. */ }
      }
      for (const sheet of document.styleSheets) visit(sheet)
      return [...sheets]
    }))
    for (const script of await page.coverage.stopJSCoverage()) {
      if (script.functions.some(fn => fn.ranges[0].count > 0)) active.add(script.url)
    }
    findings.push(...inspectSources(files, active))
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
