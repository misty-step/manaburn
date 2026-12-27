import { test } from 'node:test'
import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { gzipSync } from 'node:zlib'
import { mountOptimisticActions, optimisticActionScript } from '@misty-step/manaburn/optimistic-action.mjs'

function element(attrs = {}) {
  return {
    attrs, dataset: {}, isConnected: true, ariaBusy: null, ariaPressed: null,
    getAttribute(name) { return attrs[name] ?? null },
    setAttribute(name, value) { attrs[name] = value },
    hasAttribute(name) { return name in attrs },
    toggleAttribute(name, on) { if (on) attrs[name] = ''; else delete attrs[name] },
    after(child) { this.toast = child; child.previousElementSibling = this },
    remove() { this.isConnected = false },
    showPopover() { this.open = true },
  }
}

// Run exactly the script a Blood template embeds, with no imported helpers.
function page(t, send) {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const listeners = new Map()
  const document = {
    baseURI: 'https://studio.test/list',
    createElement: () => element(),
    addEventListener(type, fn, { signal }) {
      listeners.set(type, fn)
      signal.addEventListener('abort', () => listeners.delete(type))
    },
  }
  class Fields extends URLSearchParams {
    constructor(form, button) {
      super(form.fields)
      if (button?.name) this.append(button.name, button.value)
    }
  }
  const location = Object.freeze(new URL(document.baseURI))
  const fetch = t.mock.fn(send)
  const destroy = runInNewContext(optimisticActionScript, {
    document, location, fetch, FormData: Fields, URL, URLSearchParams, AbortController,
    setTimeout, clearTimeout,
  })
  t.after(destroy)
  function dispatch(type, target, submitter) {
    const event = Object.assign(new Event(type, { cancelable: true }), { submitter })
    Object.defineProperty(event, 'target', { value: target })
    const done = listeners.get(type)?.(event)
    return { prevented: event.defaultPrevented, done }
  }
  return { dispatch, destroy, fetch, location }
}

test('POST toggles before fetch starts, keeps submitter data and commits without navigation', async t => {
  const request = Promise.withResolvers()
  const button = Object.assign(element({ formaction: '/vote' }), { name: 'vote', value: '+1', ariaPressed: 'false' })
  const form = Object.assign(element({ method: 'POST', action: '/other' }), { fields: 'id=18&tag=a&tag=b' })
  let atFetch
  const { dispatch, fetch, location } = page(t, () => {
    atFetch = [button.ariaPressed, button.ariaBusy]
    return request.promise
  })
  const first = dispatch('submit', form, button)
  assert.equal(first.prevented, true)
  assert.deepEqual(atFetch, ['true', 'true'])
  assert.equal(dispatch('submit', form, button).prevented, true)
  assert.equal(fetch.mock.callCount(), 1)
  const [url, options] = fetch.mock.calls[0].arguments
  assert.equal(url.href, 'https://studio.test/vote')
  assert.equal(options.method, 'POST')
  assert.equal(options.mode, 'same-origin')
  assert.equal(String(options.body), 'id=18&tag=a&tag=b&vote=%2B1')
  request.resolve(new Response(null, { status: 204 }))
  await first.done
  assert.equal(button.ariaPressed, 'true')
  assert.equal(button.ariaBusy, null)
  assert.equal(button.toast, undefined)
  assert.equal(location.href, 'https://studio.test/list')
})

test('500 rolls back immediately on settlement, announces a safe error and allows retry', async t => {
  const button = Object.assign(element(), { ariaPressed: 'true', ariaBusy: 'false' })
  const form = element({ method: 'post', action: '/remove' })
  const { dispatch } = page(t, () => new Response('<private detail>', { status: 500 }))
  const attempt = dispatch('submit', form, button)
  assert.equal(attempt.prevented, true)
  assert.equal(button.ariaPressed, 'false')
  assert.equal(button.ariaBusy, 'true')
  await attempt.done
  assert.equal(button.ariaPressed, 'true')
  assert.equal(button.ariaBusy, 'false')
  const toast = button.toast
  assert.equal(toast.attrs.role, 'alert')
  assert.equal(toast.open, true)
  assert.equal(toast.textContent, 'Couldn’t save. Try again.')
  await dispatch('submit', form, button).done
  assert.equal(toast.isConnected, false)
  assert.notEqual(button.toast, toast)
  t.mock.timers.tick(5000)
  assert.equal(button.toast.isConnected, false)
})

test('nested button clicks apply synchronously, restore on network failure and respect teardown', async t => {
  const button = element()
  button.dataset = { action: '/note', error: 'Note unsaved.' }
  const icon = { closest: selector => selector === 'button[data-action]' && button }
  const { dispatch, fetch, destroy } = page(t, async () => { throw Error('offline') })
  const click = dispatch('click', icon)
  assert.equal(click.prevented, true)
  assert.ok(button.hasAttribute('data-applied'))
  assert.equal(fetch.mock.calls[0].arguments[0].pathname, '/note')
  await click.done
  assert.equal(button.hasAttribute('data-applied'), false)
  assert.equal(button.ariaPressed, null)
  assert.equal(button.toast.textContent, 'Note unsaved.')
  destroy()
  assert.equal(button.toast.isConnected, false)
  assert.equal(dispatch('click', icon).prevented, false)
  assert.equal(fetch.mock.callCount(), 1)
})

test('leaves navigation and validation native, including clicks on marked submitters', t => {
  const { dispatch, fetch } = page(t)
  for (const attrs of [{}, { method: 'get' }, { method: 'dialog' }, { method: 'post', target: '_blank' },
    { method: 'post', action: '//away.test/' }, { method: 'post', 'data-native': '' }]) {
    assert.equal(dispatch('submit', element(attrs), null).prevented, false)
  }
  const form = element({ method: 'post' })
  assert.equal(dispatch('submit', form, element({ formmethod: 'get' })).prevented, false)
  assert.equal(dispatch('click', { closest: () => ({ form, type: 'submit' }) }).prevented, false)
  assert.equal(fetch.mock.callCount(), 0)
})

test('no submitter required, multipart fields pass through, teardown prevents a late toast', async t => {
  const request = Promise.withResolvers()
  const { dispatch, fetch, destroy } = page(t, () => request.promise)
  const form = element({ method: 'post', enctype: 'multipart/form-data' })
  const { done } = dispatch('submit', form, null)
  assert.equal(form.ariaBusy, 'true')
  assert.equal(fetch.mock.calls[0].arguments[1].body.constructor.name, 'Fields')
  destroy()
  request.reject(Error('offline'))
  await done
  assert.equal(form.ariaBusy, null)
  assert.equal(form.toast, undefined)
})

test('inline version stays self-contained and close to one KiB over the wire', () => {
  assert.equal(typeof mountOptimisticActions, 'function')
  assert.doesNotMatch(optimisticActionScript, /<\/script/i)
  assert.ok(gzipSync(optimisticActionScript).length < 1350)
})
