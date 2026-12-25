import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { contrast } from '../src/craft.mjs'
import { createInk, MOTION_PARAMETERS, SALT_MURMUR, stepInk, tuneMotion } from '../src/ink.mjs'
import { decodePalette, encodePalette } from '../src/palette.mjs'
import { createSound, MOMENTS, scaleStep } from '../src/sound.mjs'

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8')
const tokens = JSON.parse(read('src/tokens.json')), css = read('src/palettes.css')
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))

test('a page that changes kind keeps a person\'s own choice', () => {
  const sound = createSound({ kind: 'app', key: null }), heard = []
  sound.subscribe(on => heard.push(on))
  sound.kind = 'game'; assert.equal(sound.on, true)
  sound.set(false); sound.kind = 'app'; sound.kind = 'game'
  assert.equal(sound.on, false); assert.deepEqual(heard, [true, false, false, false])
  assert.throws(() => { sound.kind = 'toy' }, RangeError)
})

test('every palette fills every role in CSS and tokens.json, in Light and Dark', () => {
  assert.deepEqual(Object.keys(tokens.palettes), ['slate', 'volt', 'claret', 'moss', 'signal', 'cobalt'])
  for (const [name, { light, dark }] of Object.entries(tokens.palettes)) {
    const block = css.split(`[data-mb-palette='${name}'] {`)[1].split('}')[0]
    assert.deepEqual(Object.keys(light), Object.keys(dark), name)
    assert.deepEqual(Object.keys(light).sort(), ['accent', 'accent-secondary', 'accent-text', 'canvas', 'cta-bg', 'cta-fg', 'float', 'ink', 'line', 'line-strong', 'muted', 'surface', 'surface-inset'])
    for (const role of Object.keys(light)) assert.ok(block.includes(`--mb-${role}: light-dark(${light[role]}, ${dark[role]});`), `${name} ${role}`)
    assert.equal(block.match(/--mb-/g).length, Object.keys(light).length, name)
  }
})

test('palette pairs stay readable: ink 7:1, text 4.5:1, edges and accents 3:1', () => {
  const pairs = [['ink', 7], ['muted', 4.5], ['accent-text', 4.5], ['line-strong', 3], ['accent', 3]].flatMap(([role, need]) => [[role, 'canvas', need], [role, 'surface', need]]).concat([['cta-fg', 'cta-bg', 4.5], ['accent-secondary', 'canvas', 4.5]])
  for (const [name, schemes] of Object.entries({ ...tokens.palettes })) for (const [scheme, colors] of Object.entries(schemes)) for (const [a, b, need] of pairs) {
    const ratio = contrast(rgb(colors[a]), rgb(colors[b])); assert.ok(ratio >= need, `${name} ${scheme}: ${a} on ${b} is ${ratio.toFixed(2)}`)
  }
  for (const scheme of ['light', 'dark']) for (const on of ['canvas', 'surface']) assert.ok(contrast(rgb(tokens.colors[scheme]['line-strong']), rgb(tokens.colors[scheme][on])) >= 3)
  // Expressive means the papers differ, and none of them is the house beige.
  const papers = Object.values(tokens.palettes).map(({ light }) => light.canvas); assert.equal(new Set(papers).size, 6); assert.ok(!papers.includes(tokens.colors.light.canvas))
})

const run = (motion, { frames = 12, touch = true, waiting = false, still = false } = {}) => {
  const ink = createInk(270, 180, motion.spacing); ink.aim.fill(.5); ink.size.fill(.5)
  if (touch) ink.waves.push({ x: 60, y: 90, power: 1, t: 0 })
  let rest; for (let i = 0; i < frames; i++) rest = stepInk(ink, 1 / 60, motion, { waiting, still })
  return { ink, rest }
}

test('nine motion values match the tokens, and each one changes what the ink does', () => {
  assert.equal(MOTION_PARAMETERS.length, 9); assert.deepEqual(tokens.ink, SALT_MURMUR); assert.deepEqual(MOTION_PARAMETERS.map(p => p.key), Object.keys(SALT_MURMUR))
  const print = motion => { const { ink } = run(motion, { waiting: true }); return [ink.n, ...ink.size, ...ink.dx].map(v => v.toFixed(5)).join() }, base = print(SALT_MURMUR)
  for (const { key, min, max } of MOTION_PARAMETERS) {
    assert.ok(SALT_MURMUR[key] > min && SALT_MURMUR[key] < max, key)
    for (const value of [min, max]) assert.notEqual(print({ ...SALT_MURMUR, [key]: value }), base, `${key} ${value}`)
  }
})

test('ink ripples outward, comes to rest, stays finite at every extreme and holds still when asked', () => {
  const early = run(SALT_MURMUR, { frames: 3 }).ink, later = run(SALT_MURMUR, { frames: 14 }).ink
  const reach = ink => { let far = 0; ink.dx.forEach((v, i) => { if (Math.hypot(v, ink.dy[i]) > .5) far = Math.max(far, Math.hypot((i % ink.cols + .5) * 9 - 60, (Math.floor(i / ink.cols) + .5) * 9 - 90)) }); return far }
  assert.ok(reach(later) > reach(early) + 60)
  const settled = run(SALT_MURMUR, { frames: 240 }); assert.equal(settled.rest, true); assert.ok(settled.ink.size.every(v => Math.abs(v - .5) < .01))
  for (const pick of ['min', 'max']) for (const damping of [4, 60]) { const { ink } = run({ ...Object.fromEntries(MOTION_PARAMETERS.map(p => [p.key, p[pick]])), damping }, { frames: 200, waiting: true }); assert.ok(ink.size.every(v => Math.abs(v) < 20), `${pick} ${damping}`) }
  const still = run(SALT_MURMUR, { frames: 1, still: true }); assert.equal(still.rest, true); assert.ok(still.ink.dx.every(v => v === 0))
  assert.deepEqual(tuneMotion(SALT_MURMUR, { stiffness: 1e9, damping: NaN, unknown: 1 }), { ...SALT_MURMUR, stiffness: 900 })
})

function env({ reduced = false, saved = {}, blocked = false } = {}) {
  const store = new Map(Object.entries(saved)), media = Object.assign(new EventTarget(), { matches: reduced })
  const localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) }
  return { store, media, matchMedia: () => media, document: { hidden: false }, navigator: { userActivation: { hasBeenActive: false } }, performance, get localStorage() { if (blocked) throw new Error('blocked'); return localStorage } }
}

test('games start with sound on and apps silent; a choice wins and is remembered', () => {
  assert.equal(createSound({ kind: 'game' }, env()).on, true); assert.equal(createSound({ kind: 'app' }, env()).on, false)
  assert.equal(createSound({}, env()).on, false); assert.throws(() => createSound({ kind: 'site' }, env()), RangeError)
  const world = env(), sound = createSound({ kind: 'game', key: 'quiz' }, world), heard = []; sound.subscribe(on => heard.push(on)); sound.set(false)
  assert.deepEqual([sound.on, heard, world.store.get('manaburn.sound.quiz')], [false, [false], 'off']); assert.equal(createSound({ kind: 'game', key: 'quiz' }, world).on, false)
  assert.equal(sound.play('tap'), false); sound.set(null); assert.deepEqual([sound.on, sound.chosen, world.store.size], [true, false, 0])
  sound.set(false, { remember: false }); assert.equal(world.store.size, 0)
  const blocked = createSound({ kind: 'app' }, env({ blocked: true })); blocked.set(true); assert.equal(blocked.on, true)
})

test('reduced motion starts every page silent, live, unless the person chose sound', () => {
  assert.equal(createSound({ kind: 'game' }, env({ reduced: true })).on, false)
  assert.equal(createSound({ kind: 'game' }, env({ reduced: true, saved: { 'manaburn.sound.game': 'on' } })).on, true)
  const world = env(), sound = createSound({ kind: 'game' }, world), heard = []; sound.subscribe(on => heard.push(on))
  world.media.matches = true; world.media.dispatchEvent(new Event('change')); assert.deepEqual([sound.on, heard], [false, [false]])
})

test('five sounds stay in tune and wait for a first touch', () => {
  assert.deepEqual(tokens.sound.moments, MOMENTS); assert.deepEqual([0, 1, 4, 5, -1].map(scaleStep), [0, 2, 9, 12, -3])
  const sound = createSound({ kind: 'game' }, env()); assert.equal(sound.play('tap'), false); assert.throws(() => sound.play('boom'), RangeError)
})

test('a slow speaker plays only the newest note, and nothing once muted', async () => {
  const slow = async act => {
    const world = env(); let begun = 0, wake
    const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {}, setTargetAtTime() {} })
    const node = () => ({ connect() {}, start() { begun++ }, stop() {}, gain: param(), frequency: param(), pan: param(), threshold: param(), ratio: param(), attack: param(), release: param() })
    world.navigator.userActivation.hasBeenActive = true
    world.AudioContext = class { state = 'suspended'; sampleRate = 100; currentTime = 0; woken = new Promise(done => { wake = () => { this.state = 'running'; done() } }); resume() { return this.woken }; createBuffer(channels, length) { return { getChannelData: () => new Float32Array(length) } } }
    for (const type of ['Gain', 'Analyser', 'DynamicsCompressor', 'Convolver', 'BufferSource', 'BiquadFilter', 'StereoPanner', 'Oscillator']) world.AudioContext.prototype['create' + type] = node
    const sound = createSound({ kind: 'game' }, world); for (let i = 0; i < 5; i++) sound.play('tap', { i }); act(sound); assert.equal(begun, 0); wake(); await new Promise(setImmediate); return begun
  }
  assert.equal(await slow(() => {}), 3) // one tap: two oscillators and a click
  assert.equal(await slow(sound => sound.set(false)), 0)
})

test('identity stays within twelve lines and the version stays at v0', () => {
  const lines = read('IDENTITY.md').trimEnd().split('\n'); assert.ok(lines.length <= 12); assert.match(lines.join('\n'), /It is\*\*[\s\S]*It is not\*\*/)
  const { version } = JSON.parse(read('package.json')); assert.match(version, /^0\./); assert.match(read('CHANGELOG.md'), new RegExp(`^## ${version.replaceAll('.', '\\.')} `, 'm'))
  for (const [, heading] of read('CHANGELOG.md').matchAll(/^## (\S+)/gm)) assert.match(heading, /^0\./)
})

test('the craft page tells the same identity and version as the files', () => {
  const page = read('kit/craft/index.html'), plain = s => s.replace(/<[^>]+>|\*\*|`/g, '').replace(/\s+/g, ' ').trim(), { version } = JSON.parse(read('package.json'))
  const about = plain(page.slice(page.indexOf('id="about"')).replaceAll('</dt><dd>', ' '))
  for (const line of read('IDENTITY.md').trim().split('\n').slice(1).filter(Boolean)) assert.ok(about.includes(plain(line)), line)
  const [, date] = read('CHANGELOG.md').match(new RegExp(`^## ${version.replaceAll('.', '\\.')} — (\\S+)`, 'm'))
  assert.ok(page.includes(`Version ${version}`)); assert.ok(page.includes(`datetime="${date}"`))
})

test('each ready-made family survives the trip to the palette page as eight colors', () => {
  for (const [name, { light, dark }] of Object.entries(tokens.palettes)) {
    const four = set => ({ paper: set.canvas, ink: set.ink, accent: set.accent, second: set['accent-secondary'] })
    const seeds = { ...four(light), dark: four(dark) }
    assert.deepEqual(decodePalette(encodePalette(seeds)), seeds, name)
  }
  assert.match(read('kit/craft/craft.mjs'), /\/palettes\/#p=\$\{encodePalette\(/)
})
