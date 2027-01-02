#!/usr/bin/env node
import { createRequire } from 'node:module'
import { realpath, stat, mkdir, lstat, readFile } from 'node:fs/promises'
import { basename, dirname, extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { blank, check, cssLiteral, testFile } from '../src/lint.mjs'
import { auditExpression } from '../src/lint-ui.mjs'
import { appRoot, auditDesign } from '../src/lint-design.mjs'
import { inspectSlop } from '../src/lint-slop.mjs'
import { KIT_MODULES, canonicalName, driftMessage, isCanonical, missingSheets, vendoredName } from '../src/lint-kit.mjs'

const src = fileURLToPath(new URL('../src/', import.meta.url))
const origin = 'http://manaburn.test'
const types = { '.html': 'text/html', '.htm': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json', '.webm': 'video/webm', '.mp4': 'video/mp4' }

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

// Source-only audits cannot use coverage. Read actual module specifiers, not
// package names in comments, example strings, test fixtures or a manifest.
const jsPiece = /\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\[\s\S]|[^`\\])*`/g
const kitPath = /(?:^|\/)manaburn\/(?:src\/)?kit\.(css|mjs)(?:[?#].*)?$/
function recordImport(specifier, found, expected) {
  const match = kitPath.exec(specifier)
  const kind = specifier === '@misty-step/manaburn' ? 'js' : match && (match[1] === 'css' ? 'css' : 'js')
  if (kind && (!expected || expected === kind)) found.add(kind)
}
function scriptImports(source, found) {
  const code = source.replace(jsPiece, blank)
  for (const { 0: part, index } of source.matchAll(jsPiece)) {
    if (part.startsWith('/') || !part.includes('manaburn')) continue
    const before = code.slice(0, index).trimEnd()
    if (/(?:\bimport\s*(?!\s*type\b)(?:[\w$]+\s*,?\s*)?(?:\{[^{}]*\}|\*\s+as\s+[\w$]+)?\s*\bfrom|\bimport|\b(?:import|require)\s*\()$/.test(before)) {
      recordImport(part.slice(1, -1), found)
    }
  }
}
function styleImports(source, found) {
  for (const [, url] of source.matchAll(/(?:^|[;}])\s*@import\s*(?:url\(\s*)?['"]?([^'"\s;)]+)/gi)) recordImport(url, found, 'css')
}

const cardMessage = 'A .mb-card inside another .mb-card. Use .mb-plane, .mb-hairline-grid or .mb-rule-list instead.'
// Check authored declarations before the CSSOM converts hex to rgb(). This
// also covers dormant states, inline styles and JS style objects.
function strictSource(file, source, found) {
  if (testFile.test(file) || canonicalName(source) || /\.(?:json|svg)$/i.test(file)) return []
  const findings = []
  function report(index, rule, message) {
    const before = source.slice(0, index)
    findings.push({ file, rule, message, line: before.split('\n').length, column: index - before.lastIndexOf('\n') })
  }
  const css = /\.(?:css|scss|less|pcss)$/i.test(file)
  const script = /\.[cm]?[jt]sx?$/i.test(file)
  const uncomment = text => text.replace(jsPiece, part => part.startsWith('/') ? blank(part) : part)
  let text = source.replace(/<!--[\s\S]*?-->/g, blank)
  if (script) {
    if (found) scriptImports(text, found)
    text = uncomment(text)
  } else {
    text = text.replace(/\/\*[\s\S]*?\*\//g, blank)
    if (css) {
      if (found) styleImports(text, found)
      text = text.replace(cssLiteral, blank)
    } else {
      text = text.replace(/<(pre|code|textarea)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, blank)
        .replace(/(<script\b[^>]*>)([\s\S]*?)(<\/script\s*>)/gi, (_, open, body, close) => {
          if (found) scriptImports(body, found)
          return open + uncomment(body) + close
        })
      if (found) {
        const html = text.replace(/(<script\b[^>]*>)[\s\S]*?<\/script\s*>/gi, '$1')
        for (const [, body] of html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi)) styleImports(body, found)
        for (const [tag] of html.matchAll(/<(?:link|script)\b[^>]*>/gi)) {
          const link = /^<link/i.test(tag)
          if (link && !/\srel\s*=\s*['"]?stylesheet\b/i.test(tag)) continue
          recordImport(/\s(?:href|src)\s*=\s*['"]?([^'"\s>]+)/i.exec(tag)?.[1], found, link ? 'css' : 'js')
        }
      }
    }
  }
  for (const m of text.matchAll(/\b(?:(?:box|text)-?shadow\s*[:=]|drop-shadow\()[^;{}]*?#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})\b/gi)) {
    report(m.index, 'slop/raw-hex-shadow', 'Use var(--mb-shadow-float) for floating layers, not a raw hex shadow.')
  }
  for (const m of text.matchAll(/\bborder-?(left|top|inline-start|block-start)\s*[:=]\s*['"]?([^;{}"'\n]+)/gi)) {
    if (!/\b[34](?:\.0+)?px\b/i.test(m[2]) || /\b(?:none|transparent|hidden)\b/i.test(m[2])) continue
    const side = /left|inline/i.test(m[1]) ? 'left' : 'top'
    report(m.index, 'slop/colored-' + side + '-border', 'Replace the accent stripe with a 1px keyline.')
  }
  // JSX and templates need a stack: two siblings are not nested.
  if (!css && text.includes('mb-card')) {
    const stack = []
    for (const m of text.matchAll(/<(\/?)([a-z][\w.-]*)\b((?:[^<>"']|"[^"]*"|'[^']*')*)>/gi)) {
      const [, closing, tag, attrs] = m
      if (closing) {
        const at = stack.findLastIndex(node => node.tag === tag)
        if (at >= 0) stack.length = at
        continue
      }
      const classes = /\sclass(?:Name)?\s*=\s*\{?\s*["'`]([^"'`]*)/.exec(attrs)?.[1]
      const card = classes?.split(/\s+/).includes('mb-card')
      if (card && stack.some(node => node.card)) report(m.index, 'surface/nested-card-soup', cardMessage)
      if (!attrs.endsWith('/') && !/^(?:img|br|input|hr|link|meta|source|wbr|area|base|embed|col|track)$/i.test(tag)) stack.push({ tag, card })
    }
  }
  return findings
}

// Include structures created after load. The kit flattens nested cards as a
// fallback, so a visual count of borders alone would miss the second card.
function inspectStructure(cardMessage) {
  const findings = []
  for (const el of document.querySelectorAll('.mb-card .mb-card')) {
    const selector = el.id ? '#' + CSS.escape(el.id) : '.mb-card .mb-card'
    findings.push({ rule: 'surface/nested-card-soup', selector, message: cardMessage })
  }
  // The regular audit checks cards and panels. Also catch isolated stripes
  // on plain rows, including widths assembled from variables or longhands.
  const sides = ['Left', 'Top', 'Right', 'Bottom']
  for (const el of document.querySelectorAll('main,section,div,li,aside,tr,blockquote,a')) {
    if (!el.checkVisibility()) continue
    const style = getComputedStyle(el)
    for (const edge of ['Left', 'Top']) {
      const width = parseFloat(style['border' + edge + 'Width'])
      if (width !== 3 && width !== 4) continue
      const color = style['border' + edge + 'Color']
      if (color === 'rgba(0, 0, 0, 0)' || sides.some(side => side !== edge && parseFloat(style['border' + side + 'Width']) > 1)) continue
      findings.push({ rule: 'slop/colored-' + edge.toLowerCase() + '-border',
        selector: el.id ? '#' + CSS.escape(el.id) : el.localName, message: width + 'px ' + color + ' accent stripe' })
    }
  }
  return findings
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
 */
export function inspectKit({ files, executed, sheets, inline, applied, mounted, strict = false }) {
  const findings = [], budget = { used: 0 }, drift = new Set()
  const fail = (rule, message) => findings.push({ rule, message })
  for (const { url, type, source } of files) {
    const path = new URL(url).pathname, [extension, pattern] = extensions[type]
    if (canonicalName(source) && !vendoredName(path)) continue
    const file = pattern.test(path) ? path : path + extension
    const issues = check(file, source, { budget })
    if (strict) for (const issue of strictSource(file, source)) {
      if (!issues.some(other => other.rule === issue.rule && other.line === issue.line)) issues.push(issue)
    }
    for (const issue of issues) {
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
  const declarations = new Set(css.replace(cssLiteral, blank).match(/--mb-[\w-]+(?=\s*:)/g))
  const styled = applied && ['--mb-page-fold', '--mb-body-leading', '--mb-display-tracking', '--mb-ink', '--mb-canvas'].every(token => declarations.has(token))
  const missing = [!styled && 'css', !loaded.size && !mounted && 'js'].filter(Boolean)
  if (missing.length) fail('foundation/missing-import', 'Missing Manaburn ' + missing.join(' + ') + ' in loaded resources. Link kit.css and run mountKit() from the package root')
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
  const { theme, palette, sound, destroy } = document[Symbol.for('manaburn.kit')] ?? {}
  return {
    sheets: [...sheets], inline,
    applied: ['--mb-page-fold', '--mb-body-leading', '--mb-display-tracking'].every(token => style.getPropertyValue(token).trim())
      && ['ink', 'canvas', 'surface', 'float', 'line'].every(role => CSS.supports('color', style.getPropertyValue('--mb-' + role))),
    mounted: document.documentElement.matches('.mb.mb-feedback') && ['light', 'dark'].includes(theme?.resolved)
      && [theme?.subscribe, palette?.set, sound?.play, destroy].every(method => typeof method === 'function'),
  }
}

/** Every URL a response answered for, redirects included. */
function asked(response) {
  const urls = [response.url()]
  for (let request = response.request(); (request = request.redirectedFrom());) urls.push(request.url())
  return urls
}

export const viewports = [{ width: 1440, height: 900 }, { width: 390, height: 844 }]
async function runPage(browser, target, viewport, colorScheme, { screenshots, ready, strict }) {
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
    if (ready) await page.waitForSelector(ready, { state: 'attached', timeout: 20000 })
    await page.evaluate(async () => {
      await document.fonts.ready
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    })
    findings.push(...await page.evaluate(auditExpression()))
    if (strict) {
      findings.push(...await page.evaluate(inspectSlop))
      findings.push(...await page.evaluate(inspectStructure, cardMessage))
    }
    if (screenshots) await page.screenshot({ path: join(screenshots, key + '.png') })
    const files = (await Promise.all(sources)).filter(Boolean)
    const executed = (await page.coverage.stopJSCoverage()).filter(script => script.functions.some(fn => fn.ranges[0].count)).map(script => script.url)
    findings.push(...inspectKit({ files, executed, strict, ...await page.evaluate(inForce) }))
  } catch (error) {
    fail('runtime/audit-error', error.message)
  } finally { await page.close() }
  return findings.map(item => ({ viewport: key, phase: 'live', ...item }))
}

/** `ready` is a selector the page adds once it has drawn itself. `strict` adds the slop checks. */
export async function audit(target, { browser, screenshots, ready, strict } = {}) {
  const entry = await openTarget(target)
  if (screenshots) await mkdir(screenshots, { recursive: true })
  const instance = browser ?? await chromium().launch()
  try {
    const findings = []
    for (const viewport of viewports) for (const scheme of ['light', 'dark']) {
      findings.push(...await runPage(instance, entry, viewport, scheme, { screenshots, ready, strict }))
    }
    return { target, pass: !findings.length, checks: viewports.length * 2, findings }
  } finally { if (!browser) await instance.close() }
}

/**
 * The rendered audit plus the design fence over the app's own sources. With no target,
 * or a folder that holds no page, only the sources are read and no browser starts.
 */
export async function auditStrict(target, options) {
  const url = /^https?:\/\//i.test(target ?? ''), path = url || target === undefined ? '.' : target
  const info = await stat(path), { root, files, findings } = auditDesign(appRoot(path))
  const page = target !== undefined && (url || info.isFile() || await stat(join(path, 'index.html')).then(() => true, () => false))
  const found = new Set()
  for (const file of files) {
    const source = await readFile(join(root, file), 'utf8')
    for (const issue of strictSource(file, source, page ? undefined : found)) {
      if (!findings.some(f => f.file === file && f.rule === issue.rule && f.line === issue.line)) findings.push({ phase: 'design', ...issue })
    }
  }
  // With a rendered target, execution and active stylesheets are stronger
  // evidence than import spelling (bundlers can erase every path).
  if (!page && (!found.has('css') || !found.has('js'))) findings.push({
    phase: 'design', rule: 'foundation/missing-import',
    message: 'Import kit.css and the Manaburn JS entry. Comments, package metadata and preloads are not imports.',
  })
  const live = page ? await audit(target, { ...options, strict: true }) : { checks: 0, findings: [] }
  return { target: target ?? '.', app: root, pass: !findings.length && !live.findings.length, files: files.length, checks: live.checks, findings: [...findings, ...live.findings] }
}

const USAGE = `Usage: manaburn-audit <directory|file.html|URL> [--json] [--screenshots directory]
       manaburn-audit --strict [directory|file.html|URL]   also hold the app's sources to its design/ kit`

export function parseArgs(argv) {
  let target, screenshots, strict = false
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--json') continue
    if (arg === '--strict') { strict = true; continue }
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
  if (!target && !strict) throw new Error(USAGE)
  return { target, screenshots, json: true, ...strict && { strict } }
}

if (import.meta.main) {
  try {
    const { target, screenshots, strict } = parseArgs(process.argv.slice(2))
    const report = await (strict ? auditStrict : audit)(target, { screenshots })
    console.log(JSON.stringify(report, null, 2))
    if (!report.pass) process.exitCode = 1
  } catch (error) {
    console.error(error.message)
    process.exitCode = 2
  }
}
