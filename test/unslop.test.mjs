import test from 'node:test'
import { createUiRules } from '../src/lint-ui.mjs'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  CLS_OBSERVER_BOOTSTRAP,
  RULE_META,
  UNSLOP_THRESHOLDS,
  blendOver,
  buildBrowserAuditExpression,
  contrastRatio,
  evaluateAuditGate,
  evaluateBaselineDrift,
  evaluateConcentricRadius,
  evaluateCubicOvershoot,
  evaluateRoundLinecapGap,
  isSerifFontFamily,
  isWarmCreamColor,
  measureClipOverhang,
  parseRgba,
  resolveGradientStop,
  scoreBroadsheet,
} from '../scripts/unslop-probe.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const checkScript = fileURLToPath(new URL('../scripts/check-unslop.mjs', import.meta.url))

test('calibrated catalog defines all 20 deterministic UI Unslop rules and valid browser expressions', () => {
  const ids = Object.keys(RULE_META)
  assert.equal(ids.length, 20)
  for (const [id, meta] of Object.entries(RULE_META)) {
    assert.ok(meta.family && meta.source, id)
    assert.ok(meta.severity === 'error' || meta.severity === 'warn', `${id} severity`)
    assert.ok(meta.tier === 'gate' || meta.tier === 'advisory', `${id} tier`)
  }
  const expr = buildBrowserAuditExpression()
  assert.match(expr, /^\(function runDomUnslopAudit\(/)
  // Syntax check without executing DOM calls
  assert.doesNotThrow(() => new Function(`return ${expr}`))
  assert.doesNotThrow(() => new Function(CLS_OBSERVER_BOOTSTRAP))
})

test('broadsheet scorer keeps neutral :root at 0/100, ignores sans-serif, and catches archival broadsheet mode-collapse', () => {
  // Neutral :root Light (#F5F5F5) & Dark (#101010) with IBM Plex Sans
  assert.equal(isWarmCreamColor({ r: 245, g: 245, b: 245 }), false)
  assert.equal(isWarmCreamColor({ r: 16, g: 16, b: 16 }), false)
  assert.equal(isSerifFontFamily('"IBM Plex Sans", sans-serif'), false)
  assert.equal(isSerifFontFamily('system-ui, -apple-system, sans-serif'), false)
  assert.deepEqual(scoreBroadsheet({ isWarmCream: false, isSerifH1: false }), { score: 0, triggered: false })

  // Cover wordmark: serif display on neutral paper stays below 40 trigger
  assert.equal(isSerifFontFamily('"Instrument Serif", serif'), true)
  assert.deepEqual(scoreBroadsheet({ isWarmCream: false, isSerifH1: true }), { score: 35, triggered: false })

  // Editorial-ink Light (#ECE7DB warm cream + Instrument Serif) scores 65/100 and triggers >= 40
  assert.equal(isWarmCreamColor({ r: 236, g: 231, b: 219 }), true)
  assert.deepEqual(scoreBroadsheet({ isWarmCream: true, isSerifH1: true }), { score: 65, triggered: true })

  // Full newspaper broadsheet with heavy masthead rule + "Vol. 4" chrome hits 100/100
  assert.deepEqual(
    scoreBroadsheet({ isWarmCream: true, isSerifH1: true, hasHeavyMastheadRule: true, hasBroadsheetChrome: true }),
    { score: 100, triggered: true },
  )
})

test('color contrast solver and gradient scrim resolver match WCAG AA and skip thin underline gradients', () => {
  const neutralLightCanvas = parseRgba('rgb(245, 245, 245)')
  const neutralLightInk = parseRgba('rgb(23, 23, 23)')
  const neutralLightMuted = parseRgba('rgb(82, 82, 82)')
  assert.ok(contrastRatio(neutralLightInk, neutralLightCanvas) >= 15)
  assert.ok(contrastRatio(neutralLightMuted, neutralLightCanvas) >= UNSLOP_THRESHOLDS.contrastNormal)

  // Low contrast dark text on dark surface fails 4.5:1
  const lowFg = parseRgba('rgb(58, 63, 74)')
  const lowBg = parseRgba('rgb(24, 26, 31)')
  assert.ok(contrastRatio(lowFg, lowBg) < UNSLOP_THRESHOLDS.contrastNormal)

  // Dark gradient scrim resolves its strongest opaque/translucent stop
  const scrim = resolveGradientStop('linear-gradient(rgba(0, 0, 0, 0), rgba(8, 10, 13, 0.82) 62%)', 'auto')
  assert.deepEqual(scrim, { r: 8, g: 10, b: 13, a: 0.82 })
  const effectiveBg = blendOver(scrim, neutralLightCanvas)
  assert.ok(contrastRatio({ r: 255, g: 255, b: 255, a: 1 }, effectiveBg) >= 10)

  // Thin 1px/2px underline linear-gradient is ignored as a backdrop
  assert.equal(resolveGradientStop('linear-gradient(rgb(23, 23, 23), rgb(23, 23, 23))', '100% 1px'), null)
  assert.equal(resolveGradientStop('radial-gradient(circle, rgba(23, 23, 23, 0.1) 1px, transparent 1px)', '13px 13px'), null)
})

test('geometry, concentric radius, Bezier curve overshoot, and round-linecap gap thresholds stay calibrated', () => {
  // CTA baseline drift
  assert.deepEqual(evaluateBaselineDrift([420, 420, 422]), { spreadPx: 2, drifted: false })
  assert.deepEqual(evaluateBaselineDrift([420, 425]), { spreadPx: 5, drifted: false })
  assert.deepEqual(evaluateBaselineDrift([420, 454]), { spreadPx: 34, drifted: true })

  // Concentric radius math: outer 32px - 17px inset = 15px inner (passes), outer 14px / 17px inset / 15px inner (fails)
  assert.deepEqual(evaluateConcentricRadius({ rOuter: 32, inset: 17, rInner: 15 }), { expectedMax: 15, ok: true })
  assert.deepEqual(evaluateConcentricRadius({ rOuter: 14, inset: 17, rInner: 15 }), { expectedMax: 2, ok: false })

  // SVG chart curve overshoot (monotone vs false peak)
  const monotone = 'M 0 100 C 30 100, 70 40, 100 40 C 130 40, 170 60, 200 60'
  const overshoot = 'M 20 100 C 50 95, 70 40, 100 40 C 130 40, 150 12, 180 40 C 210 68, 250 85, 300 75'
  assert.equal(evaluateCubicOvershoot(monotone).overshoots, false)
  const badCurve = evaluateCubicOvershoot(overshoot)
  assert.equal(badCurve.overshoots, true)
  assert.ok(badCurve.overshootPx > UNSLOP_THRESHOLDS.bezierOvershootPx)

  // Round-linecap segmented arc gap compensation
  assert.equal(evaluateRoundLinecapGap('24 6', 12).collapsed, true)
  assert.equal(evaluateRoundLinecapGap('24 18', 12).collapsed, false)

  // Ancestor-clipped horizontal overhang detection (catches overflow-x: clip/hidden panels)
  assert.deepEqual(
    measureClipOverhang({ left: 454, right: 496 }, { left: 0, right: 390 }),
    { clipped: true, overhangPx: 106, side: 'right' },
  )
  assert.deepEqual(
    measureClipOverhang({ left: -24, right: 120 }, { left: 0, right: 390 }),
    { clipped: true, overhangPx: 24, side: 'left' },
  )
  assert.deepEqual(
    measureClipOverhang({ left: 16, right: 392 }, { left: 0, right: 390 }),
    { clipped: false, overhangPx: 2, side: 'right' },
  )
})

test('evaluateAuditGate enforces neutral :root zero-regression and explicit editorial-ink opt-in policies', () => {
  const cleanNeutral = {
    metrics: { overflowPx: 0, cls: 0.002, broadsheetScore: 0 },
    findings: [],
    runtime: { consoleErrors: [], pageErrors: [], failedRequests: [] },
  }
  assert.equal(evaluateAuditGate(cleanNeutral, { mode: 'neutral', maxBroadsheetScore: 0 }).pass, true)

  // Regression into broadsheet, CTA drift, overflow, or contrast must fail neutral gate
  for (const [label, mutated] of [
    ['broadsheet', { ...cleanNeutral, metrics: { ...cleanNeutral.metrics, broadsheetScore: 65 } }],
    ['overflow', { ...cleanNeutral, metrics: { ...cleanNeutral.metrics, overflowPx: 12 } }],
    ['cls', { ...cleanNeutral, metrics: { ...cleanNeutral.metrics, cls: 0.12 } }],
    ['cta drift', { ...cleanNeutral, findings: [{ rule: 'layout/card-row-baseline-drift', severity: 'warn', message: '34px drift' }] }],
    ['clipped text', { ...cleanNeutral, metrics: { ...cleanNeutral.metrics, overflowPx: 0, clippedTextCount: 6 }, findings: [{ rule: 'layout/horizontal-overflow', severity: 'error', message: 'Clipped text "2 px" overflows clipping container main#content.page by 106px.' }] }],
    ['contrast', { ...cleanNeutral, findings: [{ rule: 'surface/contrast-and-edge-collapse', severity: 'error', message: '2.1:1' }] }],
  ]) {
    const res = evaluateAuditGate(mutated, { mode: 'neutral', maxBroadsheetScore: 0 })
    assert.equal(res.pass, false, `neutral gate must reject ${label}`)
  }

  // Explicit editorial-ink opt-in permits intentional broadsheet score >= 60 while still blocking contrast/overflow
  const cleanEditorial = {
    metrics: { overflowPx: 0, cls: 0.004, broadsheetScore: 65 },
    findings: [{ rule: 'slop/newspaper-broadsheet', severity: 'error', message: '65/100' }],
    runtime: { consoleErrors: [], pageErrors: [], failedRequests: [] },
  }
  assert.equal(evaluateAuditGate(cleanEditorial, { mode: 'editorial-ink', minBroadsheetScore: 60 }).pass, true)
  assert.equal(
    evaluateAuditGate({ ...cleanEditorial, metrics: { ...cleanEditorial.metrics, broadsheetScore: 0 } }, { mode: 'editorial-ink', minBroadsheetScore: 60 }).pass,
    false,
    'editorial-ink gate fails if explicit opt-in silently collapsed back to neutral',
  )
  assert.equal(
    evaluateAuditGate({ ...cleanEditorial, metrics: { ...cleanEditorial.metrics, overflowPx: 8 } }, { mode: 'editorial-ink', minBroadsheetScore: 60 }).pass,
    false,
    'editorial-ink gate still blocks horizontal overflow',
  )
})

test('package.json wires check:unslop and scripts/check-unslop.mjs enforces the Boat-box Chrome guard', async () => {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  assert.equal(pkg.scripts['check:unslop'], 'node scripts/check-unslop.mjs')
  const runnerSrc = readFileSync(checkScript, 'utf8')
  for (const route of ['/', '/library/', '/laws/', '/atlas/', '/press/', '/atlas/guide.html', '/changelog/']) {
    assert.ok(runnerSrc.includes(`route: '${route}'`), `check-unslop default routes must include ${route}`)
  }

  async function runGuard({ box, cli = false }) {
    const dir = mkdtempSync(join(tmpdir(), 'manaburn-unslop-guard-'))
    const opened = join(dir, 'opened')
    const chrome = join(dir, 'chrome')
    writeFileSync(chrome, `#!/bin/sh\ntouch '${opened}'\n`)
    chmodSync(chrome, 0o755)
    const hook = `import fs from 'node:fs'; import { syncBuiltinESMExports } from 'node:module'
      const real = fs.existsSync; fs.existsSync = (path) => path === '/etc/ascii/identity/vm' ? ${box} : real(path); syncBuiltinESMExports()`
    const child = spawn(
      process.execPath,
      ['--import', 'data:text/javascript,' + encodeURIComponent(hook), ...(cli ? [join(root, 'bin/manaburn-check'), '--url'] : [checkScript]), 'http://127.0.0.1:9/'],
      { env: { ...process.env, CHROME: chrome, TMPDIR: dir } },
    )
    let stderr = '', code
    child.stderr.on('data', (d) => { stderr += d })
    const closed = new Promise((r) => child.on('close', (c) => { code = c; r() }))
    try {
      for (const end = Date.now() + 10000; code === undefined && !existsSync(opened) && Date.now() < end;) {
        await new Promise((r) => setTimeout(r, 25))
      }
      return { opened: existsSync(opened), code, stderr }
    } finally {
      child.kill()
      await closed
      rmSync(dir, { recursive: true, force: true })
    }
  }

  const refused = await runGuard({ box: false })
  assert.equal(refused.opened, false)
  assert.equal(refused.code, 1)
  assert.match(refused.stderr, /boat run --push \. -- npm run check:unslop/)

  const app = await runGuard({ box: false, cli: true })
  assert.equal(app.opened, false)
  assert.equal(app.code, 2)
  assert.match(app.stderr, /boat run --push \. -- npx manaburn-check --url/)

  const allowed = await runGuard({ box: true })
  assert.equal(allowed.opened, true)
})

test('sidebar column checks tolerate subpixel offsets and one level of label indentation', () => {
  const { sidebarColumns } = createUiRules()
  assert.equal(sidebarColumns([8, 10.5, 9, 8], [32, 32, 48, 48]).misaligned, false)
  assert.equal(sidebarColumns([8, 8, 8, 10.51], [32, 32, 32, 32]).misaligned, true)
  assert.deepEqual(sidebarColumns([], [32, 32, 40, 48]), {
    misaligned: true, totalColumns: 3, iconColumns: [], labelColumns: [32, 40, 48],
  })
})

test('missing reports and unavailable CLS cannot pass as measured zeros', () => {
  for (const report of [undefined, {}, { metrics: {}, findings: [] }]) {
    assert.equal(evaluateAuditGate(report).pass, false)
  }
  const install = new Function('window', 'PerformanceObserver', CLS_OBSERVER_BOOTSTRAP)
  class Observer {
    static supportedEntryTypes = ['layout-shift']
    observe() {}
  }
  for (const impl of [undefined, class { static supportedEntryTypes = [] },
    class extends Observer { observe() { throw Error('disabled') } }, Observer]) {
    const win = {}
    install(win, impl)
    const cls = win.__unslopCLS.total
    assert.equal(cls, impl === Observer ? 0 : null)
    const result = evaluateAuditGate({ metrics: { overflowPx: 0, cls, broadsheetScore: 0 },
      findings: [], runtime: { consoleErrors: [], pageErrors: [], failedRequests: [] } })
    assert.equal(result.pass, impl === Observer)
  }
})
