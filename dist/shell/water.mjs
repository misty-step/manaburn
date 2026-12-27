// A page's halftone field follows the site's theme and palette.
import { store, theme } from './shell.mjs'

export function followSite(field) {
  const dye = () => {
    const palette = store?.palette, pair = role => [palette.light[role], palette.dark[role]]
    field.setTheme(theme.resolved)
    field.setColors(palette ? { canvas: pair('canvas'), ink: pair('ink'), primary: pair('accent'), secondary: pair('accent-secondary') } : undefined)
  }
  theme.subscribe(dye); store?.subscribe(dye); dye()
}
