#!/usr/bin/env node
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { realpath, stat, mkdir, lstat } from 'node:fs/promises'
import { basename, dirname, extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { check } from '../src/lint.mjs'
import { auditExpression } from '../src/lint-ui.mjs'
import { scan } from '../src/lint-scan.mjs'
import { designHome, readDesign, registerAttribute } from '../src/lint-design.mjs'
import { KIT_MODULES, appOf, canonicalName, driftMessage, isCanonical, missingSheets, vendoredName } from '../src/lint-kit.mjs'

const src = fileURLToPath(new URL('../src/', import.meta.url))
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

// Read what arrived by its bytes, so a renamed or fingerprinted file still counts
// and a file that only borrows a Manaburn name doesn't.
const extensions = { document: ['.html', /\.html?$/i], stylesheet: ['.css', /\.css$/i], script: ['.js', /\.[cm]?[jt]sx?$/i] }

/**
 * Hold everything a page loaded to the whole kit.
 *  files     { url, asked, type, source }[], `asked` being each URL on the way there
 *  executed  URLs of scripts that ran; a preload is only a download
 *  sheets    URLs of stylesheets in force, imports included
 *  inline    text of every <style> in force
 *  applied   whether Manaburn's tokens reach the body
 *  mounted   whether a bundle ran mountKit()
 *  design    the app's design/ kit, when it has one: its tokens may carry raw colors
 */
export function inspectKit({ files, executed, sheets, inline, applied, mounted, design }) {
  const findings = [], budget = { used: 0, design }, drift = new Set()
  const fail = (rule, message) => findings.push({ rule, message })
  for (const { url, type, source } of files) {
    const path = new URL(url).pathname, [extension, pattern] = extensions[type]
    if (canonicalName(source) && !vendoredName(path)) continue
    for (const issue of check(pattern.test(path) ? path : path + extension, source, { budget })) {
      if (issue.rule === 'foundation/vendored-drift') drift.add(url)
      findings.push({ ...issue, phase: 'static' })
    }
  }
  const at = new Map(files.flatMap(file => file.asked.map(url => [url, file])))
  const loaded = new Map() // package module → where it ran
  for (const url of executed) {
    const file = at.get(url), name = file && canonicalName(file.source)
    if (name?.endsWith('.mjs')) loaded.set(name, file.url)
  }
  // A genuine entry can't vouch for an edited module beside it.
  const entry = loaded.get('kit.mjs')
  if (entry) for (const name of KIT_MODULES) {
    const url = new URL(name, entry).href, file = at.get(url)
    if (drift.has(url) || file && isCanonical(name, file.source)) continue
    fail('foundation/vendored-drift', file ? url + ': ' + driftMessage(name) : url + ' never arrived. Vendor src/ whole.')
  }
  const css = [...sheets].map(url => at.get(url)?.source ?? '').concat(inline).join('\n')
  const styled = applied && ['--mb-page-fold', '--mb-body-leading', '--mb-display-tracking'].every(token => css.includes(token))
  const missing = [!styled && 'css', !loaded.size && !mounted && 'js'].filter(Boolean)
  if (missing.length) fail('foundation/missing-import', 'Missing Manaburn ' + missing.join(' + ') + ' in loaded resources. Link kit.css and run mountKit() from the package root')
  const absent = design ? [...design.names].filter(name => !css.includes(name)) : []
  if (absent.length) fail('design/not-loaded', `${absent.slice(0, 3).join(', ')}${absent.length > 3 ? ` and ${absent.length - 3} more` : ''} never reached this page. Load design/tokens.css after kit.css.`)
  // All of Manaburn or none of it, however the stylesheets were renamed, merged or minified.
  const parts = styled ? missingSheets(css) : []
  if (parts.length) fail('foundation/partial-kit', 'Loaded without all of ' + parts.join(', ') + '. Link kit.css and keep it whole')
  if (loaded.size && !entry) fail('foundation/partial-kit', 'Loaded ' + [...loaded.keys()].join(', ') + ' without kit.mjs. Import every name from the kit')
  return findings
}

// Runs in the page. A disabled sheet, or one for another medium, styles nothing.
function inForce() {
  const sheets = new Set(), inline = []
  function visit(sheet) {
    if (!sheet || sheet.disabled || sheets.has(sheet.href) || !matchMedia(sheet.media.mediaText).matches) return
    if (sheet.href) sheets.add(sheet.href.replace(/#.*/, ''))
    else if (sheet.ownerNode) inline.push(sheet.ownerNode.textContent)
    // Another origin keeps its rules to itself.
    try { for (const rule of sheet.cssRules) if (rule instanceof CSSImportRule) visit(rule.styleSheet) } catch {}
  }
  for (const sheet of document.styleSheets) visit(sheet)
  const style = getComputedStyle(document.body)
  const { theme, palette, sound } = document[Symbol.for('manaburn.kit')] ?? {}
  return {
    sheets: [...sheets], inline,
    applied: ['--mb-page-fold', '--mb-body-leading', '--mb-display-tracking'].every(token => style.getPropertyValue(token).trim()),
    mounted: ['light', 'dark'].includes(theme?.resolved) && typeof palette?.set === 'function' && typeof sound?.play === 'function',
  }
}

// Runs in the page. Script can build what no source file shows, so look at what it made.
function outsideKit({ controls, wrappers, attributes }) {
  const findings = [], some = names => names.map(name => '.' + CSS.escape(name)).join(',')
  for (const el of document.querySelectorAll('button,input:not([type=hidden]),select,textarea,[contenteditable],' + ['button', 'switch', 'checkbox', 'radio', 'slider', 'textbox', 'combobox', 'spinbutton', 'searchbox'].map(role => `[role=${role}]`).join(','))) {
    if (el.matches(some(controls)) || el.parentElement?.closest(some(wrappers)) || !el.checkVisibility()) continue
    findings.push({ rule: 'design/raw-control', selector: el.id ? '#' + el.id : el.localName, message: `<${el.localName}> "${(el.textContent.trim() || el.getAttribute('aria-label') || '').slice(0, 32)}" has no class from Manaburn or design/.` })
  }
  const root = document.documentElement
  for (const [name, value] of attributes) if (root.getAttribute(name) !== value) {
    findings.push({ rule: 'design/register-mismatch', selector: 'html', message: `design.json asks for ${name}="${value}". Put it on <html>.` })
  }
  return findings
}

/** Every URL a response answered for, redirects included. */
function asked(response) {
  const urls = [response.url()]
  for (let request = response.request(); (request = request.redirectedFrom());) urls.push(request.url())
  return urls
}

export const viewports = [{ width: 1440, height: 900 }, { width: 390, height: 844 }]
async function runPage(browser, target, viewport, colorScheme, { screenshots, fullPage, design }) {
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
      if (!Object.hasOwn(extensions, type) || !response.ok()) return
      sources.push(response.text().then(source => ({ url: response.url(), asked: asked(response), type, source }))
        .catch(e => fail('runtime/source-error', e.message)))
    })
    await page.coverage.startJSCoverage()
    await page.goto(target.url, { timeout: 20000 })
    await page.evaluate(async () => {
      await document.fonts.ready
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    })
    findings.push(...await page.evaluate(auditExpression()))
    if (screenshots) await page.screenshot({ path: join(screenshots, key + '.png'), fullPage })
    const files = (await Promise.all(sources)).filter(Boolean)
    const executed = (await page.coverage.stopJSCoverage()).filter(script => script.functions.some(fn => fn.ranges[0].count)).map(script => script.url)
    findings.push(...inspectKit({ files, executed, ...await page.evaluate(inForce), design }))
    if (design) findings.push(...await page.evaluate(outsideKit, { controls: design.controls, wrappers: design.wrappers, attributes: registerAttribute(design.config) }))
  } catch (error) {
    fail('runtime/audit-error', error.message)
  } finally { await page.close() }
  return findings.map(item => ({ viewport: key, phase: 'live', ...item }))
}

/**
 * The app behind a target, and what its source says. `app` names the folder when
 * the target is a URL. A page on its own, with no package.json above it, is a
 * document rather than an app and needs no design/ kit.
 */
function inspectApp(target, app) {
  if (!app && /^https?:\/\//i.test(target)) return { findings: [] }
  const start = resolve(app ?? target), owner = appOf(start)
  if (owner.upstream) return { findings: [] }
  const home = designHome(start)
  if (home) return { design: readDesign(home), findings: scan(home) }
  if (!app && (owner.copy || !existsSync(join(owner.dir, 'package.json')))) return { findings: [] }
  return { findings: [{ where: owner.dir, rule: 'design/missing-kit', message: 'This app has no design/design.json. Run npx manaburn init, then move its look into design/.' }] }
}

/** `design` skips the source and holds the page to a kit already read, as the gallery does. */
export async function audit(target, { browser, screenshots, fullPage, app, design } = {}) {
  const entry = await openTarget(target)
  const source = design ? { design, findings: [] } : inspectApp(target, app)
  if (screenshots) await mkdir(screenshots, { recursive: true })
  const instance = browser ?? await chromium().launch()
  try {
    // Four separate pages with nothing shared but the browser, so run them together.
    const runs = viewports.flatMap(viewport => ['light', 'dark'].map(scheme => runPage(instance, entry, viewport, scheme, { screenshots, fullPage, design: source.design })))
    const findings = source.findings.map(item => ({ viewport: 'all', phase: 'source', ...item })).concat(...await Promise.all(runs))
    return { target, pass: !findings.length, checks: runs.length, findings }
  } finally { if (!browser) await instance.close() }
}

const USAGE = 'Usage: manaburn-audit <directory|file.html|URL> [--json] [--screenshots directory] [--app directory]'

export function parseArgs(argv) {
  const options = { screenshots: undefined }
  let target
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--json') continue
    const [, name, inline] = /^--(screenshots|app)(?:=(.*))?$/.exec(arg) ?? []
    if (name) {
      const value = inline ?? argv[++i]
      if (options[name] !== undefined || !value || inline === undefined && value.startsWith('-')) throw new Error(USAGE)
      options[name] = value
      continue
    }
    if (arg.startsWith('-')) throw new Error(`Unknown flag: ${arg}\n${USAGE}`)
    if (target !== undefined) throw new Error(USAGE)
    target = arg
  }
  if (!target) throw new Error(USAGE)
  return { target, ...options, json: true }
}

if (import.meta.main) {
  try {
    const { target, ...options } = parseArgs(process.argv.slice(2))
    const report = await audit(target, options)
    console.log(JSON.stringify(report, null, 2))
    if (!report.pass) process.exitCode = 1
  } catch (error) {
    console.error(error.message)
    process.exitCode = 2
  }
}
