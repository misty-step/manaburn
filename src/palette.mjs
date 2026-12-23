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
import { contrast, hex, mix } from './color.mjs'

export const PALETTE_KEY = 'manaburn.palette'
export const SEEDS = Object.freeze(['paper', 'ink', 'accent', 'second'])
/** The house colors, as four seeds. */
export const HOUSE = Object.freeze({ paper: '#ECE7DB', ink: '#1B1A16', accent: '#D23F1E', second: '#2F4FC4' })
/** What each role must clear against both the page and a card. */
export const TARGETS = Object.freeze({ ink: 7, muted: 4.5, 'line-strong': 3, accent: 3, 'accent-text': 4.5, 'accent-secondary': 4.5 })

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
/** Nearest printable color: keep lightness and hue, give up only as much chroma as needed. */
export function fromLch(L, C, h) {
  L = Math.min(1, Math.max(0, L))
  let lo = 0, hi = C
  if (!fits(channels(L, C, h))) { for (let i = 0; i < 18; i++) { const mid = (lo + hi) / 2; fits(channels(L, mid, h)) ? lo = mid : hi = mid } C = lo }
  return `#${channels(L, C, h).map(v => Math.round(255 * gamma(Math.min(1, Math.max(0, v)))).toString(16).padStart(2, '0')).join('').toUpperCase()}`
}

const clears = (color, backs, ratio) => backs.every(back => contrast(color, back) >= ratio)
/** Walk a color lighter and darker at once; the first shade that clears every background wins. */
export function solve(color, backs, ratio) {
  if (clears(color, backs, ratio)) return color
  const [L, C, h] = toLch(color)
  for (let step = .004; step <= 1; step += .004) for (const next of [L - step, L + step]) {
    if (next < 0 || next > 1) continue
    const shade = fromLch(next, C, h)
    if (clears(shade, backs, ratio)) return shade
  }
  return ['#000000', '#FFFFFF'].find(end => clears(end, backs, ratio)) ?? null
}
const cardOn = paper => { const [L, C, h] = toLch(paper); return fromLch(L > .965 ? L - .022 : L + (L < .4 ? .035 : .024), C * .8, h) }

/** Four seeds to eleven roles, for one theme. */
function roles(seeds) {
  let canvas = seeds.paper, surface = cardOn(canvas), ink = solve(seeds.ink, [canvas, surface], TARGETS.ink)
  // Mid greys can't carry 7:1 text in either direction. Move the paper, least first.
  for (const [L, C, h] = toLch(seeds.paper), away = L >= .5 ? .01 : -.01; !ink;) {
    const [now] = toLch(canvas); canvas = fromLch(now + away, C, h); surface = cardOn(canvas); ink = solve(seeds.ink, [canvas, surface], TARGETS.ink)
    if (now <= 0 || now >= 1) break
  }
  const backs = [canvas, surface], on = (role, color, more = []) => solve(color, [...backs, ...more], TARGETS[role])
  // Table heads, hovered rows and side panels tint the paper a little. Quiet words are read there too.
  const tints = backs.map(back => mix(back, ink, .05))
  return {
    canvas, surface, ink, muted: on('muted', mix(ink, canvas, .36), tints), line: mix(canvas, ink, .17), 'line-strong': on('line-strong', mix(canvas, ink, .46), tints),
    accent: on('accent', seeds.accent), 'accent-text': on('accent-text', seeds.accent, tints), 'accent-secondary': on('accent-secondary', seeds.second),
    'cta-bg': ink, 'cta-fg': contrast(surface, ink) >= contrast(canvas, ink) ? surface : canvas,
  }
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

/** The lowest contrast of each role against the page and a card, in both themes. */
export function auditPalette(palette) {
  return ['light', 'dark'].flatMap(theme => {
    const set = palette[theme], backs = [set.canvas, set.surface]
    return [...Object.entries(TARGETS).map(([role, target]) => ({ theme, role, target, ratio: Math.min(...backs.map(back => contrast(set[role], back))) })),
      { theme, role: 'cta-fg', target: 4.5, ratio: contrast(set['cta-fg'], set['cta-bg']) }].map(row => ({ ...row, ok: row.ratio >= row.target }))
  })
}

/** Declarations for any selector. Paired figure, field and spot inks follow along. */
export function paletteCSS(palette, selector = ':root') {
  const pair = role => `light-dark(${palette.light[role]}, ${palette.dark[role]})`
  const lines = Object.keys(palette.light).map(role => `  --mb-${role}: ${pair(role)};`)
  lines.push(`  --mb-field: ${pair('canvas')};`, `  --mb-figure: ${pair('ink')};`, `  --mb-spot: ${pair('accent')};`, '  --mb-hairline: var(--mb-stroke) solid var(--mb-line);')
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
