import test from 'node:test'
import assert from 'node:assert/strict'
import { imageFrame, mountImageFrame, mountViewport, eventsInWindow, workflowColumns, mountWorkflow, mountScrubber, mountPlayback, mountSystemGraph } from '@misty-step/manaburn/instruments.mjs'

test('consumer imports work without a browser', () => {
  for (const mount of [mountImageFrame, mountWorkflow, mountScrubber, mountPlayback, mountSystemGraph]) assert.equal(typeof mount, 'function')
  assert.match(import.meta.resolve('@misty-step/manaburn/instruments.css'), /instruments\.css$/)
})

test('independent branches share a stage until their join, regardless of input order', () => {
  const nodes = ['owner','model','code','code'].map((kind,id) => ({ id, kind }))
  const edges = [[3,1],[3,2],[1,0],[2,0]]
  assert.deepEqual(workflowColumns(nodes, edges), [[nodes[3]],[nodes[1],nodes[2]],[nodes[0]]])
  assert.throws(() => workflowColumns(nodes, [[3,4]]), /endpoint/)
  assert.throws(() => workflowColumns(nodes, [...edges,[0,3]]), /acyclic/)
  assert.throws(() => workflowColumns([...nodes,nodes[0]], edges), /unique/)
  assert.throws(() => workflowColumns([{kind:'other', id:1}], []), /glyph/)
})

test('scrubbing includes both endpoints and keeps coincident readings in source order', () => {
  const events = [10,11,12,10,9].map((time, id) => ({ id, time }))
  assert.deepEqual(eventsInWindow(events,10,11), [events[0],events[1],events[3]])
  assert.deepEqual(eventsInWindow(events,1,7), [])
  assert.throws(() => mountScrubber(null,{events,max:4,start:2,end:1}), RangeError)
})

test('playback rejects bad observations before replacing the host', () => {
  const frames = [{ time: 0 }, { time: 'Late' }]
  for (const options of [{frames: []}, {frames: [{}]}, {initial: 2}, {interval: 0}, {interval: 2 ** 31}])
    assert.throws(() => mountPlayback(null, { frames, ...options }), RangeError)
})

test('viewports require finite positions, positive dimensions and a named control before mounting', () => {
  const view = { x: -.5, y: .5, width: 2, height: .5 }
  const options = { view, onMove() {}, label: 'Overview' }
  for (const change of [{ x: Infinity }, { y: NaN }, { width: -1 }, { height: 0 }]) {
    assert.throws(() => mountViewport(null, { ...options, view: { ...view, ...change } }), RangeError)
  }
  assert.throws(() => mountViewport(null, { ...options, label: ' ' }), /label/)
  assert.throws(() => mountViewport(null, { ...options, onMove: null }), /onMove/)
})

test('a region is centered until an edge would expose empty space', () => {
  const size = { width: 120, height: 80 }
  const box = { x: .375, y: .375, width: .25, height: .25 }
  assert.deepEqual(imageFrame(size, 2, box, { padding: 0 }), { x: -180, y: -80, scale: 4 })
  assert.deepEqual(imageFrame(size, 2, { ...box, x: 0, y: .75 }, { maxZoom: 1.5 }), { x: 0, y: -40, scale: 2 })
  for (const width of [44, 600]) for (const height of [48, 330]) for (const aspect of [.45, 1, 3]) {
    for (const x of [0, .2, .5, .95]) for (const y of [0, .2, .5, .95]) {
      const crop = imageFrame({width, height}, aspect, {x, y, width: .05, height: .05})
      assert.ok(crop.x <= 0 && crop.y <= 0)
      assert.ok(crop.x + width * crop.scale >= width - 1e-6)
      assert.ok(crop.y + width * crop.scale / aspect >= height - 1e-6)
    }
  }
  assert.throws(() => imageFrame(size, 0, box), RangeError)
  assert.throws(() => imageFrame(size, 1, box, { padding: .5 }), RangeError)
  assert.throws(() => imageFrame(size, 1, box, { maxZoom: .5 }), RangeError)
  assert.throws(() => imageFrame(size, 1, { ...box, width: 0 }), RangeError)
})

test('region fit keeps the whole selection inside its inset, including the last line on a page', () => {
  const boxes = [
    {x:0, y:0, width:1, height:1},
    {x:.02, y:.946, width:.946, height:.054},
    {x:.95, y:0, width:.05, height:1},
    {x:.5, y:.5, width:.001, height:.001},
  ]
  for (const width of [240,580]) for (const height of [114,510]) for (const aspect of [.55,2]) {
    for (const box of boxes) {
      const size = {width,height}
      const {x,y,scale} = imageFrame(size, aspect, box, {fit:'region', padding:.08, maxZoom:4})
      const w = width * scale
      const h = w / aspect
      assert.ok(x + box.x * w >= width * .08 - 1e-6)
      assert.ok(y + box.y * h >= height * .08 - 1e-6)
      assert.ok(x + (box.x + box.width) * w <= width * .92 + 1e-6)
      assert.ok(y + (box.y + box.height) * h <= height * .92 + 1e-6)
      assert.ok(scale <= 4 * Math.max(1, height * aspect / width))
    }
  }
  const size = {width:200,height:100}
  assert.deepEqual(imageFrame(size, 1, boxes[0], {fit:'region', padding:0}), {x:50,y:0,scale:.5})
  assert.throws(() => imageFrame(size,1,boxes[0],{fit:'stretch'}),RangeError)
})
