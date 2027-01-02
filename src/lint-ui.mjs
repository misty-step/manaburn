// Keep this factory self-contained. The Chrome probe sends it with the page
// audit so file checks and rendered checks always run the same rules.
export function createUiRules() {
  const VAGUE_CTRL = new Map([
    ['submit', 'Use verb + object (e.g., "Send request")'],
    ['ok', 'Name the confirmed action (e.g., "Confirm changes")'],
    ['okay', 'Name the confirmed action'],
    ['yes', 'Repeat the action verb instead of bare "Yes"'],
    ['no', 'Repeat the action verb instead of bare "No"'],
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

  // ---- What the page paints: legible words, bars with a length, few boxes ----
  const over = (top, under) => {
    const a = top.a + under.a * (1 - top.a)
    if (!a) return { r: 0, g: 0, b: 0, a: 0 }
    const mix = key => (top[key] * top.a + under[key] * under.a * (1 - top.a)) / a
    return { r: mix('r'), g: mix('g'), b: mix('b'), a }
  }
  function contrast(a, b) {
    const light = c => ['r', 'g', 'b'].map(key => c[key] / 255)
      .map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
      .reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0)
    const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x)
    return (hi + .05) / (lo + .05)
  }
  /** Text of this size and weight needs 3:1 when large, 4.5:1 otherwise. */
  const contrastFloor = (size, weight) => size >= 24 || (size >= 18.66 && weight >= 700) ? 3 : 4.5

  /**
   * Walk outward from some text. Each step is one element: what it paints behind
   * its content, then its opacity, which fades the words and that paint together.
   * Returns the words and the ground beside them, as they reach the eye.
   */
  function flatten(ink, steps, page) {
    let words = ink, ground = { r: 0, g: 0, b: 0, a: 0 }
    for (const { paint, opacity = 1 } of steps) {
      if (paint) { words = over(words, paint); ground = over(ground, paint) }
      if (opacity < 1) { words = { ...words, a: words.a * opacity }; ground = { ...ground, a: ground.a * opacity } }
    }
    return { words: over(words, page), ground: over(ground, page), shown: words.a }
  }

  /** How many of an element's ancestors are boxes too. `boxed` says what a box is. */
  function nestedBoxDepth(el, boxed) {
    let depth = 0
    for (let node = el.parentElement; node; node = node.parentElement) if (boxed(node)) depth++
    return depth
  }

  // Runs in the page. Returns { el, rule, message } for each problem.
  function inspectPaint() {
    const found = [], fail = (el, rule, message) => found.push({ el, rule, message })
    const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), known = new Map()
    // color-mix() and oklch() compute to forms no regular expression should parse.
    function color(value) {
      if (known.has(value)) return known.get(value)
      const plain = /^rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)$/.exec(value)
      let out = null
      if (plain) out = { r: +plain[1], g: +plain[2], b: +plain[3], a: +(plain[4] ?? 1) }
      else if (CSS.supports('color', value)) {
        pen.clearRect(0, 0, 1, 1)
        pen.fillStyle = value
        pen.fillRect(0, 0, 1, 1)
        const [r, g, b, a] = pen.getImageData(0, 0, 1, 1).data
        out = { r, g, b, a: a / 255 }
      }
      known.set(value, out)
      return out
    }
    // Words over a picture, or a gradient with no color to read, cannot be judged from CSS.
    const UNKNOWN = Symbol('unknown')
    function backdrop(css) {
      const paint = color(css.backgroundColor), image = css.backgroundImage
      if (image === 'none' || css.backgroundClip.includes('text')) return paint
      if (/url\(|image-set\(|paint\(/.test(image)) return UNKNOWN
      // Hairlines and dot screens drawn as gradients leave the ground as it was.
      if (/repeating-|radial-|conic-/.test(image) || /(?:^|\s)[0-4](?:\.\d+)?px(?:$|\s|,)/.test(css.backgroundSize)) return paint
      const stops = (image.match(/(?:rgba?|oklch|oklab|color|hsla?|lab|lch)\([^()]*\)/g) ?? []).map(color).filter(stop => stop?.a > .01)
      if (!stops.length) return paint
      const strongest = stops.reduce((best, stop) => stop.a >= best.a ? stop : best)
      return paint ? over(strongest, paint) : strongest
    }
    const hiddenBox = (css, rect) => /inset\(\s*50%/.test(css.clipPath) || /rect\(\s*0(?:px)?[\s,]+0(?:px)?[\s,]+0/.test(css.clip) ||
      (rect.width <= 1.5 && rect.height <= 1.5 && /hidden|clip/.test(css.overflow))
    const moving = new Set(document.getAnimations({ subtree: true })
      .filter(run => run.playState === 'running' && run.effect?.getComputedTiming().iterations !== Infinity).map(run => run.effect.target))
    const scheme = getComputedStyle(document.documentElement).colorScheme
    const night = /\bdark\b/.test(scheme) && (!/\blight\b/.test(scheme) || matchMedia('(prefers-color-scheme: dark)').matches)
    const page = night ? { r: 18, g: 18, b: 18, a: 1 } : { r: 255, g: 255, b: 255, a: 1 }

    // Shapes drawn earlier in the same SVG, under the middle of these words.
    function shapesUnder(text, svg) {
      const box = text.getBoundingClientRect(), x = box.left + box.width / 2, y = box.top + box.height / 2, steps = []
      for (const shape of svg.querySelectorAll('rect,circle,ellipse,path,polygon')) {
        if (!(shape.compareDocumentPosition(text) & Node.DOCUMENT_POSITION_FOLLOWING) || shape.closest('defs,clipPath,mask,pattern,symbol,marker')) continue
        const r = shape.getBoundingClientRect()
        if (x < r.left || x > r.right || y < r.top || y > r.bottom || !shape.checkVisibility({ visibilityProperty: true })) continue
        const css = getComputedStyle(shape), matrix = shape.getScreenCTM()
        if (css.fill === 'none' || !matrix || !shape.isPointInFill(new DOMPoint(x, y).matrixTransform(matrix.inverse()))) continue
        let paint = color(css.fill)
        if (!paint) return UNKNOWN
        let alpha = paint.a * css.fillOpacity
        for (let node = shape; node && node !== svg; node = node.parentElement) alpha *= getComputedStyle(node).opacity
        paint = { ...paint, a: alpha }
        steps.unshift({ paint })
      }
      return steps
    }

    function judge(el, ink, words, size, weight) {
      const svg = el.ownerSVGElement && el.closest('svg:not(svg svg)'), steps = []
      let own = 1
      for (let node = el; node; node = node.parentElement) {
        if (moving.has(node)) return
        const css = getComputedStyle(node)
        if (svg && node !== svg && svg.contains(node)) { own *= css.opacity; continue }
        if (node === svg) {
          const under = shapesUnder(el, svg)
          if (under === UNKNOWN) return
          steps.push({ opacity: own }, ...under)
        }
        const paint = backdrop(css)
        if (paint === UNKNOWN || hiddenBox(css, node.getBoundingClientRect())) return
        steps.push({ paint, opacity: +css.opacity })
      }
      const { words: seen, ground, shown } = flatten(ink, steps, page)
      if (shown < .02 && ink.a > .02 && steps.some(step => step.opacity === 0)) return
      const ratio = contrast(seen, ground), floor = contrastFloor(size, weight)
      if (ratio < floor - .02) fail(el, 'surface/contrast-and-edge-collapse', 'Text "' + words.slice(0, 32) + '" contrast is ' + ratio.toFixed(2) + ':1 (needs >= ' + floor + ':1 for ' + Math.round(size) + 'px text)')
    }

    const inactive = ':disabled,[aria-disabled="true"],[inert],fieldset:disabled *'
    for (const el of document.body.querySelectorAll('*')) {
      if (el.closest('script,style,noscript,template,option') || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
      const field = el.matches('input:not([type=checkbox],[type=radio],[type=range],[type=color],[type=file],[type=image],[type=hidden]),textarea')
      const words = (field ? el.value : [...el.childNodes].filter(node => node.nodeType === 3).map(node => node.data).join(' ')).trim().replace(/\s+/g, ' ')
      const label = words || (field ? el.placeholder?.trim() : '')
      if (!/[\p{L}\p{N}]/u.test(label ?? '') || el.closest(inactive)) continue
      const rect = el.getBoundingClientRect()
      if (!rect.width || !rect.height) continue
      const css = getComputedStyle(el, field && !words ? '::placeholder' : null), weight = parseInt(css.fontWeight, 10) || 400
      let size = parseFloat(css.fontSize) || 16, ink
      if (el.ownerSVGElement && !el.closest('foreignObject')) {
        ink = css.fill === 'none' ? null : color(css.fill)
        if (ink) ink = { ...ink, a: ink.a * css.fillOpacity }
        const matrix = el.getScreenCTM?.()
        if (matrix) size *= Math.hypot(matrix.a, matrix.b)
      } else {
        // Letters printed with a gradient show its strongest color.
        const tint = css.backgroundClip.includes('text') && color(css.webkitTextFillColor)?.a === 0
        ink = tint ? (css.backgroundImage.match(/(?:rgba?|oklch|oklab|color)\([^()]*\)/g) ?? []).map(color).reduce((best, stop) => stop && stop.a >= (best?.a ?? 0) ? stop : best, null) : color(css.color)
        if (ink && field && !words) ink = { ...ink, a: ink.a * css.opacity }
      }
      if (ink) judge(el, ink, label, size, weight)
    }

    // A width on an inline element is ignored, so the bar has no length however large its number.
    const barLike = /(?:^|[-_\s])(?:bar|fill|meter|progress|gauge|spark|level)/i
    for (const el of document.body.querySelectorAll('*:not(svg *)')) {
      if (!el.parentElement || !el.checkVisibility({ visibilityProperty: true })) continue
      const css = getComputedStyle(el)
      if (el.matches('img,svg,canvas,video,iframe,input,button,select,textarea,object,embed,progress,meter,br,wbr')) continue
      const width = String(el.computedStyleMap().get('width') ?? 'auto')
      if (width === 'auto' || !/[1-9]/.test(width)) continue
      const named = barLike.test(el.getAttribute('class') ?? '') || barLike.test(el.parentElement.getAttribute('class') ?? '')
      const painted = color(css.backgroundColor)?.a > .02 || css.backgroundImage !== 'none'
      const track = el.parentElement.getBoundingClientRect()
      if (!painted || !track.width) continue
      if (css.display === 'inline' && (named || !el.textContent.trim())) {
        fail(el, 'viz/zero-width-bar', 'width: ' + width + ' is ignored on display: inline, so the bar is ' + Math.round(el.getBoundingClientRect().width) + 'px long. Use display: block or .mb-bar-fill')
      } else if (named && css.display !== 'contents' && el.offsetWidth === 0 && /%/.test(width)) {
        fail(el, 'viz/zero-width-bar', 'width: ' + width + ' comes out at 0px. Give its track a width')
      }
    }

    // A box closes off a region: an edge on all four sides, or its own ground with round corners or a shadow.
    const control = 'a,button,input,select,textarea,label,summary,table,table *,pre,code,kbd,img,svg,canvas,video,iframe,[role=button],[role=tab],[role=tablist],[role=toolbar],[role=radiogroup],[role=listbox],[role=menu],[role=slider]'
    const layer = 'dialog,[popover],[role=dialog],[role=tooltip]', boxes = new Map()
    function boxed(el) {
      if (boxes.has(el)) return boxes.get(el)
      let answer = false
      if (el !== document.body && el !== document.documentElement && !el.matches(control) && !el.closest('svg')) {
        const css = getComputedStyle(el), r = el.getBoundingClientRect()
        const ground = color(css.backgroundColor), sides = ['Top', 'Right', 'Bottom', 'Left']
        const edged = sides.every(side => parseFloat(css['border' + side + 'Width']) > 0 && color(css['border' + side + 'Color'])?.a > .05)
        const raised = css.boxShadow !== 'none' && !/^(?:rgba\(0, 0, 0, 0\)|transparent)/.test(css.boxShadow)
        const filled = ground?.a > .02 && (parseFloat(css.borderTopLeftRadius) >= 2 || raised)
        answer = r.width >= 100 && r.height >= 40 && css.display !== 'inline' && css.display !== 'contents' && (edged || raised || filled)
      }
      // The same rectangle twice is one box to the eye.
      for (let node = el.parentElement; answer && node; node = node.parentElement) {
        const a = el.getBoundingClientRect(), b = node.getBoundingClientRect()
        if (Math.abs(a.width - b.width) > 2 || Math.abs(a.height - b.height) > 2) break
        if (boxed(node)) answer = false
      }
      boxes.set(el, answer)
      return answer
    }
    for (const el of document.body.querySelectorAll('*')) {
      if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || !boxed(el)) continue
      const top = el.closest(layer), depth = nestedBoxDepth(el, node => (!top || top.contains(node)) && boxed(node))
      // Report where the third box starts, once, not everything inside it.
      if (depth === 2) fail(el, 'surface/nested-card-soup', 'A box inside ' + depth + ' other boxes. Group with space, a hairline or .mb-rule-list instead')
    }
    return found
  }

  return { sidebarColumns, parsePathCubicSegments, evaluateCubicOvershoot, vagueControl, interactiveState, contrast, contrastFloor, flatten, nestedBoxDepth, inspectPaint }
}

/** The audit as one expression for the page: inspectUI with the shared rules. */
export const auditExpression = () => `(${inspectUI})((${createUiRules})())`

// Literal markup and declarations only. CSS cascade, mobile breakpoints,
// accessible names and actual box geometry belong to the browser.
export function checkFoundation(source, report) {
  const html = source.replace(/<!--[\s\S]*?-->/g, s => s.replace(/[^\n]/g, ' '))
  const claim = /\sdata-manaburn-register\s*=|<html\b[^>]*\sclass=["'](?:[^"']*\s)?mb(?:\s|["'])/i.exec(html)
  if (!claim) return
  // An external entry may import both the JS and CSS. Audit its loaded
  // resources as a group rather than accusing a partial template.
  if (!/<script\b[^>]*\ssrc\s*=/i.test(html) && !/\bimport\s*(?:[^;]*?from\s*)?['"][^'"]*manaburn\//.test(html)) {
    report(claim.index, 'foundation/missing-import', 'Load Manaburn CSS and import real JS primitives.')
  }
}

export function checkIcon(attrs, index, report) {
  if (!/\sdata-(?:manaburn-icon|lucide|brand-mark)(?=\s|=|\/|$)/i.test(attrs)) {
    report(index, 'foundation/ad-hoc-icon', 'Use createIcon or Lucide, not an unmarked control SVG.')
  }
}

// Only flag exact dimensions on direct action/topbar selectors. Do not
// guess at min(), calc(), responsive visibility or the intrinsic size of text.
export function checkDimensions(name, value, { selector, mobile }, index, report) {
  const action = /^(?:button|\.action|button\.action|\[role=button\])$/.test(selector)
  const horizontal = /^(width|inline-size)$/.test(name)
  const vertical = /^(height|block-size)$/.test(name)
  if (action && horizontal && /^\d+(?:\.\d+)?%$/.test(value) && parseFloat(value) >= 75) {
    report(index, 'layout/full-row-action', 'Size this action to its contents, below 75% of its parent.')
  }
  if (!mobile || !/^\d+(?:\.\d+)?px$/.test(value)) return
  if (action && (horizontal || vertical) && parseFloat(value) < 44) {
    report(index, 'mobile/touch-target', 'Keep the mobile hit box at least 44px in both directions.')
  }
  if (/^(header|\.topbar|\[role=banner\])$/.test(selector) && vertical && parseFloat(value) > 64) {
    report(index, 'mobile/topbar', 'Keep the mobile header within 64px.')
  }
}

export function checkStripe(name, value, pixels, selector, index, report) {
  const left = /^border-(left|inline-start)$/.test(name)
  const top = /^border-(top|block-start)$/.test(name)
  const card = /(?:card|panel|tile|\barticle\b|well)/i.test(selector)
  if ((left && pixels >= 2.5 || (left || top) && card && pixels >= 2) &&
      /\b(?:solid|dashed|dotted|double)\b/i.test(value) && !/\btransparent\b/i.test(value)) {
    report(index, left ? 'slop/colored-left-border' : 'slop/colored-top-border', 'Remove the accent stripe. Use a hairline around the whole surface.')
  }
}

// ---- Rows, fluid type and leaked IDs: literal values only ----
// What the shared spacing tokens measure, so padding: 0 var(--mb-room) reads as 8px.
const SPACE = { '--mb-room': 8, '--mb-space-1': 4, '--mb-space-2': 8, '--mb-gap-fact': 2, '--mb-gap-label': 4, '--mb-gap-siblings': 8 }
function length(value = '') {
  const [, number, unit] = /^(\d*\.?\d+)(px|rem)?$/i.exec(value) ?? []
  if (number !== undefined) return unit ? number * (unit.toLowerCase() === 'rem' ? 16 : 1) : Number(number) === 0 ? 0 : NaN
  return SPACE[/^var\(\s*(--[\w-]+)/.exec(value)?.[1]] ?? NaN
}
const pieces = value => value.match(/(?:[^\s()]|\((?:[^()]|\([^()]*\))*\))+/g) ?? []

const KIT_ROW = /\.mb-(?:lit-row|menu-item|listbox-option|tray-item|option)(?![\w-])/
const ROW = /\.(?:[\w-]+-)?row(?![\w-])/
const LIST_CHILD = /\.mb-rule-list(?![\w-])[^\s>]*\s*>\s*(?:li\s*>\s*)?(?:a|button)(?![\w-])[^\s>]*$/
const PRESSABLE = /^(?:a|button|summary)(?![\w-])|:(?:is|where)\(\s*(?:a|button|summary)(?![\w-])|\[(?:href|onclick|role=["']?(?:button|link|option|menuitem))/
/** Does this rule style a whole row someone can press? A .row that only lays things out does not count. */
function pressableRow(selector, set) {
  return selector.split(/,(?![^(]*\))/).some(part => {
    const last = part.trim().match(/(?:[^\s>+~()]|\((?:[^()]|\([^()]*\))*\))+$/)?.[0] ?? ''
    if (/::/.test(last)) return false
    return KIT_ROW.test(last) || LIST_CHILD.test(part.trim()) || ROW.test(last) && (PRESSABLE.test(last) || set.get('cursor')?.value === 'pointer')
  })
}

/** One finished rule. `set` maps each property to { value, index }, in source order. */
export function checkRow({ selector, set, mouse }, report) {
  if (!set.size || !pressableRow(selector, set)) return
  const heights = ['height', 'block-size', 'min-height', 'min-block-size'].map(name => set.get(name)).filter(held => held && held.value !== 'auto')
  const tallest = Math.max(...heights.map(held => length(held.value)))
  if (!mouse && tallest > 0 && tallest < 44) report(heights[0].index, 'mobile/row-target', `This row is ${tallest}px tall. Rows people press need 44px: use min-block-size: var(--mb-tap).`)
  const sides = {}
  for (const [name, { value, index }] of set) {
    const [, side] = /^padding(?:-(inline|inline-start|inline-end|left|right))?$/.exec(name) ?? [null]
    if (side === null) continue
    const parts = pieces(value), put = (key, text) => { sides[key] = { size: length(text), index } }
    if (!side) { put('start', parts[3] ?? parts[1] ?? parts[0]); put('end', parts[1] ?? parts[0]) }
    else if (side === 'inline') { put('start', parts[0]); put('end', parts[1] ?? parts[0]) }
    else put(/start|left/.test(side) ? 'start' : 'end', parts[0])
  }
  // Zero may hand the space to the row's cells, so the rendered check judges that.
  const tight = Object.values(sides).filter(({ size }) => size > 0 && size < 12).sort((a, b) => a.size - b.size)[0]
  if (tight) report(tight.index, 'layout/row-padding', `This row leaves ${tight.size}px beside its words. Keep 12px or more: use padding-inline: var(--mb-row-pad-x).`)
}

const FLUID = /\d(?:[sld]?v(?:w|h|i|b|min|max)|cq(?:w|h|i|b|min|max))\b/i
const SCALES = /(?<![\d.])(?!0*\.?0*r?em)(?:\d*\.)?\d+r?em\b|var\(|%/i
/** Text sized by the window alone ignores the reader's own text size. */
export function checkFluidType(name, value, index, report) {
  if (name !== 'font-size' && name !== 'font') return
  for (const { 1: body } of value.matchAll(/\bclamp\(((?:[^()]|\((?:[^()]|\([^()]*\))*\))*)\)/gi)) {
    const [floor, preferred = ''] = body.split(/,(?![^(]*\))/)
    if (FLUID.test(preferred) && !SCALES.test(floor + ' ' + preferred)) {
      report(index, 'type/zoom-unsafe-clamp', `clamp(${body.trim()}) ignores the reader’s text size. Give it a rem floor, such as clamp(1.5rem, 1rem + 2vw, 3rem).`)
    }
  }
}

// An ID carries digits mixed into its tail. run_tests, eval_set and eval_v2 are words.
const LEAK = /(?<!\w)(?:run|cast|need|eval)_(?![a-z]+(?:_[a-z]+)*_?\d{0,2}(?!\w))(?=\w*\d)\w{3,}/gi
const TECHNICAL = /^(?:details|code|pre|kbd|samp|script|style|textarea)$|trace/i
const TRACE = /\sdata-(?:trace|technical|debug)(?![\w-])|\sclass(?:Name)?\s*=\s*["'](?:[^"']*[\s-])?(?:trace|technical|debug)(?:[\s-][^"']*)?["']/i
const VOID = /^(?:area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/i
/** Words on the page, and labels read aloud, outside folded or technical blocks. */
export function checkLeakedIds(source, report, { jsx } = {}) {
  const hide = text => text.replace(/[^\n]/g, ' ')
  const markup = source.replace(/<%[\s\S]*?%>/g, hide), open = []
  let end = 0
  const look = (text, start) => {
    if (open.some(node => node.technical) || jsx && /[;=]/.test(text)) return
    for (const id of text.replace(/\{[^{}]*\}/g, hide).matchAll(LEAK)) report(start + id.index, 'ux/internal-id-leak', `“${id[0]}” is an internal ID. Name the thing instead, or move the ID into <details> or <code>.`)
  }
  for (const tag of markup.matchAll(/<(\/?)([a-z][\w.:-]*)((?:[^<>"']|"[^"]*"|'[^']*')*)>/gi)) {
    const [all, close, name, attrs] = tag
    if (!jsx || end) look(markup.slice(end, tag.index), end)
    end = tag.index + all.length
    if (close) {
      const at = open.findLastIndex(node => node.name === name)
      if (at >= 0) open.length = at
      continue
    }
    const technical = TECHNICAL.test(name) || TRACE.test(attrs)
    if (!technical) for (const label of attrs.matchAll(/\s(?:aria-label|placeholder|alt)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
      const text = label[1] ?? label[2]
      look(text, tag.index + 1 + name.length + label.index + label[0].length - 1 - text.length)
    }
    if (!attrs.endsWith('/') && !VOID.test(name)) open.push({ name, technical })
  }
  if (!jsx) look(markup.slice(end), end)
}

// Self-contained so Playwright can run this function in the page without
// modifying the application or injecting an external script. auditExpression
// sends it with the shared rules.
export function inspectUI({ inspectPaint }) {
  const findings = [], actions = new Map()
  const root = document.documentElement
  // On phones a wide child can expand the layout viewport. Measure the device, not the failed layout.
  const mobile = screen.width <= 390 || innerWidth <= 390
  const action = 'button,[role=button],input:is([type=button],[type=submit],[type=reset],[type=image])'
  const targets = action + ',a[href],input,select,textarea,summary,[role=tab],[role=switch],[role=link],[role=checkbox],[role=radio],[role=slider],[role=menuitem],[role=separator][tabindex],[onclick]'
  function selector(el) {
    if (el.id) return '#' + CSS.escape(el.id)
    if (!el.parentElement) return el.localName
    const index = Array.prototype.indexOf.call(el.parentElement.children, el) + 1
    return selector(el.parentElement) + ' > ' + el.localName + ':nth-child(' + index + ')'
  }
  function fail(el, rule, message) {
    findings.push({ rule, selector: selector(el), message })
  }
  function semantic(el) {
    const labelled = el.getAttribute('aria-labelledby')?.split(/\s+/).map(id => document.getElementById(id)?.textContent).join(' ')
    const label = el.dataset.action || el.getAttribute('aria-label') || labelled || el.innerText?.trim() || el.value || el.title ||
      el.querySelector('svg')?.getAttribute('aria-label')
    if (!label) return
    const words = label.toLowerCase().replace(/[-_\s]+/g, ' ').trim()
    if ((/\bstage\b/.test(words) || /stage/i.test(el.getAttribute('aria-controls'))) && /\b(collapse|hide|close|minimize)\b/.test(words)) return 'collapse stage'
    return words + (el.hasAttribute('aria-controls') ? ' → ' + el.getAttribute('aria-controls') : '')
  }
  if (root.scrollWidth > root.clientWidth + 1) fail(root, 'layout/horizontal-overflow', root.scrollWidth + 'px in ' + root.clientWidth + 'px')
  for (const el of document.body.querySelectorAll('*')) {
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
    const rect = el.getBoundingClientRect()
    if (!rect.width || !rect.height) continue
    const css = getComputedStyle(el)
    if ((css.display.includes('flex') || el.matches('[class*="chip" i],[data-chip],[class*="pill" i]')) &&
        el.scrollWidth > el.clientWidth + 1) {
      fail(el, 'layout/inner-clipping', el.scrollWidth + 'px inside ' + el.clientWidth + 'px')
    }
    if (mobile && el.matches('header,[role=banner],.topbar,.top-bar,[data-topbar]') && rect.height > 64) {
      fail(el, 'mobile/topbar', rect.height + 'px tall; maximum 64px')
    }
    if (el.matches('svg:not([data-manaburn-icon],[data-lucide],[data-brand-mark])') &&
        el.closest(action + ',[role=tab],[role=textbox],label:has(input),[data-input]')) {
      fail(el, 'foundation/ad-hoc-icon', 'Use createIcon or Lucide for control icons.')
    }
    if (el.matches(targets) && !el.closest('[inert]')) {
      if (mobile && Math.min(rect.width, rect.height) < 44) {
        fail(el, 'mobile/touch-target', rect.width + '×' + rect.height + 'px; minimum 44×44')
      }
      if (el.matches(action)) {
        const parent = el.parentElement.getBoundingClientRect()
        // A tray's rows are choices that fill it, like the rows of a menu.
        if (parent.width && rect.width / parent.width >= .75 && !el.matches('.mb-tray-item')) {
          fail(el, 'layout/full-row-action', (100 * rect.width / parent.width).toFixed(1) + '% of parent')
        }
        const name = semantic(el)
        if (name && actions.has(name)) fail(el, 'interaction/duplicate-trigger', name + ' also at ' + actions.get(name))
        else if (name) actions.set(name, selector(el))
      }
    }
    if (el.matches('article,[class*="card" i],[class*="panel" i],.tile,.mb-well,[data-card]')) {
      for (const edge of ['Left', 'Top']) {
        const color = css['border' + edge + 'Color']
        const width = parseFloat(css['border' + edge + 'Width'])
        if (width >= 2 && color !== 'rgba(0, 0, 0, 0)' &&
            ['Left', 'Right', 'Top', 'Bottom'].filter(side => side !== edge).every(side =>
              css['border' + side + 'Width'] === '0px' || css['border' + side + 'Color'] !== color)) {
          fail(el, 'slop/colored-' + edge.toLowerCase() + '-border', width + 'px ' + color + ' accent stripe')
        }
      }
    }
  }
  for (const { el, rule, message } of inspectPaint()) fail(el, rule, message)
  return findings
}
