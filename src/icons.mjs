/**
 * Drawn 16x16 SVG icons for Manaburn interfaces: consistent 1.4-1.6px stroke,
 * crisp familiar metaphors for navigation, actions and status. Pure DOM
 * construction (no markup strings, strict-CSP safe).
 */
const SVG_NS_ATTR = 'xmlns="http://www.w3.org/2000/svg"'
const SVG_NS = SVG_NS_ATTR.slice(7, -1)

const p = (d, extra = {}) => ['path', { d, fill: 'none', stroke: 'currentColor', 'stroke-width': '1.5', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...extra }]
const c = (cx, cy, r, extra = {}) => ['circle', { cx: String(cx), cy: String(cy), r: String(r), fill: 'none', stroke: 'currentColor', 'stroke-width': '1.4', ...extra }]

export const ICONS = Object.freeze({
  system: Object.freeze([
    ['path', { d: 'M8 2a6 6 0 1 1 0 12A6 6 0 0 1 8 2Z', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.4' }],
    ['path', { d: 'M8 2a6 6 0 0 1 0 12Z', fill: 'currentColor' }],
  ]),
  light: Object.freeze([
    c(8, 8, 3, { 'stroke-width': '1.3' }),
    p('M8 1v2m0 10v2M1 8h2m10 0h2M3 3l1.4 1.4m7.2 7.2L13 13M3 13l1.4-1.4m7.2-7.2L13 3', { 'stroke-width': '1.2' }),
  ]),
  dark: Object.freeze([
    ['path', { d: 'M13.8 9.2A5.2 5.2 0 0 1 6.8 2.2a5.9 5.9 0 1 0 7 7Z', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.3', 'stroke-linejoin': 'round' }],
  ]),
  search: Object.freeze([c(7, 7, 4.6, { 'stroke-width': '1.5' }), p('m10.4 10.4 3.4 3.4')]),
  chevron: Object.freeze([p('m5 6 3 3 3-3')]),
  back: Object.freeze([p('m10 3.5-4.5 4.5 4.5 4.5')]),
  arrow: Object.freeze([p('M2.5 8h10.5M9 4l4 4-4 4', { 'stroke-width': '1.6' })]),
  out: Object.freeze([p('M4.5 11.5 11.5 4.5M6 4.5h5.5V10')]),
  plus: Object.freeze([p('M8 3v10M3 8h10')]),
  reset: Object.freeze([
    p('M3.2 6.2A5 5 0 1 1 3 9.6', { 'stroke-width': '1.4' }),
    p('M2.6 2.8v3.6h3.6', { 'stroke-width': '1.4' }),
  ]),
  sliders: Object.freeze([
    p('M2 4.5h7m3 0h2M2 11.5h2m3 0h7', { 'stroke-width': '1.4' }),
    c(10.5, 4.5, 1.6),
    c(5.5, 11.5, 1.6),
  ]),
  hide: Object.freeze([p('M5.5 3.5 10 8l-4.5 4.5')]),
  pick: Object.freeze([c(8, 8, 4.2), p('M8 1v3m0 8v3M1 8h3m8 0h3', { 'stroke-width': '1.4' })]),
  check: Object.freeze([p('m3.5 8.4 2.9 2.9 6.1-6.6', { 'stroke-width': '1.6' })]),
  x: Object.freeze([p('m4.5 4.5 7 7m0-7-7 7')]),
  info: Object.freeze([c(8, 8, 6, { 'stroke-width': '1.3' }), p('M8 7.2v4M8 4.8v.2')]),
  alert: Object.freeze([
    p('M8 2.4 14 13H2L8 2.4Z', { 'stroke-width': '1.35' }),
    p('M8 6.3v3.1M8 11.2v.2', { 'stroke-width': '1.45' }),
  ]),
  sort: Object.freeze([p('m5 6.5 3-3 3 3M5 9.5l3 3 3-3', { 'stroke-width': '1.4' })]),
  copy: Object.freeze([
    ['rect', { x: '5.5', y: '5.5', width: '7.5', height: '7.5', rx: '1.5', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.4' }],
    p('M3.5 10.5H3a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1h6.5a1 1 0 0 1 1 1v.5', { 'stroke-width': '1.4' }),
  ]),
  refresh: Object.freeze([
    p('M13 8a5 5 0 1 1-1.4-3.5M13 3v3h-3', { 'stroke-width': '1.4' }),
  ]),
  pause: Object.freeze([p('M5.5 3.5v9M10.5 3.5v9', { 'stroke-width': '1.7' })]),
  play: Object.freeze([['polygon', { points: '5,3.3 13,8 5,12.7', fill: 'currentColor' }]]),
  layers: Object.freeze([
    p('M8 2.5 14 5.8 8 9 2 5.8 8 2.5Z', { 'stroke-width': '1.35' }),
    p('m2 9.2 6 3.2 6-3.2', { 'stroke-width': '1.35' }),
  ]),
  'st-review': Object.freeze([['circle', { cx: '8', cy: '8', r: '4', fill: 'currentColor' }]]),
  'st-running': Object.freeze([
    c(8, 8, 5),
    ['path', { d: 'M8 3a5 5 0 0 1 0 10Z', fill: 'currentColor' }],
  ]),
  'st-failed': Object.freeze([
    c(8, 8, 5.6),
    p('m5.9 5.9 4.2 4.2m0-4.2-4.2 4.2', { 'stroke-width': '1.4' }),
  ]),
  'st-passed': Object.freeze([p('m3.5 8.4 2.9 2.9 6.1-6.6', { 'stroke-width': '1.6' })]),
})

export const ICON_NAMES = Object.freeze(Object.keys(ICONS))

/** Create an inline SVG element for a drawn Manaburn icon. */
export function createIcon(name, { size = 16, className = '', label = '', doc = document } = {}) {
  const shapes = ICONS[name] ?? ICONS.info
  const svg = doc.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('viewBox', '0 0 16 16')
  svg.setAttribute('width', String(size))
  svg.setAttribute('height', String(size))
  svg.setAttribute('focusable', 'false')
  if (className) svg.setAttribute('class', className)
  if (label) {
    svg.setAttribute('role', 'img')
    svg.setAttribute('aria-label', label)
  } else {
    svg.setAttribute('aria-hidden', 'true')
  }
  for (const [tag, attrs] of shapes) {
    const node = doc.createElementNS(SVG_NS, tag)
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v)
    svg.append(node)
  }
  return svg
}
