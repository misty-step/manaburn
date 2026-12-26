/* Classic, parser-blocking: the library wears a chosen register from the first paint. */
(() => {
  try {
    const saved = localStorage.getItem('manaburn.library.register')
    if (saved === 'editorial-ink' || saved === 'instrument') document.documentElement.dataset.register = saved
  } catch {
    // Without storage the library stays on the neutral :root fallback.
  }
})()
