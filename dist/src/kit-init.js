/* Load as a classic, parser-blocking script in <head>, before kit.css. It turns
   on the kit and adopts the remembered theme and palette before the first frame.
   The two blocks are theme-init.js and palette-init.js, word for word. */
document.documentElement.classList.add('mb', 'mb-feedback')
;(() => {
  try {
    const preference = localStorage.getItem('manaburn.theme')
    if (preference === 'light' || preference === 'dark') {
      document.documentElement.dataset.mbTheme = preference
      const scheme = document.querySelector('meta[name="color-scheme"]')
      if (scheme) scheme.content = preference
    }
  } catch {
    // If storage is unavailable, the stylesheet still follows the OS.
  }
})()
;(() => {
  try {
    const saved = JSON.parse(localStorage.getItem('manaburn.palette'))
    if (!saved?.css || !/^[0-9A-F~-]+$/.test(saved.code)) return
    const sheet = document.mbPaletteSheet = new CSSStyleSheet()
    sheet.replaceSync(saved.css)
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
    document.documentElement.dataset.mbDye = saved.code
  } catch {
    // Without storage the page keeps the house colors.
  }
})()
