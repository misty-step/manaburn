import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { performance } from 'node:perf_hooks'
import { test } from 'node:test'
import { contrast, mix } from '../src/color.mjs'
import { ACCENTS } from '../src/design.mjs'
import { auditPalette, auditSurfaces, createPalette, HOUSE, LINE_TARGET, paletteCSS, toLch } from '../src/palette.mjs'

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8')
const tokens = JSON.parse(read('src/tokens.json'))

const any = seed => {
  let s = seed
  return () => `#${Math.floor((s = s * 16807 % 2147483647) / 2147483647 * 0xFFFFFF).toString(16).padStart(6, '0').toUpperCase()}`
}

const ADVERSARIAL = [
  HOUSE,
  { paper: '#FFFFFF', ink: '#000000', accent: '#D23F1E', second: '#2F4FC4' },
  { paper: '#000000', ink: '#FFFFFF', accent: '#E85B3A', second: '#7EA2FF' },
  { paper: '#808080', ink: '#808080', accent: '#808080', second: '#808080' },
  { paper: '#FFFFFF', ink: '#FFFFFF', accent: '#FFFFFF', second: '#FFFFFF' },
  { paper: '#000000', ink: '#000000', accent: '#000000', second: '#000000' },
  { paper: '#DCFF00', ink: '#0A0A0A', accent: '#5B12F0', second: '#C2185B' },
  { paper: '#ECE7DB', ink: '#1B1A16', accent: '#F4B8C8', second: '#FFF59D' },
  { paper: '#FF00FF', ink: '#111111', accent: '#00FF00', second: '#00FFFF' },
  { paper: '#101010', ink: '#F0F0F0', accent: '#FF3300', second: '#33AAFF' },
  { paper: '#777777', ink: '#666666', accent: '#888888', second: '#999999' },
  { paper: '#050505', ink: '#EEEEEE', accent: '#FF8800', second: '#00CCFF', dark: { paper: '#000000', ink: '#FFFFFF', accent: '#FFAA00', second: '#66DDFF' } },
  { paper: '#FBFBFB', ink: '#121212', accent: '#E03030', second: '#2060D0' },
  { paper: '#080808', ink: '#090909', accent: '#0A0A0A', second: '#0B0B0B' },
  { paper: '#F2F2F2', ink: '#F0F0F0', accent: '#EEEEEE', second: '#ECECEC' },
  { paper: '#FF0000', ink: '#00FF00', accent: '#0000FF', second: '#FFFF00' },
  { paper: '#333333', ink: '#CCCCCC', accent: '#AA5500', second: '#0055AA' },
  { paper: '#505050', ink: '#555555', accent: '#5A5A5A', second: '#606060' },
  { paper: '#909090', ink: '#858585', accent: '#757575', second: '#656565' },
  { paper: '#010101', ink: '#FEFEFE', accent: '#FF0055', second: '#00FFAA' },
  { paper: '#FDFDFD', ink: '#020202', accent: '#FFE600', second: '#00E5FF' },
  { paper: '#201030', ink: '#E8E0F0', accent: '#D0A0FF', second: '#A0FFE0' },
  { paper: '#E8D8C0', ink: '#2A1808', accent: '#F0C080', second: '#C0E0F0' },
  { paper: '#121212', ink: '#E0E0E0', accent: '#222222', second: '#1A1A1A' },
]

function assertSurfaceInvariants(id, set) {
  const backs = [set['surface-inset'], set.canvas, set.surface, set.float]
  const washes = [set.canvas, set.surface, set.float].flatMap(b => [mix(b, set.ink, .08), mix(b, set.ink, .14)])
  const all10 = [...backs, ...washes]

  // 1. 4-surface static contrast
  assert.ok(backs.every(b => contrast(set.ink, b) >= 7), `${id}: ink < 7:1 on 4 surfaces`)
  assert.ok(backs.every(b => contrast(set.accent, b) >= 3), `${id}: accent < 3:1 on 4 surfaces`)
  assert.ok(backs.every(b => contrast(set['accent-secondary'], b) >= 4.5), `${id}: accent-secondary < 4.5:1 on 4 surfaces`)
  assert.ok(contrast(set['cta-fg'], set['cta-bg']) >= 4.5, `${id}: cta-fg < 4.5:1 on cta-bg`)

  // 2. Interactive 8% hover / 14% press wash WCAG AA across canvas, surface, float
  assert.ok(washes.every(b => contrast(set.ink, b) >= 4.5), `${id}: ink < 4.5:1 on wash`)
  assert.ok(all10.every(b => contrast(set.muted, b) >= 4.5), `${id}: muted < 4.5:1 on 4 surfaces + washes`)
  assert.ok(all10.every(b => contrast(set['accent-text'], b) >= 4.5), `${id}: accent-text < 4.5:1 on 4 surfaces + washes`)
  assert.ok(all10.every(b => contrast(set['line-strong'], b) >= 3), `${id}: line-strong < 3:1 on 4 surfaces + washes`)

  // 3. Crisp hairlines >= 1.35:1 across all 4 surfaces
  assert.ok(backs.every(b => contrast(set.line, b) >= LINE_TARGET), `${id}: line < 1.35:1 on 4 surfaces`)

  // 4. Distinct dark float elevation over cards (without adding drop-shadows to cards)
  if (toLch(set.canvas)[0] < .5) {
    const deltaL = toLch(set.float)[0] - toLch(set.surface)[0]
    assert.ok(deltaL >= .04, `${id}: dark float deltaL ${deltaL.toFixed(4)} < 0.04`)
    assert.ok(contrast(set.float, set.surface) >= 1.12, `${id}: dark float/card contrast ${contrast(set.float, set.surface).toFixed(3)} < 1.12`)
  }
}

test('all 866 Light/Dark themes (18 built-ins incl. neutral :root, 800 random, 48 adversarial) pass 100% contrast & elevation invariants', () => {
  let count = 0

  // Stratum 1: 18 built-in shipped static themes (neutral :root + 2 explicit registers + 6 palettes, Light + Dark)
  for (const mode of ['light', 'dark']) {
    assertSurfaceInvariants(`root:${mode}`, tokens.colors[mode])
    count++
  }
  for (const name of ['editorial-ink', 'instrument']) {
    const reg = tokens.registers[name]
    assert.equal(reg.shadow, 'none', `${name} keeps flat editorial cards`)
    assert.doesNotMatch(reg['shadow-float'], /#[0-9a-f]{3,8}/i, `${name} float shadow has zero raw hex`)
    for (const mode of ['light', 'dark']) {
      const set = Object.fromEntries(
        ['canvas', 'surface', 'surface-inset', 'float', 'ink', 'muted', 'line', 'line-strong', 'accent', 'accent-text', 'accent-secondary', 'cta-bg', 'cta-fg']
          .map(role => [role, reg[role][mode]]),
      )
      assertSurfaceInvariants(`builtin-${name}:${mode}`, set)
      count++
    }
  }
  for (const [name, schemes] of Object.entries(tokens.palettes)) {
    for (const mode of ['light', 'dark']) {
      assertSurfaceInvariants(`builtin-${name}:${mode}`, schemes[mode])
      count++
    }
  }
  assert.equal(count, 18)

  // Stratum 2: 800 deterministic random400 themes (exact palette.test.mjs generator)
  const next = any(41)
  const latencies = []
  for (let i = 0; i < 400; i++) {
    const seeds = { paper: next(), ink: next(), accent: next(), second: next(), ...(i % 4 ? {} : { dark: { paper: next(), ink: next(), accent: next(), second: next() } }) }
    const t0 = performance.now()
    const palette = createPalette(seeds)
    latencies.push((performance.now() - t0) / 2)
    for (const row of [...auditPalette(palette), ...auditSurfaces(palette)]) assert.ok(row.ok, `random-${i} ${row.theme} ${row.role} ${row.ratio}`)
    for (const mode of ['light', 'dark']) {
      assert.equal(palette[mode].shadow, 'none')
      assert.doesNotMatch(palette[mode]['shadow-float'], /#[0-9a-f]{3,8}/i)
      assertSurfaceInvariants(`random-${i}:${mode}`, palette[mode])
      count++
    }
  }

  // Stratum 3: 48 adversarial stress themes
  for (const [i, seeds] of ADVERSARIAL.entries()) {
    const palette = createPalette(seeds)
    for (const row of [...auditPalette(palette), ...auditSurfaces(palette)]) assert.ok(row.ok, `adv-${i} ${row.theme} ${row.role} ${row.ratio}`)
    for (const mode of ['light', 'dark']) {
      assert.equal(palette[mode].shadow, 'none')
      assert.doesNotMatch(palette[mode]['shadow-float'], /#[0-9a-f]{3,8}/i)
      assertSurfaceInvariants(`adv-${i}:${mode}`, palette[mode])
      count++
    }
  }

  assert.equal(count, 866)
  latencies.sort((a, b) => a - b)
  const p50 = latencies[Math.floor(latencies.length * .5)]
  assert.ok(p50 < 3, `median surface solve latency ${p50.toFixed(3)}ms should stay fast`)
})

test('neutral HOUSE and explicit editorial-ink seeds stay untouched with flat cards while floats elevate cleanly', () => {
  const house = createPalette(HOUSE)
  assert.equal(house.light.canvas, '#F5F5F5')
  assert.equal(house.light.accent, '#0E6E6B')
  assert.deepEqual(house.moved, [])
  const editorial = createPalette({ paper: '#ECE7DB', ink: '#1B1A16', accent: '#D23F1E', second: '#2F4FC4' })
  assert.equal(editorial.light.accent, '#D23F1E')
  assert.equal(tokens.registers['editorial-ink'].accent.light, '#D23F1E')
  assert.equal(house.light.shadow, 'none')
  assert.equal(house.dark.shadow, 'none')
  assert.notEqual(house.dark.float, house.dark.surface)

  const css = paletteCSS(house)
  assert.match(css, /--mb-surface-inset: light-dark\(/)
  assert.match(css, /--mb-float: light-dark\(/)
  assert.match(css, /--mb-wash-hover: color-mix\(in srgb, var\(--mb-ink\) 8%, transparent\);/)
  assert.match(css, /--mb-wash-press: color-mix\(in srgb, var\(--mb-ink\) 14%, transparent\);/)
  assert.match(css, /--mb-shadow-float: 0 40px 80px light-dark\(rgb\(0 0 0 \/ 0\.078\), rgb\(0 0 0 \/ 0\.235\)\)/)

  // --mb-inset names the recessed surface. Container padding keeps its own property, so neither can overwrite the other.
  const primitives = read('src/primitives.css')
  assert.match(css, /--mb-inset: var\(--mb-surface-inset\);/)
  assert.doesNotMatch(primitives, /(?:^|[\s{;])--mb-inset:/, 'density must never write a length into the --mb-inset surface token')
  assert.match(primitives, /@property --mb-inset-length \{ syntax: '<length-percentage>'/)
  assert.match(primitives, /\.mb-card \{\s*min-inline-size: 0;\s*background: var\(--mb-surface\);\s*border: var\(--mb-hairline\);\s*border-radius: var\(--mb-card-radius\);\s*box-shadow: var\(--mb-shadow\);/)
  assert.match(primitives, /\.mb-listbox, \.mb-menu \{[\s\S]*?background: var\(--mb-float\);[\s\S]*?box-shadow: var\(--mb-shadow-float\);/)
  assert.match(primitives, /\.mb-popover \{[\s\S]*?background: var\(--mb-float\);[\s\S]*?box-shadow: var\(--mb-shadow-float\);/)
  assert.match(primitives, /background-color: var\(--mb-wash-hover\);/)
  assert.match(primitives, /background-color: var\(--mb-wash-press\);/)
})

test('all 12 design.mjs accent presets clear 4.5:1 across neutral :root and editorial-ink surfaces and 8%/14% washes', () => {
  const sets = [
    ['root', mode => tokens.colors[mode]],
    ['editorial-ink', mode => Object.fromEntries(Object.entries(tokens.registers['editorial-ink']).filter(([, v]) => typeof v === 'object').map(([k, v]) => [k, v[mode]]))],
  ]
  for (const [label, get] of sets) for (const mode of ['light', 'dark']) {
    const s = get(mode)
    const backs = [s['surface-inset'], s.canvas, s.surface, s.float]
    const washes = [s.canvas, s.surface, s.float].flatMap(b => [mix(b, s.ink, .08), mix(b, s.ink, .14)])
    const all10 = [...backs, ...washes]
    const idx = mode === 'light' ? 0 : 1
    for (const [id, preset] of Object.entries(ACCENTS)) {
      assert.ok(backs.every(b => contrast(preset[mode], b) >= 3), `${label} ${id} ${mode} accent < 3:1 on 4 surfaces`)
      assert.ok(all10.every(b => contrast(preset.text[idx], b) >= 4.5), `${label} ${id} ${mode} accent-text ${preset.text[idx]} < 4.5:1 on 4 surfaces + washes`)
    }
  }
})
