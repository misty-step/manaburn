import test from 'node:test'
import assert from 'node:assert/strict'
import { createPlate, createForces, createParticles, dither, stipple, processes } from '@misty-step/manaburn/surfaces.mjs'

function marks(process, tone, force) {
  const output = []
  createPlate({ width: 72, height: 48, pitch: 4, tone, process }).draw((...p) => output.push(p), .05, force)
  return output
}

test('AM holds position and doubles radius with four times the ink', () => {
  const light = marks('am', () => .2)
  assert.deepEqual(marks('am', () => .8), light.map(([x,y,r]) => [x,y,r*2]))
  assert.deepEqual(light.slice(0,3).map(([x]) => x), [2,6,10])
})

test('FM preserves the minimum separation and adds ink without moving or resizing existing points', () => {
  const points = stipple(60,40,3)
  assert.ok(points.length > 120)
  for (const [i,p] of points.entries()) for (const q of points.slice(i+1)) {
    assert.ok(Math.hypot(p.x-q.x,p.y-q.y) >= 3)
  }
  const light = marks('fm', () => .25), dark = marks('fm', () => .8)
  assert.ok(dark.length > light.length * 2)
  assert.deepEqual(light, dark.filter(([x]) => light.some(([old]) => old === x)))
  assert.equal(new Set(dark.map(p => p[2])).size, 1)
})

test('ordered screen repeats and diffusion never wraps into the next row', () => {
  assert.deepEqual([...dither(Array(8).fill(.5),4)], [1,0,1,0,0,1,0,1])
  assert.deepEqual([...dither([0,0,.49,.49,0,0],3,'atkinson')], [0,0,0,0,0,0])
  assert.deepEqual([...dither([.49,.49,.49],3,'atkinson')], [0,1,0])
  assert.throws(() => dither([0,1,0],2), RangeError)
})

test('a local impulse reaches a distant point and dissipates', () => {
  const field = createForces()
  field.poke(.5,.5)
  const strength = () => Math.hypot(...field.sample(.75,.5))
  assert.ok(strength() < .00001)
  field.step(.24)
  const crest = strength()
  assert.ok(crest > .001)
  field.step(5)
  assert.ok(strength() < crest/20)
})

test('every process responds to the same lens and curl', () => {
  const tone = (x,y) => x*y
  for (const settings of [{lens: 2, reach: .5}, {curl: 2}]) {
    const field = createForces(settings)
    field.point(.6,.6)
    for (const process of processes) {
      assert.notDeepEqual(marks(process,tone,field.sample), marks(process,tone), process)
    }
  }
})

test('particle identities survive a reversal and converge without perpetual drift', () => {
  const cloud = createParticles([[0,0]])
  const [p] = cloud.points
  cloud.retarget([[1,1]])
  cloud.step(.1)
  assert.ok(p.x > 0 && p.x < 1)
  const speed = p.vx
  cloud.retarget([[0,0]])
  assert.equal(p.vx, speed)
  cloud.step(2)
  assert.ok(p.age > 2 && Math.abs(p.x) < .0001)
  assert.equal(cloud.points[0], p)
  cloud.retarget([[.5,.5]], true)
  assert.deepEqual([p.x,p.y,p.vx,p.vy],[.5,.5,0,0])
})
