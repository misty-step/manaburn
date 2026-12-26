/**
 * Calibrated 18-rule live-DOM, SVG, Surface & UX-Writing UI Unslop probe.
 *
 * Ported from Misty Step's studio UI Unslop audit (`evals/ui-unslop-linter`),
 * with zero external dependencies and exported deterministic scorers/thresholds
 * for both unit regression tests and Chrome DevTools Protocol execution.
 */

export const RULE_META = Object.freeze({
  'layout/sidebar-column-alignment': { family: 'Geometry & Layout Shift', severity: 'warn', tier: 'advisory', source: '@jaimintf #1' },
  'layout/card-row-baseline-drift': { family: 'Geometry & Layout Shift', severity: 'warn', tier: 'advisory', source: '@jaimintf #5' },
  'layout/cls-layout-shift': { family: 'Geometry & Layout Shift', severity: 'error', tier: 'gate', source: '@JTBeers / @gkurttech #7' },
  'layout/nested-modal': { family: 'Geometry & Layout Shift', severity: 'error', tier: 'gate', source: '@gkurttech #3' },
  'layout/horizontal-overflow': { family: 'Geometry & Layout Shift', severity: 'error', tier: 'gate', source: 'Manaburn 390px/1440px parity' },
  'interaction/tiny-row-action-only': { family: 'Geometry & Layout Shift', severity: 'warn', tier: 'advisory', source: '@gkurttech #8' },
  'surface/nested-radius-concentric': { family: 'Surface Engine & Anti-Slop', severity: 'warn', tier: 'advisory', source: '@jaimintf #3' },
  'surface/double-edge-border-plus-shadow': { family: 'Surface Engine & Anti-Slop', severity: 'warn', tier: 'advisory', source: 'Pablo / Serval' },
  'surface/contrast-and-edge-collapse': { family: 'Surface Engine & Anti-Slop', severity: 'error', tier: 'gate', source: 'Pablo / Serval' },
  'slop/colored-left-border': { family: 'Surface Engine & Anti-Slop', severity: 'error', tier: 'gate', source: '@gkurttech #1 & ruling' },
  'slop/badge-wall-non-exception': { family: 'Surface Engine & Anti-Slop', severity: 'warn', tier: 'advisory', source: '@gkurttech #6' },
  'slop/newspaper-broadsheet': { family: 'Surface Engine & Anti-Slop', severity: 'error', tier: 'gate', source: 'Phaedrus ruling' },
  'slop/particle-static-icon': { family: 'Surface Engine & Anti-Slop', severity: 'error', tier: 'gate', source: 'Phaedrus ruling' },
  'viz/chart-curve-overshoot': { family: 'Data-Viz & SVG Math', severity: 'error', tier: 'gate', source: '@jaimintf #2' },
  'viz/round-linecap-gap-collapse': { family: 'Data-Viz & SVG Math', severity: 'error', tier: 'gate', source: '@jaimintf #7' },
  'viz/qr-quiet-zone': { family: 'Data-Viz & SVG Math', severity: 'error', tier: 'gate', source: '@jaimintf #9' },
  'ux/vague-or-fluff-copy': { family: 'Live UX-Writing Copy', severity: 'warn', tier: 'advisory', source: '@batukrskl & @gkurttech #2/#4' },
  'ux/terminology-and-casing-drift': { family: 'Live UX-Writing Copy', severity: 'warn', tier: 'advisory', source: '@batukrskl /ux-writing' },
})

export const UNSLOP_THRESHOLDS = Object.freeze({
  overflowPx: 1,
  clippedTextPx: 2,
  clsWarn: 0.01,
  clsError: 0.05,
  ctaBaselineDriftPx: 5,
  concentricRadiusTolerancePx: 3,
  contrastNormal: 4.5,
  contrastLarge: 3.0,
  contrastEpsilon: 0.05,
  borderContrastMin: 1.08,
  broadsheetWeights: Object.freeze({
    warmCream: 30,
    serifH1: 35,
    heavyMastheadRule: 20,
    broadsheetChrome: 15,
  }),
  broadsheetTrigger: 40,
  bezierOvershootPx: 1.5,
  roundLinecapGapEpsilonPx: 0.5,
  qrQuietZoneModules: 3.5,
})

const SERIF_FONT_RE = /(?:\bserif\b|georgia|times|garamond|playfair|merriweather|baskerville|caslon|instrument\s+serif|newsreader|lora|eb\s+garamond)/i

export function parseRgba(str) {
  if (!str || str === 'transparent') return { r: 0, g: 0, b: 0, a: 0 }
  const m = str.match(/rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)/i)
  if (!m) return null
  let a = 1
  if (m[4] !== undefined) {
    a = m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4])
  }
  return { r: parseFloat(m[1]), g: parseFloat(m[2]), b: parseFloat(m[3]), a }
}

export function resolveGradientStop(bgImage, bgSize = 'auto') {
  if (!bgImage || bgImage === 'none' || !/linear-gradient\(/i.test(bgImage)) return null
  // Ignore thin decorative underline gradients (e.g. background-size: 100% 1px or 0px 2px)
  if (bgSize && /(?:^|\s)(?:[0-4](?:\.\d+)?px)(?:$|\s|,)/i.test(String(bgSize))) return null
  const matches = bgImage.match(/rgba?\([^)]+\)/gi)
  if (!matches || matches.length === 0) return null
  let best = null
  for (const token of matches) {
    const c = parseRgba(token)
    if (!c || c.a <= 0.01) continue
    if (!best || c.a >= best.a) best = c
  }
  return best
}

export function blendOver(fg, bg) {
  const a = fg.a
  return {
    r: fg.r * a + bg.r * (1 - a),
    g: fg.g * a + bg.g * (1 - a),
    b: fg.b * a + bg.b * (1 - a),
    a: 1,
  }
}

export function relativeLuminance(c) {
  const ch = [c.r, c.g, c.b].map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2]
}

export function contrastRatio(c1, c2) {
  const l1 = relativeLuminance(c1)
  const l2 = relativeLuminance(c2)
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
}

export function rgbToHsl(c) {
  const r = c.r / 255
  const g = c.g / 255
  const b = c.b / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return { h: 0, s: 0, l }
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h = 0
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60
  else if (max === g) h = ((b - r) / d + 2) * 60
  else h = ((r - g) / d + 4) * 60
  return { h, s, l }
}

export function isWarmCreamColor(rgb) {
  if (!rgb) return false
  const hsl = rgbToHsl(rgb)
  return hsl.l >= 0.84 && hsl.l <= 0.97 && hsl.h >= 24 && hsl.h <= 58 && hsl.s >= 0.14
}

export function isSerifFontFamily(fontFamily) {
  if (!fontFamily) return false
  const primary = String(fontFamily).split(',')[0].trim()
  return SERIF_FONT_RE.test(primary) && !/sans-serif/i.test(primary)
}

export function scoreBroadsheet({ isWarmCream = false, isSerifH1 = false, hasHeavyMastheadRule = false, hasBroadsheetChrome = false } = {}) {
  const w = UNSLOP_THRESHOLDS.broadsheetWeights
  const score =
    (isWarmCream ? w.warmCream : 0) +
    (isSerifH1 ? w.serifH1 : 0) +
    (hasHeavyMastheadRule ? w.heavyMastheadRule : 0) +
    (hasBroadsheetChrome ? w.broadsheetChrome : 0)
  return {
    score,
    triggered: score >= UNSLOP_THRESHOLDS.broadsheetTrigger,
  }
}

export function measureClipOverhang(contentRect, clipRect, thresholdPx = UNSLOP_THRESHOLDS.clippedTextPx) {
  const overRight = (contentRect?.right ?? 0) - (clipRect?.right ?? 0)
  const overLeft = (clipRect?.left ?? 0) - (contentRect?.left ?? 0)
  const overhangPx = Math.max(0, overRight, overLeft)
  return {
    clipped: overhangPx > thresholdPx,
    overhangPx: Math.round(overhangPx),
    side: overRight >= overLeft ? 'right' : 'left',
  }
}

export function evaluateBaselineDrift(tops, threshold = UNSLOP_THRESHOLDS.ctaBaselineDriftPx) {
  if (!Array.isArray(tops) || tops.length < 2) return { spreadPx: 0, drifted: false }
  const spreadPx = Math.round(Math.max(...tops) - Math.min(...tops))
  return { spreadPx, drifted: spreadPx > threshold }
}

export function evaluateConcentricRadius({ rOuter, inset, rInner, tolerance = UNSLOP_THRESHOLDS.concentricRadiusTolerancePx }) {
  const expectedMax = Math.max(2, rOuter - inset)
  return {
    expectedMax: Math.round(expectedMax),
    ok: rInner <= expectedMax + tolerance,
  }
}

export function parsePathCubicSegments(d) {
  const tokens = (d || '').match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+)(?:[eE][-+]?\d+)?/g) || []
  const segments = []
  let i = 0, cmd = '', cx = 0, cy = 0, sx = 0, sy = 0, prevC2x = 0, prevC2y = 0, prevCmd = ''
  const num = () => parseFloat(tokens[i++])
  while (i < tokens.length) {
    if (/^[a-zA-Z]$/.test(tokens[i])) cmd = tokens[i++]
    if (cmd === 'M' || cmd === 'm') {
      const nx = num(), ny = num()
      cx = cmd === 'm' ? cx + nx : nx
      cy = cmd === 'm' ? cy + ny : ny
      sx = cx
      sy = cy
      cmd = cmd === 'm' ? 'l' : 'L'
      prevCmd = 'M'
    } else if (cmd === 'L' || cmd === 'l') {
      const nx = num(), ny = num()
      cx = cmd === 'l' ? cx + nx : nx
      cy = cmd === 'l' ? cy + ny : ny
      prevCmd = 'L'
    } else if (cmd === 'H' || cmd === 'h') {
      const nx = num()
      cx = cmd === 'h' ? cx + nx : nx
      prevCmd = 'H'
    } else if (cmd === 'V' || cmd === 'v') {
      const ny = num()
      cy = cmd === 'v' ? cy + ny : ny
      prevCmd = 'V'
    } else if (cmd === 'C' || cmd === 'c') {
      const rel = cmd === 'c'
      const x1 = (rel ? cx : 0) + num(), y1 = (rel ? cy : 0) + num()
      const x2 = (rel ? cx : 0) + num(), y2 = (rel ? cy : 0) + num()
      const x = (rel ? cx : 0) + num(), y = (rel ? cy : 0) + num()
      segments.push({ x0: cx, y0: cy, x1, y1, x2, y2, x3: x, y3: y })
      prevC2x = x2
      prevC2y = y2
      cx = x
      cy = y
      prevCmd = 'C'
    } else if (cmd === 'S' || cmd === 's') {
      const rel = cmd === 's'
      const x1 = (prevCmd === 'C' || prevCmd === 'S') ? 2 * cx - prevC2x : cx
      const y1 = (prevCmd === 'C' || prevCmd === 'S') ? 2 * cy - prevC2y : cy
      const x2 = (rel ? cx : 0) + num(), y2 = (rel ? cy : 0) + num()
      const x = (rel ? cx : 0) + num(), y = (rel ? cy : 0) + num()
      segments.push({ x0: cx, y0: cy, x1, y1, x2, y2, x3: x, y3: y })
      prevC2x = x2
      prevC2y = y2
      cx = x
      cy = y
      prevCmd = 'S'
    } else if (cmd === 'Q' || cmd === 'q') {
      const rel = cmd === 'q'
      const qx = (rel ? cx : 0) + num(), qy = (rel ? cy : 0) + num()
      const x = (rel ? cx : 0) + num(), y = (rel ? cy : 0) + num()
      segments.push({
        x0: cx, y0: cy,
        x1: cx + (2 / 3) * (qx - cx), y1: cy + (2 / 3) * (qy - cy),
        x2: x + (2 / 3) * (qx - x), y2: y + (2 / 3) * (qy - y),
        x3: x, y3: y,
      })
      cx = x
      cy = y
      prevCmd = 'Q'
    } else if (cmd === 'Z' || cmd === 'z') {
      cx = sx
      cy = sy
      prevCmd = 'Z'
    } else if (cmd === 'A' || cmd === 'a') {
      i += 5
      const nx = num(), ny = num()
      cx = cmd === 'a' ? cx + nx : nx
      cy = cmd === 'a' ? cy + ny : ny
    } else {
      break
    }
  }
  return segments
}

export function evaluateCubicOvershoot(d, threshold = UNSLOP_THRESHOLDS.bezierOvershootPx) {
  const segs = parsePathCubicSegments(d)
  if (segs.length < 2) return { overshootPx: 0, segmentIndex: -1, overshoots: false }
  const monoX = segs.every((s) => s.x3 >= s.x0 - 0.5)
  if (!monoX) return { overshootPx: 0, segmentIndex: -1, overshoots: false }
  let maxOvershoot = 0
  let badSegIdx = -1
  for (let k = 0; k < segs.length; k++) {
    const s = segs[k]
    const yMin = Math.min(s.y0, s.y3)
    const yMax = Math.max(s.y0, s.y3)
    for (let step = 1; step < 20; step++) {
      const t = step / 20
      const mt = 1 - t
      const y = mt * mt * mt * s.y0 + 3 * mt * mt * t * s.y1 + 3 * mt * t * t * s.y2 + t * t * t * s.y3
      const over = Math.max(yMin - y, y - yMax, 0)
      if (over > maxOvershoot) {
        maxOvershoot = over
        badSegIdx = k
      }
    }
  }
  return {
    overshootPx: Number(maxOvershoot.toFixed(2)),
    segmentIndex: badSegIdx,
    overshoots: maxOvershoot > threshold,
  }
}

export function evaluateRoundLinecapGap(dashArray, strokeWidth) {
  const sw = Number(strokeWidth) || 0
  if (sw < 3 || !dashArray || dashArray === 'none') return { collapsed: false, minGap: Infinity }
  const parts = String(dashArray).trim().split(/[\s,]+/).map(parseFloat).filter((n) => !Number.isNaN(n))
  if (parts.length < 2) return { collapsed: false, minGap: Infinity }
  let minGap = Infinity
  for (let i = 1; i < parts.length; i += 2) {
    const gap = parts[i]
    if (gap > 0 && gap < minGap) minGap = gap
  }
  return {
    collapsed: minGap <= sw + UNSLOP_THRESHOLDS.roundLinecapGapEpsilonPx,
    minGap,
  }
}

/**
 * Evaluate a single page audit report against a Manaburn gate policy.
 * - mode: 'neutral' (default :root showcase), 'editorial-ink' (explicit literary opt-in)
 */
export function evaluateAuditGate(report, {
  mode = 'neutral',
  maxBroadsheetScore = mode === 'neutral' ? UNSLOP_THRESHOLDS.broadsheetTrigger - 1 : 100,
  minBroadsheetScore = 0,
  maxCls = UNSLOP_THRESHOLDS.clsError,
  allowDrift = false,
  allowRuntimeErrors = false,
} = {}) {
  const failures = []
  const metrics = report?.metrics ?? {}
  const findings = Array.isArray(report?.findings) ? report.findings : []
  const runtime = report?.runtime ?? { consoleErrors: [], pageErrors: [], failedRequests: [] }

  if ((metrics.overflowPx ?? 0) > UNSLOP_THRESHOLDS.overflowPx) {
    failures.push(`horizontal overflow ${metrics.overflowPx}px`)
  }
  if ((metrics.cls ?? 0) > maxCls) {
    failures.push(`CLS ${metrics.cls} > ${maxCls}`)
  }
  if ((metrics.broadsheetScore ?? 0) > maxBroadsheetScore) {
    failures.push(`broadsheetScore ${metrics.broadsheetScore} > ${maxBroadsheetScore}`)
  }
  if ((metrics.broadsheetScore ?? 0) < minBroadsheetScore) {
    failures.push(`broadsheetScore ${metrics.broadsheetScore} < ${minBroadsheetScore} (explicit editorial-ink opt-in did not render)`)
  }

  for (const f of findings) {
    if (mode === 'editorial-ink' && f.rule === 'slop/newspaper-broadsheet') continue
    if (f.severity === 'error') {
      failures.push(`${f.rule}: ${f.message}`)
    } else if (!allowDrift && f.rule === 'layout/card-row-baseline-drift') {
      failures.push(`${f.rule}: ${f.message}`)
    }
  }

  if (!allowRuntimeErrors) {
    if (runtime.consoleErrors?.length) failures.push(`consoleErrors: ${runtime.consoleErrors.join('; ')}`)
    if (runtime.pageErrors?.length) failures.push(`pageErrors: ${runtime.pageErrors.join('; ')}`)
    if (runtime.failedRequests?.length) failures.push(`failedRequests: ${runtime.failedRequests.join('; ')}`)
  }

  return { pass: failures.length === 0, failures }
}

/**
 * Self-contained browser evaluation script serialized into Chrome Runtime.evaluate.
 * Returns { metrics, byRule, findings }.
 */
export function buildBrowserAuditExpression() {
  function runDomUnslopAudit() {
    const findings = []
    const seenKeys = new Set()

    function add(rule, severity, message, extra = {}) {
      const key = `${rule}|${extra.selector || ''}|${message.slice(0, 80)}`
      if (seenKeys.has(key)) return
      seenKeys.add(key)
      findings.push({ rule, severity, message, ...extra })
    }

    function sel(el) {
      if (!el || el.nodeType !== 1) return 'document'
      const tag = el.tagName.toLowerCase()
      const id = el.id ? '#' + el.id : ''
      const cls = typeof el.className === 'string' && el.className.trim()
        ? '.' + el.className.trim().split(/\s+/).filter((c) => c.length < 32).slice(0, 2).join('.')
        : ''
      return tag + id + cls
    }

    function isVisuallyHidden(el, cs, r) {
      if (cs.clipPath && /inset\(\s*50%/i.test(cs.clipPath)) return true
      if (cs.clip && /rect\(\s*0(?:px)?[\s,]+0(?:px)?[\s,]+0(?:px)?[\s,]+0(?:px)?\s*\)/i.test(cs.clip)) return true
      if (r.width <= 1.5 && r.height <= 1.5 && (cs.overflow === 'hidden' || cs.overflow === 'clip')) return true
      return false
    }

    function isVisible(el) {
      if (!el || el.nodeType !== 1) return false
      const cs = getComputedStyle(el)
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return false
      const r = el.getBoundingClientRect()
      if (r.width <= 0.5 || r.height <= 0.5) return false
      if (isVisuallyHidden(el, cs, r)) return false
      return true
    }

    function parseRgba(str) {
      if (!str || str === 'transparent') return { r: 0, g: 0, b: 0, a: 0 }
      const m = str.match(/rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)/i)
      if (!m) return null
      let a = 1
      if (m[4] !== undefined) {
        a = m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4])
      }
      return { r: parseFloat(m[1]), g: parseFloat(m[2]), b: parseFloat(m[3]), a }
    }

    function resolveGradientStop(bgImage, bgSize) {
      if (!bgImage || bgImage === 'none' || !/linear-gradient\(/i.test(bgImage)) return null
      if (bgSize && /(?:^|\s)(?:[0-4](?:\.\d+)?px)(?:$|\s|,)/i.test(String(bgSize))) return null
      const matches = bgImage.match(/rgba?\([^)]+\)/gi)
      if (!matches || matches.length === 0) return null
      let best = null
      for (const token of matches) {
        const c = parseRgba(token)
        if (!c || c.a <= 0.01) continue
        if (!best || c.a >= best.a) best = c
      }
      return best
    }

    function blendOver(fg, bg) {
      const a = fg.a
      return {
        r: fg.r * a + bg.r * (1 - a),
        g: fg.g * a + bg.g * (1 - a),
        b: fg.b * a + bg.b * (1 - a),
        a: 1,
      }
    }

    function relLum(c) {
      const ch = [c.r, c.g, c.b].map((v) => {
        const s = v / 255
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
      })
      return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2]
    }

    function contrastRatio(c1, c2) {
      const l1 = relLum(c1), l2 = relLum(c2)
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
    }

    function rgbToHsl(c) {
      const r = c.r / 255, g = c.g / 255, b = c.b / 255
      const max = Math.max(r, g, b), min = Math.min(r, g, b)
      const l = (max + min) / 2
      if (max === min) return { h: 0, s: 0, l }
      const d = max - min
      const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
      let h = 0
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60
      else if (max === g) h = ((b - r) / d + 2) * 60
      else h = ((r - g) / d + 4) * 60
      return { h, s, l }
    }

    function resolveBg(el) {
      const chain = []
      let cur = el
      while (cur && cur.nodeType === 1) {
        const cs = getComputedStyle(cur)
        const c = parseRgba(cs.backgroundColor)
        if (c && c.a > 0) {
          chain.push(c)
          if (c.a >= 0.995) break
        } else {
          const grad = resolveGradientStop(cs.backgroundImage, cs.backgroundSize)
          if (grad) {
            chain.push(grad)
            if (grad.a >= 0.995) break
          }
        }
        cur = cur.parentElement
      }
      const rootDark = matchMedia('(prefers-color-scheme: dark)').matches
      let acc = rootDark ? { r: 14, g: 17, b: 21, a: 1 } : { r: 255, g: 255, b: 255, a: 1 }
      for (let i = chain.length - 1; i >= 0; i--) {
        acc = blendOver(chain[i], acc)
      }
      return acc
    }

    function cluster1D(vals, tol = 2.5) {
      const sorted = [...vals].sort((a, b) => a - b)
      const clusters = []
      for (const v of sorted) {
        const last = clusters[clusters.length - 1]
        if (!last || Math.abs(v - last.mean) > tol) {
          clusters.push({ mean: v, vals: [v] })
        } else {
          last.vals.push(v)
          last.mean = last.vals.reduce((a, b) => a + b, 0) / last.vals.length
        }
      }
      return clusters
    }

    // -------------------------------------------------------------------------
    // 1. layout/horizontal-overflow (viewport overflow + clipped visible text)
    // -------------------------------------------------------------------------
    const overflowPx = Math.max(0, Math.round(document.documentElement.scrollWidth - window.innerWidth))
    if (overflowPx > 1) {
      add('layout/horizontal-overflow', 'error',
        `Page overflows viewport horizontally by ${overflowPx}px (scrollWidth=${document.documentElement.scrollWidth}, innerWidth=${window.innerWidth}).`,
        { selector: 'html', overflowPx })
    }
    let clippedCount = 0
    const reportedClipTargets = new Set()
    for (const el of document.querySelectorAll('h1, h2, h3, button, a, [role="tab"]')) {
      if (clippedCount >= 8) break
      if (!isVisible(el)) continue
      const cs = getComputedStyle(el)
      if (!/hidden|clip/.test(cs.overflowX)) continue
      if (cs.textOverflow === 'ellipsis') continue
      if (el.clientWidth < 24) continue
      const clipDelta = el.scrollWidth - el.clientWidth
      if (clipDelta > 2) {
        const txt = (el.innerText || '').trim().replace(/\s+/g, ' ')
        if (txt.length >= 2) {
          clippedCount++
          reportedClipTargets.add(el)
          add('layout/horizontal-overflow', 'error',
            `Clipped text "${txt.slice(0, 32)}" overflows ${sel(el)} by ${Math.round(clipDelta)}px.`,
            { selector: sel(el), clippedPx: Math.round(clipDelta), text: txt.slice(0, 40) })
        }
      }
    }

    // Check visible text clipped by any overflow-x: hidden|clip ancestor (e.g., .page { overflow-x: clip }
    // or body { overflow-x: hidden } masking mobile overflow from documentElement.scrollWidth).
    if (document.body) {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
      let tNode
      while ((tNode = walker.nextNode())) {
        if (clippedCount >= 8) break
        const txt = (tNode.nodeValue || '').trim().replace(/\s+/g, ' ')
        if (txt.length < 2) continue
        const el = tNode.parentElement
        if (!el || reportedClipTargets.has(el)) continue
        if (el.closest('[aria-hidden="true"], [inert], template, script, style, noscript, svg, [hidden]')) continue
        if (!isVisible(el)) continue

        const range = document.createRange()
        range.selectNodeContents(tNode)
        const tr = range.getBoundingClientRect()
        if (tr.width < 2 || tr.height < 4) continue

        let clipLeft = -Infinity
        let clipRight = Infinity
        let clipLeftEl = null
        let clipRightEl = null
        let skipNode = false
        let cur = el
        while (cur) {
          const cs = getComputedStyle(cur)
          if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) {
            skipNode = true
            break
          }
          if (cs.clipPath && /inset\(\s*50%/i.test(cs.clipPath)) {
            skipNode = true
            break
          }
          const ox = cs.overflowX
          const oy = cs.overflowY
          if (cur !== document.documentElement && (ox === 'auto' || ox === 'scroll')) {
            // Horizontally scrollable ancestor: children can be scrolled into view.
            skipNode = true
            break
          }
          if (ox === 'hidden' || ox === 'clip') {
            const isDoc = cur === document.documentElement || cur === document.body
            const ar = isDoc
              ? { left: 0, right: window.innerWidth, top: -Infinity, bottom: Infinity, width: window.innerWidth, height: window.innerHeight }
              : cur.getBoundingClientRect()
            if (!isDoc && (ar.width < 24 || ar.height < 12)) {
              skipNode = true
              break
            }
            if (!isDoc && (oy === 'hidden' || oy === 'clip')) {
              const clipTop = ar.top + (parseFloat(cs.borderTopWidth) || 0)
              const clipBottom = ar.bottom - (parseFloat(cs.borderBottomWidth) || 0)
              if (tr.bottom <= clipTop + 1 || tr.top >= clipBottom - 1) {
                skipNode = true
                break
              }
            }
            if (cs.textOverflow !== 'ellipsis') {
              const curLeft = ar.left + (isDoc ? 0 : (parseFloat(cs.borderLeftWidth) || 0))
              const curRight = ar.right - (isDoc ? 0 : (parseFloat(cs.borderRightWidth) || 0))
              if (curRight - curLeft >= 20) {
                if (curLeft > clipLeft) { clipLeft = curLeft; clipLeftEl = cur }
                if (curRight < clipRight) { clipRight = curRight; clipRightEl = cur }
              }
            }
          }
          if (cur === document.documentElement) break
          cur = cur.parentElement
        }
        if (skipNode || (!clipLeftEl && !clipRightEl)) continue

        const overRight = tr.right - clipRight
        const overLeft = clipLeft - tr.left
        const overhang = Math.max(overRight, overLeft)
        if (overhang > 2) {
          const clipAncestor = overRight >= overLeft ? clipRightEl : clipLeftEl
          clippedCount++
          reportedClipTargets.add(el)
          add('layout/horizontal-overflow', 'error',
            `Clipped text "${txt.slice(0, 32)}" overflows clipping container ${sel(clipAncestor)} by ${Math.round(overhang)}px.`,
            { selector: sel(el), container: sel(clipAncestor), clippedPx: Math.round(overhang), text: txt.slice(0, 40) })
        }
      }
    }

    // -------------------------------------------------------------------------
    // 2. layout/cls-layout-shift (CLS + unreserved media + hover/active jitter)
    // -------------------------------------------------------------------------
    const clsData = window.__unslopCLS || { total: 0, entries: [] }
    if (clsData.total > 0.01) {
      add('layout/cls-layout-shift', clsData.total > 0.05 ? 'error' : 'warn',
        `Measured Cumulative Layout Shift (CLS) = ${clsData.total.toFixed(4)} across ${clsData.entries.length} shift(s).`,
        { selector: clsData.entries[0]?.sources?.[0] || 'document', cls: Number(clsData.total.toFixed(4)), entries: clsData.entries.slice(0, 4) })
    }
    const unreservedMedia = []
    for (const img of document.querySelectorAll('img, video')) {
      if (!isVisible(img)) continue
      const r = img.getBoundingClientRect()
      if (r.width < 48 || r.height < 48) continue
      const hasAttr = img.hasAttribute('width') && img.hasAttribute('height')
      const cs = getComputedStyle(img)
      const hasAspect = cs.aspectRatio && cs.aspectRatio !== 'auto'
      const parentCs = img.parentElement ? getComputedStyle(img.parentElement) : null
      const parentAspect = parentCs && parentCs.aspectRatio && parentCs.aspectRatio !== 'auto'
      const isSvgData = (img.getAttribute('src') || '').startsWith('data:image/svg')
      if (!hasAttr && !hasAspect && !parentAspect && !isSvgData) {
        unreservedMedia.push(sel(img))
      }
    }
    if (unreservedMedia.length > 0) {
      add('layout/cls-layout-shift', 'warn',
        `${unreservedMedia.length} visible media element(s) lack width/height attributes or CSS aspect-ratio (layout-shift risk): ${unreservedMedia.slice(0, 3).join(', ')}.`,
        { selector: unreservedMedia[0], count: unreservedMedia.length })
    }
    const jitterSelectors = []
    const STATE_RE = /(?::hover|:active|\.active\b|\.is-active\b|\[aria-selected\s*=\s*["']?true["']?\]|\[aria-current)/i
    function scanCssRules(ruleList) {
      for (const r of ruleList || []) {
        if (r.cssRules) scanCssRules(r.cssRules)
        if (!r.selectorText || !r.style) continue
        if (!STATE_RE.test(r.selectorText)) continue
        const fw = r.style.getPropertyValue('font-weight')
        const bw = r.style.getPropertyValue('border-width') || r.style.getPropertyValue('border-left-width')
        if (fw && fw !== 'inherit' && !/tabular/i.test(fw)) {
          jitterSelectors.push(`${r.selectorText.trim().slice(0, 60)} { font-weight: ${fw} }`)
        } else if (bw && /\d/.test(bw) && parseFloat(bw) >= 2 && !/none/i.test(bw)) {
          jitterSelectors.push(`${r.selectorText.trim().slice(0, 60)} { border-width: ${bw} }`)
        }
      }
    }
    for (const sheet of document.styleSheets) {
      try { scanCssRules(sheet.cssRules) } catch {}
    }
    if (jitterSelectors.length > 0) {
      add('layout/cls-layout-shift', 'error',
        `Interactive state mutates font-weight/border-width causing horizontal jitter: ${jitterSelectors.slice(0, 2).join('; ')}.`,
        { selector: jitterSelectors[0], count: jitterSelectors.length })
    }

    // -------------------------------------------------------------------------
    // 3. layout/sidebar-column-alignment (@jaimintf #1)
    // -------------------------------------------------------------------------
    for (const nav of document.querySelectorAll('aside, [role="navigation"], .sidebar, nav')) {
      if (!isVisible(nav)) continue
      if (nav.closest('footer')) continue
      // Skip form/control side panels (like tuning drawers with sliders/inputs)
      if (nav.tagName === 'ASIDE' && nav.querySelectorAll('input[type="range"], input[type="color"], select').length >= 3) continue
      const ncs = getComputedStyle(nav)
      // Skip multi-column horizontal directory grids
      if (ncs.display === 'grid' && ncs.gridTemplateColumns.split(/\s+/).filter(Boolean).length >= 2) continue
      // Avoid double-auditing an aside that wraps a child nav already checked
      if (nav.tagName === 'ASIDE' && nav.querySelector(':scope > nav')) continue
      const nr = nav.getBoundingClientRect()
      if (nr.height < 160 || nr.width > 420 || nr.width < 120) continue
      const rows = [...nav.querySelectorAll('a, button, li, [role="treeitem"], .nav-item, .sidebar-item, .nav-group-title, h2, h3, h4')]
        .filter((el) => {
          if (!isVisible(el)) return false
          if (el.tagName === 'LI' && el.querySelector(':scope > a, :scope > button')) return false
          // Exclude horizontal utility strips (e.g. bottom resource links) sitting on the same row
          const r = el.getBoundingClientRect()
          return r.height >= 16 && r.height <= 64 && r.width >= 40
        })
      // Keep rows that occupy their own vertical line (exclude side-by-side inline rows)
      const stackedRows = rows.filter((el) => {
        const er = el.getBoundingClientRect()
        return !rows.some((other) => other !== el && Math.abs(other.getBoundingClientRect().top - er.top) <= 6)
      })
      if (stackedRows.length < 4) continue
      const xPositions = []
      const iconLefts = []
      const labelLefts = []
      for (const row of stackedRows) {
        const icon = row.querySelector('svg, img, .icon, [data-icon]')
        if (icon && isVisible(icon)) {
          const ir = icon.getBoundingClientRect()
          iconLefts.push(ir.left - nr.left)
          xPositions.push(ir.left - nr.left)
        }
        const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT)
        let tn
        while ((tn = walker.nextNode())) {
          if (!tn.textContent.trim()) continue
          if (tn.parentElement?.closest('.count, .badge, [data-count]')) continue
          const range = document.createRange()
          range.selectNodeContents(tn)
          const tr = range.getBoundingClientRect()
          if (tr.width > 2 && tr.height > 2) {
            labelLefts.push(tr.left - nr.left)
            xPositions.push(tr.left - nr.left)
            break
          }
        }
      }
      const xClusters = cluster1D(xPositions, 2.5)
      const iconClusters = cluster1D(iconLefts, 2.5)
      const labelClusters = cluster1D(labelLefts, 2.5)
      if (xClusters.length > 3 || iconClusters.length > 1 || labelClusters.length > 2) {
        add('layout/sidebar-column-alignment', 'warn',
          `Sidebar uses ${xClusters.length} vertical alignment lines (icons: ${iconClusters.length} cols, labels: ${labelClusters.length} cols) instead of <= 3 clean columns.`,
          {
            selector: sel(nav),
            totalColumns: xClusters.length,
            iconColumns: iconClusters.map((c) => Math.round(c.mean)),
            labelColumns: labelClusters.map((c) => Math.round(c.mean)),
          })
      }
    }

    // -------------------------------------------------------------------------
    // 4. layout/card-row-baseline-drift (@jaimintf #5)
    // -------------------------------------------------------------------------
    const checkedGrids = new Set()
    for (const container of document.querySelectorAll('section, main, div, ul')) {
      if (!isVisible(container) || checkedGrids.has(container)) continue
      const cs = getComputedStyle(container)
      if (!/grid|flex/.test(cs.display)) continue
      const kids = [...container.children].filter((k) => {
        if (!isVisible(k)) return false
        const r = k.getBoundingClientRect()
        return r.width >= 140 && r.height >= 100
      })
      if (kids.length < 2) continue
      checkedGrids.add(container)
      const visualRows = []
      for (const k of kids) {
        const top = k.getBoundingClientRect().top
        const row = visualRows.find((vr) => Math.abs(vr.top - top) <= 6)
        if (row) row.cards.push(k)
        else visualRows.push({ top, cards: [k] })
      }
      for (const vr of visualRows) {
        if (vr.cards.length < 2) continue
        // Skip 7-column calendar/schedule day grids where buttons represent time slots
        if (vr.cards.length === 7 && vr.cards.every((c) => c.classList.contains('day') || c.querySelector('.slot'))) continue
        const tags = new Set(vr.cards.map((c) => c.tagName))
        const widths = vr.cards.map((c) => c.getBoundingClientRect().width)
        if (tags.size > 1 || Math.max(...widths) / Math.min(...widths) > 1.35) continue
        for (const slot of [
          { name: 'price/metric', q: '[data-price], .price, .card-price, .card-metric' },
          { name: 'primary CTA', q: 'button, a.btn, a.cta, [role="button"]' },
        ]) {
          const tops = []
          for (const card of vr.cards) {
            const matches = [...card.querySelectorAll(slot.q)].filter(isVisible)
            if (matches.length === 0) continue
            const target = slot.name === 'primary CTA' ? matches[matches.length - 1] : matches[0]
            tops.push(target.getBoundingClientRect().top)
          }
          if (tops.length >= 2) {
            const spread = Math.max(...tops) - Math.min(...tops)
            if (spread > 5) {
              add('layout/card-row-baseline-drift', 'warn',
                `Horizontal row of ${vr.cards.length} cards has ${Math.round(spread)}px vertical baseline drift on ${slot.name} (reserve consistent title/body height).`,
                { selector: sel(container), slot: slot.name, spreadPx: Math.round(spread) })
              break
            }
          }
        }
      }
    }

    // -------------------------------------------------------------------------
    // 5. layout/nested-modal (@gkurttech #3)
    // -------------------------------------------------------------------------
    const openModals = [...document.querySelectorAll('dialog[open], [role="dialog"], [aria-modal="true"]')]
      .filter((el) => isVisible(el))
    if (openModals.length > 1) {
      add('layout/nested-modal', 'error',
        `${openModals.length} simultaneous open modal dialogs detected (never nest modals).`,
        { selector: sel(openModals[1]), count: openModals.length })
    }
    for (const m of openModals) {
      if (m.querySelector('dialog[open], [role="dialog"], [aria-modal="true"], [data-opens-modal]')) {
        add('layout/nested-modal', 'error',
          `Modal ${sel(m)} contains a nested dialog or secondary modal launcher.`,
          { selector: sel(m) })
      }
    }

    // -------------------------------------------------------------------------
    // 6. interaction/tiny-row-action-only (@gkurttech #8)
    // -------------------------------------------------------------------------
    const rowGroups = [
      ...[...document.querySelectorAll('tbody')].map((tb) => ({ parent: tb, rows: [...tb.querySelectorAll(':scope > tr')] })),
      ...[...document.querySelectorAll('ul, ol, .list, [role="list"], .rows')].map((l) => ({ parent: l, rows: [...l.children] })),
    ]
    for (const grp of rowGroups) {
      if (!isVisible(grp.parent)) continue
      const visRows = grp.rows.filter((r) => isVisible(r) && r.getBoundingClientRect().width >= 280 && r.getBoundingClientRect().height <= 96)
      if (visRows.length < 3) continue
      let tinyOnlyCount = 0
      let sampleAction = ''
      for (const row of visRows) {
        const cs = getComputedStyle(row)
        const rowClickable = cs.cursor === 'pointer' || row.hasAttribute('onclick') || row.getAttribute('role') === 'button' || row.tagName === 'A' || !!row.querySelector(':scope > a')
        if (rowClickable) continue
        const actions = [...row.querySelectorAll('a, button')].filter(isVisible)
        if (actions.length === 1) {
          const ar = actions[0].getBoundingClientRect()
          const rr = row.getBoundingClientRect()
          const txt = actions[0].innerText.trim()
          if (ar.width <= 88 && ar.width < rr.width * 0.25 && /^(view|open|details|edit|inspect|more|see|go|→|›)$/i.test(txt)) {
            tinyOnlyCount++
            sampleAction = txt
          }
        }
      }
      if (tinyOnlyCount >= Math.ceil(visRows.length * 0.6)) {
        add('interaction/tiny-row-action-only', 'warn',
          `${tinyOnlyCount}/${visRows.length} rows are non-clickable and hide navigation behind a tiny "${sampleAction}" action link; make the full row clickable.`,
          { selector: sel(grp.parent), affectedRows: tinyOnlyCount, totalRows: visRows.length })
      }
    }

    // -------------------------------------------------------------------------
    // 7. surface/nested-radius-concentric (@jaimintf #3)
    // -------------------------------------------------------------------------
    for (const el of document.querySelectorAll('div, section, article, aside, figure, li, a')) {
      if (!isVisible(el)) continue
      const cs = getComputedStyle(el)
      const rOuter = parseFloat(cs.borderTopLeftRadius) || 0
      if (rOuter < 8 || rOuter > 64) continue
      const rect = el.getBoundingClientRect()
      if (rect.width < 100 || rect.height < 60) continue
      for (const child of el.children) {
        if (!isVisible(child)) continue
        const ccs = getComputedStyle(child)
        const rInner = parseFloat(ccs.borderTopLeftRadius) || 0
        if (rInner < 4 || rInner > 64) continue
        const cr = child.getBoundingClientRect()
        if (cr.width < 60 || cr.height < 40) continue
        const insetLeft = cr.left - rect.left
        const insetTop = cr.top - rect.top
        const inset = Math.min(insetLeft, insetTop)
        if (inset >= 4 && inset <= 36 && Math.abs(insetLeft - insetTop) <= 6) {
          const expectedMax = Math.max(2, rOuter - inset)
          if (rInner > expectedMax + 3) {
            add('surface/nested-radius-concentric', 'warn',
              `Non-concentric nested radius: outer ${Math.round(rOuter)}px with ${Math.round(inset)}px inset expects inner <= ${Math.round(expectedMax)}px, found ${Math.round(rInner)}px.`,
              { selector: sel(child), rOuter: Math.round(rOuter), inset: Math.round(inset), rInner: Math.round(rInner), expected: Math.round(expectedMax) })
          }
        }
      }
    }

    // -------------------------------------------------------------------------
    // 8. surface/double-edge-border-plus-shadow (Pablo / Serval)
    // -------------------------------------------------------------------------
    for (const el of document.querySelectorAll('article, section, div, aside, dialog, li, a')) {
      if (!isVisible(el)) continue
      const r = el.getBoundingClientRect()
      if (r.width < 120 || r.height < 48) continue
      const cs = getComputedStyle(el)
      const bw = parseFloat(cs.borderTopWidth) || 0
      const bc = parseRgba(cs.borderTopColor)
      const hasVisibleBorder = bw >= 1 && bc && bc.a >= 0.14
      const bs = cs.boxShadow
      if (!hasVisibleBorder || !bs || bs === 'none') continue
      const layers = bs.split(/,(?![^(]*\))/).map((s) => s.trim())
      let hasDropShadow = false
      for (const layer of layers) {
        if (/^inset\b/i.test(layer)) continue
        const nums = layer.replace(/rgba?\([^)]*\)/g, '').match(/-?[\d.]+px/g)
        if (!nums || nums.length < 3) continue
        const ox = Math.abs(parseFloat(nums[0]))
        const oy = Math.abs(parseFloat(nums[1]))
        const blur = parseFloat(nums[2])
        if (blur >= 6 || oy >= 2 || ox >= 2) {
          hasDropShadow = true
          break
        }
      }
      if (hasDropShadow) {
        add('surface/double-edge-border-plus-shadow', 'warn',
          `Surface ${sel(el)} combines a ${bw}px border with a drop shadow, drawing the edge twice (choose either flat border or elevation shadow).`,
          { selector: sel(el), borderWidth: bw, boxShadow: bs.slice(0, 90) })
      }
    }

    // -------------------------------------------------------------------------
    // 9. surface/contrast-and-edge-collapse (Pablo / Serval)
    // -------------------------------------------------------------------------
    let contrastViolations = 0
    const textEls = [...document.querySelectorAll('h1, h2, h3, h4, p, a, button, label, li, td, th, span, small')]
    for (const el of textEls) {
      if (contrastViolations >= 12) break
      if (!isVisible(el)) continue
      let directText = ''
      for (const n of el.childNodes) {
        if (n.nodeType === 3) directText += n.textContent
      }
      directText = directText.trim()
      if (directText.length < 2) continue
      const cs = getComputedStyle(el)
      if (parseFloat(cs.opacity) < 0.85) continue
      const fg = parseRgba(cs.color)
      if (!fg) continue
      const bg = resolveBg(el)
      const effFg = fg.a < 0.995 ? blendOver(fg, bg) : fg
      const ratio = contrastRatio(effFg, bg)
      const fontSize = parseFloat(cs.fontSize) || 16
      const fontWeight = parseInt(cs.fontWeight, 10) || 400
      const isLarge = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700)
      const minRatio = isLarge ? 3.0 : 4.5
      if (ratio < minRatio - 0.05) {
        contrastViolations++
        add('surface/contrast-and-edge-collapse', 'error',
          `Text "${directText.slice(0, 32)}" contrast is ${ratio.toFixed(2)}:1 (needs >= ${minRatio}:1 for ${Math.round(fontSize)}px text).`,
          { selector: sel(el), ratio: Number(ratio.toFixed(2)), required: minRatio, text: directText.slice(0, 40) })
      }
    }
    let vanishedBorders = 0
    for (const el of document.querySelectorAll('article, section, div, input, select, textarea, button, table')) {
      if (vanishedBorders >= 5) break
      if (!isVisible(el)) continue
      const r = el.getBoundingClientRect()
      if (r.width < 80 || r.height < 28) continue
      const cs = getComputedStyle(el)
      const bw = parseFloat(cs.borderTopWidth) || 0
      if (bw < 1 || cs.borderTopStyle === 'none') continue
      const bc = parseRgba(cs.borderTopColor)
      if (!bc || bc.a === 0) continue
      const parentBg = el.parentElement ? resolveBg(el.parentElement) : resolveBg(document.body)
      const effBorder = bc.a < 0.995 ? blendOver(bc, parentBg) : bc
      const borderContrast = contrastRatio(effBorder, parentBg)
      if (borderContrast < 1.08) {
        vanishedBorders++
        add('surface/contrast-and-edge-collapse', 'warn',
          `Border on ${sel(el)} collapses into its backdrop (${borderContrast.toFixed(2)}:1 contrast; increase border OKLCH lightness step).`,
          { selector: sel(el), borderContrast: Number(borderContrast.toFixed(2)) })
      }
    }

    // -------------------------------------------------------------------------
    // 10. slop/colored-left-border (@gkurttech #1 & Phaedrus ruling)
    // -------------------------------------------------------------------------
    for (const el of document.querySelectorAll('article, section, div, li, aside, blockquote, tr, a')) {
      if (!isVisible(el)) continue
      const r = el.getBoundingClientRect()
      if (r.width < 100 || r.height < 28) continue
      const cs = getComputedStyle(el)
      const blw = parseFloat(cs.borderLeftWidth) || 0
      const btw = parseFloat(cs.borderTopWidth) || 0
      const brw = parseFloat(cs.borderRightWidth) || 0
      const bbw = parseFloat(cs.borderBottomWidth) || 0
      if (blw >= 2.5 && btw <= 1.5 && brw <= 1.5 && bbw <= 1.5 && cs.borderLeftStyle !== 'none') {
        const bc = parseRgba(cs.borderLeftColor)
        if (bc && bc.a >= 0.25) {
          add('slop/colored-left-border', 'error',
            `Thick ${blw}px left-border accent stripe detected on ${sel(el)} (AI-slop tell; remove left stripe).`,
            { selector: sel(el), borderLeftWidth: blw, borderLeftColor: cs.borderLeftColor })
        }
      }
      const before = getComputedStyle(el, '::before')
      if (before && before.content && before.content !== 'none') {
        const bw = parseFloat(before.width) || 0
        const bh = parseFloat(before.height) || 0
        const bg = parseRgba(before.backgroundColor)
        if (before.position === 'absolute' && bw >= 2.5 && bw <= 8 && bh >= r.height * 0.7 && bg && bg.a >= 0.4) {
          const left = parseFloat(before.left)
          if (!Number.isNaN(left) && left <= 2) {
            add('slop/colored-left-border', 'error',
              `Pseudo-element ::before left accent bar (${bw}px wide) detected on ${sel(el)}.`,
              { selector: sel(el), width: bw, color: before.backgroundColor })
          }
        }
      }
    }

    // -------------------------------------------------------------------------
    // 11. slop/badge-wall-non-exception (@gkurttech #6)
    // -------------------------------------------------------------------------
    const ROUTINE_BADGE_RE = /^(ok|active|on time|delivered|healthy|pass|passed|up|normal|complete|completed|ready|synced|enabled|supported|live|verified|open|default|adopt|stable|good|yes)$/i
    for (const grp of rowGroups) {
      if (!isVisible(grp.parent)) continue
      const visRows = grp.rows.filter((r) => isVisible(r) && r.getBoundingClientRect().height <= 120)
      if (visRows.length < 4) continue
      let badgedRows = 0
      let routineBadges = 0
      let totalBadges = 0
      for (const row of visRows) {
        const pills = [...row.querySelectorAll('span, small, em, .badge, .pill, .chip, .tag, [data-badge]')].filter((p) => {
          if (!isVisible(p)) return false
          const pr = p.getBoundingClientRect()
          if (pr.width < 18 || pr.width > 160 || pr.height > 34) return false
          const pcs = getComputedStyle(p)
          const bg = parseRgba(pcs.backgroundColor)
          const rad = parseFloat(pcs.borderTopLeftRadius) || 0
          const bw = parseFloat(pcs.borderTopWidth) || 0
          const txt = p.innerText.trim()
          return txt.length >= 2 && txt.length <= 24 && (rad >= 4 || bw >= 1) && ((bg && bg.a >= 0.08) || bw >= 1)
        })
        if (pills.length > 0) {
          badgedRows++
          for (const p of pills) {
            totalBadges++
            if (ROUTINE_BADGE_RE.test(p.innerText.trim())) routineBadges++
          }
        }
      }
      if (badgedRows / visRows.length >= 0.75 && totalBadges >= 4 && routineBadges / totalBadges >= 0.6) {
        add('slop/badge-wall-non-exception', 'warn',
          `${badgedRows}/${visRows.length} rows wear badges (${routineBadges}/${totalBadges} are routine/positive states); reserve badges for exceptions.`,
          { selector: sel(grp.parent), badgedRows, totalRows: visRows.length, routineBadges })
      }
    }

    // -------------------------------------------------------------------------
    // 12. slop/newspaper-broadsheet (Phaedrus ruling)
    // -------------------------------------------------------------------------
    const bodyBg = resolveBg(document.body || document.documentElement)
    const bgHsl = rgbToHsl(bodyBg)
    const isWarmCream = bgHsl.l >= 0.84 && bgHsl.l <= 0.97 && bgHsl.h >= 24 && bgHsl.h <= 58 && bgHsl.s >= 0.14
    const h1 = document.querySelector('h1')
    const h1Cs = h1 ? getComputedStyle(h1) : null
    const h1Font = h1Cs ? h1Cs.fontFamily : ''
    const primaryH1Font = h1Font.split(',')[0].trim()
    const isSerifH1 = /(?:\bserif\b|georgia|times|garamond|playfair|merriweather|baskerville|caslon|instrument\s+serif|newsreader|lora|eb\s+garamond)/i.test(primaryH1Font) && !/sans-serif/i.test(primaryH1Font)
    let hasHeavyMastheadRule = false
    for (const el of document.querySelectorAll('header, .masthead, h1, article')) {
      if (!isVisible(el)) continue
      const cs = getComputedStyle(el)
      if (parseFloat(cs.borderBottomWidth) >= 2 || parseFloat(cs.borderTopWidth) >= 2 || parseInt(cs.columnCount, 10) >= 2) {
        hasHeavyMastheadRule = true
        break
      }
    }
    const headerText = (document.querySelector('header, .masthead, h1')?.innerText || '') + ' ' + (document.body?.innerText || '').slice(0, 600)
    const hasBroadsheetChrome = /\b(?:Vol\.?\s*\d+|Issue\s*#?\d+|Edition\s*\d+|No\.?\s*\d{2,}|The\s+Daily\s+|Chronicle|Gazette|Dispatch\s+No)\b/i.test(headerText)
    const broadsheetScore = (isWarmCream ? 30 : 0) + (isSerifH1 ? 35 : 0) + (hasHeavyMastheadRule ? 20 : 0) + (hasBroadsheetChrome ? 15 : 0)
    if (broadsheetScore >= 40) {
      add('slop/newspaper-broadsheet', 'error',
        `Newspaper broadsheet aesthetic score = ${broadsheetScore}/100 (warmCream=${isWarmCream}, serifH1=${isSerifH1} [${primaryH1Font}], heavyRule=${hasHeavyMastheadRule}, chrome=${hasBroadsheetChrome}).`,
        { selector: h1 ? sel(h1) : 'body', broadsheetScore, isWarmCream, isSerifH1, h1Font: h1Font.slice(0, 60) })
    }

    // -------------------------------------------------------------------------
    // 13. slop/particle-static-icon (Phaedrus ruling)
    // -------------------------------------------------------------------------
    for (const canvas of document.querySelectorAll('canvas')) {
      if (!isVisible(canvas)) continue
      const cr = canvas.getBoundingClientRect()
      if (cr.width < 20 || cr.height < 20) continue
      const parent = canvas.parentElement
      if (!parent) continue
      const overlaidIcons = [...parent.querySelectorAll('svg, i, .icon, [data-particle-icon]')].filter((ic) => {
        if (!isVisible(ic)) return false
        if (ic.tagName === 'I' && !ic.hasAttribute('data-particle-icon')) {
          const icCls = typeof ic.className === 'string' ? ic.className : ''
          const hasIconSemantics = /(?:icon|fa-|lucide|bi-|ri-|ti-|material)/i.test(icCls) || (ic.textContent || '').trim().length > 0 || getComputedStyle(ic).backgroundImage !== 'none'
          if (!hasIconSemantics) return false
        }
        const ir = ic.getBoundingClientRect()
        const cx = ir.left + ir.width / 2, cy = ir.top + ir.height / 2
        return cx >= cr.left && cx <= cr.right && cy >= cr.top && cy <= cr.bottom && ir.width <= cr.width * 0.9
      })
      if (overlaidIcons.length > 0) {
        add('slop/particle-static-icon', 'error',
          `Static icon (${sel(overlaidIcons[0])}) overlaid inside particle canvas (${sel(canvas)}); express state via particle color, shape, and motion.`,
          { selector: sel(overlaidIcons[0]), canvas: sel(canvas) })
      }
    }

    // -------------------------------------------------------------------------
    // 14. viz/chart-curve-overshoot (@jaimintf #2 — analytical Bezier clamping)
    // -------------------------------------------------------------------------
    function parsePathCubicSegments(d) {
      const tokens = d.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+)(?:[eE][-+]?\d+)?/g) || []
      const segments = []
      let i = 0, cmd = '', cx = 0, cy = 0, sx = 0, sy = 0, prevC2x = 0, prevC2y = 0, prevCmd = ''
      const num = () => parseFloat(tokens[i++])
      while (i < tokens.length) {
        if (/^[a-zA-Z]$/.test(tokens[i])) cmd = tokens[i++]
        if (cmd === 'M' || cmd === 'm') {
          const nx = num(), ny = num()
          cx = cmd === 'm' ? cx + nx : nx
          cy = cmd === 'm' ? cy + ny : ny
          sx = cx; sy = cy
          cmd = cmd === 'm' ? 'l' : 'L'
          prevCmd = 'M'
        } else if (cmd === 'L' || cmd === 'l') {
          const nx = num(), ny = num()
          cx = cmd === 'l' ? cx + nx : nx
          cy = cmd === 'l' ? cy + ny : ny
          prevCmd = 'L'
        } else if (cmd === 'H' || cmd === 'h') {
          const nx = num()
          cx = cmd === 'h' ? cx + nx : nx
          prevCmd = 'H'
        } else if (cmd === 'V' || cmd === 'v') {
          const ny = num()
          cy = cmd === 'v' ? cy + ny : ny
          prevCmd = 'V'
        } else if (cmd === 'C' || cmd === 'c') {
          const rel = cmd === 'c'
          const x1 = (rel ? cx : 0) + num(), y1 = (rel ? cy : 0) + num()
          const x2 = (rel ? cx : 0) + num(), y2 = (rel ? cy : 0) + num()
          const x = (rel ? cx : 0) + num(), y = (rel ? cy : 0) + num()
          segments.push({ x0: cx, y0: cy, x1, y1, x2, y2, x3: x, y3: y })
          prevC2x = x2; prevC2y = y2
          cx = x; cy = y
          prevCmd = 'C'
        } else if (cmd === 'S' || cmd === 's') {
          const rel = cmd === 's'
          const x1 = (prevCmd === 'C' || prevCmd === 'S') ? 2 * cx - prevC2x : cx
          const y1 = (prevCmd === 'C' || prevCmd === 'S') ? 2 * cy - prevC2y : cy
          const x2 = (rel ? cx : 0) + num(), y2 = (rel ? cy : 0) + num()
          const x = (rel ? cx : 0) + num(), y = (rel ? cy : 0) + num()
          segments.push({ x0: cx, y0: cy, x1, y1, x2, y2, x3: x, y3: y })
          prevC2x = x2; prevC2y = y2
          cx = x; cy = y
          prevCmd = 'S'
        } else if (cmd === 'Q' || cmd === 'q') {
          const rel = cmd === 'q'
          const qx = (rel ? cx : 0) + num(), qy = (rel ? cy : 0) + num()
          const x = (rel ? cx : 0) + num(), y = (rel ? cy : 0) + num()
          segments.push({
            x0: cx, y0: cy,
            x1: cx + (2 / 3) * (qx - cx), y1: cy + (2 / 3) * (qy - cy),
            x2: x + (2 / 3) * (qx - x), y2: y + (2 / 3) * (qy - y),
            x3: x, y3: y,
          })
          cx = x; cy = y
          prevCmd = 'Q'
        } else if (cmd === 'Z' || cmd === 'z') {
          cx = sx; cy = sy
          prevCmd = 'Z'
        } else if (cmd === 'A' || cmd === 'a') {
          i += 5
          const nx = num(), ny = num()
          cx = cmd === 'a' ? cx + nx : nx
          cy = cmd === 'a' ? cy + ny : ny
        } else {
          break
        }
      }
      return segments
    }

    for (const svg of document.querySelectorAll('svg')) {
      if (!isVisible(svg)) continue
      const sr = svg.getBoundingClientRect()
      if (sr.width < 120 || sr.height < 60) continue
      for (const path of svg.querySelectorAll('path')) {
        const d = path.getAttribute('d') || ''
        if (!/[CcSsQq]/.test(d)) continue
        const isClosed = /[Zz]\s*$/.test(d.trim())
        const isLineChart = !isClosed || path.hasAttribute('data-chart-curve')
        if (!isLineChart) continue
        const segs = parsePathCubicSegments(d)
        if (segs.length < 2) continue
        const monoX = segs.every((s) => s.x3 >= s.x0 - 0.5)
        if (!monoX) continue
        let maxOvershoot = 0
        let badSegIdx = -1
        for (let k = 0; k < segs.length; k++) {
          const s = segs[k]
          const yMin = Math.min(s.y0, s.y3)
          const yMax = Math.max(s.y0, s.y3)
          for (let step = 1; step < 20; step++) {
            const t = step / 20
            const mt = 1 - t
            const y = mt * mt * mt * s.y0 + 3 * mt * mt * t * s.y1 + 3 * mt * t * t * s.y2 + t * t * t * s.y3
            const over = Math.max(yMin - y, y - yMax, 0)
            if (over > maxOvershoot) {
              maxOvershoot = over
              badSegIdx = k
            }
          }
        }
        if (maxOvershoot > 1.5) {
          add('viz/chart-curve-overshoot', 'error',
            `SVG chart curve ${sel(path)} overshoots measured endpoints by ${maxOvershoot.toFixed(1)}px on segment ${badSegIdx} (creates false peak; use Fritsch-Carlson monotone interpolation).`,
            { selector: sel(path), overshootPx: Number(maxOvershoot.toFixed(2)), segmentIndex: badSegIdx })
        }
      }
    }

    // -------------------------------------------------------------------------
    // 15. viz/round-linecap-gap-collapse (@jaimintf #7)
    // -------------------------------------------------------------------------
    for (const el of document.querySelectorAll('svg circle, svg path, svg line, svg rect')) {
      if (!isVisible(el)) continue
      const cs = getComputedStyle(el)
      if (cs.strokeLinecap !== 'round') continue
      const sw = parseFloat(cs.strokeWidth) || parseFloat(el.getAttribute('stroke-width')) || 0
      if (sw < 3) continue
      const dash = (el.getAttribute('stroke-dasharray') || cs.strokeDasharray || '').trim()
      if (!dash || dash === 'none') continue
      const parts = dash.split(/[\s,]+/).map(parseFloat).filter((n) => !Number.isNaN(n))
      if (parts.length < 2) continue
      for (let i = 1; i < parts.length; i += 2) {
        const gap = parts[i]
        if (gap > 0 && gap <= sw + 0.5) {
          add('viz/round-linecap-gap-collapse', 'error',
            `Round-linecap arc ${sel(el)} has dash gap ${gap}px <= stroke-width ${sw}px; round caps extend ${sw / 2}px each side and seal the gap shut.`,
            { selector: sel(el), gap, strokeWidth: sw })
          break
        }
      }
    }

    // -------------------------------------------------------------------------
    // 16. viz/qr-quiet-zone (@jaimintf #9)
    // -------------------------------------------------------------------------
    for (const el of document.querySelectorAll('[data-qr], .qr, .qr-code, svg[aria-label*="qr" i], img[alt*="qr" i]')) {
      if (!isVisible(el)) continue
      const r = el.getBoundingClientRect()
      if (r.width < 48 || r.height < 48) continue
      if (el.tagName.toLowerCase() === 'svg') {
        const vb = (el.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(parseFloat)
        const rects = [...el.querySelectorAll('rect')].filter((rc) => {
          const fill = (rc.getAttribute('fill') || getComputedStyle(rc).fill || '').toLowerCase()
          return !/white|#fff|255,\s*255,\s*255|none|transparent/i.test(fill)
        })
        if (vb.length === 4 && rects.length >= 10) {
          let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
          const widths = []
          for (const rc of rects) {
            const x = parseFloat(rc.getAttribute('x')) || 0
            const y = parseFloat(rc.getAttribute('y')) || 0
            const w = parseFloat(rc.getAttribute('width')) || 0
            const h = parseFloat(rc.getAttribute('height')) || 0
            if (w > 0 && w < vb[2] * 0.25) widths.push(w)
            if (w < vb[2] * 0.8) {
              minX = Math.min(minX, x); minY = Math.min(minY, y)
              maxX = Math.max(maxX, x + w); maxY = Math.max(maxY, y + h)
            }
          }
          const mod = widths.length ? Math.min(...widths) : vb[2] / 25
          const qz = Math.min(minX - vb[0], minY - vb[1], (vb[0] + vb[2]) - maxX, (vb[1] + vb[3]) - maxY)
          const modules = qz / mod
          if (modules < 3.5) {
            add('viz/qr-quiet-zone', 'error',
              `QR code ${sel(el)} has only ${modules.toFixed(1)} modules of quiet zone (ISO 18004 requires >= 4 blank modules on every edge).`,
              { selector: sel(el), quietZoneModules: Number(modules.toFixed(2)), requiredModules: 4 })
          }
        }
      } else {
        const cs = getComputedStyle(el)
        const minPad = Math.min(parseFloat(cs.paddingTop) || 0, parseFloat(cs.paddingRight) || 0, parseFloat(cs.paddingBottom) || 0, parseFloat(cs.paddingLeft) || 0)
        if (minPad < r.width * 0.11) {
          add('viz/qr-quiet-zone', 'error',
            `QR container ${sel(el)} padding (${Math.round(minPad)}px) is below 4-module quiet zone (~${Math.round(r.width * 0.12)}px).`,
            { selector: sel(el), paddingPx: Math.round(minPad) })
        }
      }
    }

    // -------------------------------------------------------------------------
    // 17. ux/vague-or-fluff-copy (@batukrskl + @gkurttech #2/#4)
    // -------------------------------------------------------------------------
    const VAGUE_CTRL = new Map([
      ['submit', 'Use verb + object (e.g., "Send request")'],
      ['ok', 'Name the confirmed action (e.g., "Confirm changes")'],
      ['okay', 'Name the confirmed action'],
      ['yes', 'Repeat the action verb instead of bare "Yes"'],
      ['click here', 'Name the destination instead of "Click here"'],
      ['tap here', 'Name the destination instead of "Tap here"'],
      ['learn more', 'Name what the reader will read (e.g., "Read pricing guide")'],
      ['read more', 'Name the article/destination instead of "Read more"'],
      ['view', 'Name the item being opened (or make full row clickable)'],
      ['more', 'Name what "More" opens or shows'],
      ['see more', 'Name what expands or opens instead of "See more"'],
      ['view details', 'Name the specific item instead of repeating "View details"'],
      ['continue', 'Name the next step (e.g., "Continue to billing")'],
      ['proceed', 'Name what happens next'],
    ])
    const FLUFF_RE = /\b(?:let['’]s go!|room to breathe|goodbye,\s*clutter|finally free|supercharge your|effortlessly|seamlessly|unlock your|ready to dive in|you['’]re all set!|sleep well tonight|better together, not apart)\b/i
    const GENERIC_ERR_RE = /\b(?:something went wrong|an (?:unexpected )?error occurred|unexpected error|unknown error|operation failed|error\s+[45]\d{2}\s*:\s*[a-z0-9_.-]+|^invalid input\.?$)\b/i
    const UNNAMED_CONFIRM_RE = /\b(?:are you sure\s*\?|are you sure you want to (?:continue|proceed|do this|delete(?: this| it)?|remove(?: this| it)?)\s*\??|confirm delete\??|delete this\??)\s*$/i
    const DEAD_EMPTY_RE = /^(?:no data|nothing here|no results|no items|empty|nothing to show|no records found)\.?$/i

    for (const el of document.querySelectorAll('button, a, summary, [role="button"], input[type="submit"], input[type="button"]')) {
      if (!isVisible(el)) continue
      const txt = (el.tagName === 'INPUT' ? el.value : el.innerText || '').trim().replace(/\s+/g, ' ')
      if (!txt) continue
      const lower = txt.replace(/[\s\u2190-\u21ff\u2039\u203a\u00bb\u25be\u25b8]+$/g, '').trim().toLowerCase()
      if (VAGUE_CTRL.has(lower)) {
        add('ux/vague-or-fluff-copy', 'warn',
          `Vague control label "${txt}" on ${sel(el)} — ${VAGUE_CTRL.get(lower)}.`,
          { selector: sel(el), subrule: 'vague-control', text: txt })
      }
      if (/^please\b/i.test(txt)) {
        add('ux/vague-or-fluff-copy', 'warn',
          `Unnecessary "please" in control "${txt}" on ${sel(el)}.`,
          { selector: sel(el), subrule: 'please-in-control', text: txt })
      }
      if (FLUFF_RE.test(txt)) {
        add('ux/vague-or-fluff-copy', 'warn',
          `Cutesy AI-slop copy "${txt}" on ${sel(el)}; write plain functional copy.`,
          { selector: sel(el), subrule: 'cutesy-fluff', text: txt })
      }
    }
    for (const inp of document.querySelectorAll('input[placeholder], textarea[placeholder]')) {
      if (!isVisible(inp)) continue
      const ph = (inp.getAttribute('placeholder') || '').trim()
      if (/^(?:please\s+)?(?:enter your|type here|input your|enter a valid)\b/i.test(ph)) {
        add('ux/vague-or-fluff-copy', 'warn',
          `Placeholder "${ph}" gives instructions instead of an example (e.g. "mira@acme.com").`,
          { selector: sel(inp), subrule: 'placeholder-instruction', text: ph })
      }
    }
    for (const el of document.querySelectorAll('h1, h2, h3, h4, p, [role="alert"], .error, .empty, .toast, label, small, dialog')) {
      if (!isVisible(el) || el.closest('[data-lint-output]')) continue
      let txt = ''
      for (const n of el.childNodes) if (n.nodeType === 3) txt += n.textContent
      txt = txt.trim().replace(/\s+/g, ' ')
      if (!txt || txt.length > 260) continue
      if (UNNAMED_CONFIRM_RE.test(txt)) {
        add('ux/vague-or-fluff-copy', 'error',
          `Unnamed confirmation "${txt}" — name the exact action and target (e.g., 'Delete "Q4 roadmap"?').`,
          { selector: sel(el), subrule: 'unnamed-confirm', text: txt })
      } else if (GENERIC_ERR_RE.test(txt)) {
        add('ux/vague-or-fluff-copy', 'error',
          `Generic or raw error copy "${txt}" — state what happened plainly and how to fix it.`,
          { selector: sel(el), subrule: 'generic-error', text: txt })
      } else if (DEAD_EMPTY_RE.test(txt)) {
        const box = el.closest('section, div, main, article')
        const hasAction = box ? [...box.querySelectorAll('button, a')].some(isVisible) : false
        if (!hasAction) {
          add('ux/vague-or-fluff-copy', 'warn',
            `Dead empty state "${txt}" without a next-step CTA.`,
            { selector: sel(el), subrule: 'dead-empty-state', text: txt })
        }
      } else if (FLUFF_RE.test(txt)) {
        add('ux/vague-or-fluff-copy', 'warn',
          `Cutesy AI-slop copy "${txt.slice(0, 80)}" — use plain, specific words.`,
          { selector: sel(el), subrule: 'cutesy-fluff', text: txt.slice(0, 80) })
      }
      if (/\b[a-z]{3,}\(s\)\b/i.test(txt)) {
        add('ux/vague-or-fluff-copy', 'warn',
          `Awkward "(s)" plural in "${txt.slice(0, 80)}" — use proper singular/plural wording.`,
          { selector: sel(el), subrule: 'awkward-plural', text: txt.slice(0, 80) })
      }
      if (/^clicking this button will\b/i.test(txt)) {
        add('ux/vague-or-fluff-copy', 'warn',
          `Redundant button explainer "${txt.slice(0, 80)}" — let the button label speak.`,
          { selector: sel(el), subrule: 'redundant-explainer', text: txt.slice(0, 80) })
      }
    }

    // -------------------------------------------------------------------------
    // 18. ux/terminology-and-casing-drift (@batukrskl /ux-writing)
    // -------------------------------------------------------------------------
    const visibleUiTexts = [...document.querySelectorAll('a, button, label, h1, h2, h3, nav, [role="tab"], [role="menuitem"]')]
      .filter(isVisible)
      .map((el) => (el.innerText || '').trim().replace(/\s+/g, ' '))
      .filter((t) => t.length >= 2 && t.length <= 60)
    const joinedUi = visibleUiTexts.join(' | ')
    const TERM_GROUPS = [
      { concept: 'authentication', variants: [/\bsign in\b/i, /\blog ?in\b/i] },
      { concept: 'sign-out', variants: [/\bsign out\b/i, /\blog ?out\b/i] },
      { concept: 'email', variants: [/\bemail\b/i, /\be-mail\b/i] },
      { concept: 'settings', variants: [/\bsettings\b/i, /\bpreferences\b/i] },
    ]
    for (const grp of TERM_GROUPS) {
      const hits = grp.variants.map((re) => joinedUi.match(re)?.[0]).filter(Boolean)
      if (hits.length >= 2) {
        add('ux/terminology-and-casing-drift', 'warn',
          `Terminology drift for ${grp.concept}: page mixes "${hits[0]}" and "${hits[1]}" (pick one term everywhere).`,
          { selector: 'body', subrule: 'terminology-drift', variants: hits })
      }
    }
    const MINOR = new Set(['a', 'an', 'the', 'and', 'or', 'for', 'to', 'of', 'in', 'on', 'at', 'by', 'with', 'from', 'as', 'per', 'vs'])
    const COMMON_LOWER = new Set(['all', 'new', 'add', 'save', 'delete', 'remove', 'create', 'edit', 'open', 'close', 'export', 'import', 'settings', 'changes', 'project', 'projects', 'filters', 'filter', 'search', 'account', 'profile', 'billing', 'team', 'members', 'files', 'items', 'orders', 'reports', 'overview', 'history', 'details', 'guide', 'docs', 'more', 'copy', 'reset', 'clear', 'apply', 'run', 'check', 'start', 'stop', 'now', 'only', 'models', 'tools', 'experiments', 'skills', 'resources', 'families'])
    const titleCaseCtrls = []
    const sentenceCaseCtrls = []
    for (const el of document.querySelectorAll('button, [role="tab"], nav a')) {
      if (!isVisible(el)) continue
      if (el.classList.contains('brand') || el.closest('.brand') || el.hasAttribute('data-copy-id') || el.hasAttribute('data-copy') || el.querySelector('code, kbd')) continue
      const raw = (el.innerText || '').trim()
      // Multi-line stacked controls (e.g. role + sublabel) are two separate labels, not one Title Case phrase
      if (raw.includes('\n')) continue
      const txt = raw.replace(/\s+/g, ' ')
      const words = txt.split(/\s+/).filter((w) => /^[A-Za-z][A-Za-z'-]*$/.test(w))
      if (words.length < 2 || words.length > 5) continue
      const rest = words.slice(1).filter((w) => !MINOR.has(w.toLowerCase()))
      if (rest.length === 0) continue
      const allCapRest = rest.every((w) => /^[A-Z][a-z]/.test(w))
      const allLowRest = rest.every((w) => /^[a-z]/.test(w))
      const hasCommonCap = rest.some((w) => /^[A-Z][a-z]/.test(w) && COMMON_LOWER.has(w.toLowerCase()))
      if (allCapRest && hasCommonCap) titleCaseCtrls.push(txt)
      else if (allLowRest && /^[A-Z]/.test(words[0])) sentenceCaseCtrls.push(txt)
    }
    if (titleCaseCtrls.length >= 2 && sentenceCaseCtrls.length >= 1) {
      add('ux/terminology-and-casing-drift', 'warn',
        `Mixed Title Case (${titleCaseCtrls.slice(0, 3).map((s) => `"${s}"`).join(', ')}) and Sentence case (${sentenceCaseCtrls.slice(0, 2).map((s) => `"${s}"`).join(', ')}) across controls.`,
        { selector: 'body', subrule: 'mixed-casing', titleCase: titleCaseCtrls.slice(0, 5), sentenceCase: sentenceCaseCtrls.slice(0, 5) })
    }

    const byRule = {}
    for (const f of findings) byRule[f.rule] = (byRule[f.rule] || 0) + 1

    return {
      metrics: {
        url: location.href,
        title: document.title,
        viewport: { width: window.innerWidth, height: window.innerHeight },
        colorScheme: matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
        overflowPx,
        clippedTextCount: clippedCount,
        cls: Number((clsData.total || 0).toFixed(4)),
        broadsheetScore,
        isWarmCream,
        isSerifH1,
        h1Font: h1Font.slice(0, 60),
        register: document.documentElement.dataset.register || null,
        errors: findings.filter((f) => f.severity === 'error').length,
        warnings: findings.filter((f) => f.severity === 'warn').length,
        totalFindings: findings.length,
        uniqueRulesTriggered: Object.keys(byRule).length,
      },
      byRule,
      findings,
    }
  }
  return `(${runDomUnslopAudit.toString()})()`
}

export const CLS_OBSERVER_BOOTSTRAP = `
  window.__unslopCLS = { total: 0, entries: [] };
  try {
    const obs = new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (!e.hadRecentInput) {
          window.__unslopCLS.total += e.value;
          window.__unslopCLS.entries.push({
            value: Number(e.value.toFixed(5)),
            startTime: Math.round(e.startTime),
            sources: (e.sources || []).slice(0, 3).map((s) => {
              const n = s.node;
              if (!n) return 'unknown';
              const id = n.id ? '#' + n.id : '';
              const cls = typeof n.className === 'string' && n.className.trim()
                ? '.' + n.className.trim().split(/\\s+/).slice(0, 2).join('.')
                : '';
              return (n.tagName || 'node').toLowerCase() + id + cls;
            }),
          });
        }
      }
    });
    obs.observe({ type: 'layout-shift', buffered: true });
  } catch {}
`
