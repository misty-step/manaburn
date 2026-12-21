import test from 'node:test'
import assert from 'node:assert/strict'
import { eventsInWindow, workflowColumns, mountWorkflow, mountScrubber, mountSystemGraph } from '@misty-step/manaburn/instruments.mjs'

test('consumer imports work without a browser', () => {
  for (const mount of [mountWorkflow, mountScrubber, mountSystemGraph]) assert.equal(typeof mount, 'function')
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
