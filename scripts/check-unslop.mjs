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
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { startChrome, VIEWPORTS, waitFor } from './chrome-audit.mjs'
import { RULE_META, UNSLOP_THRESHOLDS, evaluateAuditGate } from './unslop-probe.mjs'

const args = process.argv.slice(2)
const jsonMode = args.includes('--json')
const shotsIdx = args.indexOf('--shots')
const shotsDir = shotsIdx >= 0 ? args[shotsIdx + 1] : null
if (shotsDir) mkdirSync(shotsDir, { recursive: true })
const routesArg = args.find((a) => a.startsWith('--routes='))?.slice('--routes='.length)
const onlySet = process.env.ONLY ? new Set(process.env.ONLY.split(',').map((s) => s.trim()).filter(Boolean)) : null
const want = (section) => !onlySet || onlySet.has(section)

const urlArg = args.find((a, i) => !a.startsWith('--') && (shotsIdx < 0 || i !== shotsIdx + 1))

const root = fileURLToPath(new URL('../', import.meta.url))
let server
const { openPage, auditUrl, cleanup } = await startChrome({ local: args.includes('--on-this-computer') })

// Launch local preview server if no external URL was supplied
let baseUrl = urlArg
if (!baseUrl) {
  const port = 4300 + Math.floor(Math.random() * 500)
  server = spawn(process.execPath, [join(root, 'scripts/serve.mjs'), '--lab'], {
    env: { ...process.env, PORT: String(port) },
    stdio: 'ignore',
  })
  process.on('exit', () => server.kill())
  baseUrl = `http://127.0.0.1:${port}/`
  await waitFor(() => fetch(baseUrl).then((r) => r.ok), 'the preview server')
}
baseUrl = baseUrl.replace(/#.*$/, '').replace(/\/$/, '')

const PUBLIC_ROUTES = [
  { route: '/', maxBroadsheetScore: 0 },
  { route: '/components/', maxBroadsheetScore: 0 },
  { route: '/motion/', maxBroadsheetScore: 0 },
  { route: '/surfaces/', maxBroadsheetScore: 0 },
  { route: '/docs/', maxBroadsheetScore: 0 },
  { route: '/privacy', maxBroadsheetScore: 0 },
  { route: '/terms', maxBroadsheetScore: 0 },
  { route: '/404.html', maxBroadsheetScore: 0 },
  { route: '/changelog/', maxBroadsheetScore: 0 },
]
const LAB_ROUTES = [
  { route: '/library/', maxBroadsheetScore: 0 },
  { route: '/craft/', maxBroadsheetScore: 0 },
  { route: '/particles/', maxBroadsheetScore: 0 },
  { route: '/canvas-viz/', maxBroadsheetScore: 0 },
  { route: '/laws/', maxBroadsheetScore: 0 },
  { route: '/table-behaviors/', maxBroadsheetScore: 0 },
  { route: '/palettes/', maxBroadsheetScore: 0 },
  { route: '/glyphs/', maxBroadsheetScore: 0 },
  { route: '/specimens/', maxBroadsheetScore: 0 },
  { route: '/tune/', maxBroadsheetScore: 0 },
  { route: '/atlas/', maxBroadsheetScore: 0 },
  { route: '/press/', maxBroadsheetScore: 0 },
  { route: '/atlas/guide.html', maxBroadsheetScore: 0 },
]

const neutralRoutes = routesArg
  ? routesArg.split(',').map((r) => r.trim()).filter(Boolean).map((route) => ({ route, maxBroadsheetScore: 0 }))
  : urlArg ? PUBLIC_ROUTES : [...PUBLIC_ROUTES, ...LAB_ROUTES]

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
        const shotPath = shotsDir
          ? join(shotsDir, `${slug}-${vp.key}.png`)
          : null
        const report = await auditUrl(`${baseUrl}${route}`, { ...vp, shotPath })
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
  if (want('editorial') && (!urlArg || onlySet?.has('editorial'))) {
    // 2a. /examples/folio.html (explicit editorial-ink opt-in)
    for (const vp of VIEWPORTS) {
      const shotPath = shotsDir ? join(shotsDir, `folio-${vp.key}.png`) : null
      const report = await auditUrl(`${baseUrl}/examples/folio.html`, { ...vp, shotPath })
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
      const report = await auditUrl(`${baseUrl}/examples/instrument.html`, vp)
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
      const page = await openPage({ width: 1440, height: 900, colorScheme })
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
  server?.kill()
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
