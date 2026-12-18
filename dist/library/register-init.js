/* Classic, parser-blocking: the library wears a chosen register from the first paint. */
(() => {
  try {
    if (localStorage.getItem('manaburn.library.register') === 'instrument') document.documentElement.dataset.register = 'instrument'
  } catch {
    // Without storage the library stays on the default register.
  }
})()
