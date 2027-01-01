import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { EASING, SPRINGS, TIMING, createTimeline, springAt, springEasing, springSeconds, tween } from '@misty-step/manaburn'

const css = readFileSync(new URL('../src/manaburn.css', import.meta.url), 'utf8')
const tokens = JSON.parse(readFileSync(new URL('../src/tokens.json', import.meta.url))).motion

test('pages and films share one set of springs, curves and times', () => {
  assert.deepEqual(Object.fromEntries(Object.entries(TIMING).map(([name, ms]) => [name, ms + 'ms'])), tokens.duration)
  for (const [name, spring] of Object.entries(SPRINGS)) {
    assert.deepEqual(tokens.springs[name], spring)
    const end = springSeconds(spring), path = Array.from({ length: 400 }, (_, i) => springAt(i / 400 * end, spring))
    assert.ok(Math.max(...path) < 1.01 && Math.abs(springAt(end, spring) - 1) <= .002, name + ' comes home without a visible bounce')
  }
  assert.ok(css.includes(`--mb-ease-settle: ${springEasing().easing};`) && springEasing().duration === TIMING.settle, 'run springEasing() and paste it into manaburn.css')
  // Halfway along each Bézier, worked out by hand from its control points.
  for (const [name, time, place] of [['out', .33125, .875], ['inOut', .479375, .5], ['drawer', .245, .77]]) assert.ok(Math.abs(EASING[name](time) - place) < 1e-4, name)
})

test('a film gives every frame one scene, and the same frame twice', () => {
  const film = createTimeline({ fps: 30, scenes: [{ name: 'ask', seconds: 1 }, { name: 'answer', seconds: 2 }] })
  assert.deepEqual([film.frames, film.frameOf('answer'), film.at(29).name, film.at(30).name, film.at(9999).name], [90, 30, 'ask', 'answer', 'answer'])
  assert.deepEqual([film.at(30).enter, film.at(60).enter, film.at(60).leave, film.at(89).progress], [0, 1, 0, 1])
  assert.deepEqual(film.at(41), film.at(41))
  assert.deepEqual([tween(0, { at: 1, from: 4, to: 8 }), tween(9, { at: 1, from: 4, to: 8 })], [4, 8])
})
