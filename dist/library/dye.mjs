import { createPalette, decodePalette } from '../src/palette.mjs'

/** The palette a visitor has chosen for the page, or null for the house colors. */
export function worn() {
  const seeds = decodePalette(document.documentElement.dataset.mbDye)
  return seeds && createPalette(seeds)
}

/** Print a halftone field in the page's own colors. Call it again when `data-mb-dye` changes. */
export function dyeField(field) {
  const palette = worn()
  const pair = (light, dark = light) => [palette.light[light], palette.dark[dark]]
  field.setColors(palette ? { canvas: pair('canvas'), ink: pair('ink', 'muted'), accent: pair('accent') } : {})
}
