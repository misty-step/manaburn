import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { test } from 'node:test'
import { createPalette, HOUSE, toLch } from '../src/palette.mjs'

// The pages load the package from the site root, as a browser does.
registerHooks({ resolve: (name, context, next) => next(name.startsWith('/src/') ? new URL('..' + name, import.meta.url).href : name, context) })
const { hold, linkFor, pour, readLink, sayColor, sayMoves, STARTS, stir, surprise } = await import('../kit/palettes/mix.mjs')
const dice = seed => { let s = seed; return () => (s = s * 16807 % 2147483647) / 2147483647 }

test('a surprise is readable as picked, has two clearly different accents, and is not the last one again', () => {
  const random = dice(5), seen = new Set(); let moves = 0
  for (let i = 0; i < 300; i++) {
    const mix = surprise(random), palette = createPalette(mix)
    moves += palette.moved.length; seen.add(palette.code)
    assert.ok(palette.moved.length <= 1, `${palette.code} moved ${palette.moved.length}`)
    const [a, b] = [mix.accent, mix.second].map(toLch), apart = Math.abs(a[2] - b[2])
    assert.ok(Math.min(apart, Math.PI * 2 - apart) > .7, `${palette.code} accents ${apart}`)
  }
  assert.ok(moves < 30, `${moves} moves in 300`)
  assert.equal(seen.size, 300)
})

test('every starting point prints exactly as named, and the six families match the package', () => {
  const css = readFileSync(new URL('../src/palettes.css', import.meta.url), 'utf8'), families = [...css.matchAll(/\[data-mb-palette='(\w+)'\] \{([^}]+)\}/g)]
  assert.equal(families.length, 6)
  for (const { name, seeds } of STARTS) {
    const palette = createPalette(seeds)
    assert.deepEqual(sayMoves(palette), [], name)
    assert.notEqual(palette.light.canvas, palette.dark.canvas, `${name} has a day and a night`)
  }
  for (const [, id, body] of families) {
    const start = STARTS.find(({ name }) => name.toLowerCase() === id), role = name => body.match(new RegExp(`--mb-${name}: light-dark\\((#\\w+), (#\\w+)\\)`)).slice(1)
    for (const [seed, from] of [['paper', 'canvas'], ['ink', 'ink'], ['accent', 'accent'], ['second', 'accent-secondary']]) assert.deepEqual([start.seeds[seed], start.seeds.dark[seed]], role(from), `${id} ${seed}`)
  }
})

test('a shared link opens its palette, survives escaping, and a broken one says so', () => {
  for (const { code, seeds } of STARTS) {
    const { hash } = new URL(linkFor(code, 'https://example.test'))
    assert.deepEqual(readLink(hash), { state: 'good', seeds })
    assert.deepEqual(readLink('#p=' + encodeURIComponent(code).replaceAll('~', '%7E')).seeds, seeds)
  }
  for (const hash of ['', '#content', null]) assert.equal(readLink(hash).state, 'none')
  for (const hash of ['#p=', '#p=red', '#p=F6E7C8-2B1A3D-E0457B', '#p=%E0%A4%A', '#p=}body{-000000-000000-000000']) assert.deepEqual(readLink(hash), { state: 'bad', seeds: null }, hash)
})

test('stirring a pot moves lightness and hue, and a grey wakes up as it turns', () => {
  const red = hold('#D23F1E')
  assert.equal(pour(stir(red, 0, 0)), '#D23F1E')
  assert.ok(stir(red, 0, .2).L > red.L && stir(red, 0, 9).L < 1)
  assert.ok(Math.abs(stir(red, 1, 0).h - red.h) < 1e-9, 'once around comes home')
  const grey = hold('#808080'); assert.equal(stir(grey, 0, .3, .1).C, grey.C); assert.equal(stir(grey, .5, 0, .1).C, .1)
  assert.equal(sayColor('#FFFFFF'), 'white'); assert.match(sayColor('#D23F1E'), /red|orange/); assert.match(sayColor('#1F4FD8'), /blue/)
})

test('only a color a person picked is reported as moved', () => {
  const [move] = sayMoves(createPalette({ ...HOUSE, accent: '#F4B8C8' }))
  assert.match(move.text, /^Accent prints darker in Light\. As picked, it was too close to the paper/)
  assert.equal(sayMoves(createPalette(HOUSE)).length, 0)
  assert.ok(sayMoves(createPalette({ ...HOUSE, dark: { ...HOUSE, paper: '#101010', ink: '#202020' } })).every(({ theme }) => theme === 'dark'))
})

test('a glyph link names one of the twelve, and the page keeps to its grain budget', async () => {
  const { formIn, GRAINS, snippet } = await import('../kit/glyphs/forms.mjs'), { GLYPH_FORMS } = await import('../src/glyphs.mjs')
  assert.equal(formIn('#cup'), 'cup')
  for (const hash of ['', '#content', '#bloom', '#cinders', '#constructor', null]) assert.equal(formIn(hash), null, String(hash))
  const flock = Number(readFileSync(new URL('../kit/shell/shell.mjs', import.meta.url), 'utf8').match(/count: (\d+)/)[1])
  assert.ok(GRAINS.stage + GRAINS.choice * 12 + GRAINS[24] + GRAINS[48] + GRAINS[96] + flock <= 8000)
  for (const form of GLYPH_FORMS) assert.match(snippet(form, .4, false), new RegExp(`form: '${form}',\\n  energy: 0.4,\\n\\}\\)`))
  assert.match(snippet('cup', .4, true), /createSound[\s\S]+\n  sound,\n\}\)/)
  for (const page of ['index.html', 'glyphs.mjs']) assert.doesNotMatch(readFileSync(new URL(`../kit/glyphs/${page}`, import.meta.url), 'utf8'), /bloom|cinders/i)
})
