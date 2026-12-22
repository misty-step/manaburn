// The pure half of the mixing page: starting points, surprises, stirring and links.
import { createPalette, decodePalette, fromLch, toLch } from '/src/palette.mjs'

const TAU = Math.PI * 2
/** Starting points by mood. The last six are the families that ship in palettes.css, night side included. */
export const STARTS = Object.freeze([
  ['Quince', 'F7E3A8-3B1F14-B93C0A-2B6549'],
  ['Night ferry', 'D5DEE8-12203A-A8480A-17605C~12203A-F3E9D2-FFB84D-7FD1C7'],
  ['Sea glass', 'D3E8DF-12302E-C8452F-1B5A9E'],
  ['Zine', 'FFF1E8-1D1B6B-E8246B-0B726D'],
  ['Allotment', 'E3E8C9-24301A-B02A78-46641B'],
  ['Clay court', 'F2CDB3-3A1420-A62B1F-1C5573'],
  ['Plum snow', 'F1EAF2-35173F-8E3BB0-A83A29'],
  ['Marigold', 'FFC42E-231508-B3261E-1B4A86'],
  ['Slate', 'EEF0F3-0C0D10-D23F1E-1F4FD8~0C0D10-F3F4F6-FF6A45-8FB4FF'],
  ['Volt', 'DCFF00-0A0A0A-5B12F0-C2185B~0A0A0C-F8F9EC-DCFF00-9A6BFF'],
  ['Claret', 'FFFFFF-12151C-8C1D2B-8A6A00~160A0E-F7EEEE-F0A3AA-E8C66A'],
  ['Moss', 'D8DDD5-1B211B-3A5C34-8A4B12~0D110E-DEE5DA-A9CA98-E3B27A'],
  ['Signal', 'DADEE1-14161A-D94100-14161A~111214-ECEDEF-FF5A14-C9CDD2'],
  ['Cobalt', 'EFF4FF-1A25C4-E8482A-1A25C4~0A1036-E9EEFF-FFE04A-FF8063'],
].map(([name, code]) => Object.freeze({ name, code, seeds: decodePalette(code) })))

/** `#p=<code>` from a shared link: seeds, or a reason there are none. */
export function readLink(hash) {
  const found = /^#p=(.*)$/s.exec(String(hash ?? ''))
  if (!found) return { state: 'none', seeds: null }
  let code = found[1]
  try { code = decodeURIComponent(code) } catch { /* judged as written */ }
  const seeds = decodePalette(code)
  return { state: seeds ? 'good' : 'bad', seeds }
}
export const linkFor = (code, origin) => `${origin}/palettes/#p=${code}`

export const LIGHT = Object.freeze([.1, .985])
/** How much color a nearly grey pot takes on once its hue is turned. */
export const FLOOR = Object.freeze({ paper: .035, ink: .05, accent: .13, second: .11 })
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
/** Turn the hue (1 is once around) and lift the lightness (1 is bottom to top) of a color held as { L, C, h }. */
export function stir({ L, C, h }, turn, lift, floor = 0) {
  return { L: clamp(L + lift * (LIGHT[1] - LIGHT[0]), ...LIGHT), C: Math.max(C, Math.min(floor, C + Math.abs(turn) * floor * 8)), h: (((h + turn * TAU) % TAU) + TAU) % TAU }
}
export const hold = hex => { const [L, C, h] = toLch(hex); return { hex, L, C, h: (h + TAU) % TAU } }
export const pour = ({ L, C, h }) => fromLch(L, C, h)

const HUES = ['pink', 'red', 'orange', 'gold', 'olive', 'green', 'green', 'teal', 'sky blue', 'blue', 'violet', 'magenta']
/** Plain words for a color, for people who can't see the pot. */
export function sayColor(hex) {
  const { L, C, h } = hold(hex)
  if (L > .97 && C < .02) return 'white'
  if (L < .16) return 'near black'
  const shade = L > .85 ? 'pale ' : L > .7 ? 'light ' : L < .35 ? 'deep ' : ''
  return shade + (C < .015 ? 'grey' : HUES[Math.floor(h / TAU * 12) % 12])
}

/**
 * Four colors that belong together. Lightness is chosen first, because lightness
 * decides whether people can read it; the hues are then free to be bold.
 */
export function surprise(random = Math.random) {
  const between = (a, b) => a + random() * (b - a), turn = degrees => degrees * Math.PI / 180
  let best = null, fewest = Infinity
  for (let i = 0; i < 24 && fewest > 0; i++) {
    const base = between(0, TAU)
    // Mostly quiet paper, sometimes a loud one.
    const [paperL, paperC] = random() < .65 ? [between(.92, .965), between(.012, .04)] : [between(.86, .91), between(.07, .14)]
    const accentHue = base + turn(between(90, 270)), secondHue = accentHue + turn((random() < .5 ? -1 : 1) * between(70, 160))
    const mix = {
      paper: fromLch(paperL, paperC, base),
      ink: fromLch(between(.2, .3), between(.03, .09), random() < .5 ? base : secondHue),
      accent: fromLch(paperL - between(.34, .42), between(.15, .23), accentHue),
      second: fromLch(paperL - between(.45, .5), between(.09, .16), secondHue),
    }
    const moves = createPalette(mix).moved.length
    if (moves < fewest) { best = mix; fewest = moves }
  }
  return best
}

const PLACE = { light: 'in Light', dark: 'in Dark' }, NAMES = { paper: 'Paper', ink: 'Ink', accent: 'Accent', second: 'Second' }
/** What happened to colors a person picked. A worked-out night side was never picked, so it is left out. */
export function sayMoves(palette) {
  return palette.moved.filter(({ theme }) => theme === 'light' || palette.seeds.dark).map(({ theme, seed, from, to }) => {
    const way = toLch(to)[0] > toLch(from)[0] ? 'lighter' : 'darker'
    const why = seed === 'paper' ? 'no text could be read on it' : seed === 'accent' ? 'it was too close to the paper to stand out' : 'words in it were too hard to read on this paper'
    return { theme, seed, from, to, text: `${NAMES[seed]} prints ${way} ${PLACE[theme]}. As picked, ${why}.` }
  })
}
