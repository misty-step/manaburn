#!/usr/bin/env node
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { realpath, stat, mkdir, lstat } from 'node:fs/promises'
import { basename, dirname, extname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { check } from '../src/lint.mjs'
import { auditExpression } from '../src/lint-ui.mjs'
import { appRoot, auditDesign } from '../src/lint-design.mjs'
import { inspectSlop } from '../src/lint-slop.mjs'
import { KIT_MODULES, canonicalName, driftMessage, isCanonical, missingSheets, vendoredName, walkApp } from '../src/lint-kit.mjs'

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

// Read what arrived by its bytes, so a renamed or fingerprinted file still counts
// and a file that only borrows a Manaburn name doesn't.
const extensions = { document: ['.html', /\.html?$/i], stylesheet: ['.css', /\.css$/i], script: ['.js', /\.[cm]?[jt]sx?$/i] }

// Strip comments so marker comments alone never pass as real CSS/JS imports.
const stripCssComments = css => css.replace(/\/\*[\s\S]*?\*\//g, '')
const REQUIRED_TOKENS = ['--mb-page-fold', '--mb-body-leading', '--mb-display-tracking']
const PRIMITIVE_USAGE_RE = /var\(\s*--mb-[\w-]+|\.(?:mb-card|mb-pill|mb-plane|mb-hairline-grid|mb-rule-list|mb-keyline-row|mb-stack|mb-cluster|mb-page|mb-tray)\b/
const HEX_COLOR_RE = /(?<!\\)#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{3,4})(?![\w-])/i

/**
 * Inspect non-canonical CSS and inline styles under --strict for raw hex shadows
 * and unapproved border-left/border-inline-start accent stripes (3px/4px etc.).
 */
export function inspectStrictCSS(sources = []) {
  const findings = []
  for (const { label = 'inline-style', source = '' } of sources) {
    if (!source || canonicalName(source)) continue
    const clean = stripCssComments(source)
    for (const m of clean.matchAll(/(?:^|[;{\s])(box-shadow|text-shadow|filter)\s*:\s*([^;{}]+)/gi)) {
      const prop = m[1].toLowerCase(), val = m[2].trim()
      if (prop === 'filter' && !/drop-shadow\s*\(/i.test(val)) continue
      const hit = HEX_COLOR_RE.exec(val)
      if (hit) {
        findings.push({
          rule: 'slop/raw-hex-shadow',
          phase: 'static',
          message: `${label}: raw hex shadow color (${hit[0]}) in ${prop}. Use var(--mb-shadow-float) for floating layers and keep cards flat (var(--mb-shadow): none).`,
        })
      }
    }
    for (const m of clean.matchAll(/(?:^|[;{\s])(border-(?:left|inline-start)(?:-width)?)\s*:\s*([^;{}]+)/gi)) {
      const prop = m[1].toLowerCase(), val = m[2].trim()
      const px = /(?:^|\s)(\d+(?:\.\d+)?)px\b/i.exec(val)?.[1]
      if (px && parseFloat(px) >= 2.5 && !/\b(?:none|transparent)\b/i.test(val)) {
        findings.push({
          rule: 'slop/colored-left-border',
          phase: 'static',
          message: `${label}: unapproved ${px}px ${prop} accent stripe. Use a uniform 1px var(--mb-hairline) or .mb-plane / .mb-hairline-grid instead.`,
        })
      }
    }
  }
  return findings
}

/**
 * Inspect static HTML/JSX markup under --strict for nested .mb-card inside .mb-card.
 */
function inspectStrictMarkup(file, source) {
  const findings = []
  const cleaned = source
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|pre|code)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
  const stack = []
  const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr'])
  for (const m of cleaned.matchAll(/<(\/?)([a-z][\w-]*)((?:[^<>"']|"[^"]*"|'[^']*')*)(\/?)>/gi)) {
    const [, closing, rawTag, attrs, selfClose] = m
    const tag = rawTag.toLowerCase()
    if (closing) {
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].tag === tag) { stack.length = i; break }
      }
      continue
    }
    const cls = /\sclass(?:Name)?\s*=\s*(?:"([^"]*)"|'([^']*)'|\{\s*["'`]([^"'`]*)["'`]\s*\})/i.exec(attrs)?.slice(1).find(Boolean) ?? ''
    const isCard = /\bmb-card\b/.test(cls) || /\bdata-card\b/i.test(attrs)
    if (isCard && stack.some(node => node.isCard)) {
      findings.push({
        phase: 'design',
        file,
        rule: 'slop/nested-cards',
        message: 'Nested .mb-card inside .mb-card (cards-within-cards). Group with .mb-plane, .mb-hairline-grid, or .mb-rule-list + .mb-keyline-row instead.',
      })
    }
    if (!selfClose && !VOID.has(tag)) stack.push({ tag, isCard })
  }
  return findings
}

/**
 * Runs in the browser under --strict: catches nested .mb-card .mb-card
 * (cards-within-cards) and unapproved >= 2.5px colored border-left/border-top stripes.
 */
function inspectStrictArchitecture() {
  const findings = []
  const selector = el => el.id ? '#' + CSS.escape(el.id) : !el.parentElement ? el.localName
    : selector(el.parentElement) + ' > ' + el.localName + ':nth-child(' + (Array.prototype.indexOf.call(el.parentElement.children, el) + 1) + ')'
  const shown = el => el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
  for (const el of document.querySelectorAll('.mb-card .mb-card, [data-card] [data-card], .mb-card [data-card], [data-card] .mb-card')) {
    if (!shown(el)) continue
    findings.push({
      rule: 'slop/nested-cards',
      selector: selector(el),
      message: 'Nested .mb-card inside .mb-card (cards-within-cards). Use .mb-plane, .mb-hairline-grid, or .mb-rule-list + .mb-keyline-row instead.',
    })
  }
  for (const el of document.body.querySelectorAll('*')) {
    if (!shown(el) || el.matches('blockquote,table,thead,tbody,tr,td,th,hr,svg,svg *')) continue
    const rect = el.getBoundingClientRect()
    if (!rect.width || !rect.height) continue
    const css = getComputedStyle(el)
    for (const edge of ['Left', 'Top']) {
      if (edge === 'Top' && !el.matches('article,section,aside,div,li,.mb-plane,.mb-card,[class*="card" i],[class*="panel" i]')) continue
      const width = parseFloat(css['border' + edge + 'Width'])
      const style = css['border' + edge + 'Style']
      const color = css['border' + edge + 'Color']
      if (width >= 2.5 && /^(?:solid|dashed|dotted|double)$/.test(style) && color !== 'rgba(0, 0, 0, 0)' &&
          ['Left', 'Right', 'Top', 'Bottom'].filter(side => side !== edge).every(side =>
            parseFloat(css['border' + side + 'Width']) < 2 || css['border' + side + 'Color'] !== color)) {
        findings.push({
          rule: 'slop/colored-' + edge.toLowerCase() + '-border',
          selector: selector(el),
          message: width + 'px ' + color + ' accent stripe. Use a 1px var(--mb-hairline) or .mb-plane instead.',
        })
      }
    }
  }
  return findings
}

/**
 * Hold everything a page loaded to the whole kit.
 *  files     { url, asked, type, source }[], `asked` being each URL on the way there
 *  executed  URLs of scripts that ran; a preload is only a download
 *  sheets    URLs of stylesheets in force, imports included
 *  inline    text of every <style> in force
 *  applied   whether Manaburn's tokens reach the body
 *  mounted   whether a bundle ran mountKit()
 *  strict    whether to also enforce strict anti-slop CSS checks
 */
export function inspectKit({ files, executed, sheets, inline, applied, mounted, strict = false }) {
  const findings = [], budget = { used: 0 }, drift = new Set()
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
  const activeCss = stripCssComments(css)
  const hasRealDecls = REQUIRED_TOKENS.every(token => new RegExp(`${token}\\s*:`).test(activeCss))
  const hasRealUsage = PRIMITIVE_USAGE_RE.test(activeCss)
  const styled = Boolean(applied && hasRealDecls && hasRealUsage)
  const missing = [!styled && 'css', !loaded.size && !mounted && 'js'].filter(Boolean)
  if (missing.length) fail('foundation/missing-import', 'Missing Manaburn ' + missing.join(' + ') + ' in loaded resources. Link kit.css and run mountKit() from the package root')
  // All of Manaburn or none of it, however the stylesheets were renamed, merged or minified.
  const parts = styled ? missingSheets(css) : []
  if (parts.length) fail('foundation/partial-kit', 'Loaded without all of ' + parts.join(', ') + '. Link kit.css and keep it whole')
  if (loaded.size && !entry) fail('foundation/partial-kit', 'Loaded ' + [...loaded.keys()].join(', ') + ' without kit.mjs. Import every name from the kit')
  if (strict) {
    const strictSources = [
      ...[...sheets].map(url => ({ label: url, source: at.get(url)?.source ?? '' })),
      ...inline.map((source, i) => ({ label: `inline <style> #${i + 1}`, source })),
    ]
    for (const issue of inspectStrictCSS(strictSources)) {
      if (!findings.some(f => f.rule === issue.rule && f.message === issue.message)) findings.push(issue)
    }
  }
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
      for (const issue of await page.evaluate(inspectStrictArchitecture)) {
        if (!findings.some(f => f.rule === issue.rule && f.selector === issue.selector)) findings.push(issue)
      }
    }
    if (screenshots) await page.screenshot({ path: join(screenshots, key + '.png') })
    const files = (await Promise.all(sources)).filter(Boolean)
    const executed = (await page.coverage.stopJSCoverage()).filter(script => script.functions.some(fn => fn.ranges[0].count)).map(script => script.url)
    findings.push(...inspectKit({ files, executed, ...await page.evaluate(inForce), strict }))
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
  const strictStatic = []
  walkApp(root, {
    visit(file, { vendored }) {
      if (vendored) return
      const rel = relative(root, file).replaceAll('\\', '/')
      if (/\.(?:css|scss|sass|less|pcss)$/i.test(rel)) {
        const source = readFileSync(file, 'utf8')
        for (const issue of inspectStrictCSS([{ label: rel, source }])) {
          if (!findings.some(f => f.file === rel && f.rule === issue.rule)) strictStatic.push({ ...issue, phase: 'design', file: rel })
        }
      } else if (/\.(?:html?|jsx|tsx|vue|svelte|astro)$/i.test(rel)) {
        const source = readFileSync(file, 'utf8')
        strictStatic.push(...inspectStrictMarkup(rel, source))
      }
    },
    report() {},
  })
  const page = target !== undefined && (url || info.isFile() || await stat(join(path, 'index.html')).then(() => true, () => false))
  const live = page ? await audit(target, { ...options, strict: true }) : { checks: 0, findings: [] }
  const allFindings = [...findings, ...strictStatic, ...live.findings]
  return { target: target ?? '.', app: root, pass: !allFindings.length, files: files.length, checks: live.checks, findings: allFindings }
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
