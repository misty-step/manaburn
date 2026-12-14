// A shared theme belongs to this document only. Override the package's
// stored preference before CSS paints, without writing to local storage.
(() => {
  const root = document.documentElement
  const route = /^#kit(?:\/([a-z]+))?(?:\?(.*))?$/.exec(location.hash)
  const params = new URLSearchParams(route?.[2])
  // Paint the print immediately while the playground modules load.
  if (!location.hash || (route && (params.get('view') ?? route[1]) === 'cover')) root.dataset.coverBoot = ''
  if (new URLSearchParams(location.search).has('mark')) root.dataset.markBoot = ''
  const mode = params.get('theme')
  if (params.get('v') !== '2' || !['system', 'light', 'dark'].includes(mode)) return
  if (mode === 'system') delete root.dataset.mbTheme
  else root.dataset.mbTheme = mode
  document.querySelector('meta[name="color-scheme"]').content = mode === 'system' ? 'light dark' : mode
})()
