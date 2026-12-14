/**
 * Playground session, views, share links and storage built directly on top of
 * the package's design controls (`src/design.mjs`). Pure; no DOM.
 */
import {
  ACCENTS, DEFAULTS, FACES, FORMS, GROUPS, IDENTITIES, KEYS, ROLES, SCHEMA, TEXTURES,
  accentText, changed, coerce, contrast, css, cssLines, exportConsumerCode, exportJSON,
  fieldFor as packageFieldFor, hex, keysIn, lensCss, luminance, mix, normalize, same, springFor, textAccent, weightsFor,
} from '../src/design.mjs'

export {
  ACCENTS, DEFAULTS, FACES, FORMS, GROUPS, IDENTITIES, KEYS, ROLES, SCHEMA, TEXTURES,
  accentText, changed, coerce, contrast, css, cssLines, exportConsumerCode, exportJSON,
  hex, keysIn, lensCss, luminance, mix, normalize, same, springFor, textAccent, weightsFor,
}

export const VIEWS = Object.freeze({
  studio: { label: 'Studio', product: 'Misty Step', form: 'organic' },
  advisory: { label: 'Advisory', product: 'Misty Step', form: 'caustics' },
  spellbook: { label: 'Search', product: 'Spellbook', form: 'organic' },
  guide: { label: 'Field guide', product: 'Spellbook', form: 'organic' },
  inbox: { label: 'Inbox', product: 'Overmind', form: 'currents' },
  run: { label: 'Run detail', product: 'Overmind', form: 'currents' },
  ledger: { label: 'Ledger', product: 'Overmind', form: 'currents' },
  settings: { label: 'Settings', product: 'Overmind', form: 'currents' },
  cover: { label: 'Cover', product: 'Kit', form: 'organic' },
  components: { label: 'Components', product: 'Kit', form: 'organic' },
  brand: { label: 'Brand kit', product: 'Kit', form: 'organic' },
})
export const DEFAULT_VIEW = 'studio'
export const THEMES = Object.freeze(['system', 'light', 'dark'])

/** The field's behavior for a playground view: the page's own unless overridden. */
export const formFor = (design, view) => (design.form === 'auto' ? VIEWS[view]?.form ?? 'organic' : design.form)

/** Field parameters for `mountField().tune()` on a playground view. */
export const fieldFor = (design, view = DEFAULT_VIEW) => packageFieldFor(design, VIEWS[view]?.form ?? 'organic')

// Standalone consumers have no view to resolve "Page". Keep the live link
// adaptive while freezing the actual behavior in both portable exports.
export function exportDesign(design, view) {
  return { ...design, form: formFor(design, view) }
}

// ---- Links -------------------------------------------------------------------
// v2: `#kit?v=2&view=advisory&theme=dark&form=currents&accentL=167048…`, only what
// differs from defaults, plus the chosen theme (`system` | `light` | `dark`) when
// shared so default Studio + System stays distinct from bare `#kit` resume.
export function encode(design, view = DEFAULT_VIEW, theme) {
  const params = new URLSearchParams()
  params.set('v', '2')
  if (Object.hasOwn(VIEWS, view) && view !== DEFAULT_VIEW) params.set('view', view)
  if (THEMES.includes(theme)) params.set('theme', theme)
  for (const key of changed(design)) {
    const value = design[key]
    params.set(key, SCHEMA[key].kind === 'color' ? value.slice(1) : String(value))
  }
  const query = params.toString()
  return query === 'v=2' ? '#kit' : `#kit?${query}`
}

// First-preview link translation preserved verbatim for backward compatibility.
const LEGACY = {
  accent: (v) => ACCENTS[v] && { accentL: ACCENTS[v].light, accentD: ACCENTS[v].dark },
  type: (v) => /^-?\d+$/.test(v) && { displaySize: v, bodySize: v, metaSize: v },
  density: (v) => ({ compact: { gap: 75, pad: 15 }, regular: {}, airy: { gap: 130, pad: 26 } })[v],
  shape: (v) => ({ pill: { button: 25, radius: 16 }, soft: { button: 12, radius: 12 }, square: { button: 4, radius: 6 } })[v],
  press: (v) => ({ soft: { press: 1.5 }, firm: { press: 3 }, deep: { press: 7 } })[v],
  spring: (v) => ({ calm: { stiffness: 90, damping: 100 }, lively: {}, bouncy: { stiffness: 300, damping: 30 } })[v],
  texture: (v) => ['halftone', 'dots', 'hatch', 'off'].includes(v) && { texture: v },
  pointer: (v) => ({ still: { lens: 0, ripple: 0 }, lens: { ripple: 0 }, ripple: {} })[v],
  intensity: (v) => /^-?\d+$/.test(v) && { intensity: v },
}
export const LEGACY_KEYS = Object.freeze(Object.keys(LEGACY))

export function fromLegacy(get) {
  const found = {}
  let any = false
  for (const key of LEGACY_KEYS) {
    const raw = get(key)
    if (raw == null) continue
    const mapped = LEGACY[key](String(raw))
    if (mapped) {
      Object.assign(found, mapped)
      any = true
    }
  }
  return any ? normalize(found) : null
}

export const isKitHash = (hash) => hash === '' || hash === '#' || /^#kit(?:[/?]|$)/.test(hash ?? '')

/** Canonical fragment route for a view in a personal session (`#kit` on Studio, `#kit/<view>` elsewhere). */
export const viewHash = (view) => (Object.hasOwn(VIEWS, view) && view !== DEFAULT_VIEW ? `#kit/${view}` : '#kit')

/** View name when `hash` is the root or a native view route (`#kit/<view>` with no query payload). */
export function routeView(hash) {
  if (hash === '' || hash === '#') return 'cover'
  const match = /^#kit\/([a-z]+)$/.exec(hash ?? '')
  return match && Object.hasOwn(VIEWS, match[1]) ? match[1] : null
}

/** Address-bar hash representing `state`: view route for personal sessions, full share hash for link sessions. */
export const hashFor = (state, themePreference) => (
  state.theme === null ? viewHash(state.view) : encode(state.edits, state.view, themePreference)
)

export function decode(hash) {
  const match = /^#kit(?:\/([a-z]+))?(?:\?(.*))?$/.exec(hash ?? '')
  if (!match) return { design: null, view: null, theme: null }
  const params = new URLSearchParams(match[2] ?? '')
  const viewName = params.get('view') ?? match[1]
  const view = viewName && Object.hasOwn(VIEWS, viewName) ? viewName : null
  if (params.get('v') !== '2') return { design: fromLegacy((k) => params.get(k)), view, theme: null }
  const rawTheme = params.get('theme')
  const theme = THEMES.includes(rawTheme) ? rawTheme : null
  const found = {}
  for (const key of KEYS) {
    if (!params.has(key)) continue
    const raw = params.get(key)
    const candidate = SCHEMA[key].kind === 'color' ? `#${raw}` : raw
    if (coerce(key, candidate) !== undefined) found[key] = candidate
  }
  return { design: Object.keys(found).length ? normalize(found) : null, view, theme }
}

// ---- Session ---------------------------------------------------------------------
export function session(start = DEFAULTS, edits = start, view = DEFAULT_VIEW, theme = null) {
  return {
    start: normalize(start),
    edits: normalize(edits),
    comparing: false,
    view: Object.hasOwn(VIEWS, view) ? view : DEFAULT_VIEW,
    undo: null,
    theme: THEMES.includes(theme) ? theme : null,
  }
}
export const shown = (state) => (state.comparing ? state.start : state.edits)

// A saved product is still the visitor's design. Its face, accent and paper
// never rebrand the front cover. Explicit field links can audition a backdrop.
export function surfaceDesign(state) {
  if (state.view !== 'cover') return shown(state)
  if (state.theme === null) return DEFAULTS
  const design = shown(state)
  return { ...DEFAULTS, ...Object.fromEntries(keysIn('field').map(key => [key, design[key]])) }
}

export function reduce(state, action) {
  switch (action.type) {
    case 'edit': {
      const value = coerce(action.key, action.value)
      if (value === undefined || state.comparing) return state
      return { ...state, edits: normalize({ ...state.edits, [action.key]: value }) }
    }
    case 'set': {
      if (state.comparing) return state
      const edits = { ...state.edits }
      for (const [key, value] of Object.entries(action.values ?? {})) {
        const v = coerce(key, value)
        if (v !== undefined) edits[key] = v
      }
      const next = normalize(edits)
      return same(next, state.edits) ? state : { ...state, edits: next, undo: action.undoable ? state.edits : state.undo }
    }
    case 'reset': {
      const keys = action.key ? [action.key] : action.group ? keysIn(action.group) : KEYS
      if (!keys.every((k) => Object.hasOwn(SCHEMA, k))) return state
      const edits = { ...state.edits }
      for (const k of keys) edits[k] = DEFAULTS[k]
      const next = normalize(edits)
      if (same(next, state.edits)) return { ...state, comparing: false }
      return { ...state, edits: next, comparing: false, undo: keys.length > 1 ? state.edits : state.undo }
    }
    case 'undo':
      return state.undo ? { ...state, edits: state.undo, undo: null, comparing: false } : state
    case 'compare':
      return { ...state, comparing: action.on ?? !state.comparing }
    case 'view':
      return Object.hasOwn(VIEWS, action.view) ? (action.view === state.view ? state : { ...state, view: action.view }) : state
    default:
      return state
  }
}

// ---- Persistence -------------------------------------------------------------------
export const STORE_KEY = 'manaburn.kit'
function revive(saved, v2) {
  if (!saved || typeof saved !== 'object') return null
  if (v2) return normalize(saved)
  return fromLegacy((k) => saved[k]) ?? normalize({})
}
export function load(storage) {
  try {
    const saved = JSON.parse(storage?.getItem(STORE_KEY) ?? 'null')
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
      const v2 = saved.v === 2
      const start = revive(saved.start, v2) ?? DEFAULTS
      return session(start, revive(saved.edits, v2) ?? start, saved.view)
    }
  } catch {
    // Fall through to defaults.
  }
  return session()
}
export function save(storage, state) {
  try {
    storage?.setItem(STORE_KEY, JSON.stringify({ v: 2, view: state.view, start: state.start, edits: state.edits }))
  } catch {
    // Private modes may refuse; the tab keeps working.
  }
}

export function open(hash, storage) {
  const pathView = routeView(hash)
  if (pathView) {
    const resumed = load(storage)
    return { ...resumed, view: pathView }
  }
  const { design, view, theme } = decode(hash)
  if (design) return session(design, design, view ?? DEFAULT_VIEW, theme ?? 'system')
  if (theme) return session(DEFAULTS, DEFAULTS, view ?? DEFAULT_VIEW, theme)
  const resumed = load(storage)
  if (view) return { ...resumed, view, theme: 'system' }
  if (hash === '#kit' && resumed.view === 'cover') return { ...resumed, view: DEFAULT_VIEW }
  return resumed
}

/**
 * Reconcile a browser fragment navigation (`hashchange` / `popstate`) against an open session:
 * - Non-kit fragments (such as `#stage`) leave session and theme untouched.
 * - Pure `#kit/<view>` links switch views inside the active design & theme session.
 * - Bare `#kit` inside a personal session returns to Studio without discarding edits.
 * - Share/legacy query links or leaving a shared link for bare `#kit` open that target session.
 */
export function navigateHash(state, hash, storage) {
  if (!isKitHash(hash)) return { state, swapTheme: false, changed: false }
  const pathView = routeView(hash)
  if (pathView) {
    const next = reduce(state, { type: 'view', view: pathView })
    return { state: next, swapTheme: false, changed: next !== state }
  }
  if (hash === '#kit' && state.theme === null) {
    const next = reduce(state, { type: 'view', view: DEFAULT_VIEW })
    return { state: next, swapTheme: false, changed: next !== state }
  }
  const next = open(hash, storage)
  return { state: next, swapTheme: true, changed: true }
}

export function linkThemeEnv(initial, env = globalThis.window) {
  let value = initial === 'light' || initial === 'dark' ? initial : null
  const localStorage = {
    getItem: () => value,
    setItem: (_, next) => { value = next },
    removeItem: () => { value = null },
  }
  return {
    document: env.document,
    localStorage,
    matchMedia: (q) => env.matchMedia(q),
    addEventListener() {},
    removeEventListener() {},
  }
}
