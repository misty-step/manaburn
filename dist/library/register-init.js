/* Classic, parser-blocking: the library wears a chosen register from the first paint. */
(() => {
  // Preserve shared links from the standalone copy-button tutorial.
  const settings = new URLSearchParams(location.search)
  if (location.pathname === '/components/' && !location.hash && (settings.has('icon') || settings.has('look'))) {
    location.replace('/components/copy' + location.search)
    return
  }
  try {
    const saved = localStorage.getItem('manaburn.library.register')
    if (saved === 'editorial-ink' || saved === 'instrument') document.documentElement.dataset.register = saved
    if (['cantrip-particles', 'teenage-engineering', 'systems-schematic', 'quiet-stationery'].includes(saved)) document.documentElement.dataset.manaburnRegister = saved
  } catch {
    // Without storage the library stays on the neutral :root fallback.
  }
})()
