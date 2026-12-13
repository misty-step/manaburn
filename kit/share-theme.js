// A shared theme belongs to this document only. Override the package's
// stored preference before CSS paints, without writing to local storage.
(() => {
  const query = /^#kit(?:\/[a-z]+)?\?(.*)$/.exec(location.hash)
  if (!query) return
  const params = new URLSearchParams(query[1])
  const mode = params.get('theme')
  if (params.get('v') !== '2' || !['system', 'light', 'dark'].includes(mode)) return
  const root = document.documentElement
  if (mode === 'system') delete root.dataset.mbTheme
  else root.dataset.mbTheme = mode
  document.querySelector('meta[name="color-scheme"]').content = mode === 'system' ? 'light dark' : mode
})()
