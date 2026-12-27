// A theme that arrived in a link belongs to this page only. Paint it before the
// first stylesheet; theme.mjs then borrows it without touching the saved choice.
(() => {
  const root = document.documentElement
  const route = /^#kit(?:\/[a-z]+)?\?(.*)$/.exec(location.hash)
  const params = new URLSearchParams(route?.[1])
  const version = params.get('v')
  const mode = params.get('theme')
  if ((version !== '2' && version !== '3') || !['system', 'light', 'dark'].includes(mode)) return
  root.dataset.mbThemeBorrowed = mode
  if (mode === 'system') delete root.dataset.mbTheme
  else root.dataset.mbTheme = mode
  document.querySelector('meta[name="color-scheme"]').content = mode === 'system' ? 'light dark' : mode
})()
