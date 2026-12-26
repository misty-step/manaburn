import assert from 'node:assert/strict'
import { test } from 'node:test'
import { end, frame, seconds, stamp } from '../kit/particles/turn/turn.mjs'

test('one clock across the minute boundary, regardless of tool concurrency', () => {
  assert.equal(stamp(0), '14:08:32.0')
  assert.equal(stamp(280), '14:09:00.0')
  assert.equal(stamp(end), '14:09:14.8')
  assert.equal(seconds(end), '42.8s')
  assert.equal(frame(Infinity).t, 0)
  assert.equal(frame(-1).t, 0)
  assert.equal(frame(1e18).t, end)
  for (let t = 0; t <= end; t++) {
    const { active, rows, done } = frame(t)
    assert.equal(done, t === end)
    assert.equal(active.length, done ? 0 : t < 120 || t >= 220 ? 1 : t < 196 ? 3 : 2)
    for (const row of rows) {
      assert.ok(row.elapsed >= 0 && row.elapsed <= t)
      if (row.status === 'waiting') assert.equal(row.elapsed, 0)
    }
  }
})

test('the failed request remains in the report and rewinds independently of the retry', () => {
  const triple = frame(120)
  assert.deepEqual(triple.active.map(r => r.start), [120, 120, 120])
  assert.deepEqual(frame(220).active.map(r => r.name), ['Check assets'])
  assert.equal(frame(235).active[0].status, 'retry')
  assert.deepEqual(frame(end).rows.map(r => r.elapsed), [56, 64, 76, 115, 100, 81, 69, 43])
  assert.deepEqual(frame(end).rows.slice(4, 6).map(r => r.status), ['error', 'success'])
  assert.equal(frame(end - 1).done, false)
  assert.deepEqual(frame(120), triple)
})
