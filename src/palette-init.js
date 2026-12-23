/* Load as a classic, parser-blocking script in <head>, after theme-init.js.
   It adopts the remembered palette before the first frame. palette.mjs takes
   over the same stylesheet. */
(() => {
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
