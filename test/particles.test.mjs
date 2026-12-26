import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { ACTIVITY_STATES, mountActivity } from '@misty-step/manaburn/activity.mjs'
import { mountParticles, PARTICLES, readParticles } from '../src/particles.mjs'
import { createGrains, createPaper, sequence } from '../src/stage.mjs'

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8'), forms = Object.keys(PARTICLES)
const words = (form, data) => readParticles(form, data).words

test('each form has one purpose, one refusal and one settled close call, and the guide and the page tell the same', () => {
  const page = read('kit/particles/index.html'), card = read('guide/cards/particles.md')
  for (const [id, { name, purpose, avoid, instead }] of Object.entries(PARTICLES)) {
    for (const line of [purpose, avoid]) assert.match(line, /^[A-Z][^.]+\.$/, `${id} is one sentence: ${line}`)
    assert.match(instead, /take/, id)
    assert.ok(card.includes(name) && card.includes(purpose) && card.includes(avoid) && card.includes(instead), `${id} in the guide`)
    assert.ok(page.includes(`href="#${id}"`) && page.includes(`<section class="form" id="${id}"`), `${id} on the page`)
    assert.match(page.slice(page.indexOf(`<section class="form" id="${id}"`)), /<dt>In our products<\/dt><dd>[A-Z]/, `${id} has a real example`)
  }
  assert.throws(() => mountParticles({}, 'snow'), RangeError)
})

test('without data a form knows nothing and says so', () => {
  for (const form of forms) for (const data of [{}, { lanes: null, items: null, values: null, levels: null, links: null, text: null }, { lanes: 'x', open: NaN, of: 3, values: [NaN], levels: [] }]) {
    const { facts, words } = readParticles(form, data)
    assert.equal(facts, null, form); assert.match(words, /^[A-Z].+\.$/, form)
  }
  assert.equal(words(forms[0], { empty: 'Der Zähler läuft noch nicht.' }), 'Der Zähler läuft noch nicht.')
})

test('Confluence counts what is measured and names what is not', () => {
  const lanes = [{ name: 'Phone', rate: 12 }, { name: 'Mail', rate: 24 }, { name: 'Post' }], data = { lanes, to: 'Ines', unit: 'messages a minute' }
  assert.equal(words('confluence', data), '36 messages a minute into Ines: Mail 24, Phone 12. Post is not measured.')
  assert.equal(words('confluence', { ...data, focus: 'Mail' }), 'Mail: 24 of 36 messages a minute into Ines.')
  assert.equal(words('confluence', { lanes: [{ name: 'Phone', rate: 0 }], to: 'Ines' }), 'Nothing is passing into Ines.')
  assert.equal(words('confluence', { lanes: [{ name: 'Phone', rate: -4 }], to: 'Ines' }), 'Nobody has measured what passes into Ines.')
})

test('Quorum names what is open and tells closed from never asked', () => {
  const items = [{ name: 'Rent', open: true }, { name: 'Keys', open: false }, { name: 'Date', open: true }]
  assert.equal(words('quorum', { items, noun: 'questions' }), '2 of 3 questions still open: Rent and Date.')
  assert.equal(words('quorum', { items: items.map(item => ({ ...item, open: false })), noun: 'questions' }), 'All 3 questions are settled.')
  assert.equal(words('quorum', { items: [], noun: 'questions' }), 'No questions to settle.')
  assert.equal(words('quorum', { open: 40, of: 60, noun: 'cards' }), '40 of 60 cards still open.')
  assert.equal(readParticles('quorum', { open: 9, of: 4 }).facts.open, 4)
})

test('Signal says when, how often and when it was never said', () => {
  const data = { levels: [.2, .9, .1], length: 94, name: 'reeds' }
  assert.equal(words('signal', data), 'A recording of 1:34.')
  assert.equal(words('signal', { ...data, at: 21.4 }), '“reeds” at 0:21 of 1:34.')
  assert.equal(words('signal', { ...data, at: [47, 9.8] }), '“reeds” 2 times in 1:34: 0:09 and 0:47.')
  assert.equal(words('signal', { ...data, at: [] }), '“reeds” is not in this recording.')
  assert.deepEqual(readParticles('signal', { ...data, at: [-1, 40, 900] }).facts.at, [40], 'a moment outside the recording is no moment')
})

test('Distribution counts real readings on either side of a line', () => {
  const values = [5, 1, 3, 2, 4, NaN, null], data = { values, unit: 'ms', noun: 'answers' }
  assert.equal(words('distribution', data), '5 answers from 1 to 5 ms. Half are at 3 ms or less.')
  assert.equal(words('distribution', { ...data, from: 4 }), '2 of 5 answers at 4 ms or more.')
  assert.equal(words('distribution', { ...data, to: 1 }), '1 of 5 answers at 1 ms or less.')
  assert.equal(words('distribution', { ...data, from: 2, to: 4 }), '3 of 5 answers between 2 and 4 ms.')
  assert.deepEqual(values.slice(0, 2), [5, 1], 'the caller’s list is left alone')
  const { lo, hi } = readParticles('distribution', { values: [7] }).facts; assert.ok(hi > lo)
})

test('Fracture says where, tells broken from not known, and a chain needs two ends', () => {
  const stops = ['Phone', 'Relay', 'Cloud']
  assert.equal(words('fracture', { stops, links: [true, true] }), 'Connected from Phone to Cloud.')
  assert.equal(words('fracture', { stops, links: [true, false] }), 'Broken between Relay and Cloud.')
  assert.equal(words('fracture', { stops, links: [.6, null] }), 'Coming back between Phone and Relay, 60%. Not known between Relay and Cloud.')
  assert.equal(words('fracture', { stops }), 'Not known between Phone and Relay and between Relay and Cloud.')
  assert.equal(readParticles('fracture', { stops: ['Phone'], links: [] }).facts, null)
})

test('Imprint reads out what it prints', () => {
  assert.equal(words('imprint', { text: 18, name: 'Spring tide, June' }), 'Spring tide, June: 18.')
  assert.equal(words('imprint', { text: 0 }), '0.'); assert.equal(readParticles('imprint', { text: '  ' }).facts, null)
})

test('the particles page proposes three real places and offers a way to measure a phone', () => {
  const page = read('kit/particles/index.html')
  for (const name of ['Overmind', 'Cantrip', 'Cloudpost']) assert.ok(page.includes(name), name)
  for (const form of ['Quorum', 'Signal', 'Fracture']) assert.match(page.slice(page.indexOf('id="proposals"'), page.indexOf('id="measure"')), new RegExp(`<b>${form}</b>`), form)
  assert.match(page.slice(page.indexOf('id="measure"')), /iPhone[^<]*battery|battery[^<]*iPhone/i)
  assert.match(read('src/particles.mjs'), /get frames\(\) \{ return stage\.frames \}/)
})

test('grains land on paper as printed ink: round, clipped at the edge, and only the changed part is sent', () => {
  const sent = [], canvas = { getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData: (image, x, y, ...rect) => sent.push({ image, rect }) }) }
  const paper = createPaper(canvas), ink = [200, 40, 10, 255]
  paper.size(20, 10, 2)
  const alpha = (x, y) => sent.at(-1).image.data[(y * 40 + x) * 4 + 3]
  paper.start(); paper.dot(5, 5, 2, ink); paper.show()
  assert.equal(alpha(10, 10), 255); assert.equal(alpha(20, 10), 0); assert.deepEqual([...sent.at(-1).image.data.slice((10 * 40 + 10) * 4, (10 * 40 + 10) * 4 + 3)], [200, 40, 10])
  const [, , w, h] = sent.at(-1).rect; assert.ok(w <= 10 && h <= 10, 'a small grain sends a small patch')
  paper.start(); paper.dot(5, 5, 2, ink, .5); paper.dot(5, 5, 2, ink, .5); paper.show()
  assert.ok(Math.abs(alpha(10, 10) - 191) <= 2, 'two half inks lie over each other')
  paper.start(); paper.dot(-3, 5, 4, ink); paper.dot(0, 0, 0, ink); paper.dot(NaN, 5, 2, ink); paper.show()
  assert.equal(alpha(0, 10), 255); assert.equal(alpha(10, 10), 0, 'the last frame is gone')
  let drawn = 0; const base = () => { drawn++; paper.dot(10, 5, 1, ink) }
  for (let i = 0; i < 3; i++) { paper.start('rails', base); paper.dot(4 + i, 5, 1, ink); paper.show() }
  assert.equal(drawn, 1, 'what lies still is drawn once'); assert.equal(alpha(20, 10), 255); assert.equal(alpha(8, 10), 0); assert.equal(alpha(12, 10), 255)
})

test('the same seed draws the same grains', () => {
  assert.deepEqual(createGrains(50, 3), createGrains(50, 3)); assert.notDeepEqual(createGrains(50, 3), createGrains(50, 4))
  const next = sequence(0), seen = Array.from({ length: 200 }, next); assert.ok(seen.every(v => v >= 0 && v < 1) && new Set(seen).size > 190)
})

test('one engine: nothing else in the package keeps its own clock for grains', () => {
  for (const file of ['activity', 'particles', 'glyphs', 'ambient', 'print', 'ink']) {
    const code = read(`src/${file}.mjs`)
    assert.match(code, /mountStage\(canvas/, file); assert.doesNotMatch(code, /requestAnimationFrame|new (?:\w+\.)?(?:Resize|Intersection|Mutation)Observer/, file)
  }
  assert.ok(!readdirSync(new URL('../src', import.meta.url)).some(file => /particle.*particle/.test(file)))
})

test('activity is an importable module and rejects invalid settings before touching the canvas', () => {
  assert.deepEqual(ACTIVITY_STATES, ['idle', 'thinking', 'active', 'waiting', 'complete', 'error'])
  for (const variant of ['toString', 'snow', null]) assert.throws(() => mountActivity(null, { variant }), RangeError)
  for (const state of ['running', 'paused', '']) assert.throws(() => mountActivity(null, { state }), RangeError)
  for (const size of [0, -5, NaN, Infinity, '24px']) assert.throws(() => mountActivity(null, { size }), RangeError)
})
