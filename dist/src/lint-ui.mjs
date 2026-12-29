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

// Self-contained so Playwright can run this function in the page without
// modifying the application or injecting an external script.
export function inspectUI() {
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
        if (parent.width && rect.width / parent.width >= .75) {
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
  return findings
}
