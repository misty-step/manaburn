import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mountHistogram, mountStackedArea, stackAreas } from '@misty-step/manaburn/instruments.mjs'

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

test('stacked series share their boundaries and include empty intervals', () => {
  assert.deepEqual(stackAreas([{ values:[1,2] }, { values:[2,0] }, { values:[0,0] }]), {
    peak:3, paths:['M0 2H1V1H2V3H3V3H0Z','M0 0H1V1H2V3H3V3H2V1H1V2H0Z'],
  })
  assert.deepEqual(stackAreas([{ values:[0] }]), {peak:0, paths:['M0 0H1V0H0Z']})
  for (const values of [[], [[]], [[1], [2,3]], [[-1]], [[1,Infinity]], [[NaN]], [[1e308,1e308]], [Array(2)]])
    assert.throws(() => stackAreas(values.map(values => ({values}))), RangeError)
  assert.throws(() => mountStackedArea(null,{ bins:[{values:[1]}] }), TypeError)
  assert.throws(() => mountStackedArea(null,{ bins:[{values:[1]}],initial:1 }), RangeError)
})

test('the reader can select zero and move through each interval with one keyboard stop', t => {
  const previous = globalThis.document
  globalThis.document = { createElement:() => new Node(), createElementNS:() => new Node() }
  t.after(() => { if (!previous) delete globalThis.document; else globalThis.document = previous })
  const selected = []
  let plot
  const control = mountStackedArea({replaceChildren:node => { plot=node }}, {
    bins: [{label:'Mon, none',values:[0,0]}, {label:'Tue, six',values:[2,4]}],
    label:'Day', initial:1, onSelect:i => selected.push(i),
  })
  const [chart, input] = plot.children
  assert.equal(control.peak,6)
  assert.equal(input.max,1)
  assert.equal(input.attributes.get('aria-valuetext'),'Tue, six')
  plot.dispatchEvent(Object.assign(new Event('pointerdown'), {clientX:25, pointerId:1, button:0, isPrimary:true}))
  assert.equal(input.attributes.get('aria-valuetext'),'Mon, none')
  input.value = '1'
  input.dispatchEvent(new Event('input'))
  control.highlight(0)
  assert.ok(chart.children[1].attributes.has('data-muted'))
  control.highlight()
  assert.ok(!chart.children[1].attributes.has('data-muted'))
  assert.throws(() => control.highlight(2), RangeError)
  control.update(0)
  assert.equal(input.value,'0')
  assert.throws(() => control.update(-1), RangeError)
  control.destroy()
  input.dispatchEvent(new Event('input'))
  assert.deepEqual(selected,[0,1])
  assert.equal(plot.removed,true)
})
