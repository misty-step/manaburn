import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mountPlayback } from '@misty-step/manaburn/instruments.mjs'

const frames = [1,0,0,2,0,3].map((count,i) => ({time:String(1980+i), stop:count > 0}))
test('a playback scale has two reachable ends and named controls', () => {
  for (const i of [0,5]) {
    const missing = frames.with(i,{time:'gap', stop:false})
    assert.throws(() => mountPlayback(null,{frames:missing}), /first and last/)
  }
  for (const steps of [{}, {previous:'   ',next:'Next'}, {previous:'Back',next:true}])
    assert.throws(() => mountPlayback(null,{frames,steps}), /labels/)
})

class Node extends EventTarget {
  ownerDocument = globalThis.document
  children = []
  dataset = {}
  classList = {add() {}}
  get valueAsNumber() { return Number(this.value) }
  append(...nodes) { this.children.push(...nodes) }
  replaceChildren(...nodes) { this.children = nodes }
  setAttribute(key,value) { this[key] = value }
  remove() { this.removed = true }
  after() {}
}

test('play and step skip gaps, direct seeking reaches every point', t => {
  const media = new EventTarget()
  const document = Object.assign(new EventTarget(), {
    createElement:() => new Node(), createElementNS:() => new Node(),
  })
  let tick
  const env = {
    document, matchMedia:() => media, setInterval:fn => (tick=fn), clearInterval:() => { tick = null },
  }
  for (const [key,value] of Object.entries(env)) {
    const before = Object.getOwnPropertyDescriptor(globalThis,key)
    globalThis[key] = value
    t.after(() => before ? Object.defineProperty(globalThis,key,before) : delete globalThis[key])
  }
  const root = new Node()
  const seen = []
  const player = mountPlayback(root, {
    frames, steps:{previous:'Earlier reading',next:'Later reading'}, onFrame:(_,i) => seen.push(i),
  })
  const [back,play,next,track] = root.children[0].children
  assert.equal(back['aria-label'],'Earlier reading')
  assert.equal(next['aria-label'],'Later reading')
  next.onclick()
  back.onclick()
  player.seek(2)
  play.onclick()
  tick()
  tick()
  assert.equal(tick,null)
  assert.equal(next['aria-disabled'],'true')
  play.onclick()
  const slider = track.children[0]
  slider.value = 4
  slider.oninput()
  assert.equal(tick,null)
  back.onclick()
  assert.deepEqual(seen,[0,3,0,2,3,5,0,4,3])
  player.destroy()
  assert.ok(root.children[0].removed)
})
