import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { mountPageTurns } from '../src/flipbook.mjs'

function reader() {
  const turns = []
  const root = new EventTarget()
  const image = new EventTarget()
  root.closest = image.closest = () => null
  const { destroy } = mountPageTurns(root, { swipeArea: image, onTurn: step => turns.push(step) })
  const fire = (node, type, props) => node.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), props))
  const key = (key, props = {}) => fire(root, 'keydown', { key, ...props })
  const touch = (type, ...pairs) => {
    const points = pairs.map(([clientX, clientY], identifier) => ({ clientX, clientY, identifier }))
    return fire(image, 'touch' + type, { touches: type === 'end' ? [] : points, changedTouches: points })
  }
  return { root, turns, key, touch, destroy }
}

test('page turns leave selection, controls, shortcuts and pinch zoom alone', () => {
  const { root, turns, key, touch, destroy } = reader()
  key('ArrowLeft', { shiftKey:true })
  key('ArrowRight', { altKey:true })
  key('ArrowLeft', { isComposing:true })
  key('ArrowDown')
  root.closest = selector => selector.includes('input') ? root : null
  key('ArrowRight')
  root.closest = () => null
  const a = [100, 60]
  for (const end of [[102,60],[152,99],[80,105]]) {
    touch('start',a)
    assert.equal(touch('end',end),true)
  }
  touch('start',a)
  touch('move',[92,91])
  touch('end',[10,75])
  touch('start',a)
  touch('start',a,[35,90])
  touch('end',[10,61])
  touch('start',a)
  touch('cancel')
  touch('end',[210,61])
  assert.deepEqual(turns,[])
  destroy()
})

test('one swipe or key produces one signed step until the reader unmounts', () => {
  const { turns, key, touch, destroy } = reader()
  const swipe = () => {
    touch('start',[244,60])
    touch('move',[185,62])
    touch('move',[103,64])
    return touch('end',[71,68])
  }
  assert.equal(swipe(),false)
  touch('start',[90,77])
  touch('end',[221,79])
  assert.equal(key('ArrowLeft'),false)
  key('ArrowRight')
  destroy()
  assert.equal(swipe(),true)
  assert.equal(key('ArrowLeft'),true)
  assert.deepEqual(turns,[1,-1,-1,1])
})

test('fluid headings in flipbook.css include a rem intercept so 200% browser zoom scales text', () => {
  const css = readFileSync(new URL('../src/flipbook.css', import.meta.url), 'utf8')
  for (const match of css.matchAll(/(?:font-size|font):[^;]*clamp\(([^)]+)\)/g)) {
    const middle = match[1].split(',')[1]?.trim() ?? ''
    assert.match(middle, /\drem\b/, `fluid clamp() must include a rem intercept: ${match[0]}`)
  }
})
