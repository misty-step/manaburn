import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { clock, depth, town } from '../kit/quay/town.mjs'
import { dyesCSS } from '../kit/quay/dyes.mjs'

test('one delay moves every place on the quay, and the places agree with each other', () => {
  for (let late = 0; late <= 90; late += 5) {
    const t = town(late)
    assert.equal(t.docks, 1090 + late)
    assert.equal(t.office.rows[0].now, t.ticket.docks)
    assert.ok(t.clinic.list.find(({ boat }) => boat).at >= t.docks + 15, 'Ada has time to walk')
    assert.equal(new Set(t.clinic.list.map(({ at }) => at)).size, 3, 'nobody shares a slot')
    assert.equal(t.office.rows[0].berth, depth(t.docks) >= 3.6 ? 1 : 2)
    assert.notEqual(t.office.rows[0].berth, t.office.rows[1].berth)
    assert.ok(t.radio.filled >= late && t.ticket.bus >= t.docks + 8 && t.office.rows[2].now >= t.docks + 35)
  }
  const early = town(0), late = town(90)
  assert.equal(early.radio.songs.length, 0)
  assert.ok(early.tide.deep && !late.tide.deep && late.library.dropBox && late.inn.box && late.clinic.stays)
  assert.equal(clock(1090), '18:10')
})

test('the nine palettes are exactly what the engine makes from four colors each', () => {
  assert.equal(readFileSync(new URL('../kit/quay/dyes.css', import.meta.url), 'utf8'), dyesCSS())
})
