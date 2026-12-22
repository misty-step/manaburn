import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mountHistogram } from '@misty-step/manaburn/instruments.mjs'

const bins = [0, 6, 0, 0, 2].map((count,i) => ({ count, label:'Day ' + i + ', ' + count + ' entries' }))
test('a histogram needs a nonempty interval and a valid starting position', () => {
  for (const value of [[], [{count:0,label:'empty'}], [{count:-1,label:'bad'}], [{count:1}], [{count:.1,label:'bad'}]])
    assert.throws(() => mountHistogram(null, { bins:value }), RangeError)
  for (const initial of [-1,0,3,5]) assert.throws(() => mountHistogram(null, { bins, initial }), RangeError)
  assert.throws(() => mountHistogram(null, { bins }), TypeError)
})

class Node extends EventTarget {
  attributes = new Map()
  children = []
  append(...nodes) { this.children.push(...nodes) }
  setAttribute(key,value) { this.attributes.set(key,String(value)) }
  removeAttribute(key) { this.attributes.delete(key) }
  getBoundingClientRect() { return {left:16,width:200} }
  focus() {}
  setPointerCapture() {}
  remove() { this.removed = true }
}

test('pointer and keyboard use original indices, skip gaps and leave scroll updates silent', t => {
  const previous = globalThis.document
  globalThis.document = { createElement:() => new Node(), createElementNS:() => new Node() }
  t.after(() => { if (!previous) delete globalThis.document; else globalThis.document = previous })
  const selected = [], preview = []
  let plot
  const api = mountHistogram({replaceChildren:node => { plot=node }}, {
    bins, label:'Day', onSelect:i => selected.push(i), onPreview:i => preview.push(i),
  })
  const [chart,input] = plot.children
  const point = (type, x, id=1) => plot.dispatchEvent(Object.assign(new Event(type),
    { clientX:x, button:0, isPrimary:true, pointerId:id }))
  assert.equal(input.attributes.get('aria-valuetext'),bins[1].label)
  assert.equal(input.max,1)
  assert.equal(chart.children[3].attributes.get('height'),'0')
  point('pointermove',170)
  point('pointerleave',220)
  assert.deepEqual(preview,[4,undefined])
  point('pointerdown',-2)
  point('pointermove',220,2)
  point('pointermove',180)
  point('pointermove',176)
  point('pointercancel',170)
  assert.deepEqual(selected,[1,4])
  assert.equal(input.value,'1')
  input.value = '0'
  input.dispatchEvent(new Event('input'))
  assert.deepEqual(selected,[1,4,1])
  api.update(4)
  assert.throws(() => api.update(2), RangeError)
  assert.equal(input.attributes.get('aria-valuetext'),bins[4].label)
  api.destroy()
  input.dispatchEvent(new Event('input'))
  point('pointerdown',20)
  assert.deepEqual(selected,[1,4,1])
  assert.equal(plot.removed,true)
})
