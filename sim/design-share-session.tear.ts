import { assert, choice, expect, host, test, type Choice } from '@anomaly/tear/mbt'
import { FIELD_FORMS } from '../src/field.mjs'
import {
  ACCENTS, DEFAULTS, FACES, IDENTITIES, VIEWS, accentText, contrast, decode, encode, fieldFor, hashFor, isKitHash,
  navigateHash, normalize, open, reduce, routeView, save, session, shown,
} from '../kit/tune/design.mjs'
import { THEME_KEY, createTheme } from '../src/theme.mjs'

type Act =
  | { op: 'edit'; key: string; value: string | number }
  | { op: 'accent'; id: string }
  | { op: 'identity'; id: 'folio' | 'instrument' }
  | { op: 'compare'; on?: boolean }
  | { op: 'resetKey'; key: string }
  | { op: 'resetGroup'; group: string }
  | { op: 'resetAll' }
  | { op: 'undo' }
  | { op: 'view'; view: string }
  | { op: 'navNativeView'; view: string }
  | { op: 'browserBack' }
  | { op: 'nonKitAnchor'; hash: '#stage' | '#studio-h' }
  | { op: 'openNativeViewTab'; view: string }
  | { op: 'returnAfterDestination'; via: 'reloadBack' | 'studioLink' }
  | { op: 'theme'; mode: 'system' | 'light' | 'dark' }
  | { op: 'osFlip'; dark: boolean }
  | { op: 'openShared' }
  | { op: 'resumeBare' }

interface BrowserMock {
  state: ReturnType<typeof session>
  theme: ReturnType<typeof createTheme>
  hash: string
  history: string[]
  historyIndex: number
  savedTheme: string | null
  osDark: boolean
  media: EventTarget & { matches: boolean }
  store: Map<string, string>
  env: EventTarget & {
    localStorage: { getItem: (k: string) => string | null; setItem: (k: string, v: string) => void; removeItem: (k: string) => void }
    document: { documentElement: { dataset: Record<string, string | undefined> }; querySelector: (s: string) => { content: string } | null }
    matchMedia: () => EventTarget & { matches: boolean }
  }
  lastNewTabCheck: { view: string; linkScoped: boolean; edits: Record<string, string | number> } | null
}

interface Snap {
  view: string
  hash: string
  comparing: boolean
  linkScoped: boolean
  themePref: string
  themeResolved: string
  osDark: boolean
  storedTheme: string | null
  edits: Record<string, string | number>
  start: Record<string, string | number>
  shown: Record<string, string | number>
  encoded: string
  historyDepth: number
  lastNewTabCheck: { view: string; linkScoped: boolean; edits: Record<string, string | number> } | null
}

interface State {
  savedUsualTheme: string
  savedPersonalEdits: Record<string, string | number>
  savedPersonalView: string
  editsBeforeCompare: Record<string, string | number> | null
  expectSameAfterOp: {
    kind: 'nativeNav' | 'nonKit' | 'reloadBack' | 'studioLink'
    edits: Record<string, string | number>
    view?: string
    comparing?: boolean
    linkScoped?: boolean
    themePref?: string
    themeResolved?: string
  } | null
}

function syncBrowserHash(b: BrowserMock, push = false) {
  const next = hashFor(b.state, b.theme.preference)
  if (b.hash !== next) {
    if (push) {
      b.history = b.history.slice(0, b.historyIndex + 1)
      b.history.push(next)
      b.historyIndex = b.history.length - 1
    } else {
      b.history[b.historyIndex] = next
    }
    b.hash = next
  }
}

function applyHashChange(b: BrowserMock, incomingHash: string) {
  const { state: next, swapTheme: shouldSwap, changed: didChange } = navigateHash(b.state, incomingHash, b.env.localStorage)
  if (!didChange && !shouldSwap) {
    if (isKitHash(incomingHash)) syncBrowserHash(b, false)
    return
  }
  b.state = next
  if (shouldSwap) {
    b.theme.borrow(b.state.theme)
  }
  if (b.state.theme === null) save(b.env.localStorage, b.state)
  syncBrowserHash(b, false)
}

function makeBrowser(): BrowserMock {
  const store = new Map<string, string>([[THEME_KEY, 'light']])
  const media = Object.assign(new EventTarget(), { matches: false })
  const meta = { content: 'light dark' }
  const root = { dataset: {} as Record<string, string | undefined> }
  const localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, String(v)) },
    removeItem: (k: string) => { store.delete(k) },
  }
  const env = Object.assign(new EventTarget(), {
    localStorage,
    document: { documentElement: root, querySelector: (s: string) => (s === 'meta[name="color-scheme"]' ? meta : null) },
    matchMedia: () => media,
  })
  const state = session()
  const theme = createTheme(env)
  save(localStorage, state)
  const initialHash = hashFor(state, theme.preference)
  return {
    state,
    theme,
    hash: initialHash,
    history: [initialHash],
    historyIndex: 0,
    savedTheme: 'light',
    osDark: false,
    media,
    store,
    env,
    lastNewTabCheck: null,
  }
}

const sessionHost = host<BrowserMock, Act, Snap, Snap>({
  open: () => makeBrowser(),
  act(b, a) {
    b.lastNewTabCheck = null
    switch (a.op) {
      case 'edit': {
        const before = b.state
        b.state = reduce(b.state, { type: 'edit', key: a.key, value: a.value })
        if (b.state !== before) {
          if (b.state.theme === null) save(b.env.localStorage, b.state)
          syncBrowserHash(b, false)
        }
        break
      }
      case 'accent': {
        const p = ACCENTS[a.id as keyof typeof ACCENTS]
        if (p) {
          const before = b.state
          b.state = reduce(b.state, { type: 'set', values: { accentL: p.light, accentD: p.dark } })
          if (b.state !== before) {
            if (b.state.theme === null) save(b.env.localStorage, b.state)
            syncBrowserHash(b, false)
          }
        }
        break
      }
      case 'identity': {
        const id = IDENTITIES[a.id]
        const before = b.state
        b.state = reduce(b.state, { type: 'set', values: { ...DEFAULTS, ...id.values }, undoable: true })
        if (b.state !== before) {
          if (b.state.theme === null) save(b.env.localStorage, b.state)
          syncBrowserHash(b, false)
        }
        break
      }
      case 'compare': {
        const before = b.state
        b.state = reduce(b.state, { type: 'compare', on: a.on })
        if (b.state !== before && b.state.theme === null) save(b.env.localStorage, b.state)
        break
      }
      case 'resetKey': {
        const before = b.state
        b.state = reduce(b.state, { type: 'reset', key: a.key })
        if (b.state !== before) {
          if (b.state.theme === null) save(b.env.localStorage, b.state)
          syncBrowserHash(b, false)
        }
        break
      }
      case 'resetGroup': {
        const before = b.state
        b.state = reduce(b.state, { type: 'reset', group: a.group })
        if (b.state !== before) {
          if (b.state.theme === null) save(b.env.localStorage, b.state)
          syncBrowserHash(b, false)
        }
        break
      }
      case 'resetAll': {
        const before = b.state
        b.state = reduce(b.state, { type: 'reset' })
        if (b.state !== before) {
          if (b.state.theme === null) save(b.env.localStorage, b.state)
          syncBrowserHash(b, false)
        }
        break
      }
      case 'undo': {
        const before = b.state
        b.state = reduce(b.state, { type: 'undo' })
        if (b.state !== before) {
          if (b.state.theme === null) save(b.env.localStorage, b.state)
          syncBrowserHash(b, false)
        }
        break
      }
      case 'view': {
        const before = b.state
        b.state = reduce(b.state, { type: 'view', view: a.view })
        if (b.state !== before) {
          if (b.state.theme === null) save(b.env.localStorage, b.state)
          syncBrowserHash(b, true)
        }
        break
      }
      case 'navNativeView': {
        const rawHref = `#kit/${a.view}`
        if (b.hash !== rawHref) {
          b.history = b.history.slice(0, b.historyIndex + 1)
          b.history.push(rawHref)
          b.historyIndex = b.history.length - 1
          b.hash = rawHref
          applyHashChange(b, rawHref)
        }
        break
      }
      case 'browserBack': {
        if (b.historyIndex > 0) {
          b.historyIndex -= 1
          b.hash = b.history[b.historyIndex]
          applyHashChange(b, b.hash)
        }
        break
      }
      case 'nonKitAnchor': {
        const { state: next, swapTheme, changed } = navigateHash(b.state, a.hash, b.env.localStorage)
        assert(!swapTheme && !changed && next === b.state, 'non-kit-anchor-noop', a.hash)
        break
      }
      case 'openNativeViewTab': {
        const tabState = open(`#kit/${a.view}`, b.env.localStorage)
        b.lastNewTabCheck = {
          view: tabState.view,
          linkScoped: tabState.theme !== null,
          edits: { ...tabState.edits },
        }
        break
      }
      case 'returnAfterDestination': {
        if (a.via === 'reloadBack') {
          // Simulates navigating away in the same tab and hitting Browser Back to b.hash
          const returnedHash = b.hash
          b.state = open(returnedHash, b.env.localStorage)
          b.theme.destroy()
          // A new document starts without a borrowed theme.
          delete b.env.document.documentElement.dataset.mbThemeBorrowed
          b.theme = createTheme(b.env)
          b.theme.borrow(b.state.theme)
          if (b.state.theme === null) save(b.env.localStorage, b.state)
          syncBrowserHash(b, false)
        } else {
          // Simulates clicking Open Studio (`../#kit`) from a standalone proof
          b.state = open('#kit', b.env.localStorage)
          b.theme.destroy()
          delete b.env.document.documentElement.dataset.mbThemeBorrowed
          b.theme = createTheme(b.env)
          b.history = b.history.slice(0, b.historyIndex + 1)
          b.history.push(hashFor(b.state, b.theme.preference))
          b.historyIndex = b.history.length - 1
          b.hash = b.history[b.historyIndex]
        }
        break
      }
      case 'theme': {
        b.theme.set(a.mode)
        if (b.state.theme === null) b.savedTheme = b.store.get(THEME_KEY) ?? null
        syncBrowserHash(b, false)
        break
      }
      case 'osFlip': {
        b.osDark = a.dark
        b.media.matches = a.dark
        b.media.dispatchEvent(new Event('change'))
        break
      }
      case 'openShared': {
        const hash = encode(b.state.edits, b.state.view, b.theme.preference)
        b.history = b.history.slice(0, b.historyIndex + 1)
        b.history.push(hash)
        b.historyIndex = b.history.length - 1
        b.hash = hash
        applyHashChange(b, hash)
        break
      }
      case 'resumeBare': {
        b.history = b.history.slice(0, b.historyIndex + 1)
        b.history.push('#kit')
        b.historyIndex = b.history.length - 1
        b.hash = '#kit'
        b.state = open('#kit', b.env.localStorage)
        delete b.env.document.documentElement.dataset.mbThemeBorrowed
        b.theme.destroy()
        b.theme = createTheme(b.env)
        syncBrowserHash(b, false)
        break
      }
    }
    return observeSession(b)
  },
  observe: (b) => observeSession(b),
  close: (b) => b.theme.destroy(),
})

function observeSession(b: BrowserMock): Snap {
  return {
    view: b.state.view,
    hash: b.hash,
    comparing: b.state.comparing,
    linkScoped: b.state.theme !== null,
    themePref: b.theme.preference,
    themeResolved: b.theme.resolved,
    osDark: b.osDark,
    storedTheme: b.store.get(THEME_KEY) ?? null,
    edits: { ...b.state.edits },
    start: { ...b.state.start },
    shown: { ...shown(b.state) },
    encoded: encode(b.state.edits, b.state.view, b.theme.preference),
    historyDepth: b.historyIndex + 1,
    lastNewTabCheck: b.lastNewTabCheck,
  }
}

export default test<Act, State, { session: typeof sessionHost }>({
  id: 'design-share-session',
  maxSteps: 22,
  hosts: { session: sessionHost },
  state: () => ({
    savedUsualTheme: 'light',
    savedPersonalEdits: { ...DEFAULTS },
    savedPersonalView: 'studio',
    editsBeforeCompare: null,
    expectSameAfterOp: null,
  }),
  choices(): Choice<Act>[] {
    return [
      ...FIELD_FORMS.map(value => choice<Act>({ op: 'edit', key: 'form', value }, 2)),
      choice<Act>({ op: 'edit', key: 'form', value: 'auto' }, 1),
      choice<Act>({ op: 'edit', key: 'button', value: 0 }, 2),
      choice<Act>({ op: 'edit', key: 'button', value: 25 }, 1),
      choice<Act>({ op: 'edit', key: 'cell', value: 6.5 }, 1),
      choice<Act>({ op: 'edit', key: 'dot', value: 55 }, 1),
      choice<Act>({ op: 'edit', key: 'displayFace', value: 'mono' }, 1),
      choice<Act>({ op: 'edit', key: 'displayWeight', value: 600 }, 1),
      choice<Act>({ op: 'edit', key: 'accentL', value: '#FFD000' }, 1),
      choice<Act>({ op: 'accent', id: 'jade' }, 2),
      choice<Act>({ op: 'accent', id: 'cobalt' }, 2),
      choice<Act>({ op: 'accent', id: 'crimson' }, 1),
      choice<Act>({ op: 'identity', id: 'folio' }, 2),
      choice<Act>({ op: 'identity', id: 'instrument' }, 2),
      choice<Act>({ op: 'compare' }, 2),
      choice<Act>({ op: 'resetKey', key: 'button' }, 1),
      choice<Act>({ op: 'resetGroup', group: 'field' }, 1),
      choice<Act>({ op: 'resetAll' }, 1),
      choice<Act>({ op: 'undo' }, 1),
      choice<Act>({ op: 'view', view: 'brand' }, 1),
      choice<Act>({ op: 'view', view: 'components' }, 1),
      choice<Act>({ op: 'navNativeView', view: 'advisory' }, 3),
      choice<Act>({ op: 'navNativeView', view: 'spellbook' }, 3),
      choice<Act>({ op: 'navNativeView', view: 'guide' }, 2),
      choice<Act>({ op: 'navNativeView', view: 'brand' }, 2),
      choice<Act>({ op: 'navNativeView', view: 'studio' }, 2),
      choice<Act>({ op: 'browserBack' }, 3),
      choice<Act>({ op: 'nonKitAnchor', hash: '#stage' }, 1),
      choice<Act>({ op: 'openNativeViewTab', view: 'advisory' }, 2),
      choice<Act>({ op: 'openNativeViewTab', view: 'brand' }, 2),
      choice<Act>({ op: 'returnAfterDestination', via: 'reloadBack' }, 3),
      choice<Act>({ op: 'returnAfterDestination', via: 'studioLink' }, 2),
      choice<Act>({ op: 'theme', mode: 'dark' }, 2),
      choice<Act>({ op: 'theme', mode: 'system' }, 2),
      choice<Act>({ op: 'theme', mode: 'light' }, 1),
      choice<Act>({ op: 'osFlip', dark: true }, 1),
      choice<Act>({ op: 'osFlip', dark: false }, 1),
      choice<Act>({ op: 'openShared' }, 3),
      choice<Act>({ op: 'resumeBare' }, 1),
    ]
  },
  act(w, a) {
    const snap = w.snapshots.session
    w.state.expectSameAfterOp = null
    if (a.op === 'theme' && !snap.linkScoped) {
      w.state.savedUsualTheme = a.mode === 'system' ? '' : a.mode
    }
    if (a.op === 'compare') {
      if (!snap.comparing) w.state.editsBeforeCompare = { ...snap.edits }
      else w.state.editsBeforeCompare = null
    }
    if (
      a.op === 'resetKey' || a.op === 'resetGroup' || a.op === 'resetAll' || a.op === 'undo'
      || a.op === 'openShared' || a.op === 'resumeBare' || a.op === 'browserBack' || a.op === 'returnAfterDestination'
    ) {
      w.state.editsBeforeCompare = null
    }
    if (a.op === 'navNativeView') {
      w.state.expectSameAfterOp = {
        kind: 'nativeNav',
        edits: { ...snap.edits },
        view: a.view,
        comparing: snap.comparing,
        linkScoped: snap.linkScoped,
        themePref: snap.themePref,
        themeResolved: snap.themeResolved,
      }
    } else if (a.op === 'nonKitAnchor') {
      w.state.expectSameAfterOp = {
        kind: 'nonKit',
        edits: { ...snap.edits },
        view: snap.view,
        comparing: snap.comparing,
        linkScoped: snap.linkScoped,
        themePref: snap.themePref,
        themeResolved: snap.themeResolved,
      }
    } else if (a.op === 'returnAfterDestination' && a.via === 'reloadBack') {
      w.state.expectSameAfterOp = {
        kind: 'reloadBack',
        edits: { ...snap.edits },
        view: snap.view,
        linkScoped: snap.linkScoped,
        themePref: snap.themePref,
        themeResolved: snap.themeResolved,
      }
    } else if (a.op === 'returnAfterDestination' && a.via === 'studioLink') {
      w.state.expectSameAfterOp = {
        kind: 'studioLink',
        edits: { ...w.state.savedPersonalEdits },
        view: w.state.savedPersonalView,
        linkScoped: false,
      }
    }
    w.hosts.session.send(a)
  },
  reply(w, _sent, reply) {
    if (!reply.linkScoped) {
      w.state.savedPersonalEdits = { ...reply.edits }
      w.state.savedPersonalView = reply.view
    }
  },
  check(w) {
    const s = w.snapshots.session

    // 1. Share link round-trip reproduces normalized edits, view, and theme cleanly
    const decoded = decode(s.encoded)
    expect(decoded.design ?? DEFAULTS, 'share-roundtrip-design').toEqual(normalize(s.edits))
    expect(decoded.view ?? 'studio', 'share-roundtrip-view').toEqual(s.view)
    expect(decoded.theme, 'share-roundtrip-theme').toEqual(s.themePref)
    assert(Object.hasOwn(VIEWS, s.view), 'valid-view', s.view)

    // 2. Address-bar hash matches session boundary (pure view route when personal, full share hash when link-scoped)
    if (s.linkScoped) {
      expect(s.hash, 'shared-hash-in-address-bar').toEqual(s.encoded)
    } else {
      const expectedPersonalHash = s.view === 'studio' ? '#kit' : `#kit/${s.view}`
      expect(s.hash, 'personal-view-route-in-address-bar').toEqual(expectedPersonalHash)
      if (s.view !== 'studio') expect(routeView(s.hash), 'route-view-roundtrip').toEqual(s.view)
    }

    // 3. Compare mode never mutates edits and always shows start
    if (s.comparing) {
      expect(s.shown, 'compare-shows-start').toEqual(s.start)
      if (w.state.editsBeforeCompare) expect(s.edits, 'compare-preserves-edits').toEqual(w.state.editsBeforeCompare)
    } else {
      expect(s.shown, 'normal-shows-edits').toEqual(s.edits)
    }

    // 4. Native navigation & design return invariants
    const exp = w.state.expectSameAfterOp
    if (exp) {
      if (exp.kind === 'nativeNav') {
        expect(s.view, 'native-nav-reaches-view').toEqual(exp.view)
        expect(s.edits, 'native-nav-preserves-design').toEqual(exp.edits)
        expect(s.comparing, 'native-nav-preserves-compare').toEqual(exp.comparing)
        expect(s.linkScoped, 'native-nav-preserves-scope').toEqual(exp.linkScoped)
        expect(s.themePref, 'native-nav-preserves-theme-pref').toEqual(exp.themePref)
        expect(s.themeResolved, 'native-nav-preserves-theme-resolved').toEqual(exp.themeResolved)
      } else if (exp.kind === 'nonKit') {
        expect(s.view, 'non-kit-keeps-view').toEqual(exp.view)
        expect(s.edits, 'non-kit-keeps-design').toEqual(exp.edits)
        expect(s.linkScoped, 'non-kit-keeps-scope').toEqual(exp.linkScoped)
        expect(s.themePref, 'non-kit-keeps-theme').toEqual(exp.themePref)
      } else if (exp.kind === 'reloadBack') {
        expect(s.view, 'design-return-preserves-view').toEqual(exp.view)
        expect(s.edits, 'design-return-preserves-edits').toEqual(exp.edits)
        expect(s.linkScoped, 'design-return-preserves-scope').toEqual(exp.linkScoped)
        expect(s.themePref, 'design-return-preserves-theme-pref').toEqual(exp.themePref)
        expect(s.themeResolved, 'design-return-preserves-theme-resolved').toEqual(exp.themeResolved)
      } else if (exp.kind === 'studioLink') {
        expect(s.linkScoped, 'studio-link-personal-scope').toEqual(false)
        expect(s.edits, 'studio-link-restores-saved-design').toEqual(exp.edits)
        expect(s.view, 'studio-link-restores-saved-view').toEqual(exp.view)
      }
    }

    // 5. Opening a native #kit/<view> link in a new tab keeps personal saved design & personal theme scope
    if (s.lastNewTabCheck) {
      expect(s.lastNewTabCheck.linkScoped, 'native-view-new-tab-keeps-personal-scope').toEqual(false)
      expect(s.lastNewTabCheck.edits, 'native-view-new-tab-keeps-saved-edits').toEqual(w.state.savedPersonalEdits)
    }

    // 6. Small accent text always holds >= 4.5:1 contrast whenever text itself meets 4.5:1
    const [tl, td] = accentText(s.edits)
    if (contrast(String(s.edits.textL), String(s.edits.canvasL)) >= 4.5 && contrast(String(s.edits.textL), String(s.edits.surfaceL)) >= 4.5) {
      assert(contrast(tl, String(s.edits.canvasL)) >= 4.5 && contrast(tl, String(s.edits.surfaceL)) >= 4.5, 'accent-contrast-light', `${tl} on ${s.edits.canvasL}/${s.edits.surfaceL}`)
    }
    if (contrast(String(s.edits.textD), String(s.edits.canvasD)) >= 4.5 && contrast(String(s.edits.textD), String(s.edits.surfaceD)) >= 4.5) {
      assert(contrast(td, String(s.edits.canvasD)) >= 4.5 && contrast(td, String(s.edits.surfaceD)) >= 4.5, 'accent-contrast-dark', `${td} on ${s.edits.canvasD}/${s.edits.surfaceD}`)
    }

    // 7. Shared link never alters saved usual manaburn.theme; System tracks OS live
    const expectedStored = w.state.savedUsualTheme === '' ? null : w.state.savedUsualTheme
    expect(s.storedTheme, 'link-theme-isolation').toEqual(expectedStored)
    if (s.themePref === 'system') {
      expect(s.themeResolved, 'system-follows-os-live').toEqual(s.osDark ? 'dark' : 'light')
    } else {
      expect(s.themeResolved, 'explicit-theme-ignores-os').toEqual(s.themePref)
    }

    // 8. Shipped font weights and field choices
    for (const role of ['display', 'body', 'meta'] as const) {
      const face = String(s.edits[`${role}Face`]) as keyof typeof FACES
      const weight = Number(s.edits[`${role}Weight`])
      assert(FACES[face].weights.includes(weight), 'shipped-weights-only', `${role}: ${face} weight ${weight}`)
    }
    const allowedForms = ['auto', ...FIELD_FORMS]
    assert(allowedForms.includes(String(s.edits.form)), 'edits-form-surviving-only', String(s.edits.form))
    const resolvedForm = fieldFor(s.edits, s.view).form
    assert(FIELD_FORMS.includes(resolvedForm as (typeof FIELD_FORMS)[number]), 'resolved-field-form-surviving-only', `${s.view}:${resolvedForm}`)
    if (s.edits.form !== 'auto') expect(resolvedForm, 'explicit-field-follows-design').toEqual(s.edits.form)
  },
})
