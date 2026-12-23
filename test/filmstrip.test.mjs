import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mountFilmstrip } from '@misty-step/manaburn/instruments.mjs'

function strip() {
  const scrolls = []
  const motion = new EventTarget()
  let focused, resized
  const view = {
    direction:'ltr', getComputedStyle:() => view,
    matchMedia:() => motion,
    ResizeObserver: class {
      constructor(visit) { resized = visit }
      observe() {}
      disconnect() { resized = undefined }
    },
  }
  const children = [0,1,2,3].map(i => {
    const attrs = new Map()
    const element = Object.assign(new EventTarget(), {
      tagName:'BUTTON',
      getBoundingClientRect:() => ({left:i*80, right:i*80+70}),
      getAttribute:name => attrs.get(name) ?? null,
      setAttribute:(name,value) => attrs.set(name,value),
      removeAttribute:name => attrs.delete(name),
      focus:options => { assert.equal(options.preventScroll,true); focused = i },
    })
    return Object.defineProperty(element,'tabIndex',{
      set:value => attrs.set('tabindex',String(value)),
    })
  })
  const root = {
    children, ownerDocument:{defaultView:view}, scrollWidth:320, clientWidth:160,
    getBoundingClientRect:() => ({left:0,right:160}), scrollBy:options => scrolls.push(options),
  }
  const key = (i,key,options) => children[i].dispatchEvent(Object.assign(new Event('keydown', {cancelable:true}),{key,...options}))
  return {root,children,view,motion,scrolls,key, focused:() => focused, resize:() => resized?.()}
}

test('seeking a player reveals a single stop without taking focus or echoing an event', () => {
  const {root,children,focused,scrolls,resize,motion} = strip()
  const selections = []
  const rail = mountFilmstrip(root,{ initial:1, onSelect:i => selections.push(i) })
  assert.deepEqual(scrolls.at(-1),{left:35, behavior:'instant'})
  rail.update(2)
  assert.deepEqual(scrolls.at(-1),{left:115, behavior:'smooth'})
  assert.deepEqual(children.map(c => c.getAttribute('tabindex')),['-1','-1','0','-1'])
  assert.deepEqual(children.map(c => c.getAttribute('aria-current')),[null,null,'step',null])
  assert.deepEqual(selections,[])
  assert.equal(focused(),undefined)
  resize()
  assert.deepEqual(scrolls.at(-1),{left:115, behavior:'instant'})
  motion.matches = true
  rail.update(3)
  assert.equal(scrolls.at(-1).behavior,'instant')
  assert.throws(() => rail.update(4),RangeError)
  rail.destroy()
})

test('click, keyboard, reading direction and cleanup', () => {
  const {root,children,key,focused,view} = strip()
  const picks = []
  children[1].setAttribute('aria-current','page')
  children[1].setAttribute('tabindex','2')
  const rail = mountFilmstrip(root,{onSelect:i => picks.push(i)})
  assert.equal(key(0,'ArrowLeft'),false)
  assert.equal(key(0,'ArrowRight'),false)
  assert.equal(focused(),1)
  for (const mod of ['altKey','ctrlKey','shiftKey','metaKey','isComposing']) assert.equal(key(1,'End',{[mod]:true}),true)
  key(1,'End')
  key(3,'Home')
  view.direction='rtl'
  key(0,'ArrowLeft')
  children[2].dispatchEvent(new Event('click'))
  rail.destroy()
  rail.update(0)
  key(2,'ArrowRight')
  children[2].dispatchEvent(new Event('click'))
  assert.deepEqual(picks,[1,3,0,1,2])
  assert.deepEqual(children.map(c => c.getAttribute('aria-current')),[null,'page',null,null])
  assert.deepEqual(children.map(c => c.getAttribute('tabindex')),[null,'2',null,null])
  assert.throws(() => mountFilmstrip(root,{initial:-1,onSelect(){}}),RangeError)
  assert.throws(() => mountFilmstrip(root,{}),/onSelect/)
  children[1].disabled=true
  assert.throws(() => mountFilmstrip(root,{onSelect(){}}),/enabled/)
})

test('jumps across a full viewport reveal the focused frame immediately in both directions', () => {
  const {root,children,key,scrolls,focused} = strip()
  const rail = mountFilmstrip(root,{onSelect(){}})
  key(0,'End')
  assert.equal(focused(),3)
  assert.deepEqual(scrolls.at(-1), {left:195, behavior:'instant'})
  children[0].getBoundingClientRect = () => ({left:-115, right:-45})
  key(3,'Home')
  assert.equal(focused(),0)
  assert.deepEqual(scrolls.at(-1), {left:-160, behavior:'instant'})
  key(0,'ArrowRight')
  assert.deepEqual(scrolls.at(-1), {left:35, behavior:'smooth'})
  rail.destroy()
})
