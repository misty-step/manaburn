/**
 * Example product marks, halftone glyphs and the three-bar waiting cadence.
 * The official studio artwork lives in mark.svg and mark-dark.svg.
 */
const SVG_NS_ATTR = 'xmlns="http://www.w3.org/2000/svg"'
const SVG_NS = SVG_NS_ATTR.slice(7, -1)

const svgEl = (doc, tag, attrs = {}) => {
  const node = doc.createElementNS(SVG_NS, tag)
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v))
  return node
}

// Example identities, each from a different trade. Draw your own the same way:
// two or three solid shapes on a 32 pixel grid, one of them in the accent.
export const PRODUCT_MARKS = Object.freeze({
  vesper: Object.freeze({
    label: 'Vesper Line',
    summary: 'Night trains · A lit window at the front of the sleeper.',
    shapes: [
      ['path', { d: 'M6 24V14a10 10 0 0 1 20 0V24Z', fill: 'var(--mb-ink)' }],
      ['circle', { cx: '16', cy: '13.5', r: '4.5', fill: 'var(--mb-accent)' }],
      ['rect', { x: '2', y: '26.5', width: '28', height: '2.5', fill: 'var(--mb-muted)' }],
    ],
  }),
  saltholm: Object.freeze({
    label: 'Saltholm Ferries',
    summary: 'Harbour ferries · A broad hull with a bright funnel.',
    shapes: [
      ['path', { d: 'M2 18H30L25.5 27H6.5Z', fill: 'var(--mb-ink)' }],
      ['rect', { x: '7', y: '11', width: '15', height: '5', fill: 'var(--mb-muted)' }],
      ['rect', { x: '15', y: '4', width: '5', height: '5', fill: 'var(--mb-accent)' }],
    ],
  }),
  oxbow: Object.freeze({
    label: 'Oxbow Bakery',
    summary: 'A town bakery · Three cuts across a round loaf.',
    shapes: [
      ['path', { d: 'M2 25V18C2 11 8 7 16 7S30 11 30 18V25Z', fill: 'var(--mb-ink)' }],
      ['path', { d: 'M7 20 10 12.5H13L10 20ZM14.5 20 17.5 12.5H20.5L17.5 20ZM22 20 25 12.5H26.5L27 14 24.8 20Z', fill: 'var(--mb-accent)' }],
    ],
  }),
  commonseed: Object.freeze({
    label: 'Common Seed',
    summary: 'A seed library · Two leaves open under a seed.',
    shapes: [
      ['path', { d: 'M15 29C5 28 2 20 3 11 11 12 16 18 15 29Z', fill: 'var(--mb-ink)' }],
      ['path', { d: 'M17 29C27 28 30 20 29 11 21 12 16 18 17 29Z', fill: 'var(--mb-muted)' }],
      ['circle', { cx: '16', cy: '6.5', r: '4', fill: 'var(--mb-accent)' }],
    ],
  }),
  fernhill: Object.freeze({
    label: 'Fernhill Clinic',
    summary: 'A family clinic · Four leaves make a cross.',
    shapes: [
      ['path', { d: 'M16 1.5C21 5 21 9 16 12.5 11 9 11 5 16 1.5ZM16 19.5C21 23 21 27 16 30.5 11 27 11 23 16 19.5Z', fill: 'var(--mb-ink)' }],
      ['path', { d: 'M1.5 16C5 11 9 11 12.5 16 9 21 5 21 1.5 16ZM19.5 16C23 11 27 11 30.5 16 27 21 23 21 19.5 16Z', fill: 'var(--mb-ink)' }],
      ['circle', { cx: '16', cy: '16', r: '2.75', fill: 'var(--mb-accent)' }],
    ],
  }),
  longwave: Object.freeze({
    label: 'Long Wave',
    summary: 'Coastal radio · A signal leaves in both directions.',
    shapes: [
      ['path', { d: 'M7 4.5A16.3 16.3 0 0 0 7 27.5L10 24.5A12 12 0 0 1 10 7.5Z', fill: 'var(--mb-ink)' }],
      ['path', { d: 'M25 4.5A16.3 16.3 0 0 1 25 27.5L22 24.5A12 12 0 0 0 22 7.5Z', fill: 'var(--mb-ink)' }],
      ['circle', { cx: '16', cy: '16', r: '4.5', fill: 'var(--mb-accent)' }],
    ],
  }),
  folio: Object.freeze({
    label: 'Folio',
    summary: 'Demo · A reading journal with a botanical mark.',
    shapes: [
      ['rect', { x: '4.5', y: '6', width: '5', height: '20', rx: '2.5', fill: 'var(--mb-ink)' }],
      ['rect', { x: '12.5', y: '6', width: '5', height: '14', rx: '2.5', fill: 'var(--mb-muted)' }],
      ['circle', { cx: '15', cy: '23.5', r: '2.5', fill: 'var(--mb-accent)' }],
      ['rect', { x: '20.5', y: '10', width: '5', height: '16', rx: '2.5', fill: 'var(--mb-accent)' }],
    ],
  }),
  instrument: Object.freeze({
    label: 'Instrument',
    summary: 'Demo · A monitor with a signal above the last bar.',
    shapes: [
      ['rect', { x: '4', y: '14', width: '6', height: '12', fill: 'var(--mb-ink)' }],
      ['rect', { x: '13', y: '6', width: '6', height: '20', fill: 'var(--mb-muted)' }],
      ['rect', { x: '22', y: '10', width: '6', height: '16', fill: 'var(--mb-ink)' }],
      ['rect', { x: '22', y: '4', width: '6', height: '4', fill: 'var(--mb-accent)' }],
    ],
  }),
})

export function createProductMark(variant, { size = 32, className = 'mb-brand-mark', label = '', doc = document } = {}) {
  const spec = PRODUCT_MARKS[variant] ?? PRODUCT_MARKS.folio
  const svg = svgEl(doc, 'svg', { 'data-brand-mark': variant, viewBox: '0 0 32 32', width: size, height: size, fill: 'none', focusable: 'false' })
  if (className) svg.setAttribute('class', className)
  if (label) {
    svg.setAttribute('role', 'img')
    svg.setAttribute('aria-label', label)
  } else {
    svg.setAttribute('aria-hidden', 'true')
  }
  for (const [tag, attrs] of spec.shapes) svg.append(svgEl(doc, tag, attrs))
  return svg
}

/**
 * 5x5 halftone matrix patterns translating each living field behavior into a
 * crisp icon-scale emblem: 0 = empty, 1 = ink dot, 2 = accent dot, 3 = muted dot.
 */
const FIELD_MATRICES = Object.freeze({
  organic: [
    [0, 0, 0, 3, 0],
    [0, 3, 0, 0, 0],
    [3, 1, 2, 3, 0],
    [1, 2, 2, 1, 0],
    [0, 1, 1, 3, 0],
  ],
  currents: [
    [0, 0, 0, 3, 1],
    [3, 0, 1, 2, 0],
    [1, 2, 0, 0, 1],
    [0, 0, 1, 2, 0],
    [1, 2, 0, 0, 0],
  ],
  caustics: [
    [3, 0, 2, 0, 3],
    [0, 1, 0, 1, 0],
    [2, 0, 0, 0, 2],
    [0, 1, 0, 1, 0],
    [3, 0, 2, 0, 3],
  ],
})

const MATRIX_TONES = { 1: 'var(--mb-ink)', 2: 'var(--mb-accent)', 3: 'var(--mb-muted)' }

/**
 * Build a 32x32 halftone field-echo glyph that visually embodies a living
 * field behavior at icon scale, reflecting dot scale and crisp vs round form.
 */
export function createFieldGlyph(form = 'organic', { size = 32, dot = 1, sharp = false, className = 'mb-field-glyph', label = '', doc = document } = {}) {
  const grid = FIELD_MATRICES[form] ?? FIELD_MATRICES.organic
  const svg = svgEl(doc, 'svg', { viewBox: '0 0 32 32', width: size, height: size, fill: 'none', focusable: 'false' })
  if (className) svg.setAttribute('class', className)
  if (label) {
    svg.setAttribute('role', 'img')
    svg.setAttribute('aria-label', label)
  } else {
    svg.setAttribute('aria-hidden', 'true')
  }
  const scale = Math.min(1, Math.max(0.45, Number(dot) || 1))
  const rBase = 2.1 * scale
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 5; col++) {
      const code = grid[row][col]
      if (!code) continue
      const cx = 4 + col * 6
      const cy = 4 + row * 6
      const r = code === 2 ? rBase * 1.08 : code === 3 ? rBase * 0.78 : rBase
      if (sharp) {
        const d = r * 1.9
        svg.append(svgEl(doc, 'rect', { x: (cx - d / 2).toFixed(2), y: (cy - d / 2).toFixed(2), width: d.toFixed(2), height: d.toFixed(2), fill: MATRIX_TONES[code] }))
      } else {
        svg.append(svgEl(doc, 'circle', { cx: cx.toFixed(1), cy: cy.toFixed(1), r: r.toFixed(2), fill: MATRIX_TONES[code] }))
      }
    }
  }
  return svg
}

/**
 * Create the 3-bar halftone cadence waiting mark (.mb-pulse): three tilted
 * strokes echoing the canonical mark instead of a generic spinning ring.
 */
export function createCadenceMark({ className = 'mb-pulse', label = '', doc = document } = {}) {
  const span = doc.createElement('span')
  span.className = className
  if (label) {
    span.setAttribute('role', 'status')
    span.setAttribute('aria-label', label)
  } else {
    span.setAttribute('aria-hidden', 'true')
  }
  for (let i = 0; i < 3; i++) {
    const bar = doc.createElement('i')
    span.append(bar)
  }
  return span
}
