import { assert, choice, expect, host, test, type Choice } from '@anomaly/tear/mbt'
import {
  ACCENTS, DEFAULTS, FACES, IDENTITIES, VIEWS, accentText, contrast, decode, encode, linkThemeEnv, normalize, open,
  reduce, session, shown,
} from '../kit/design.mjs'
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
  | { op: 'theme'; mode: 'system' | 'light' | 'dark' }
  | { op: 'osFlip'; dark: boolean }
  | { op: 'openShared' }
  | { op: 'resumeBare' }

interface BrowserMock {
  state: ReturnType<typeof session>
  theme: ReturnType<typeof createTheme>
  savedTheme: string | null
  osDark: boolean
  media: EventTarget & { matches: boolean }
  store: Map<string, string>
  env: EventTarget & {
    localStorage: { getItem: (k: string) => string | null; setItem: (k: string, v: string) => void; removeItem: (k: string) => void }
    document: { documentElement: { dataset: Record<string, string | undefined> }; querySelector: (s: string) => { content: string } | null }
    matchMedia: () => EventTarget & { matches: boolean }
  }
}

interface Snap {
  view: string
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
}

interface State {
  savedUsualTheme: string
  editsBeforeCompare: Record<string, string | number> | null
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
  return { state, theme, savedTheme: 'light', osDark: false, media, store, env }
}

const sessionHost = host<BrowserMock, Act, Snap, Snap>({
  open: () => makeBrowser(),
  act(b, a) {
    switch (a.op) {
      case 'edit':
        b.state = reduce(b.state, { type: 'edit', key: a.key, value: a.value })
        break
      case 'accent': {
        const p = ACCENTS[a.id as keyof typeof ACCENTS]
        if (p) b.state = reduce(b.state, { type: 'set', values: { accentL: p.light, accentD: p.dark } })
        break
      }
      case 'identity': {
        const id = IDENTITIES[a.id]
        b.state = reduce(b.state, { type: 'set', values: { ...DEFAULTS, ...id.values }, undoable: true })
        break
      }
      case 'compare':
        b.state = reduce(b.state, { type: 'compare', on: a.on })
        break
      case 'resetKey':
        b.state = reduce(b.state, { type: 'reset', key: a.key })
        break
      case 'resetGroup':
        b.state = reduce(b.state, { type: 'reset', group: a.group })
        break
      case 'resetAll':
        b.state = reduce(b.state, { type: 'reset' })
        break
      case 'undo':
        b.state = reduce(b.state, { type: 'undo' })
        break
      case 'view':
        b.state = reduce(b.state, { type: 'view', view: a.view })
        break
      case 'theme':
        b.theme.set(a.mode)
        if (b.state.theme === null) b.savedTheme = b.store.get(THEME_KEY) ?? null
        break
      case 'osFlip':
        b.osDark = a.dark
        b.media.matches = a.dark
        b.media.dispatchEvent(new Event('change'))
        break
      case 'openShared': {
        const hash = encode(b.state.edits, b.state.view, b.theme.preference)
        b.state = open(hash, b.env.localStorage)
        b.theme.destroy()
        b.theme = createTheme(b.state.theme === null ? b.env : linkThemeEnv(b.state.theme, b.env))
        break
      }
      case 'resumeBare': {
        b.state = open('#kit', b.env.localStorage)
        b.theme.destroy()
        b.theme = createTheme(b.env)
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
  }
}

export default test<Act, State, { session: typeof sessionHost }>({
  id: 'design-share-session',
  maxSteps: 18,
  hosts: { session: sessionHost },
  state: () => ({ savedUsualTheme: 'light', editsBeforeCompare: null }),
  choices(): Choice<Act>[] {
    return [
      choice<Act>({ op: 'edit', key: 'form', value: 'currents' }, 2),
      choice<Act>({ op: 'edit', key: 'form', value: 'lattice' }, 2),
      choice<Act>({ op: 'edit', key: 'form', value: 'caustics' }, 2),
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
      choice<Act>({ op: 'view', view: 'brand' }, 2),
      choice<Act>({ op: 'view', view: 'components' }, 2),
      choice<Act>({ op: 'view', view: 'spellbook' }, 2),
      choice<Act>({ op: 'view', view: 'advisory' }, 1),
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
    if (a.op === 'theme' && !snap.linkScoped) {
      w.state.savedUsualTheme = a.mode === 'system' ? '' : a.mode
    }
    if (a.op === 'compare') {
      if (!snap.comparing) w.state.editsBeforeCompare = { ...snap.edits }
      else w.state.editsBeforeCompare = null
    }
    if (a.op === 'resetKey' || a.op === 'resetGroup' || a.op === 'resetAll' || a.op === 'undo' || a.op === 'openShared' || a.op === 'resumeBare') {
      w.state.editsBeforeCompare = null
    }
    w.hosts.session.send(a)
  },
  check(w) {
    const s = w.snapshots.session
    // 1. Share link round-trip reproduces normalized edits, view, and theme cleanly
    const decoded = decode(s.encoded)
    expect(decoded.design ?? DEFAULTS, 'share-roundtrip-design').toEqual(normalize(s.edits))
    expect(decoded.view ?? 'studio', 'share-roundtrip-view').toEqual(s.view)
    expect(decoded.theme, 'share-roundtrip-theme').toEqual(s.themePref)
    assert(Object.hasOwn(VIEWS, s.view), 'valid-view', s.view)

    // 2. Compare mode never mutates edits and always shows start
    if (s.comparing) {
      expect(s.shown, 'compare-shows-start').toEqual(s.start)
      if (w.state.editsBeforeCompare) expect(s.edits, 'compare-preserves-edits').toEqual(w.state.editsBeforeCompare)
    } else {
      expect(s.shown, 'normal-shows-edits').toEqual(s.edits)
    }

    // 3. Small accent text always holds >= 4.5:1 contrast whenever text itself meets 4.5:1
    const [tl, td] = accentText(s.edits)
    if (contrast(String(s.edits.textL), String(s.edits.canvasL)) >= 4.5 && contrast(String(s.edits.textL), String(s.edits.surfaceL)) >= 4.5) {
      assert(contrast(tl, String(s.edits.canvasL)) >= 4.5 && contrast(tl, String(s.edits.surfaceL)) >= 4.5, 'accent-contrast-light', `${tl} on ${s.edits.canvasL}/${s.edits.surfaceL}`)
    }
    if (contrast(String(s.edits.textD), String(s.edits.canvasD)) >= 4.5 && contrast(String(s.edits.textD), String(s.edits.surfaceD)) >= 4.5) {
      assert(contrast(td, String(s.edits.canvasD)) >= 4.5 && contrast(td, String(s.edits.surfaceD)) >= 4.5, 'accent-contrast-dark', `${td} on ${s.edits.canvasD}/${s.edits.surfaceD}`)
    }

    // 4. Shared link never alters saved usual manaburn.theme; System tracks OS live
    const expectedStored = w.state.savedUsualTheme === '' ? null : w.state.savedUsualTheme
    expect(s.storedTheme, 'link-theme-isolation').toEqual(expectedStored)
    if (s.themePref === 'system') {
      expect(s.themeResolved, 'system-follows-os-live').toEqual(s.osDark ? 'dark' : 'light')
    } else {
      expect(s.themeResolved, 'explicit-theme-ignores-os').toEqual(s.themePref)
    }

    // 5. Shipped font weights invariant
    for (const role of ['display', 'body', 'meta'] as const) {
      const face = String(s.edits[`${role}Face`]) as keyof typeof FACES
      const weight = Number(s.edits[`${role}Weight`])
      assert(FACES[face].weights.includes(weight), 'shipped-weights-only', `${role}: ${face} weight ${weight}`)
    }
  },
})
