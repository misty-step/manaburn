/**
 * Drawn 16x16 SVG icons for Manaburn interfaces: consistent 1.5px architectural
 * stroke, crisp geometric metaphors for navigation, studio cockpits, actions and
 * status. Pure DOM construction (no markup strings, strict-CSP safe).
 */
const SVG_NS_ATTR = 'xmlns="http://www.w3.org/2000/svg"'
export const SVG_NS = SVG_NS_ATTR.slice(7, -1)

const p = (d, extra = {}) => ['path', { d, fill: 'none', stroke: 'currentColor', 'stroke-width': '1.5', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...extra }]
const c = (cx, cy, r, extra = {}) => ['circle', { cx: String(cx), cy: String(cy), r: String(r), fill: 'none', stroke: 'currentColor', 'stroke-width': '1.5', ...extra }]

const dot = (cx, cy) => ['circle', { cx: String(cx), cy: String(cy), r: '1', fill: 'currentColor' }]
const icon = (...parts) => Object.freeze(parts)

const shapes = {
  paperclip: icon(p('M13.6 7.1 7.6 13.1a3.5 3.5 0 0 1-5-5l5.9-5.9a2.35 2.35 0 0 1 3.3 3.3l-5.8 5.8a1.2 1.2 0 0 1-1.7-1.7l5.4-5.4')),
  'collapse-stage': icon(p('M13.5 2v12M5 4l4 4-4 4')),
  'expand-stage': icon(p('M13.5 2v12M9 4 5 8l4 4')),
  undo: icon(p('M5.5 2 2 5.5 5.5 9M2 5.5h8a4 4 0 0 1 0 8H7')),
  'external-link': icon(p('M7 3H2.5v10.5H13V9M8 8l6-6M9.5 2H14v4.5')),
  code: icon(p('M4 4 1.25 8 4 12m8-8 2.75 4L12 12M9.5 2.25l-3 11.5')),
  // Precision isometric cube/prism replacing generic sparkle shapes.
  model: icon(
    p('M8 1.75 13.5 4.85v6.3L8 14.25 2.5 11.15v-6.3Z'),
    p('M8 8v6.25M8 8l5.5-3.15M8 8 2.5 4.85'),
  ),

  // Studio cockpit architectural icons
  fleet: icon(
    c(8, 3.5, 1.75),
    c(3.5, 12.25, 1.75),
    c(12.5, 12.25, 1.75),
    p('M8 5.25v3M8 8.25 4.75 10.85M8 8.25l3.25 2.6'),
  ),
  trace: icon(
    p('M2.5 2v12M2.5 4.5h5.5M5.5 8h6M8.5 11.5h5'),
  ),
  'status-live': icon(
    c(8, 8, 5.5),
    ['circle', { cx: '8', cy: '8', r: '2.25', fill: 'currentColor' }],
  ),
  scry: icon(
    p('M1.75 8 5 3.25h6L14.25 8 11 12.75H5Z'),
    c(8, 8, 2.15),
  ),
  capture: icon(
    p('M2.5 5.5V3.5a1 1 0 0 1 1-1h2M10.5 2.5h2a1 1 0 0 1 1 1v2M13.5 10.5v2a1 1 0 0 1-1 1h-2M5.5 13.5h-2a1 1 0 0 1-1-1v-2'),
    c(8, 8, 2.25),
  ),
  eval: icon(
    p('M2.5 2.5h11v11h-11Z'),
    p('M5.25 8.25 7.25 10.25 10.75 6'),
  ),
  shield: icon(
    p('M8 1.75 13.25 4v4.1c0 3.05-2.15 5.1-5.25 6.15-3.1-1.05-5.25-3.1-5.25-6.15V4Z'),
  ),
  'radar-off': icon(
    p('M10.35 5.65a3.35 3.35 0 0 1 .45 4.2M12.5 3.5a6.35 6.35 0 0 1 .3 8.5M5.65 10.35a3.35 3.35 0 0 1-.45-4.2M3.5 12.5a6.35 6.35 0 0 1-.3-8.5M2.25 2.25l11.5 11.5'),
  ),

  system: Object.freeze([
    ['path', { d: 'M8 2a6 6 0 1 1 0 12A6 6 0 0 1 8 2Z', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.5' }],
    ['path', { d: 'M8 2a6 6 0 0 1 0 12Z', fill: 'currentColor' }],
  ]),
  light: Object.freeze([
    c(8, 8, 3),
    p('M8 1.25v1.75m0 10v1.75M1.25 8H3m10 0h1.75M3.2 3.2l1.25 1.25m7.1 7.1L12.8 12.8M3.2 12.8l1.25-1.25m7.1-7.1L12.8 3.2'),
  ]),
  dark: Object.freeze([
    ['path', { d: 'M13.6 9.2A5.25 5.25 0 0 1 6.8 2.4a5.85 5.85 0 1 0 6.8 6.8Z', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.5', 'stroke-linejoin': 'round' }],
  ]),
  search: Object.freeze([c(7, 7, 4.5), p('m10.4 10.4 3.4 3.4')]),
  chevron: Object.freeze([p('m5 6 3 3 3-3')]),
  back: Object.freeze([p('m10 3.5-4.5 4.5 4.5 4.5')]),
  arrow: Object.freeze([p('M2.5 8h10.5M9 4l4 4-4 4')]),
  out: Object.freeze([p('M4.5 11.5 11.5 4.5M6 4.5h5.5V10')]),
  plus: Object.freeze([p('M8 3v10M3 8h10')]),
  reset: Object.freeze([
    p('M3.2 6.2A5 5 0 1 1 3 9.6'),
    p('M2.6 2.8v3.6h3.6'),
  ]),
  sliders: Object.freeze([
    p('M2 4.5h7m3 0h2M2 11.5h2m3 0h7'),
    c(10.5, 4.5, 1.5),
    c(5.5, 11.5, 1.5),
  ]),
  hide: Object.freeze([p('M5.5 3.5 10 8l-4.5 4.5')]),
  pick: Object.freeze([c(8, 8, 4.2), p('M8 1.25v2.75m0 8v2.75M1.25 8H4m8 0h2.75')]),
  check: Object.freeze([p('m3.5 8.4 2.9 2.9 6.1-6.6')]),
  x: Object.freeze([p('m4.5 4.5 7 7m0-7-7 7')]),
  info: Object.freeze([c(8, 8, 6), p('M8 7.25v3.75M8 4.75v.2')]),
  alert: Object.freeze([
    p('M8 2.25 14 13.25H2L8 2.25Z'),
    p('M8 6.25v3M8 11.2v.2'),
  ]),
  sort: Object.freeze([p('m5 6.5 3-3 3 3M5 9.5l3 3 3-3')]),
  copy: Object.freeze([
    ['rect', { x: '5.5', y: '5.5', width: '7.5', height: '7.5', rx: '1.5', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.5' }],
    p('M3.5 10.5H3a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1h6.5a1 1 0 0 1 1 1v.5'),
  ]),
  refresh: Object.freeze([
    p('M13 8a5 5 0 1 1-1.4-3.5M13 3v3h-3'),
  ]),
  pause: Object.freeze([p('M5.5 3.5v9M10.5 3.5v9')]),
  play: Object.freeze([['polygon', { points: '5,3.3 13,8 5,12.7', fill: 'currentColor' }]]),
  layers: Object.freeze([
    p('M8 2.5 14 5.75 8 9 2 5.75 8 2.5Z'),
    p('m2 9.25 6 3.25 6-3.25'),
  ]),
  // Navigation and layout
  home: icon(p('M1.5 7.25 8 1.75l6.5 5.5M3 6.25V14h3.5V9.5h3V14H13V6.25')),
  menu: icon(p('M2 3.5h12M2 8h12M2 12.5h12')),
  grid: icon(p('M2 2h4.5v4.5H2ZM9.5 2H14v4.5H9.5ZM2 9.5h4.5V14H2ZM9.5 9.5H14V14H9.5Z')),
  sidebar: icon(p('M3 2.5h10a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5H3A1.5 1.5 0 0 1 1.5 12V4A1.5 1.5 0 0 1 3 2.5ZM6 2.5v11')),
  more: icon(dot(3, 8), dot(8, 8), dot(13, 8)),
  expand: icon(p('M6 2H2v4m8-4h4v4M2 10v4h4m8-4v4h-4')),
  collapse: icon(p('M2 6h4V2m4 0v4h4M6 14v-4H2m12 0h-4v4')),
  list: icon(dot(2, 3.5), dot(2, 8), dot(2, 12.5), p('M5.5 3.5H14M5.5 8H14m-8.5 4.5H14')),
  filter: icon(p('M1.5 2.5h13L10 8v4l-4 2V8Z')),
  minus: icon(p('M3 8h10')),

  // Common actions
  link: icon(p('M6 10l4-4M4.5 7 3 8.5A3.18 3.18 0 0 0 7.5 13L9 11.5M7 4.5 8.5 3A3.18 3.18 0 0 1 13 7.5L11.5 9')),
  bookmark: icon(p('M3.5 14V3a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1v11L8 11Z')),
  heart: icon(p('M8 14S1.5 9.45 1.5 5.5C1.5 1.8 6 1 8 4.1c2-3.1 6.5-2.3 6.5 1.4C14.5 9.45 8 14 8 14Z')),
  star: icon(p('M8 1.5 10 5.6l4.5.7-3.25 3.15.75 4.55-4-2.1L4 14l.75-4.55L1.5 6.3 6 5.6Z')),
  pin: icon(p('M9.5 2.25 13.75 6.5l-1.5.75-2.5 2.5-.25 2.25-5.5-5.5 2.25-.25 2.5-2.5ZM6.75 9.25 2.25 13.75')),
  share: icon(c(3.5, 8, 2), c(12, 3, 2), c(12, 13, 2), p('m5.25 7 5-3m-5 5 5 3')),
  download: icon(p('M8 1.5v8M4.5 6.5 8 10l3.5-3.5M2 10v3a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-3')),
  upload: icon(p('M8 10V2M4.5 5.5 8 2l3.5 3.5M2 10v3a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-3')),
  trash: icon(p('M2.25 4h11.5M6 4V2.25h4V4M3.75 4l.7 9.75h7.1l.7-9.75M6.75 7v4m2.5-4v4')),
  edit: icon(p('m2 14 .75-3.5L11.5 1.75l2.75 2.75-8.75 8.75ZM9.5 3.75l2.75 2.75')),
  lock: icon(p('M3 7h10v7H3zM5 7V4.5a3 3 0 0 1 6 0V7M8 10v1')),
  unlock: icon(p('M3 7h10v7H3zM5 7V4.5a3 3 0 0 1 6 0M8 10v1')),
  eye: icon(p('M1.25 8Q8-2.25 14.75 8 8 18.25 1.25 8Z'), c(8, 8, 2.25)),

  'sound-on': icon(p('M2 6v4h2.5L8 13V3L4.5 6H2Z'), p('M10.5 6a2.8 2.8 0 0 1 0 4M12.5 4a5.6 5.6 0 0 1 0 8')),
  'sound-off': icon(p('M2 6v4h2.5L8 13V3L4.5 6H2Z'), p('m10.8 6.3 3.4 3.4m0-3.4-3.4 3.4')),

  // Library and tools
  file: icon(p('M3 1.5h6L13 5.5v9H3ZM9 1.5v4h4M6 9h4m-4 2.5h3')),
  folder: icon(p('M1.5 3H6l2 2h6.5v8.5h-13ZM1.5 7.5h13')),
  book: icon(p('M8 4Q5.5 2 1.5 2.5v10Q5.5 12 8 14q2.5-2 6.5-1.5v-10Q10.5 2 8 4Zm0 0v10')),
  archive: icon(p('M1.5 2.5h13V6h-13zM3 6v7.5h10V6M6.5 9h3')),
  inbox: icon(p('M1.5 9 4 2.5h8L14.5 9v4.5h-13ZM1.5 9h4l1.25 1.75h2.5L10.5 9h4')),
  calendar: icon(p('M2 3.5h12V14H2zM5 1.5v4m6-4v4M2 7.5h12'), dot(5.5, 10.5)),
  clock: icon(c(8, 8, 6.25), p('M8 4.5V8l2.75 1.75')),
  user: icon(c(8, 5, 3), p('M2.5 14c.5-5.5 10.5-5.5 11 0')),
  mail: icon(p('M1.5 3h13v10h-13ZM2 4l6 5 6-5')),
  bell: icon(p('M3.5 7a4.5 4.5 0 1 1 9 0c0 2.5.5 3 1.5 4.5H2C3 10 3.5 9.5 3.5 7ZM6.5 13.5q1.5 2 3 0M8 1.5v1')),
  image: icon(p('M1.5 2.5h13v11h-13ZM2 12l4-4 3 3 2-2 3.5 3.5'), c(10.75, 5.75, 1.25)),
  camera: icon(p('M1.5 5H5l1-2h4l1 2h3.5v8h-13Z'), c(8, 8.75, 2.25)),
  compass: icon(c(8, 8, 6.25), p('m5.25 10.75 1.5-4 4-1.5-1.5 4Z', { 'stroke-width': '1.35' })),
  // Refined geometric drafting brush.
  brush: icon(
    p('M11 2.5 13.5 5 8.75 9.75 6.25 7.25Z'),
    p('M6.25 7.25c-1.85.25-3 1.5-3 3.25 0 .9-.4 1.7-1.25 2.25 1.95.65 4 .3 5.25-.95.75-.75 1.15-1.6 1.25-2.3'),
  ),
  'st-review': Object.freeze([['circle', { cx: '8', cy: '8', r: '4', fill: 'currentColor' }]]),
  'st-running': Object.freeze([
    c(8, 8, 5),
    ['path', { d: 'M8 3a5 5 0 0 1 0 10Z', fill: 'currentColor' }],
  ]),
  'st-failed': Object.freeze([
    c(8, 8, 5.6),
    p('m5.9 5.9 4.2 4.2m0-4.2-4.2 4.2'),
  ]),
  'st-passed': Object.freeze([p('m3.5 8.4 2.9 2.9 6.1-6.6')]),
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
