import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mountMultiSelect, mountSegmentedTabs, mountToast, mountDialog } from '@misty-step/manaburn/controls.mjs'

test('MultiSelect refuses to discard choices on a single-value field', () => {
  assert.throws(() => mountMultiSelect({ multiple: false }), /multiple/)
})

test('segmented tabs reject broken panel references before taking over the keyboard', () => {
  const panel = {}
  const tabs = {
    querySelectorAll: () => [{ getAttribute: () => 'a' }, { getAttribute: () => 'b' }],
    ownerDocument: { getElementById: id => id === 'a' ? panel : null },
  }
  assert.throws(() => mountSegmentedTabs(tabs), /distinct panel/)
  tabs.ownerDocument.getElementById = () => panel
  assert.throws(() => mountSegmentedTabs(tabs), /distinct panel/)
})

class Element extends EventTarget {
  attrs = new Map()
  classList = new Set()
  children = []
  ownerDocument = doc
  append(...nodes) { this.children.push(...nodes) }
  setAttribute(name, value) { this.attrs.set(name, value) }
  removeAttribute(name) { this.attrs.delete(name) }
  click() { this.dispatchEvent(new Event('click')) }
  matches() { return false }
  remove() { this.removed = true }
}
const doc = { createElement: () => new Element(), createElementNS: () => new Element() }

test('a replaced toast stays visible for its full duration and never steals focus', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const host = new Element()
  host.classList.remove = host.classList.delete
  const toast = mountToast(host, { duration: 3000 })
  const [status, dismiss] = host.children
  assert.equal(status.attrs.get('role'), 'status')
  assert.equal(dismiss.hidden, true)
  toast.show('First')
  t.mock.timers.tick(2500)
  toast.show('Second')
  t.mock.timers.tick(1000)
  assert.equal(status.textContent, 'Second')
  host.dispatchEvent(new Event('pointerenter'))
  t.mock.timers.tick(5000)
  assert.equal(dismiss.hidden, false)
  host.dispatchEvent(new Event('pointerleave'))
  t.mock.timers.tick(3000)
  assert.equal(status.textContent, '')
  toast.show('Third')
  dismiss.click()
  assert.equal(dismiss.hidden, true)
  toast.destroy()
  assert.ok(status.removed && dismiss.removed)
})

test('dialog opens natively and releases its trigger on teardown', () => {
  const trigger = new Element(), dialog = new Element()
  dialog.showModal = () => { dialog.open = true }
  dialog.close = () => { dialog.open = false }
  dialog.querySelector = () => null
  const control = mountDialog(trigger, dialog)
  assert.equal(trigger.attrs.get('aria-controls'), dialog.id)
  trigger.click()
  assert.ok(dialog.open)
  control.destroy()
  trigger.click()
  assert.ok(!dialog.open)
})
