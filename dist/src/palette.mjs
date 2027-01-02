/**
 * Your own palette, safe to read. Pick four colors; get every Manaburn role for
 * Light and Dark, with contrast solved instead of hoped for.
 *
 *   const palette = createPalette({ paper: '#F6E7C8', ink: '#2B1A3D', accent: '#E0457B', second: '#1F7A6B' })
 *   paletteCSS(palette)                      // a stylesheet to ship
 *   const store = createPaletteStore()       // live on this page, remembered, shared by tabs
 *   store.set({ ...palette.seeds, accent: '#0A7F5A' })
 *
 * Dark is not an inversion. Ink becomes the paper, paper becomes the ink, and the
 * two accents keep their hue. Pass `dark: { paper, ink, accent, second }` to choose it yourself.
 */
import { contrast, hex, luminance, mix } from './color.mjs'

export const PALETTE_KEY = 'manaburn.palette'
export const SEEDS = Object.freeze(['paper', 'ink', 'accent', 'second'])
/** The house colors, as four seeds. */
export const HOUSE = Object.freeze({ paper: '#F5F5F5', ink: '#171717', accent: '#0E6E6B', second: '#3A51A3' })
/** What each role must clear on all four surfaces. muted, accent-text and line-strong also clear it on their hover and press washes. accent-secondary is a color someone picked, so it moves only if it fails at rest; --mb-viz-secondary is its wash-safe twin. */
export const TARGETS = Object.freeze({ ink: 7, muted: 4.5, 'line-strong': 3, accent: 3, 'accent-text': 4.5, 'accent-secondary': 4.5 })
/** Minimum contrast for structural hairlines against all four surfaces. */
export const LINE_TARGET = 1.35
/** Connectors and axes in a schematic: quieter than a mark, always visible. */
export const WIRE_TARGET = 2

const WASH_SAFE = new Set(['muted', 'line-strong', 'accent-text'])
/** Status hues as [on light, on dark]. They match --mb-viz-* in manaburn.css. */
export const STATUS = Object.freeze({
  positive: Object.freeze(['#005832', '#5FD08F']), caution: Object.freeze(['#6F4000', '#F0B35A']), danger: Object.freeze(['#9D0104', '#FF9B91']),
})
/** Each paired token, and the role that lends it a hue. */
export const PAIRS = Object.freeze({ signal: 'accent', ok: 'viz-positive', warn: 'viz-caution', bad: 'viz-danger' })
/** Series, status and label roles for charts and diagrams, in both themes. */
const VIZ_ROLES = Object.freeze(['primary', 'primary-ink', 'secondary', 'positive', 'caution', 'danger', 'wire', 'label-muted'].map(name => `viz-${name}`))
/** The status hue tinted into a card, and how much of it stays in the words on top. */
export const PAIR_MIX = Object.freeze({ bg: .14, fg: .6 })

const COLOR_ROLES = Object.freeze([
  'canvas', 'surface', 'surface-inset', 'float',
  'ink', 'muted', 'line', 'line-strong',
  'accent', 'accent-text', 'accent-secondary', 'cta-bg', 'cta-fg',
])
const FLOAT_LAYERS = Object.freeze([[40, 80, 0.56], [20, 40, 0.67], [10, 20, 0.78], [5, 10, 0.89], [2.5, 5, 1]])

// ---- OKLCH, so a lighter red is still that red ------------------------------
const linear = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4
const gamma = v => v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055
export function toLch(value) {
  const [r, g, b] = [1, 3, 5].map(i => linear(parseInt(value.slice(i, i + 2), 16) / 255))
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b)
  const m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b)
  const s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b)
  const a = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, z = .0259040371 * l + .7827717662 * m - .808675766 * s
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, Math.hypot(a, z), Math.atan2(z, a)]
}
const channels = (L, C, h) => {
  const a = C * Math.cos(h), b = C * Math.sin(h)
  const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3
  return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s]
}
const fits = rgb => rgb.every(v => v > -.0005 && v < 1.0005)
const fromLchRgb = (L, C, h) => {
  L = Math.min(1, Math.max(0, L))
  let lo = 0, hi = C
  if (!fits(channels(L, C, h))) { for (let i = 0; i < 18; i++) { const mid = (lo + hi) / 2; fits(channels(L, mid, h)) ? lo = mid : hi = mid } C = lo }
  return channels(L, C, h).map(v => Math.round(255 * gamma(Math.min(1, Math.max(0, v)))))
}
const rgbHex = rgb => `#${rgb.map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`
const rgbLum = rgb => {
  const r = rgb[0] / 255, g = rgb[1] / 255, b = rgb[2] / 255
  return 0.2126 * (r <= 0.03928 ? r / 12.92 : ((r + 0.055) / 1.055) ** 2.4)
    + 0.7152 * (g <= 0.03928 ? g / 12.92 : ((g + 0.055) / 1.055) ** 2.4)
    + 0.0722 * (b <= 0.03928 ? b / 12.92 : ((b + 0.055) / 1.055) ** 2.4)
}
/** Nearest printable color: keep lightness and hue, give up only as much chroma as needed. */
export function fromLch(L, C, h) { return rgbHex(fromLchRgb(L, C, h)) }

const clearsLum = (lum, backLums, ratio) => {
  for (let i = 0; i < backLums.length; i++) {
    const b = backLums[i], hi = lum > b ? lum : b, lo = lum > b ? b : lum
    if ((hi + .05) / (lo + .05) < ratio) return false
  }
  return true
}
function solveLum(color, backLums, ratio) {
  if (clearsLum(luminance(color), backLums, ratio)) return color
  const [L, C, h] = toLch(color)
  for (let step = .004; step <= 1; step += .004) for (const next of [L - step, L + step]) {
    if (next < 0 || next > 1) continue
    const rgb = fromLchRgb(next, C, h)
    if (clearsLum(rgbLum(rgb), backLums, ratio)) return rgbHex(rgb)
  }
  if (clearsLum(0, backLums, ratio)) return '#000000'
  if (clearsLum(1, backLums, ratio)) return '#FFFFFF'
  return null
}
/** Walk a color lighter and darker at once; the first shade that clears every background wins. */
export function solve(color, backs, ratio) {
  return solveLum(color, backs.map(luminance), ratio)
}

/** Four-role OKLCH surface hierarchy (recessed inset, page canvas, flat card surface, elevated float). */
export function surfaceLadder(paper) {
  const [L, C, h] = toLch(paper)
  if (L < .5) {
    // OKLCH L < 0.14 quantizes to #000000 in 8-bit sRGB; clamp the lift floor so pure black separates cleanly.
    const base = Math.max(.155, L)
    const surface = fromLch(base + .04, C * .95, h)
    const surfaceL = toLch(surface)[0]
    let fltL = base + .09, flt = fromLch(fltL, C * .65, h)
    while ((toLch(flt)[0] - surfaceL < .04 || contrast(flt, surface) < 1.12) && fltL < .9) {
      fltL += .004
      flt = fromLch(fltL, C * .65, h)
    }
    return {
      'surface-inset': fromLch(Math.max(0, L - .028), C * 1.05, h),
      canvas: paper,
      surface,
      float: flt,
    }
  }
  if (L > .965) {
    return {
      'surface-inset': fromLch(L - .04, C * .92, h),
      canvas: paper,
      surface: fromLch(L - .02, C * .8, h),
      float: fromLch(Math.min(1, L + .015), C * .5, h),
    }
  }
  const surfL = Math.min(.99, L + .024)
  return {
    'surface-inset': fromLch(Math.max(.05, L - .02), C * .92, h),
    canvas: paper,
    surface: fromLch(surfL, C * .8, h),
    float: fromLch(Math.min(1, surfL + .024), C * .65, h),
  }
}

const fmtAlpha = n => Number(n.toFixed(3))
/** Five-layer geometric shadow for floating layers only (cards stay flat via --mb-shadow: none). */
export function floatShadow(isDark) {
  const base = isDark ? .42 : .14
  return FLOAT_LAYERS.map(([y, blur, scale]) => `0 ${y}px ${blur}px rgb(0 0 0 / ${fmtAlpha(base * scale)})`).join(', ')
}
/** Paired light-dark() shadow declaration value for floating layers with zero raw hex colors. */
export function floatShadowCSS(lightIsDark = false, darkIsDark = true) {
  const aL = lightIsDark ? .42 : .14, aD = darkIsDark ? .42 : .14
  return FLOAT_LAYERS.map(([y, blur, scale]) =>
    `0 ${y}px ${blur}px light-dark(rgb(0 0 0 / ${fmtAlpha(aL * scale)}), rgb(0 0 0 / ${fmtAlpha(aD * scale)}))`
  ).join(', ')
}

const surfacesOf = set => [set['surface-inset'] ?? set.canvas, set.canvas, set.surface, set.float ?? set.surface]
/** Each background as it rests, hovered (8% ink) and pressed (14% ink). */
const washed = (backs, ink) => backs.flatMap(back => [back, mix(back, ink, .08), mix(back, ink, .14)])

/** Chart, status and paired roles on top of a solved set of surfaces and text. */
function craftRoles(set, isDark) {
  const backs = surfacesOf(set), everywhere = washed(backs, set.ink)
  const out = {
    'viz-primary': set.accent,
    'viz-primary-ink': set['accent-text'],
    'viz-secondary': solve(set['accent-secondary'], everywhere, 4.5),
    ...Object.fromEntries(Object.entries(STATUS).map(([name, hues]) => [`viz-${name}`, solve(hues[+isDark], everywhere, 4.5)])),
    'viz-wire': solve(mix(set.canvas, set['line-strong'], .8), backs, WIRE_TARGET),
    'viz-label-muted': set.muted,
  }
  for (const [name, role] of Object.entries(PAIRS)) {
    const hue = out[role] ?? set[role], text = name === 'signal' ? set['accent-text'] : hue
    // On a mid-tone card a full tint leaves no room for words once pressed. Tint less until it does.
    let tint = PAIR_MIX.bg, bg, fg
    do {
      bg = mix(set.surface, hue, Math.max(0, tint))
      fg = solve(mix(set.ink, text, PAIR_MIX.fg), washed([bg], set.ink), 4.5)
    } while (!fg && (tint -= .02) > -.02)
    out[`${name}-bg`] = bg
    out[`${name}-fg`] = fg ?? set.ink
  }
  return out
}

/** OKLCH lightness-stepped hairline with guaranteed >= minRatio contrast across all 4 surfaces. */
function solveHairline(ladder, backLums, isDark, minRatio = LINE_TARGET) {
  const list = [ladder['surface-inset'], ladder.canvas, ladder.surface, ladder.float]
  const [cL, cC, cH] = toLch(ladder.canvas)
  const [fL] = toLch(ladder.float)
  const ls = list.map(s => toLch(s)[0])
  const minL = Math.min(...ls), maxL = Math.max(...ls)
  const chroma = Math.min(.035, cC * .7)
  if (isDark) {
    const step = Math.max(.03, (fL - cL) / 2)
    const startL = Math.min(.85, maxL + 2 * step)
    for (let L = startL; L <= .95; L += .008) {
      const rgb = fromLchRgb(L, chroma, cH)
      if (clearsLum(rgbLum(rgb), backLums, minRatio)) return rgbHex(rgb)
    }
    return solveLum(fromLch(startL, chroma, cH), backLums, minRatio) ?? '#FFFFFF'
  }
  const startL = Math.max(.1, minL - .095)
  for (let L = startL; L >= .05; L -= .008) {
    const rgb = fromLchRgb(L, chroma, cH)
    if (clearsLum(rgbLum(rgb), backLums, minRatio)) return rgbHex(rgb)
  }
  return solveLum(fromLch(startL, chroma, cH), backLums, minRatio) ?? '#000000'
}

/** Four seeds to the full 4-surface, wash-safe role set for one theme. */
function roles(seeds) {
  let ladder = surfaceLadder(seeds.paper)
  let backs = [ladder['surface-inset'], ladder.canvas, ladder.surface, ladder.float]
  let backLums = backs.map(luminance)
  const canSolveAll = (b, inkColor) => {
    if (!inkColor) return false
    const wbLums = washed(b, inkColor).map(luminance)
    if (!clearsLum(luminance(inkColor), wbLums, 4.5)) return false
    return clearsLum(0, wbLums, 4.5) || clearsLum(1, wbLums, 4.5)
  }
  let ink = solveLum(seeds.ink, backLums, TARGETS.ink)
  // Mid greys can't carry 7:1 text or 4.5:1 wash text in either direction. Move the paper, least first.
  const [initL, initC, initH] = toLch(seeds.paper), away = initL >= .5 ? .01 : -.01
  for (let guard = 0; guard < 100 && !canSolveAll(backs, ink); guard++) {
    const [now] = toLch(ladder.canvas)
    const nextL = Math.min(1, Math.max(0, now + away))
    ladder = surfaceLadder(fromLch(nextL, initC, initH))
    backs = [ladder['surface-inset'], ladder.canvas, ladder.surface, ladder.float]
    backLums = backs.map(luminance)
    ink = solveLum(seeds.ink, backLums, TARGETS.ink)
    if (nextL <= 0 || nextL >= 1) break
  }
  if (!canSolveAll(backs, ink)) {
    ladder = surfaceLadder(initL >= .5 ? '#FFFFFF' : '#000000')
    backs = [ladder['surface-inset'], ladder.canvas, ladder.surface, ladder.float]
    backLums = backs.map(luminance)
    ink = solveLum(seeds.ink, backLums, TARGETS.ink) ?? (initL >= .5 ? '#000000' : '#FFFFFF')
  }
  const { canvas, surface, float: flt } = ladder, inset = ladder['surface-inset']
  // Interactive .mb-lit hover and press washes paint over every surface, wells included.
  const allLums = washed(backs, ink).map(luminance)
  const on = (role, color) => solveLum(color, WASH_SAFE.has(role) ? allLums : backLums, TARGETS[role])
  const isDark = toLch(canvas)[0] < .5
  const set = {
    inset,
    canvas,
    surface,
    'surface-inset': inset,
    float: flt,
    ink,
    muted: on('muted', mix(ink, canvas, .36)),
    line: solveHairline(ladder, backLums, isDark, LINE_TARGET),
    'line-strong': on('line-strong', mix(canvas, ink, .46)),
    accent: on('accent', seeds.accent),
    'accent-text': on('accent-text', seeds.accent),
    'accent-secondary': on('accent-secondary', seeds.second),
    'cta-bg': ink,
    'cta-fg': contrast(surface, ink) >= contrast(canvas, ink) ? surface : canvas,
    'wash-hover': mix(surface, ink, .08),
    'wash-press': mix(surface, ink, .14),
    shadow: 'none',
    'shadow-float': floatShadow(isDark),
  }
  return { ...set, ...craftRoles(set, isDark) }
}

/** What those four colors become after dark. */
export function nightOf({ paper, ink, accent, second }) {
  const [, paperC, paperH] = toLch(paper), [inkL, inkC, inkH] = toLch(ink)
  const glow = color => { const [L, C, h] = toLch(color); return fromLch(Math.min(.86, Math.max(.7, L + .06)), C, h) }
  // A dark page printed in pale ink is already the night; flip it only when it was a day.
  return inkL > .6 && toLch(paper)[0] < .5 ? { paper, ink, accent, second } : {
    paper: fromLch(.185, Math.min(.055, inkC * .8), inkH), ink: fromLch(.94, Math.min(.035, paperC), paperH), accent: glow(accent), second: glow(second),
  }
}

const clean = (given, base) => Object.fromEntries(SEEDS.map(name => [name, hex(given?.[name]) ?? base[name]]))
export function createPalette(given = HOUSE) {
  const seeds = clean(given, HOUSE), chosen = given?.dark ? clean(given.dark, nightOf(seeds)) : null, night = chosen ?? nightOf(seeds)
  const light = roles(seeds), dark = roles(night), moved = []
  for (const [theme, want, got] of [['light', seeds, light], ['dark', night, dark]]) {
    for (const [seed, role] of [['paper', 'canvas'], ['ink', 'ink'], ['accent', 'accent'], ['second', 'accent-secondary']]) {
      if (want[seed] !== got[role]) moved.push({ theme, seed, role, from: want[seed], to: got[role], target: TARGETS[role] ?? TARGETS.ink })
    }
  }
  return Object.freeze({ seeds: chosen ? { ...seeds, dark: chosen } : seeds, night, light, dark, moved, code: encodePalette(chosen ? { ...seeds, dark: chosen } : seeds) })
}

/** The lowest contrast of each role across all four surfaces (and 8%/14% washes for wash-safe roles), in both themes. */
export function auditPalette(palette) {
  return ['light', 'dark'].flatMap(theme => {
    const set = palette[theme], backs = surfacesOf(set), allBacks = washed(backs, set.ink)
    return [...Object.entries(TARGETS).map(([role, target]) => ({
      theme, role, target,
      ratio: Math.min(...(WASH_SAFE.has(role) ? allBacks : backs).map(back => contrast(set[role], back))),
    })),
    { theme, role: 'cta-fg', target: 4.5, ratio: contrast(set['cta-fg'], set['cta-bg']) }].map(row => ({ ...row, ok: row.ratio >= row.target }))
  })
}

/** Full 4-surface, 8%/14% interactive wash, hairline, chart, paired-token and dark-float elevation audit for both themes. */
export function auditSurfaces(palette) {
  return ['light', 'dark'].flatMap(theme => {
    const set = palette[theme]
    const backs = surfacesOf(set), allBacks = washed(backs, set.ink)
    const least = (role, on) => Math.min(...on.map(back => contrast(set[role], back)))
    const rows = [
      ...Object.entries(TARGETS).map(([role, target]) => ({
        theme, role, target,
        ratio: least(role, WASH_SAFE.has(role) ? allBacks : backs),
      })),
      { theme, role: 'line', target: LINE_TARGET, ratio: least('line', backs) },
      { theme, role: 'cta-fg', target: 4.5, ratio: contrast(set['cta-fg'], set['cta-bg']) },
      { theme, role: 'viz-primary', target: 3, ratio: least('viz-primary', backs) },
      { theme, role: 'viz-wire', target: WIRE_TARGET, ratio: least('viz-wire', backs) },
      ...['viz-primary-ink', 'viz-secondary', 'viz-positive', 'viz-caution', 'viz-danger', 'viz-label-muted']
        .map(role => ({ theme, role, target: 4.5, ratio: least(role, allBacks) })),
      ...Object.keys(PAIRS).map(name => ({ theme, role: `${name}-fg`, target: 4.5, ratio: least(`${name}-fg`, washed([set[`${name}-bg`]], set.ink)) })),
    ].map(row => ({ ...row, ok: row.ratio >= row.target }))
    if (toLch(set.canvas)[0] < .5) {
      const ratio = contrast(set.float ?? set.surface, set.surface)
      const deltaL = toLch(set.float ?? set.surface)[0] - toLch(set.surface)[0]
      rows.push({ theme, role: 'float', target: 1.12, ratio, deltaL, ok: ratio >= 1.12 && deltaL >= .04 })
    }
    return rows
  })
}

/** Declarations for any selector. Chart, status, figure, field, spot, wash and float-shadow roles follow along. */
export function paletteCSS(palette, selector = ':root') {
  const pair = role => `light-dark(${palette.light[role]}, ${palette.dark[role]})`
  const lines = [...COLOR_ROLES, ...VIZ_ROLES, ...Object.keys(PAIRS).flatMap(name => [`${name}-bg`, `${name}-fg`])].map(role => `  --mb-${role}: ${pair(role)};`)
  const shadowFloat = floatShadowCSS(toLch(palette.light.canvas)[0] < .5, toLch(palette.dark.canvas)[0] < .5)
  lines.push(
    '  --mb-inset: var(--mb-surface-inset);',
    '  --mb-viz-track: color-mix(in srgb, var(--mb-ink) 8%, transparent);',
    '  --mb-viz-hatch: color-mix(in srgb, var(--mb-ink) 34%, transparent);',
    '  --mb-wash-hover: color-mix(in srgb, var(--mb-ink) 8%, transparent);',
    '  --mb-wash-press: color-mix(in srgb, var(--mb-ink) 14%, transparent);',
    `  --mb-shadow-float: ${shadowFloat};`,
    `  --mb-field: ${pair('canvas')};`,
    `  --mb-figure: ${pair('ink')};`,
    `  --mb-spot: ${pair('accent')};`,
    '  --mb-hairline: var(--mb-stroke) solid var(--mb-line);',
  )
  return `${selector} {\n${lines.join('\n')}\n}`
}

/** `F6E7C8-2B1A3D-E0457B-1F7A6B`, with `~` before a dark side of your own. Short enough for a link. */
export function encodePalette(seeds) {
  const side = set => SEEDS.map(name => hex(set[name]).slice(1)).join('-')
  return side(seeds) + (seeds.dark ? `~${side(seeds.dark)}` : '')
}
export function decodePalette(code) {
  const sides = String(code ?? '').split('~').map(side => side.split('-').map(hex))
  if (sides.length > 2 || sides.some(side => side.length !== 4 || side.includes(undefined))) return null
  const [day, dark] = sides.map(side => Object.fromEntries(SEEDS.map((name, i) => [name, side[i]])))
  return dark ? { ...day, dark } : day
}

// Outranks a palette or register set on the root; wrappers inside the page keep their own.
const EVERYWHERE = ':root:root'
/**
 * One palette for the whole site. Load palette-init.js in <head> so a remembered
 * choice is there on the first frame. `data-mb-dye` on the root tells canvases to repaint.
 */
export function createPaletteStore(env = window) {
  const doc = env.document, root = doc.documentElement, listeners = new Set(), life = new env.AbortController()
  const sheet = doc.mbPaletteSheet ??= new env.CSSStyleSheet()
  let palette = null
  function show(seeds) {
    palette = seeds ? createPalette(seeds) : null
    sheet.replaceSync(palette ? paletteCSS(palette, EVERYWHERE) : '')
    if (!doc.adoptedStyleSheets.includes(sheet)) doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet]
    if (palette) root.dataset.mbDye = palette.code; else delete root.dataset.mbDye
  }
  const saved = value => { try { return decodePalette(JSON.parse(value)?.code) } catch { return null } }
  try { show(saved(env.localStorage.getItem(PALETTE_KEY))) } catch { show(null) }
  const tell = () => listeners.forEach(listener => listener(palette))
  env.addEventListener('storage', ({ key, newValue }) => { if (key === PALETTE_KEY || key === null) { show(saved(newValue)); tell() } }, { signal: life.signal })
  return {
    /** The palette in use, or null for the house colors. */
    get palette() { return palette },
    /** `remember: false` previews without saving. */
    set(seeds, { remember = true } = {}) {
      show(seeds)
      if (remember) try { env.localStorage.setItem(PALETTE_KEY, JSON.stringify({ code: palette.code, css: paletteCSS(palette, EVERYWHERE) })) } catch { /* this visit only */ }
      tell()
    },
    clear() { show(null); try { env.localStorage.removeItem(PALETTE_KEY) } catch { /* this visit only */ } tell() },
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener) },
    destroy() { life.abort(); listeners.clear() },
  }
}
