import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { auditPalette, createPalette, createPaletteStore, decodePalette, encodePalette, HOUSE, paletteCSS, PALETTE_KEY, toLch } from '../src/palette.mjs'
import { contrast, mix } from '../src/color.mjs'

const any = seed => { let s = seed; return () => `#${Math.floor((s = s * 16807 % 2147483647) / 2147483647 * 0xFFFFFF).toString(16).padStart(6, '0')}` }

test('any four colors become a palette people can read, in Light and Dark', () => {
  const next = any(41)
  for (let i = 0; i < 400; i++) {
    const palette = createPalette({ paper: next(), ink: next(), accent: next(), second: next(), ...(i % 4 ? {} : { dark: { paper: next(), ink: next(), accent: next(), second: next() } }) })
    for (const set of [palette.light, palette.dark]) for (const back of [set.canvas, set.surface]) for (const role of ['muted', 'accent-text'])
      assert.ok(contrast(set[role], mix(back, set.ink, .04)) >= 4.5, `${palette.code} ${role} on a tinted row`)
    for (const row of auditPalette(palette)) assert.ok(row.ok, `${palette.code} ${row.theme} ${row.role} ${row.ratio}`)
  }
})

test('colors that already work are left alone and a moved color keeps its hue', () => {
  const house = createPalette(HOUSE)
  assert.deepEqual(house.moved, [])
  assert.equal(house.light.accent, HOUSE.accent)
  const pale = createPalette({ ...HOUSE, accent: '#F4B8C8' }), move = pale.moved.find(row => row.seed === 'accent' && row.theme === 'light')
  assert.equal(move.from, '#F4B8C8')
  const turn = Math.abs(toLch(move.from)[2] - toLch(move.to)[2])
  assert.ok(Math.min(turn, Math.PI * 2 - turn) < .15, 'still the same pink')
})

test('a palette travels in a link and nonsense does not', () => {
  const seeds = { paper: '#F6E7C8', ink: '#2B1A3D', accent: '#E0457B', second: '#1F7A6B' }, both = { ...seeds, dark: { paper: '#101820', ink: '#FEE715', accent: '#FF6A45', second: '#8FB4FF' } }
  for (const set of [seeds, both]) assert.deepEqual(decodePalette(encodePalette(set)), set)
  for (const bad of ['', null, 'F6E7C8', 'x-y-z-w', 'F6E7C8-2B1A3D-E0457B-1F7A6B~', '}body{-000000-000000-000000']) assert.equal(decodePalette(bad), null, String(bad))
  assert.match(paletteCSS(createPalette(both), '.shop'), /^\.shop \{\n  --mb-canvas: light-dark\(#F6E7C8, #101820\);/)
})

function browser(saved) {
  const data = new Map(saved ? [[PALETTE_KEY, saved]] : []), dataset = {}
  class CSSStyleSheet { replaceSync(text) { this.text = text } }
  const document = { documentElement: { dataset }, adoptedStyleSheets: [] }
  const localStorage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key) }
  return Object.assign(new EventTarget(), { document, localStorage, CSSStyleSheet, AbortController, data })
}

test('a saved palette is on the first frame, then one live sheet owns it', () => {
  const env = browser(), store = createPaletteStore(env), heard = []
  assert.equal(store.palette, null)
  store.subscribe(palette => heard.push(palette?.code))
  store.set({ ...HOUSE, accent: '#0A7F5A' })
  const saved = env.data.get(PALETTE_KEY), next = browser(saved)
  runInNewContext(readFileSync(new URL('../src/palette-init.js', import.meta.url), 'utf8'), next)
  assert.equal(next.document.adoptedStyleSheets.length, 1)
  assert.equal(next.document.adoptedStyleSheets[0].text, env.document.adoptedStyleSheets[0].text)
  assert.equal(createPaletteStore(next).palette.code, store.palette.code)
  assert.equal(next.document.adoptedStyleSheets.length, 1, 'the module takes over the same sheet')
  store.set({ ...HOUSE, accent: '#123456' }, { remember: false })
  assert.equal(env.data.get(PALETTE_KEY), saved, 'a preview is not saved')
  store.clear()
  assert.equal(env.data.size, 0)
  assert.equal('mbDye' in env.document.documentElement.dataset, false)
  assert.deepEqual(heard.slice(2), [undefined])
  env.data.set(PALETTE_KEY, '{broken'); assert.equal(createPaletteStore(browser('{broken')).palette, null)
})

test('fields wear the edge the checker measures, and the tuner keeps it findable', async () => {
  const { cssLines, IDENTITIES } = await import('../src/design.mjs')
  for (const file of ['primitives.css', 'table.css']) assert.doesNotMatch(readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8'), /(input|select|check)[^{}]*\{[^}]*(border|inset[^;]*): [^;]*color-mix\(in srgb, var\(--mb-ink\)/)
  for (const { values } of Object.values(IDENTITIES)) {
    const edge = cssLines(values).find(line => line.startsWith('--mb-line-strong')).match(/#[0-9A-F]{6}/g)
    for (const [i, side] of ['L', 'D'].entries()) for (const back of ['canvas', 'surface']) assert.ok(contrast(edge[i], values[back + side]) >= 3, `${edge[i]} on ${values[back + side]}`)
  }
})
