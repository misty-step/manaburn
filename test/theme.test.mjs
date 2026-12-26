import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { test } from 'node:test'
import { createTheme, THEME_KEY } from '../src/theme.mjs'

const boot = readFileSync(new URL('../src/theme-init.js', import.meta.url), 'utf8')
const shareBoot = readFileSync(new URL('../kit/tune/share-theme.js', import.meta.url), 'utf8')

test('shared themes win over storage before the first stylesheet without persisting', () => {
  const html = readFileSync(new URL('../kit/tune/index.html', import.meta.url), 'utf8')
  const at = html.indexOf('<script src="/tune/share-theme.js"></script>')
  assert.ok(html.indexOf('src/theme-init.js') < at && at < html.indexOf('rel="stylesheet"'))
  for (const [hash, expected] of [
    ['#kit?v=3&theme=system', undefined], ['#kit?v=3&view=inbox&theme=dark', 'dark'],
    ['#kit/guide?v=3&theme=dark', 'dark'],
    ['#kit?v=2&theme=system', undefined], ['#kit?v=2&view=inbox&theme=dark', 'dark'],
    ['#kit/guide?v=2&theme=dark', 'dark'], ['#kit/spellbook', 'light'], ['#other?theme=dark', 'light'],
  ]) {
    const { document, storage, root, meta } = browser({ saved: 'light' })
    const context = { document, localStorage: storage, URLSearchParams, location: { hash } }
    runInNewContext(boot, context)
    runInNewContext(shareBoot, context)
    assert.equal(root.dataset.mbTheme, expected, hash)
    assert.equal(meta.content, expected ?? 'light dark')
    assert.equal(storage.getItem(THEME_KEY), 'light')
  }
})

function browser({ dark = false, saved, denied = false } = {}) {
  const data = new Map(saved == null ? [] : [[THEME_KEY, saved]])
  const storage = {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key),
  }
  const system = new EventTarget()
  system.matches = dark
  const meta = { content: 'light dark' }
  const document = {
    documentElement: { dataset: {} },
    querySelector(selector) {
      assert.equal(selector, 'meta[name="color-scheme"]')
      return meta
    },
  }
  const window = new EventTarget()
  Object.defineProperty(window, 'localStorage', {
    get() {
      if (denied) throw new DOMException('Denied', 'SecurityError')
      return storage
    },
  })
  Object.assign(window, {
    document,
    matchMedia(query) {
      assert.equal(query, '(prefers-color-scheme: dark)')
      return system
    },
  })
  const os = dark => {
    system.matches = dark
    system.dispatchEvent(new Event('change'))
  }
  return { window, document, storage, meta, os, root: document.documentElement }
}

test('System defaults to either OS preference with no explicit attribute', () => {
  for (const dark of [false, true]) {
    const { window, root, meta } = browser({ dark })
    const theme = createTheme(window)
    assert.equal(theme.preference, 'system')
    assert.equal(theme.resolved, dark ? 'dark' : 'light')
    assert.equal(root.dataset.mbTheme, undefined)
    assert.equal(meta.content, 'light dark')
    theme.destroy()
  }
})

test('System reacts live and stops notifying on teardown', () => {
  const { window, os } = browser()
  const theme = createTheme(window)
  const changes = []
  theme.subscribe(state => changes.push(state))
  os(true)
  os(false)
  theme.destroy()
  os(true)
  assert.deepEqual(changes, [
    { preference: 'system', resolved: 'dark' },
    { preference: 'system', resolved: 'light' },
  ])
})

test('explicit Light and Dark persist, override OS, and System clears storage', () => {
  const { window, os, storage, root, meta } = browser({ dark: true })
  let theme = createTheme(window)
  theme.set('light')
  assert.equal(storage.getItem(THEME_KEY), 'light')
  assert.equal(root.dataset.mbTheme, 'light')
  assert.equal(meta.content, 'light')
  os(false)
  os(true)
  assert.equal(theme.resolved, 'light')
  theme.destroy()
  theme = createTheme(window)
  assert.equal(theme.resolved, 'light')
  theme.set('dark')
  os(false)
  assert.equal(theme.resolved, 'dark')
  assert.equal(storage.getItem(THEME_KEY), 'dark')
  theme.set('system')
  assert.equal(theme.resolved, 'light')
  assert.equal(storage.getItem(THEME_KEY), null)
  assert.equal(root.dataset.mbTheme, undefined)
  assert.equal(meta.content, 'light dark')
  os(true)
  assert.equal(theme.resolved, 'dark')
  assert.throws(() => theme.set('sepia'), RangeError)
  theme.destroy()
})

test('cross-tab preference updates are observed and unavailable storage is nonfatal', () => {
  const { window, storage } = browser()
  const theme = createTheme(window)
  const storageChange = (key, newValue, storageArea = storage) => {
    window.dispatchEvent(Object.assign(new Event('storage'), { key, newValue, storageArea }))
  }
  storageChange(THEME_KEY, 'dark', {})
  assert.equal(theme.preference, 'system')
  storageChange(THEME_KEY, 'dark')
  assert.equal(theme.resolved, 'dark')
  storageChange(null, null)
  assert.equal(theme.preference, 'system')
  assert.equal(theme.resolved, 'light')
  theme.destroy()
  const denied = createTheme(browser({ denied: true }).window)
  denied.set('dark')
  assert.equal(denied.resolved, 'dark')
  denied.destroy()
})

test('head bootstrap resolves stored choice synchronously and ignores invalid or blocked storage', () => {
  for (const saved of ['light', 'dark', 'sepia', null]) {
    const { document, storage, root, meta } = browser({ saved })
    runInNewContext(boot, { document, localStorage: storage })
    const expected = saved === 'light' || saved === 'dark' ? saved : undefined
    assert.equal(root.dataset.mbTheme, expected)
    assert.equal(meta.content, expected ?? 'light dark')
  }
  const env = browser({ denied: true })
  assert.doesNotThrow(() => runInNewContext(boot, env.window))
})

test('a borrowed theme lasts for the page and never touches the saved choice', () => {
  const { window, storage, root, os } = browser({ saved: 'dark' })
  root.dataset.mbThemeBorrowed = 'light'
  const theme = createTheme(window)
  assert.equal(theme.preference, 'light', 'the head script can borrow before the first paint')
  theme.set('system')
  assert.equal(theme.resolved, 'light')
  os(true)
  assert.equal(theme.resolved, 'dark')
  theme.set('light')
  assert.equal(storage.getItem(THEME_KEY), 'dark')
  window.dispatchEvent(Object.assign(new Event('storage'), { key: THEME_KEY, newValue: 'system', storageArea: storage }))
  assert.equal(theme.preference, 'light', 'other tabs do not disturb it')
  const changes = []
  theme.subscribe(({ preference }) => changes.push(preference))
  theme.borrow(null)
  assert.deepEqual(changes, ['dark'])
  assert.equal(root.dataset.mbThemeBorrowed, undefined)
  theme.set('light')
  assert.equal(storage.getItem(THEME_KEY), 'light', 'choices are saved again')
  theme.destroy()
})
