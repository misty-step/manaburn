import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { contrast, mix } from '../src/color.mjs'
import { REGISTERS } from '../src/design.mjs'
import { createUiRules } from '../src/lint-ui.mjs'
import { auditSurfaces, createPalette, PAIR_MIX, PAIRS, paletteCSS, STATUS } from '../src/palette.mjs'
import { isReducedMotion, onThemeChange, readVizTokens, THEME_ATTRIBUTES, VIZ_TOKENS } from '../src/viz.mjs'

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8')
const tokens = JSON.parse(read('src/tokens.json')), css = read('src/manaburn.css'), palettes = read('src/palettes.css'), primitives = read('src/primitives.css')

const themes = { neutral: tokens.colors, ...tokens.palettes }
for (const [name, register] of Object.entries(tokens.registers)) {
  if (!register?.canvas) continue
  themes[name] = { light: {}, dark: {} }
  for (const [role, value] of Object.entries(register)) if (value.light) for (const mode of ['light', 'dark']) themes[name][mode][role] = value[mode]
}
const each = check => {
  for (const [name, modes] of Object.entries(themes)) for (const mode of ['light', 'dark']) {
    const set = modes[mode], backs = [set['surface-inset'], set.canvas, set.surface, set.float]
    check(`${name} ${mode}`, set, backs, backs.flatMap(back => [back, mix(back, set.ink, .08), mix(back, set.ink, .14)]), mode)
  }
}
const viz = (set, name, mode) => set['viz-' + name] ?? tokens.viz.status[name][mode]

test('every built-in theme keeps its words readable on four surfaces, at rest, hovered and pressed', () => {
  assert.equal(Object.keys(themes).length, 13)
  each((id, set, backs, everywhere) => {
    for (const role of ['ink', 'muted', 'accent-text', 'accent-secondary']) for (const back of everywhere) assert.ok(contrast(set[role], back) >= 4.5, `${id} ${role} on ${back}`)
    for (const back of everywhere) assert.ok(contrast(set['line-strong'], back) >= 3, `${id} line-strong on ${back}`)
    for (const back of backs) assert.ok(contrast(set.line, back) >= 1.35 && contrast(set['viz-primary'] ?? set.accent, back) >= 3, `${id} line and primary mark on ${back}`)
    assert.ok(contrast(set['cta-fg'], set['cta-bg']) >= 4.5, id)
    assert.equal(new Set(backs.slice(0, 3)).size, 3, `${id} keeps well, page and card apart`)
  })
})

test('chart marks, wires, labels and paired tokens clear their floors in every built-in theme', () => {
  assert.deepEqual(Object.fromEntries(Object.entries(STATUS).map(([name, [light, dark]]) => [name, { light, dark }])), tokens.viz.status)
  each((id, set, backs, everywhere, mode) => {
    const wire = mix(set.canvas, set['line-strong'], .8)
    for (const back of backs) assert.ok(contrast(wire, back) >= 2, `${id} wire`)
    for (const name of ['positive', 'caution', 'danger']) for (const back of everywhere) assert.ok(contrast(viz(set, name, mode), back) >= 4.5, `${id} ${name} on ${back}`)
    const second = set['viz-secondary'] ?? set['accent-secondary']
    for (const back of everywhere) assert.ok(contrast(second, back) >= 4.5, `${id} secondary`)
    for (const [name, hue, text] of [['signal', set.accent, set['accent-text']], ...[['ok', 'positive'], ['warn', 'caution'], ['bad', 'danger']].map(([pair, role]) => [pair, viz(set, role, mode), viz(set, role, mode)])]) {
      const bg = mix(set.surface, hue, PAIR_MIX.bg), fg = mix(set.ink, text, PAIR_MIX.fg)
      for (const wash of [0, .08, .14]) assert.ok(contrast(fg, mix(bg, set.ink, wash)) >= 4.5, `${id} ${name} at ${wash}`)
    }
  })
})

test('the stylesheet declares each derived role with the mix the contrast proof uses', () => {
  const layer = css.slice(css.indexOf('@layer manaburn.tokens {'))
  for (const token of [...Object.values(VIZ_TOKENS).slice(2), '--mb-inset', ...Object.keys(PAIRS).flatMap(name => [`--mb-${name}-bg`, `--mb-${name}-fg`])]) assert.ok(layer.includes(`    ${token}: `), token)
  assert.match(layer, /--mb-viz-wire: color-mix\(in srgb, var\(--mb-line-strong\) 80%, var\(--mb-canvas\)\);/)
  assert.match(layer, /--mb-viz-label-muted: var\(--mb-muted\);/)
  for (const [name, [light, dark]] of Object.entries(STATUS)) assert.ok(layer.includes(`--mb-viz-${name}: light-dark(${light}, ${dark});`), name)
  for (const [name, role] of Object.entries(PAIRS)) {
    assert.ok(layer.includes(`--mb-${name}-bg: color-mix(in srgb, var(--mb-${role}) 14%, var(--mb-surface));`), name)
    assert.ok(layer.includes(`--mb-${name}-fg: color-mix(in srgb, var(--mb-${name === 'signal' ? 'accent-text' : role}) 60%, var(--mb-ink));`), name)
  }
  assert.match(layer, /:root, \.mb-neutral, \[data-register\], \[data-manaburn-register\], \[data-mb-palette\] \{/)
  const { textDisplay, measure } = tokens.editorial
  for (const [name, value] of Object.entries({ 'text-display': textDisplay.fontSize, 'text-display-leading': textDisplay.lineHeight, 'text-display-tracking': textDisplay.letterSpacing, 'measure-prose': measure.prose, 'measure-wide': measure.wide, 'measure-gutter': measure.gutter })) assert.ok(layer.includes(`--mb-${name}: ${value};`), name)
})

test('any four colors also get readable charts and pairs', () => {
  let s = 97
  const any = () => `#${Math.floor((s = s * 16807 % 2147483647) / 2147483647 * 0xFFFFFF).toString(16).padStart(6, '0').toUpperCase()}`
  for (let i = 0; i < 300; i++) {
    const palette = createPalette({ paper: any(), ink: any(), accent: any(), second: any() })
    for (const row of auditSurfaces(palette)) assert.ok(row.ok, `${palette.code} ${row.theme} ${row.role} ${row.ratio}`)
    assert.doesNotMatch(paletteCSS(palette), /null|undefined|NaN/)
  }
})

test('two new registers carry a whole skin and match tokens.json', () => {
  for (const name of ['systems-schematic', 'quiet-stationery']) {
    assert.equal(REGISTERS[name].attribute, 'data-manaburn-register')
    const block = palettes.split(`[data-manaburn-register='${name}'] {`)[1].split('\n}')[0]
    for (const [role, value] of Object.entries(tokens.registers[name])) assert.ok(block.includes(`--mb-${role}: ${value.light ? `light-dark(${value.light}, ${value.dark})` : value};`), `${name} ${role}`)
  }
  const { 'systems-schematic': schematic, 'quiet-stationery': quiet } = tokens.registers
  assert.deepEqual([schematic.canvas, schematic.accent.dark, schematic['viz-caution'].dark], [{ light: '#FAFAFA', dark: '#060606' }, '#9AC7F8', '#E39A58'])
  for (const role of ['card-radius', 'drawer-radius', 'pill-radius', 'control-radius']) assert.equal(schematic[role], '0px', role)
  assert.deepEqual(quiet.canvas, { light: '#FAF7F2', dark: '#121210' })
})

test('element resets are layered and classed components are not', () => {
  const order = '@layer manaburn.tokens, manaburn.base, manaburn.primitives;'
  for (const sheet of [css, primitives].map(text => text.replace(/\/\*[\s\S]*?\*\//g, ''))) assert.ok(sheet.includes(order) && !/[{}]/.test(sheet.slice(0, sheet.indexOf(order))), 'the order is set before the first rule')
  const start = primitives.indexOf('@layer manaburn.base {'), base = primitives.slice(start, primitives.indexOf('\n}\n', start))
  for (const rule of [':where(.mb a) { color: inherit; }', ':where(.mb) :where(button, input, select, textarea) { font: inherit; color: inherit; }', ':where(button, select, summary) { cursor: pointer; }']) {
    assert.ok(base.includes(rule), rule)
    assert.equal(primitives.split(rule).length, 2, rule + ' appears once')
  }
  for (const rule of ['.mb .mb-pill {', '.mb-card {', '.mb-tray {']) assert.ok(primitives.includes('\n' + rule), rule)
})

test('opacity counts against words, on their own or through any ancestor', () => {
  const { contrast: ratio, contrastFloor, flatten, nestedBoxDepth } = createUiRules()
  const c = (v, a = 1) => ({ r: v, g: v, b: v, a }), white = c(255)
  const seen = (ink, steps) => { const { words, ground } = flatten(ink, steps, white); return ratio(words, ground) }
  assert.equal(Math.round(seen(c(0), [])), 21)
  // Black at 40% on white is a grey that reads at about 2.8:1, wherever the fade sits.
  for (const steps of [[{ opacity: .4 }], [{}, { opacity: .4 }], [{ opacity: .8 }, { opacity: .5 }]]) assert.ok(Math.abs(seen(c(0), steps) - 2.85) < .05)
  // A faded card fades its own ground too: white words on black stay readable at 90%.
  assert.ok(seen(white, [{ paint: c(0), opacity: .9 }]) > 15)
  assert.ok(seen(white, [{ paint: c(0), opacity: .3 }]) < 2.2)
  assert.deepEqual([contrastFloor(14, 400), contrastFloor(24, 400), contrastFloor(19, 700), contrastFloor(19, 400)], [4.5, 3, 3, 4.5])
  const outer = { box: true, parentElement: null }, middle = { box: true, parentElement: { box: false, parentElement: outer } }, inner = { box: true, parentElement: middle }
  assert.deepEqual([outer, middle, inner].map(el => nestedBoxDepth(el, node => node.box)), [0, 1, 2])
})

// A page small enough to flip in a test: one element, two media queries, one observer.
function world() {
  const media = {}, observers = []
  const win = {
    AbortController, queueMicrotask, scheme: 'light dark',
    matchMedia: query => media[query] ??= Object.assign(new EventTarget(), { matches: false }),
    getComputedStyle: () => ({ colorScheme: win.scheme }),
    MutationObserver: class { constructor(run) { this.run = run; this.seen = []; observers.push(this) } observe(node, options) { this.seen.push([node, options]) } disconnect() { this.seen = [] } },
  }
  const doc = { defaultView: win }, still = { value: false }
  const root = { ownerDocument: doc, isConnected: true, parentElement: null, getRootNode: () => ({}), closest: () => still.value ? root : null }
  doc.documentElement = root
  const flip = (query, matches) => { win.matchMedia(query).matches = matches; win.matchMedia(query).dispatchEvent(new Event('change')) }
  return { win, root, still, flip, mutate: () => observers.forEach(o => o.seen.length && o.run([])) }
}

test('a drawing hears one call per change, in order, and none after it stops', async () => {
  const { win, root, still, flip, mutate } = world(), heard = [], turn = () => new Promise(setImmediate)
  const stop = onThemeChange(state => heard.push(state), root)
  assert.deepEqual(heard, [], 'nothing changed yet')
  flip('(prefers-color-scheme: dark)', true); mutate(); mutate(); await turn()
  assert.deepEqual(heard, [{ resolved: 'dark', reducedMotion: false }], 'changes made together arrive once')
  win.scheme = 'light'; mutate(); await turn()
  assert.equal(heard.at(-1).resolved, 'light', 'an explicit theme beats the device')
  flip('(prefers-reduced-motion: reduce)', true); await turn()
  assert.equal(heard.at(-1).reducedMotion, true)
  flip('(prefers-reduced-motion: reduce)', false); await turn()
  assert.equal(heard.at(-1).reducedMotion, false, 'and it recovers')
  still.value = true; assert.equal(isReducedMotion(root), true)
  const count = heard.length
  mutate(); stop(); await turn(); flip('(prefers-color-scheme: dark)', false); mutate(); await turn()
  assert.equal(heard.length, count, 'a change already on its way is dropped too')
  assert.ok(THEME_ATTRIBUTES.includes('data-manaburn-register'))
})

test('reading colors leaves no animation behind, even when a color fails', () => {
  const { win, root } = world(), log = []
  let frames
  win.getComputedStyle = () => ({ get floodColor() { return frames.floodColor[0] } })
  root.animate = () => ({ pause() { log.push('pause') }, cancel() { log.push('cancel') }, effect: { setKeyframes(next) { if (log.fail) throw new Error('no'); frames = next } } })
  const colors = readVizTokens(root)
  assert.deepEqual(Object.keys(colors), Object.keys(VIZ_TOKENS))
  assert.equal(colors.labelMuted, 'var(--mb-viz-label-muted)')
  log.fail = true
  assert.throws(() => readVizTokens(root))
  assert.deepEqual([...log], ['pause', 'cancel', 'pause', 'cancel'])
})
