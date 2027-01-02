/**
 * Drawn 16x16 SVG icons for Manaburn interfaces: consistent 1.5px stroke,
 * crisp familiar metaphors for navigation, actions and status. Pure DOM
 * construction (no markup strings, strict-CSP safe).
 */
const SVG_NS_ATTR = 'xmlns="http://www.w3.org/2000/svg"'
export const SVG_NS = SVG_NS_ATTR.slice(7, -1)

const p = (d, extra = {}) => ['path', { d, fill: 'none', stroke: 'currentColor', 'stroke-width': '1.5', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...extra }]
const c = (cx, cy, r, extra = {}) => ['circle', { cx: String(cx), cy: String(cy), r: String(r), fill: 'none', stroke: 'currentColor', 'stroke-width': '1.5', ...extra }]

const dot = (cx, cy) => ['circle', { cx, cy, r: 1, fill: 'currentColor' }]
const icon = (...parts) => Object.freeze(parts)

const shapes = {
  paperclip: icon(p('M13.8 7.1 7.6 13.3a3.6 3.6 0 0 1-5.1-5.1l6-6a2.4 2.4 0 0 1 3.4 3.4l-6 6a1.2 1.2 0 0 1-1.7-1.7l5.6-5.6')),
  'collapse-stage': icon(p('M13.5 2v12M5 4l4 4-4 4')),
  'expand-stage': icon(p('M13.5 2v12M9 4 5 8l4 4')),
  undo: icon(p('M5.5 2 2 5.5 5.5 9M2 5.5h8a4 4 0 0 1 0 8H7')),
  'external-link': icon(p('M7 3H2.5v10.5H13V9M8 8l6-6M9.5 2H14v4.5')),
  code: icon(p('M4 4 1 8l3 4m8-8 3 4-3 4M9.5 2l-3 12')),
  model: icon(p('M8 1.5 14 5v6l-6 3.5L2 11V5ZM2 5l6 3.5L14 5M8 8.5v6')),

  // Cockpit. Open counters and joints leave room for the stroke at 16px.
  fleet: icon(p('M1.5 3h7v4h-7zM7.5 10h7v4h-7zM11.5 3H14v4M1.5 10v4H4')),
  trace: icon(c(3, 4, 1.75), c(13, 12, 1.75), p('M5 4h6a2 2 0 0 1 0 4H5a2 2 0 0 0 0 4h6')),
  'status-live': icon(c(8, 8, 1.75, { fill: 'currentColor', stroke: 'none' }), p('M5 5a4.25 4.25 0 0 0 0 6m6-6a4.25 4.25 0 0 1 0 6M3 3a7.1 7.1 0 0 0 0 10M13 3a7.1 7.1 0 0 1 0 10')),
  scry: icon(c(8, 6.75, 5.25), p('M5.5 6.75a2.5 2.5 0 0 1 2.5-2.5M5 11l-1.5 3.5h9L11 11')),
  capture: icon(p('M5 2H2v3m9-3h3v3M2 11v3h3m9-3v3h-3'), c(8, 8, 3)),
  eval: icon(p('M2 3h11M2 7.5h5M2 12h3m3-.5 2 2L14.5 8')),
  shield: icon(p('M8 1.5 13.5 4v3.5Q13.5 12 8 14.5 2.5 12 2.5 7.5V4Z')),
  'radar-off': icon(p('M1.5 1.5l13 13M6 2a6.3 6.3 0 0 1 8 8M2 6a6.3 6.3 0 0 0 8 8M5 9a3 3 0 0 0 2 2M8 5a3 3 0 0 1 3 3M9.8 6.2l3-3')),
  tools: icon(p('M3 14 8 4l5 10M2 8q6 6 12 0M8 1.5V4')),
  press: icon(p('M2 10.5v3h12v-3M8 1.5V10M4.5 6.5 8 10l3.5-3.5')),
  curve: icon(p('M2 13.5C4 3 6 2.5 14 2.5M2 3v2m0 3v1M7 13.5h1m3 0h3')),
  system: icon(c(8, 8, 6), ['path', { d: 'M8 2a6 6 0 0 1 0 12Z', fill: 'currentColor' }]),
  light: icon(c(8, 8, 3), p('M8 1v1.5m0 11V15M1 8h1.5m11 0H15M3 3l1 1m8 8 1 1M3 13l1-1m8-8 1-1')),
  dark: icon(p('M14 9.5A5.75 5.75 0 0 1 6.5 2 6.2 6.2 0 1 0 14 9.5Z')),
  search: icon(c(7, 7, 4.6), p('m10.4 10.4 3.4 3.4')),
  chevron: icon(p('m5 6 3 3 3-3')),
  back: icon(p('m10 3.5-4.5 4.5 4.5 4.5')),
  arrow: icon(p('M2.5 8h10.5M9 4l4 4-4 4')),
  out: icon(p('M4.5 11.5 11.5 4.5M6 4.5h5.5V10')),
  plus: icon(p('M8 3v10M3 8h10')),
  reset: icon(
    p('M3.2 6.2A5 5 0 1 1 3 9.6'),
    p('M2.6 2.8v3.6h3.6'),
  ),
  sliders: icon(
    p('M2 4.5h7m3 0h2M2 11.5h2m3 0h7'),
    c(10.5, 4.5, 1.6),
    c(5.5, 11.5, 1.6),
  ),
  hide: icon(p('M5.5 3.5 10 8l-4.5 4.5')),
  pick: icon(c(8, 8, 4.2), p('M8 1v3m0 8v3M1 8h3m8 0h3')),
  check: icon(p('m3.5 8.4 2.9 2.9 6.1-6.6')),
  x: icon(p('m4.5 4.5 7 7m0-7-7 7')),
  info: icon(c(8, 8, 6), p('M8 8v3'), dot(8, 5)),
  alert: icon(
    p('M8 1.75 14.5 13.5h-13Z'),
    p('M8 6v2.5M8 11v.05'),
  ),
  sort: icon(p('m5 6.5 3-3 3 3M5 9.5l3 3 3-3')),
  copy: icon(
    ['rect', { x: '5.5', y: '5.5', width: '7.5', height: '7.5', rx: '1.5', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.5' }],
    p('M3.5 10.5H3a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1h6.5a1 1 0 0 1 1 1v.5'),
  ),
  refresh: icon(
    p('M2.5 6A5.75 5.75 0 0 1 13 5l.5 1M10 6h3.5V2.5M13.5 10A5.75 5.75 0 0 1 3 11l-.5-1M6 10H2.5v3.5'),
  ),
  pause: icon(p('M5.5 3.5v9M10.5 3.5v9')),
  play: icon(['polygon', { points: '5,3.3 13,8 5,12.7', fill: 'currentColor' }]),
  layers: icon(
    p('M8 2.5 14 5.8 8 9 2 5.8 8 2.5Z'),
    p('m2 9.2 6 3.2 6-3.2'),
  ),
  // Navigation and layout
  home: icon(p('M1.5 7.25 8 1.75l6.5 5.5M3 6.25V14h3.5V9.5h3V14H13V6.25')),
  menu: icon(p('M2 3.5h12M2 8h12M2 12.5h12')),
  grid: icon(p('M2 2h4.25v4.25H2zM9.75 2H14v4.25H9.75zM2 9.75h4.25V14H2zM9.75 9.75H14V14H9.75z')),
  sidebar: icon(p('M3 2.5h10a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5H3A1.5 1.5 0 0 1 1.5 12V4A1.5 1.5 0 0 1 3 2.5ZM6 2.5v11')),
  more: icon(dot(3,8), dot(8,8), dot(13,8)),
  expand: icon(p('M6 2H2v4m8-4h4v4M2 10v4h4m8-4v4h-4')),
  collapse: icon(p('M2 6h4V2m4 0v4h4M6 14v-4H2m12 0h-4v4')),
  list: icon(dot(2,3.5), dot(2,8), dot(2,12.5), p('M5.5 3.5H14M5.5 8H14m-8.5 4.5H14')),
  filter: icon(p('M1.5 2.5h13L10 8v4l-4 2V8Z')),
  minus: icon(p('M3 8h10')),

  // Common actions
  link: icon(p('M6 10l4-4M4.5 7 3 8.5A3.18 3.18 0 0 0 7.5 13L9 11.5M7 4.5 8.5 3A3.18 3.18 0 0 1 13 7.5L11.5 9')),
  bookmark: icon(p('M3.5 14V3a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1v11L8 11Z')),
  heart: icon(p('M8 14S1.5 9.45 1.5 5.5C1.5 1.8 6 1 8 4.1c2-3.1 6.5-2.3 6.5 1.4C14.5 9.45 8 14 8 14Z')),
  star: icon(p('M8 1.5 10 5.6l4.5.7-3.25 3.15.75 4.55-4-2.1L4 14l.75-4.55L1.5 6.3 6 5.6Z')),
  pin: icon(p('m8 1.5 6.5 6.5-1.75.25L10 11l-.25 2L3 6.25 5 6l2.75-2.75ZM6.5 9.5l-5 5')),
  share: icon(c(3.5,8,2), c(12,3,2), c(12,13,2), p('m5.25 7 5-3m-5 5 5 3')),
  download: icon(p('M8 1.5v8M4.5 6.5 8 10l3.5-3.5M2 10v3a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-3')),
  upload: icon(p('M8 10V2M4.5 5.5 8 2l3.5 3.5M2 10v3a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-3')),
  trash: icon(p('M2 4h12M6 4V2h4v2M3.5 4l.75 10h7.5l.75-10M8 7v4')),
  edit: icon(p('m2 14 .75-3.5L11.5 1.75l2.75 2.75-8.75 8.75ZM9.5 3.75l2.75 2.75')),
  lock: icon(p('M3 7h10v7H3zM5 7V4.5a3 3 0 0 1 6 0V7M8 10v1')),
  unlock: icon(p('M3 7h10v7H3zM5 7V4.5a3 3 0 0 1 6 0M8 10v1')),
  eye: icon(p('M1 8C4 2 12 2 15 8 12 14 4 14 1 8Z'), c(8,8,2.25)),

  'sound-on': icon(p('M2 6v4h2.5L8 13V3L4.5 6H2Z'), p('M10.5 6a2.8 2.8 0 0 1 0 4M12.5 4a5.6 5.6 0 0 1 0 8')),
  'sound-off': icon(p('M2 6v4h2.5L8 13V3L4.5 6H2Z'), p('m10.8 6.3 3.4 3.4m0-3.4-3.4 3.4')),

  // Library and tools
  file: icon(p('M3 1.5h6L13 5.5v9H3ZM9 1.5v4h4M6 9h4m-4 2.5h3')),
  folder: icon(p('M1.5 3H6l2 2h6.5v8.5h-13ZM1.5 7.5h13')),
  book: icon(p('M8 4Q5.5 2 1.5 2.5v10Q5.5 12 8 14q2.5-2 6.5-1.5v-10Q10.5 2 8 4Zm0 0v10')),
  archive: icon(p('M1.5 2.5h13V6h-13zM3 6v7.5h10V6M6.5 9h3')),
  inbox: icon(p('M1.5 9 4 2.5h8L14.5 9v4.5h-13ZM1.5 9h4l1.25 1.75h2.5L10.5 9h4')),
  calendar: icon(p('M2 3.5h12V14H2zM5 1.5v4m6-4v4M2 7.5h12'), dot(5.5,10.5)),
  clock: icon(c(8,8,6.25), p('M8 4.5V8l2.75 1.75')),
  user: icon(c(8,5,3), p('M2.5 14c.5-5.5 10.5-5.5 11 0')),
  mail: icon(p('M1.5 3h13v10h-13ZM2 4l6 5 6-5')),
  bell: icon(p('M3.5 7a4.5 4.5 0 1 1 9 0c0 2.5.5 3 1.5 4.5H2C3 10 3.5 9.5 3.5 7ZM6.5 13.5q1.5 2 3 0M8 1.5v1')),
  image: icon(p('M1.5 2.5h13v11h-13ZM2 12l4-4 3 3 2-2 3.5 3.5'), c(10.75,5.75,1.25)),
  camera: icon(p('M1.5 5H5l1-2h4l1 2h3.5v8h-13Z'), c(8,8.75,2.25)),
  compass: icon(c(8,8,6.5), p('m5 11 1.75-4.25L11 5 9.25 9.25Z')),
  brush: icon(p('M6 9 12.25 2.25Q14 1 14 3L8 10.5M6 9c-3 0-2.5 3.5-4.5 4.5 4 1.25 7 0 6.5-3Z')),
  'st-review': icon(['path', { d: 'M8 2 14 8 8 14 2 8Z', fill: 'currentColor' }]),
  'st-running': icon(
    c(8, 8, 5),
    ['path', { d: 'M8 3a5 5 0 0 1 0 10Z', fill: 'currentColor' }],
  ),
  'st-failed': icon(
    c(8, 8, 5.6),
    p('m5.9 5.9 4.2 4.2m0-4.2-4.2 4.2'),
  ),
  'st-passed': icon(p('m3.5 8.4 2.9 2.9 6.1-6.6')),
}

// Semantic names share geometry with the original public names.
export const ICONS = Object.freeze({
  ...shapes, attachment: shapes.paperclip, approve: shapes.check, andon: shapes.pause,
  fullscreen: shapes.expand, 'exit-fullscreen': shapes.collapse, owner: shapes.user,
  sun: shapes.light, moon: shapes.dark,
})

export const ICON_NAMES = Object.freeze(Object.keys(ICONS))

/** Create an inline SVG element for a drawn Manaburn icon. */
export function createIcon(name, { size = 16, className = '', label = '', doc = document } = {}) {
  if (!Object.hasOwn(ICONS, name)) name = 'info'
  const svg = doc.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('data-manaburn-icon', name)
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
  for (const [tag, attrs] of ICONS[name]) {
    const node = doc.createElementNS(SVG_NS, tag)
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v)
    svg.append(node)
  }
  return svg
}
