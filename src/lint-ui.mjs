// Keep this factory self-contained. The Chrome probe sends it with the page
// audit so file checks and rendered checks always run the same rules.
export function createUiRules() {
  const VAGUE_CTRL = new Map([
    ['submit', 'Use verb + object (e.g., "Send request")'],
    ['ok', 'Name the confirmed action (e.g., "Confirm changes")'],
    ['okay', 'Name the confirmed action'],
    ['yes', 'Repeat the action verb instead of bare "Yes"'],
    ['click here', 'Name the destination instead of "Click here"'],
    ['tap here', 'Name the destination instead of "Tap here"'],
    ['learn more', 'Name what the reader will read (e.g., "Read pricing guide")'],
    ['read more', 'Name the article/destination instead of "Read more"'],
    ['view', 'Name the item being opened (or make full row clickable)'],
    ['more', 'Name what "More" opens or shows'],
    ['see more', 'Name what expands or opens instead of "See more"'],
    ['view details', 'Name the specific item instead of repeating "View details"'],
    ['continue', 'Name the next step (e.g., "Continue to billing")'],
    ['proceed', 'Name what happens next'],
  ])

  function vagueControl(text) {
    const label = text.trim().replace(/\s+/g, ' ').replace(/[\s\u2190-\u21ff\u2039\u203a\u00bb\u25be\u25b8]+$/g, '')
    return VAGUE_CTRL.get(label.toLowerCase())
  }

  const STATE_RE = /(?:(?::hover|:active|\.(?:is-)?active)(?![\w-])|\[aria-selected\s*=\s*["']?true["']?\]|\[aria-current)/i

  const interactiveState = selector => STATE_RE.test(selector)

  // Within 2.5 CSS pixels of the running centre counts as one column.
  function columns(offsets) {
    const centres = []
    let count = 0
    for (const x of [...offsets].sort((a, b) => a - b)) {
      const i = centres.length - 1
      if (i < 0 || x - centres[i] > 2.5) {
        centres.push(x)
        count = 1
      } else {
        centres[i] += (x - centres[i]) / ++count
      }
    }
    return centres.map(Math.round)
  }

  function sidebarColumns(icons, labels) {
    const iconColumns = columns(icons)
    const labelColumns = columns(labels)
    const totalColumns = columns([...icons, ...labels]).length
    const misaligned = totalColumns > 3 || iconColumns.length > 1 || labelColumns.length > 2
    return { misaligned, totalColumns, iconColumns, labelColumns }
  }

  function parsePathCubicSegments(d) {
    const tokens = (d || '').match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+)(?:[eE][-+]?\d+)?/g) || []
    const segments = []
    let i = 0, cmd = '', cx = 0, cy = 0, sx = 0, sy = 0, prevC2x = 0, prevC2y = 0, prevCmd = ''
    const num = () => parseFloat(tokens[i++])
    while (i < tokens.length) {
      if (/^[a-zA-Z]$/.test(tokens[i])) cmd = tokens[i++]
      if (cmd === 'M' || cmd === 'm') {
        const nx = num(), ny = num()
        cx = cmd === 'm' ? cx + nx : nx
        cy = cmd === 'm' ? cy + ny : ny
        sx = cx
        sy = cy
        cmd = cmd === 'm' ? 'l' : 'L'
        prevCmd = 'M'
      } else if (cmd === 'L' || cmd === 'l') {
        const nx = num(), ny = num()
        cx = cmd === 'l' ? cx + nx : nx
        cy = cmd === 'l' ? cy + ny : ny
        prevCmd = 'L'
      } else if (cmd === 'H' || cmd === 'h') {
        const nx = num()
        cx = cmd === 'h' ? cx + nx : nx
        prevCmd = 'H'
      } else if (cmd === 'V' || cmd === 'v') {
        const ny = num()
        cy = cmd === 'v' ? cy + ny : ny
        prevCmd = 'V'
      } else if (cmd === 'C' || cmd === 'c') {
        const rel = cmd === 'c'
        const x1 = (rel ? cx : 0) + num(), y1 = (rel ? cy : 0) + num()
        const x2 = (rel ? cx : 0) + num(), y2 = (rel ? cy : 0) + num()
        const x = (rel ? cx : 0) + num(), y = (rel ? cy : 0) + num()
        segments.push({ x0: cx, y0: cy, x1, y1, x2, y2, x3: x, y3: y })
        prevC2x = x2
        prevC2y = y2
        cx = x
        cy = y
        prevCmd = 'C'
      } else if (cmd === 'S' || cmd === 's') {
        const rel = cmd === 's'
        const x1 = (prevCmd === 'C' || prevCmd === 'S') ? 2 * cx - prevC2x : cx
        const y1 = (prevCmd === 'C' || prevCmd === 'S') ? 2 * cy - prevC2y : cy
        const x2 = (rel ? cx : 0) + num(), y2 = (rel ? cy : 0) + num()
        const x = (rel ? cx : 0) + num(), y = (rel ? cy : 0) + num()
        segments.push({ x0: cx, y0: cy, x1, y1, x2, y2, x3: x, y3: y })
        prevC2x = x2
        prevC2y = y2
        cx = x
        cy = y
        prevCmd = 'S'
      } else if (cmd === 'Q' || cmd === 'q') {
        const rel = cmd === 'q'
        const qx = (rel ? cx : 0) + num(), qy = (rel ? cy : 0) + num()
        const x = (rel ? cx : 0) + num(), y = (rel ? cy : 0) + num()
        segments.push({
          x0: cx, y0: cy,
          x1: cx + (2 / 3) * (qx - cx), y1: cy + (2 / 3) * (qy - cy),
          x2: x + (2 / 3) * (qx - x), y2: y + (2 / 3) * (qy - y),
          x3: x, y3: y,
        })
        cx = x
        cy = y
        prevCmd = 'Q'
      } else if (cmd === 'Z' || cmd === 'z') {
        cx = sx
        cy = sy
        cmd = '' // A close cannot repeat implicitly on malformed path data.
        prevCmd = 'Z'
      } else if (cmd === 'A' || cmd === 'a') {
        i += 5
        const nx = num(), ny = num()
        cx = cmd === 'a' ? cx + nx : nx
        cy = cmd === 'a' ? cy + ny : ny
        prevCmd = 'A'
      } else {
        break
      }
    }
    return segments
  }

  function evaluateCubicOvershoot(d, threshold = 1.5) {
    const segs = parsePathCubicSegments(d)
    if (segs.length < 2) return { overshootPx: 0, segmentIndex: -1, overshoots: false }
    const monoX = segs.every((s) => s.x3 >= s.x0 - 0.5)
    if (!monoX) return { overshootPx: 0, segmentIndex: -1, overshoots: false }
    let maxOvershoot = 0
    let badSegIdx = -1
    for (let k = 0; k < segs.length; k++) {
      const s = segs[k]
      const yMin = Math.min(s.y0, s.y3)
      const yMax = Math.max(s.y0, s.y3)
      for (let step = 1; step < 20; step++) {
        const t = step / 20
        const mt = 1 - t
        const y = mt * mt * mt * s.y0 + 3 * mt * mt * t * s.y1 + 3 * mt * t * t * s.y2 + t * t * t * s.y3
        const over = Math.max(yMin - y, y - yMax, 0)
        if (over > maxOvershoot) {
          maxOvershoot = over
          badSegIdx = k
        }
      }
    }
    return {
      overshootPx: Number(maxOvershoot.toFixed(2)),
      segmentIndex: badSegIdx,
      overshoots: maxOvershoot > threshold,
    }
  }

  return { sidebarColumns, parsePathCubicSegments, evaluateCubicOvershoot, vagueControl, interactiveState }
}
