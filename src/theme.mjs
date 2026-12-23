export const THEME_KEY = 'manaburn.theme'
export const THEME_MODES = Object.freeze(['system', 'light', 'dark'])

const normalize = (value) => THEME_MODES.includes(value) ? value : 'system'

/**
 * One document-wide controller. Modules can subscribe without providing UI.
 * A page can borrow a theme, for instance from a shared link: choices then last for
 * this page only and the saved one stays put. Set `data-mb-theme-borrowed` on the
 * root in <head> to borrow before the first paint, or call `borrow()` later.
 */
export function createTheme(env = window) {
  const root = env.document.documentElement
  const meta = env.document.querySelector('meta[name="color-scheme"]')
  const media = env.matchMedia('(prefers-color-scheme: dark)')
  const listeners = new Set()
  const lent = root.dataset.mbThemeBorrowed
  let storage
  let borrowed = THEME_MODES.includes(lent)
  try {
    storage = env.localStorage
  } catch {
    // Sandboxed documents may have no storage; the current tab still works.
  }
  const saved = () => { try { return normalize(storage?.getItem(THEME_KEY)) } catch { return 'system' } }
  let preference = borrowed ? lent : saved()
  let resolved
  function sync() {
    if (preference === 'system') delete root.dataset.mbTheme
    else root.dataset.mbTheme = preference
    if (meta) meta.content = preference === 'system' ? 'light dark' : preference
    resolved = preference === 'system' ? (media.matches ? 'dark' : 'light') : preference
  }
  function notify() {
    sync()
    listeners.forEach((listener) => listener({ preference, resolved }))
  }
  const onSystem = () => {
    if (preference === 'system') notify()
  }
  const onStorage = ({ key, newValue, storageArea }) => {
    if (borrowed || storage !== storageArea || (key !== THEME_KEY && key !== null)) return
    const next = normalize(newValue)
    if (next === preference) return
    preference = next
    notify()
  }
  sync()
  media.addEventListener('change', onSystem)
  env.addEventListener('storage', onStorage)
  return {
    get preference() { return preference },
    get resolved() { return resolved },
    set(next) {
      if (!THEME_MODES.includes(next)) throw new RangeError('Unknown Manaburn theme')
      if (next === preference) return
      preference = next
      if (!borrowed) try {
        if (next === 'system') storage?.removeItem(THEME_KEY)
        else storage?.setItem(THEME_KEY, next)
      } catch {
        // Keep the explicit selection in memory if persistence is denied.
      }
      notify()
    },
    /** Use `next` on this page only, or pass null to return to the saved choice. */
    borrow(next) {
      borrowed = THEME_MODES.includes(next)
      preference = borrowed ? next : saved()
      if (borrowed) root.dataset.mbThemeBorrowed = next
      else delete root.dataset.mbThemeBorrowed
      notify()
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    destroy() {
      media.removeEventListener('change', onSystem)
      env.removeEventListener('storage', onStorage)
      listeners.clear()
    },
  }
}
