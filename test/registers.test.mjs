import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'
import test from 'node:test'
import { mix } from '../src/color.mjs'
import { DEFAULTS, REGISTERS } from '../src/design.mjs'
import { HOUSE, createPalette, paletteCSS } from '../src/palette.mjs'

const root = new URL('..', import.meta.url).pathname
const read = (file) => readFileSync(join(root, file), 'utf8')
const css = read('src/manaburn.css')
const primitives = read('src/primitives.css')
const tokens = JSON.parse(read('src/tokens.json'))
const blocks = (selector) => {
  const out = []
  let from = 0
  const needle = selector + ' {'
  while ((from = css.indexOf(needle, from)) >= 0) {
    if (from === 0 || css[from - 1] === '\n') out.push(css.slice(from, css.indexOf('}', from)))
    from += needle.length
  }
  assert.ok(out.length > 0, selector)
  return out
}
const block = (selector) => blocks(selector).at(-1)
const roles = (body) => [...body.matchAll(/--mb-([a-z-]+):/g)].map(([, role]) => role)

const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

test('unqualified :root uses neutral fallback roles while editorial-ink and instrument are explicit opt-in registers', () => {
  assert.doesNotMatch(css, /:root\s*,\s*\[data-register=/, 'never attach a named register implicitly to :root')
  const neutral = block(':root')
  const editorial = block("[data-register='editorial-ink']")
  const instrument = block("[data-register='instrument']")

  // All three skin layers (neutral :root fallback, editorial-ink, instrument) share the exact same skin contract.
  assert.deepEqual(roles(neutral).sort(), roles(editorial).sort())
  assert.deepEqual(roles(instrument).sort(), roles(editorial).sort())
  for (const role of ['canvas', 'ink', 'accent', 'display', 'pill-radius', 'press-scale', 'hairline']) {
    assert.ok(roles(neutral).includes(role), role)
    assert.ok(roles(editorial).includes(role), role)
  }

  // Structure stays universal in the first :root block: spacing, motion and the field never move into a register.
  for (const role of ['space-4', 'gutter', 'row', 'tap', 'measure', 'press-time', 'ease-out', 'field-cell', 'page-fold']) {
    assert.ok(!roles(editorial).includes(role), role)
    assert.ok(!roles(instrument).includes(role), role)
  }

  // Cascade order: unqualified :root comes BEFORE both explicit opt-in registers so either wins on <html>.
  const rootPos = css.lastIndexOf('\n:root {')
  const edPos = css.indexOf("[data-register='editorial-ink'] {")
  const instPos = css.indexOf("[data-register='instrument'] {")
  assert.ok(rootPos >= 0 && rootPos < edPos && rootPos < instPos, 'explicit registers follow :root in cascade order')

  // Neutral :root must neither force editorial-ink cream/serif nor hard-lock instrument cool-slate/cobalt.
  assert.doesNotMatch(neutral, /Instrument Serif/, ':root does not force serif display')
  assert.doesNotMatch(neutral, /#ECE7DB|#F3EFE5|#D23F1E/i, ':root does not force cream paper or vermilion')
  assert.doesNotMatch(neutral, /#E6EAEF|#0047D6/i, ':root does not hard-lock instrument cool-slate or cobalt')
  assert.ok(neutral.includes("--mb-display: 'IBM Plex Sans', sans-serif;"))

  // Metadata, tokens.json, design.mjs DEFAULTS, and palette.mjs HOUSE agree 100%.
  assert.deepEqual(Object.keys(REGISTERS), ['cantrip-particles', 'teenage-engineering', 'editorial-ink', 'instrument', 'systems-schematic', 'quiet-stationery'])
  assert.doesNotMatch(REGISTERS['editorial-ink'].description, /the default/i)
  assert.equal(tokens.registers.default, null)
  assert.equal(tokens.registers.attribute, 'data-register')
  assert.equal(DEFAULTS.canvasL, tokens.colors.light.canvas)
  assert.equal(DEFAULTS.canvasD, tokens.colors.dark.canvas)
  assert.equal(DEFAULTS.surfaceL, tokens.colors.light.surface)
  assert.equal(DEFAULTS.surfaceD, tokens.colors.dark.surface)
  assert.equal(DEFAULTS.textL, tokens.colors.light.ink)
  assert.equal(DEFAULTS.textD, tokens.colors.dark.ink)
  assert.equal(DEFAULTS.accentL, tokens.colors.light.accent)
  assert.equal(DEFAULTS.accentD, tokens.colors.dark.accent)
  assert.equal(DEFAULTS.displayFace, 'sans')
  assert.equal(DEFAULTS.displayWeight, tokens.typography.display.fontWeight)
  assert.equal(`${DEFAULTS.radius}px`, tokens.radii.card)
  assert.equal(`${DEFAULTS.button}px`, tokens.radii.pill)
  assert.deepEqual(HOUSE, {
    paper: tokens.colors.light.canvas,
    ink: tokens.colors.light.ink,
    accent: tokens.colors.light.accent,
    second: tokens.colors.light['accent-secondary'],
  })

  for (const [role, light] of Object.entries(tokens.colors.light)) {
    const dark = tokens.colors.dark[role]
    assert.ok(neutral.includes(`--mb-${role}: light-dark(${light}, ${dark});`), `root ${role}`)
  }
  for (const [name, body] of [['editorial-ink', editorial], ['instrument', instrument]]) {
    for (const [role, value] of Object.entries(tokens.registers[name])) {
      const written = typeof value === 'string' ? value : `light-dark(${value.light}, ${value.dark})`
      assert.ok(body.includes(`--mb-${role}: ${written};`), `${name} ${role}`)
    }
  }
})

test('all four roots (unqualified :root, product-native, instrument, explicit editorial-ink) stay distinct and WCAG-accessible in Light and Dark', () => {
  const fromRegister = (reg, mode) => Object.fromEntries(
    Object.entries(reg).filter(([, v]) => typeof v === 'object').map(([k, v]) => [k, v[mode]]),
  )
  // Product-native stylesheet built on top of Manaburn without touching editorial-ink or instrument.
  const productNative = createPalette({ paper: '#F4F1FA', ink: '#1A1529', accent: '#6D3CE8', second: '#0D7A68' })
  const productCss = paletteCSS(productNative, ':root')
  assert.match(productCss, /^:root \{/)

  const roots = {
    unqualified: {
      light: tokens.colors.light,
      dark: tokens.colors.dark,
      display: `'${tokens.typography.display.fontFamily}', sans-serif`,
      radius: tokens.radii.card,
    },
    'product-native': {
      light: productNative.light,
      dark: productNative.dark,
      display: "'IBM Plex Mono', monospace",
      radius: '12px',
    },
    instrument: {
      light: fromRegister(tokens.registers.instrument, 'light'),
      dark: fromRegister(tokens.registers.instrument, 'dark'),
      display: tokens.registers.instrument.display,
      radius: tokens.registers.instrument['card-radius'],
    },
    'editorial-ink': {
      light: fromRegister(tokens.registers['editorial-ink'], 'light'),
      dark: fromRegister(tokens.registers['editorial-ink'], 'dark'),
      display: tokens.registers['editorial-ink'].display,
      radius: tokens.registers['editorial-ink']['card-radius'],
    },
  }

  // Neutral :root surfaces are pure achromatic grayscale (R === G === B) in both Light and Dark.
  for (const mode of ['light', 'dark']) {
    for (const role of ['canvas', 'surface', 'surface-inset', 'float', 'ink', 'muted', 'line', 'line-strong', 'cta-bg', 'cta-fg']) {
      const hex = roots.unqualified[mode][role]
      assert.equal(hex.slice(1, 3), hex.slice(3, 5), `neutral ${mode} ${role} achromatic R=G`)
      assert.equal(hex.slice(3, 5), hex.slice(5, 7), `neutral ${mode} ${role} achromatic G=B`)
    }
  }

  // All 4 roots are mutually distinct in canvas, accent and geometry/lettering.
  const lightCanvases = Object.values(roots).map(r => r.light.canvas)
  const darkCanvases = Object.values(roots).map(r => r.dark.canvas)
  const lightAccents = Object.values(roots).map(r => r.light.accent)
  assert.equal(new Set(lightCanvases).size, 4, 'all four roots have distinct light canvases')
  assert.equal(new Set(darkCanvases).size, 4, 'all four roots have distinct dark canvases')
  assert.equal(new Set(lightAccents).size, 4, 'all four roots have distinct light accents')

  // Every root clears WCAG contrast invariants across all 4 surfaces and 8%/14% hover/press washes in Light and Dark.
  for (const [name, rootDef] of Object.entries(roots)) {
    for (const mode of ['light', 'dark']) {
      const s = rootDef[mode]
      const backs = [s['surface-inset'], s.canvas, s.surface, s.float]
      const washes = [s.canvas, s.surface, s.float].flatMap(b => [mix(b, s.ink, 0.08), mix(b, s.ink, 0.14)])
      const all10 = [...backs, ...washes]
      assert.ok(backs.every(b => contrast(s.ink, b) >= 7), `${name} ${mode} ink >= 7:1`)
      assert.ok(washes.every(b => contrast(s.ink, b) >= 4.5), `${name} ${mode} ink on wash >= 4.5:1`)
      assert.ok(all10.every(b => contrast(s.muted, b) >= 4.5), `${name} ${mode} muted >= 4.5:1`)
      assert.ok(all10.every(b => contrast(s['accent-text'], b) >= 4.5), `${name} ${mode} accent-text >= 4.5:1`)
      assert.ok(backs.every(b => contrast(s.accent, b) >= 3), `${name} ${mode} accent >= 3:1`)
      assert.ok(backs.every(b => contrast(s['accent-secondary'], b) >= 4.5), `${name} ${mode} accent-secondary >= 4.5:1`)
      assert.ok(contrast(s['cta-fg'], s['cta-bg']) >= 4.5, `${name} ${mode} cta >= 4.5:1`)
      assert.ok(all10.every(b => contrast(s['line-strong'], b) >= 3), `${name} ${mode} line-strong >= 3:1`)
    }
  }
})

test('the instrument register is vivid and high contrast in Light and Dark', () => {
  const r = tokens.registers.instrument
  for (const mode of ['light', 'dark']) {
    for (const ground of ['canvas', 'surface']) {
      assert.ok(contrast(r.ink[mode], r[ground][mode]) >= 12, `${mode} ink on ${ground}`)
      assert.ok(contrast(r.muted[mode], r[ground][mode]) >= 4.5, `${mode} muted on ${ground}`)
      assert.ok(contrast(r['accent-text'][mode], r[ground][mode]) >= 4.5, `${mode} accent text on ${ground}`)
      assert.ok(contrast(r.ink[mode], r[ground][mode]) > contrast(tokens.registers['editorial-ink'].ink[mode], tokens.registers['editorial-ink'][ground][mode]), `${mode} ${ground} is higher contrast than editorial ink`)
    }
    assert.ok(contrast(r['cta-fg'][mode], r['cta-bg'][mode]) >= 4.5, `${mode} call to action`)
  }
  assert.notEqual(r.display, tokens.registers['editorial-ink'].display)
})

test('the page shell keeps the quiet footer below the fold, even on a short page', () => {
  assert.match(css, /:root \{\s*color-scheme: light dark;[^}]*--mb-page-fold: 100dvh;/)
  const shell = primitives.slice(primitives.indexOf('.mb-page {'), primitives.indexOf('}', primitives.indexOf('.mb-page {')))
  assert.match(shell, /display: flex;/)
  assert.match(shell, /flex-direction: column;/)
  assert.match(shell, /min-block-size: 100dvh;/)
  assert.match(primitives, /\.mb-page > \.mb-page-main \{\s*flex: 1 0 auto;\s*min-block-size: var\(--mb-page-fold, 100dvh\);/)
  // The library reserves its own first screen, so the shared footer always starts below it.
  const library = read('kit/library/index.html')
  assert.ok(library.indexOf('<!-- shell:footer -->') > library.indexOf('id="library-panel"'))
  assert.match(read('kit/library/library.css'), /\.layout \{ min-height: calc\(100dvh - var\(--top\)\);/)
})

// Showcase art (the rider, the atlas and print studies, example products) is a
// docs-site specimen. Nothing in the published package may carry or point at it.
test('the published package ships no showcase illustrations or photography', () => {
  const pkg = JSON.parse(read('package.json'))
  const walk = (path) => statSync(join(root, path)).isDirectory()
    ? readdirSync(join(root, path)).flatMap((name) => walk(join(path, name)))
    : [path]
  const files = pkg.files.flatMap(walk)
  const images = files.filter((file) => ['.webp', '.png', '.jpg', '.jpeg', '.avif', '.gif', '.mp4', '.webm'].includes(extname(file)))
  assert.deepEqual(images, [])
  assert.deepEqual(files.filter((file) => extname(file) === '.svg').sort(), ['src/manaburn.svg', 'src/mark-dark.svg', 'src/mark.svg'])
  for (const file of files.filter((f) => ['.css', '.mjs', '.js', '.json', '.md'].includes(extname(f)))) {
    assert.doesNotMatch(read(file), /atlas\/art|rider-(day|night)|folio(-night)?\.webp|instrument\.webp|press\/plates|\.webp\b/, file)
  }
  for (const target of Object.values(pkg.exports)) assert.doesNotMatch(target, /\/(?:kit|atlas|press|examples|library|dist)\//, target)
})

test('each illustrated plate pairs reading ink with its own high-contrast field in both themes', () => {
  for (const name of ['alpine', 'grove', 'orchid']) {
    const pair = block(`[data-mb-pair="${name}"]`)
    const [field, figure, spot] = [...pair.matchAll(/light-dark\((#[\da-f]{6}), (#[\da-f]{6})\)/gi)]
    for (const theme of [1,2]) {
      assert.ok(contrast(figure[theme], field[theme]) >= 7, name)
      assert.notEqual(spot[theme], figure[theme])
    }
  }
})
