/**
 * Playground session, views, share links and storage built directly on top of
 * the package's design controls (`src/design.mjs`). Pure; no DOM.
 */
import {
  ACCENTS, DEFAULTS, FACES, FORMS, GROUPS, IDENTITIES, KEYS, ROLES, SCHEMA, TEXTURES,
  accentText, changed, coerce, contrast, css, cssLines, exportConsumerCode, exportJSON,
  fieldFor as packageFieldFor, hex, keysIn, lensCss, luminance, mix, normalize, same, springFor, textAccent, weightsFor,
} from '../../src/design.mjs'

export {
  ACCENTS, DEFAULTS, FACES, FORMS, GROUPS, IDENTITIES, KEYS, ROLES, SCHEMA, TEXTURES,
  accentText, changed, coerce, contrast, css, cssLines, exportConsumerCode, exportJSON,
  hex, keysIn, lensCss, luminance, mix, normalize, same, springFor, textAccent, weightsFor,
}

// The ids travel in saved links, so they stay put while the example products change.
export const VIEWS = Object.freeze({
  studio: { label: 'Front page', product: 'Boatyard', form: 'organic' },
  advisory: { label: 'Prices', product: 'Boatyard', form: 'caustics' },
  spellbook: { label: 'Seed search', product: 'Seed library', form: 'organic' },
  guide: { label: 'Long read', product: 'Seed library', form: 'organic' },
  inbox: { label: 'Intake', product: 'Repair shop', form: 'currents' },
  run: { label: 'One job', product: 'Repair shop', form: 'currents' },
  ledger: { label: 'Ledger', product: 'Freight desk', form: 'currents' },
  settings: { label: 'Settings', product: 'Freight desk', form: 'currents' },
  components: { label: 'Components', product: 'Bakery', form: 'organic' },
  brand: { label: 'Brand kit', product: 'Boatyard', form: 'organic' },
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

// Pre-neutral v2 base (editorial-ink) preserved so previously shared v2 links reopen verbatim.
export const V2_DEFAULTS = Object.freeze({
  ...DEFAULTS,
  canvasL: '#ECE7DB', canvasD: '#0E1115', surfaceL: '#F3EFE5', surfaceD: '#13171C',
  textL: '#1B1A16', textD: '#ECE8DE', accentL: '#D23F1E', accentD: '#E85B3A',
  lineL: '#1B1A16', lineD: '#ECE8DE', lineAlphaL: 15, lineAlphaD: 12,
  displayFace: 'serif', displayWeight: 400, displayLeading: 96, displayTracking: -15,
  radius: 16, button: 25,
})

// ---- Links -------------------------------------------------------------------
// v3: `#kit?v=3&view=advisory&theme=dark&form=currents&accentL=167048…`, only what
// differs from neutral DEFAULTS, plus the chosen theme (`system` | `light` | `dark`) when
// shared so the default page + System stays distinct from bare `#kit` resume.
// Previously shared v2 links omitted keys matching the old editorial-ink base (V2_DEFAULTS).
export function encode(design, view = DEFAULT_VIEW, theme) {
  const params = new URLSearchParams()
  params.set('v', '3')
  if (Object.hasOwn(VIEWS, view) && view !== DEFAULT_VIEW) params.set('view', view)
  if (THEMES.includes(theme)) params.set('theme', theme)
  for (const key of changed(design)) {
    const value = design[key]
    params.set(key, SCHEMA[key].kind === 'color' ? value.slice(1) : String(value))
  }
  const query = params.toString()
  return query === 'v=3' ? '#kit' : `#kit?${query}`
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

/** Canonical fragment route for a view in a personal session (`#kit` on the first page, `#kit/<view>` elsewhere). */
export const viewHash = (view) => (Object.hasOwn(VIEWS, view) && view !== DEFAULT_VIEW ? `#kit/${view}` : '#kit')

/** View name when `hash` is empty (the first page) or a native view route (`#kit/<view>` with no query payload). */
export function routeView(hash) {
  if (hash === '' || hash === '#') return DEFAULT_VIEW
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
  const version = params.get('v')
  if (version !== '2' && version !== '3') return { design: fromLegacy((k) => params.get(k)), view, theme: null }
  const rawTheme = params.get('theme')
  const theme = THEMES.includes(rawTheme) ? rawTheme : null
  const found = {}
  for (const key of KEYS) {
    if (!params.has(key)) continue
    const raw = params.get(key)
    const candidate = SCHEMA[key].kind === 'color' ? `#${raw}` : raw
    if (coerce(key, candidate) !== undefined) found[key] = candidate
  }
  const hasEdits = Object.keys(found).length > 0
  if (version === '2') {
    const design = hasEdits ? normalize({ ...V2_DEFAULTS, ...found }) : theme ? V2_DEFAULTS : null
    return { design, view, theme }
  }
  return { design: hasEdits ? normalize(found) : null, view, theme }
}

// ---- Session ---------------------------------------------------------------------
// `base` is what every reset returns to: the house design, dyed with the site
// palette when the visitor has one. A shared link brings its own colors instead.
export function session(start = DEFAULTS, edits = start, view = DEFAULT_VIEW, theme = null, base = DEFAULTS) {
  return {
    base: normalize(base),
    start: normalize(start),
    edits: normalize(edits),
    comparing: false,
    view: Object.hasOwn(VIEWS, view) ? view : DEFAULT_VIEW,
    undo: null,
    theme: THEMES.includes(theme) ? theme : null,
  }
}
export const shown = (state) => (state.comparing ? state.start : state.edits)

const DYES = keysIn('color')
export function baseFor(palette) {
  if (!palette) return DEFAULTS
  const { light, dark } = palette
  return normalize({
    ...DEFAULTS, canvasL: light.canvas, canvasD: dark.canvas, surfaceL: light.surface, surfaceD: dark.surface,
    textL: light.ink, textD: dark.ink, accentL: light.accent, accentD: dark.accent, lineL: light.ink, lineD: dark.ink, lineAlphaL: 17, lineAlphaD: 17,
  })
}
/** Move a session onto another base. Colors the visitor chose stay; the rest follow. */
export function rebase(state, base) {
  const follow = (design) => design && normalize({ ...design, ...Object.fromEntries(DYES.filter((key) => design[key] === state.base[key]).map((key) => [key, base[key]])) })
  return same(state.base, base) ? state : { ...state, base, start: follow(state.start), edits: follow(state.edits), undo: follow(state.undo) }
}
/** Which colors the page wears: the 'house' set, the visitor's site 'palette', or a link's 'own'. */
export const dressFor = (state, palette) => (!palette ? 'house' : same(state.base, baseFor(palette)) ? 'palette' : 'own')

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
      for (const k of keys) edits[k] = state.base[k]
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
      const modern = saved.v === 2 || saved.v === 3
      const start = revive(saved.start, modern) ?? DEFAULTS
      const base = saved.v === 2 && saved.base && typeof saved.base === 'object'
        ? normalize({ ...V2_DEFAULTS, ...saved.base })
        : normalize(saved.base)
      return session(start, revive(saved.edits, modern) ?? start, saved.view, null, base)
    }
  } catch {
    // Fall through to defaults.
  }
  return session()
}
export function save(storage, state) {
  try {
    storage?.setItem(STORE_KEY, JSON.stringify({ v: 3, view: state.view, start: state.start, edits: state.edits, base: Object.fromEntries(changed(state.base).map((key) => [key, state.base[key]])) }))
  } catch {
    // Private modes may refuse; the tab keeps working.
  }
}

export function open(hash, storage, palette = null) {
  const resume = () => rebase(load(storage), baseFor(palette))
  const pathView = routeView(hash)
  if (pathView) return { ...resume(), view: pathView }
  const { design, view, theme } = decode(hash)
  if (design) return session(design, design, view ?? DEFAULT_VIEW, theme ?? 'system')
  if (theme) return session(DEFAULTS, DEFAULTS, view ?? DEFAULT_VIEW, theme)
  return view ? { ...resume(), view, theme: 'system' } : resume()
}

/**
 * Reconcile a browser fragment navigation (`hashchange` / `popstate`) against an open session:
 * - Non-kit fragments (such as `#content`) leave session and theme untouched.
 * - Pure `#kit/<view>` links switch views inside the active design & theme session.
 * - Bare `#kit` inside a personal session returns to the first page without discarding edits.
 * - Share/legacy query links or leaving a shared link for bare `#kit` open that target session.
 */
export function navigateHash(state, hash, storage, palette = null) {
  if (!isKitHash(hash)) return { state, swapTheme: false, changed: false }
  const view = routeView(hash) ?? (hash === '#kit' && state.theme === null ? DEFAULT_VIEW : null)
  if (view) {
    const next = reduce(state, { type: 'view', view })
    return { state: next, swapTheme: false, changed: next !== state }
  }
  return { state: open(hash, storage, palette), swapTheme: true, changed: true }
}
