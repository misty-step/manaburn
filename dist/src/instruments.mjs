import { createIcon, SVG_NS } from './icons.mjs'
import { mountRange } from './range.mjs'

/** DOM-free on import. Products supply labels, relationships and events. */
const element = (tag, className, text) => {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text != null) node.textContent = text
  return node
}
function svg(tag, attributes) {
  const node = document.createElementNS(SVG_NS, tag)
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value)
  return node
}
function range(label, min, max, value) {
  const input = element('input')
  Object.assign(input, { type: 'range', min, max, value })
  input.setAttribute('aria-label', label)
  return input
}

const roles = { code: 'Code', model: 'Model', owner: 'Owner' }

/** Lay out a fork or join from directed edges; predecessors can appear in any order. */
export function workflowColumns(nodes, edges) {
  const remaining = new Set(nodes.map(n => n.id))
  if (!nodes.length || remaining.size !== nodes.length || nodes.some(n => n.id == null || !Object.hasOwn(roles,n.kind)))
    throw new TypeError('Provide unique nodes with code, model or owner glyphs')
  if (edges.some(([a,b]) => !remaining.has(a) || !remaining.has(b)))
    throw new RangeError('Unknown edge endpoint')
  const columns = []
  while (remaining.size) {
    const column = nodes.filter(({ id }) => remaining.has(id) && !edges.some(([a,b]) => id === b && remaining.has(a)))
    if (!column.length) throw new RangeError('Workflow must be acyclic')
    columns.push(column)
    column.forEach(n => remaining.delete(n.id))
  }
  return columns
}

export function mountWorkflow(root, { nodes, edges, onInspect, label = 'Workflow', initial = nodes[0]?.id }) {
  const columns = workflowColumns(nodes, edges)
  const buttons = new Map()
  const box = element('div', 'mb-flow')
  const map = element('div', 'mb-map')
  map.setAttribute('role', 'group')
  map.setAttribute('aria-label', label)
  const lines = svg('svg', { 'aria-hidden': true })
  map.append(lines)
  const info = element('div', 'mb-inspection')
  info.setAttribute('aria-live', 'polite')
  const title = element('strong')
  const detail = element('span')
  info.append(title, detail)
  box.append(map, info)
  const paths = edges.map(() => {
    const pair = ['wire', 'pulse'].map(name => svg('path', { class: name }))
    lines.append(...pair)
    return pair
  })
  function inspect(id, message) {
    const selected = nodes.find(n => n.id === id)
    if (!selected) throw new RangeError('Unknown node')
    for (const [key, button] of buttons) button.setAttribute('aria-pressed', String(key === id))
    edges.forEach((edge, i) => paths[i].forEach(path => path.classList.toggle('active', edge.includes(id))))
    title.textContent = selected.label
    detail.textContent = message ?? selected.detail ?? ''
    onInspect?.(selected)
  }
  for (const column of columns) {
    const group = element('div', 'mb-stage')
    for (const node of column) {
      const button = element('button', 'mb-node')
      button.type = 'button'
      button.dataset.kind = node.kind
      const icon = createIcon(node.kind)
      button.append(icon, element('small', '', roles[node.kind]), element('span', '', node.label))
      button.onclick = () => inspect(node.id)
      buttons.set(node.id, button)
      group.append(button)
    }
    map.append(group)
  }
  root.replaceChildren(box)
  // Trace the edges between actual control bounds, even after a font or axis change.
  function draw() {
    const bounds = map.getBoundingClientRect()
    const vertical = getComputedStyle(map).flexDirection === 'column'
    edges.forEach(([a,b], i) => {
      const start = buttons.get(a).getBoundingClientRect()
      const end = buttons.get(b).getBoundingClientRect()
      const point = (rect, exit) => vertical
        ? [rect.left + rect.width/2 - bounds.left, (exit ? rect.bottom : rect.top) - bounds.top]
        : [(exit ? rect.right : rect.left) - bounds.left, rect.top + rect.height/2 - bounds.top]
      const [x,y] = point(start, true), [u,v] = point(end, false)
      const mid = vertical ? (y+v)/2 : (x+u)/2
      const bend = vertical ? [x+6,mid,u-6,mid] : [mid,y-6,mid,v+6]
      const arrow = vertical ? 'm-5 -9 5 9 5 -10' : 'm-9 -5 9 5 -10 5'
      const d = 'M' + [x,y] + 'C' + [...bend,u,v]
      paths[i][0].setAttribute('d', d + arrow)
      paths[i][1].setAttribute('d', d)
    })
  }
  const observer = new ResizeObserver(draw)
  observer.observe(map)
  buttons.forEach(b => observer.observe(b))
  inspect(initial)
  return { inspect, destroy() { observer.disconnect(); box.remove() } }
}

/** Drive any view through ordered observations. Time is a label, not a duration. */
export function mountPlayback(root, { frames, initial = 0, interval = 1600, label = 'Timeline', steps = false, onFrame }) {
  if (!frames?.length || frames.some(frame => frame?.time == null))
    throw new RangeError('Provide a time for each frame')
  if (!Number.isInteger(interval) || interval <= 0 || interval > 2147483647)
    throw new RangeError('Expected a positive interval in milliseconds')
  const last = frames.length - 1
  if (frames[0].stop === false || frames[last].stop === false)
    throw new RangeError('The first and last frames must be stops')
  const names = steps === true ? {previous:'Previous step', next:'Next step'} : steps
  if (steps && [names.previous,names.next].some(label => typeof label !== 'string' || !label.trim()))
    throw new TypeError('Provide labels for both step buttons')
  function validate(index) {
    if (!Number.isInteger(index) || index < 0 || index > last) throw new RangeError('Unknown frame')
  }
  validate(initial)
  const bar = element('div', 'mb-transport')
  const button = element('button', 'mb-pill', 'Play')
  button.type = 'button'
  const track = element('span', 'mb-range')
  const slider = range(label, 0, last, initial)
  button.disabled = slider.disabled = last === 0
  const time = element('output')
  time.setAttribute('aria-live', 'off')
  track.append(slider)
  // Seeking still reaches every point on the scale. Only playback and
  // explicit step buttons advance between observations.
  function adjacent(delta) {
    let index = slider.valueAsNumber + delta
    while (frames[index]?.stop === false) index += delta
    return index
  }
  function stepButton(delta, name) {
    const control = element('button', 'mb-pill mb-pill-ghost mb-icon')
    control.type = 'button'
    control.setAttribute('aria-label', name)
    control.append(createIcon(delta < 0 ? 'back' : 'hide', { size: 18 }))
    control.onclick = () => {
      const index = adjacent(delta)
      if (index >= 0 && index <= last) seek(index)
    }
    return control
  }
  const previous = steps && stepButton(-1, names.previous)
  const next = steps && stepButton(1, names.next)
  if (steps) {
    bar.classList.add('mb-steppable')
    bar.append(previous, button, next, track, time)
  } else bar.append(button, track, time)
  root.replaceChildren(bar)
  const rail = mountRange(slider)
  const media = matchMedia('(prefers-reduced-motion: reduce)')
  let timer = null
  let disposed = false
  function pause() {
    if (timer === null) return
    clearInterval(timer)
    timer = null
    button.textContent = 'Play'
  }
  function display(index) {
    const frame = frames[index]
    slider.value = index
    rail.sync()
    time.textContent = frame.time
    slider.setAttribute('aria-valuetext', frame.description ?? frame.time)
    // Retain keyboard focus when a step reaches an end.
    if (steps) {
      previous.setAttribute('aria-disabled', String(index === 0))
      next.setAttribute('aria-disabled', String(index === last))
    }
    if (index === last) pause()
    try { onFrame?.(frame, index) } catch (error) { pause(); throw error }
  }
  function seek(index) {
    if (disposed) return
    validate(index)
    pause()
    display(index)
  }
  function play() {
    if (disposed || timer !== null || last === 0 || document.hidden) return
    button.textContent = 'Pause'
    timer = setInterval(() => display(adjacent(1)), interval)
    if (slider.valueAsNumber === last) display(0)
  }
  slider.onpointerdown = pause
  slider.onkeydown = event => {
    if (/^(Arrow(Left|Right|Up|Down)|Home|End|Page(Up|Down))$/.test(event.key)) pause()
  }
  slider.oninput = () => seek(slider.valueAsNumber)
  button.onclick = () => timer === null ? play() : pause()
  media.addEventListener('change', pause)
  document.addEventListener('visibilitychange', pause)
  function destroy() {
    if (disposed) return
    disposed = true
    pause()
    media.removeEventListener('change', pause)
    document.removeEventListener('visibilitychange', pause)
    rail.destroy()
    bar.remove()
  }
  try { display(initial) } catch (error) { destroy(); throw error }
  return { seek, play, pause, destroy }
}

/** A replay is an ordered list of observations, not a workflow executor. */
export function mountSystemGraph(root, { frames, interval, ...options }) {
  if (!frames?.length || frames.some(f => !options.nodes.some(n => n.id === f.id)))
    throw new RangeError('Connect each frame to an existing node')
  let seeking = true
  const graph = mountWorkflow(root, { ...options, initial: frames[0].id, onInspect(node) {
    if (seeking) return
    replay.pause()
    const index = frames.findIndex(f => f.id === node.id)
    if (index >= 0) replay.seek(index)
    options.onInspect?.(node)
  } })
  const controls = element('div')
  root.firstElementChild.append(controls)
  let replay
  try {
    replay = mountPlayback(controls, { frames, interval, onFrame(frame, index) {
      seeking = true
      try { graph.inspect(frame.id, frame.detail) } finally { seeking = false }
      options.onFrame?.(frame, index)
    } })
  } catch (error) { graph.destroy(); throw error }
  return { ...replay, destroy() { replay.destroy(); graph.destroy() } }
}

export function eventsInWindow(events, start, end) {
  return events.filter(event => event.time >= start && event.time <= end)
}

/** Integer ticks; drag either boundary or translate the window as a unit. */
export function mountScrubber(root, { events, min = 0, max, start = min, end = max,
  format = String, noun = 'events', onChange }) {
  if (![min, start, end, max].every(Number.isSafeInteger) || !(min <= start && start < end && end <= max))
    throw new RangeError('Expected min ≤ start < end ≤ max in integer ticks')
  const box = element('div', 'mb-scrub')
  const readout = element('output')
  const count = element('strong'), duration = element('span')
  readout.append(count, duration)
  const plot = element('div', 'mb-plot')
  const low = range('Window start', min, max, start)
  const high = range('Window end', min, max, end)
  const chart = svg('svg', { 'aria-hidden': true })
  const windowRect = svg('rect', { height: '100%' })
  const handles = [low, high].map(() => svg('path', {}))
  const dots = events.map(() => svg('circle', { r: 3 }))
  chart.append(windowRect, ...dots, ...handles)
  plot.append(chart, low, high)
  const axis = element('div', 'mb-axis')
  axis.append(element('span', '', format(min)), element('span', '', format(max)))
  box.append(readout, plot, axis)
  root.replaceChildren(box)
  function draw() {
    const width = chart.clientWidth, height = chart.clientHeight
    const x = t => width * (t-min)/(max-min)
    windowRect.setAttribute('x', x(start))
    windowRect.setAttribute('width', x(end) - x(start))
    const stacks = new Map()
    events.forEach(({ time }, i) => {
      const row = stacks.get(time) || 0
      stacks.set(time, row + 1)
      dots[i].setAttribute('cx', x(time))
      dots[i].classList.toggle('active', time >= start && time <= end)
    })
    const step = Math.min(13, (height-16)/Math.max(1,...stacks.values()))
    events.forEach(({time}, i) => {
      stacks.set(time, stacks.get(time)-1)
      dots[i].setAttribute('cy', height - 10 - step * stacks.get(time))
      dots[i].setAttribute('r', Math.min(4, step*.4, width/(max-min)*.39))
    })
    handles.forEach((path,i) => {
      const pos = x(i ? end : start)
      path.setAttribute('d', 'M'+pos+' 0V'+height+'M'+pos+' '+height/2+'v-16h6v32h-12v-32h6Z')
    })
  }
  function update() {
    low.max = end-1
    high.min = start+1
    low.value = start
    high.value = end
    low.setAttribute('aria-valuetext', format(start))
    high.setAttribute('aria-valuetext', format(end))
    const selected = eventsInWindow(events, start, end)
    count.textContent = selected.length + ' ' + noun
    duration.textContent = format(start) + ' – ' + format(end)
    draw()
    onChange?.(selected, { start, end })
  }
  low.oninput = () => { start = low.valueAsNumber; update() }
  high.oninput = () => { end = high.valueAsNumber; update() }
  let drag
  function position(e) {
    const bounds = chart.getBoundingClientRect()
    return min + (e.clientX - bounds.left)/bounds.width * (max-min)
  }
  plot.onpointerdown = e => {
    if (e.button || drag) return
    const t = position(e)
    const margin = Math.min((end-start)/3, 18*(max-min)/chart.clientWidth)
    drag = { id: e.pointerId, t, start, end, move: t > start+margin && t < end-margin, left: t < (start+end)/2 }
    plot.setPointerCapture(e.pointerId)
    plot.onpointermove(e)
  }
  plot.onpointermove = e => {
    if (drag?.id !== e.pointerId) return
    const t = position(e)
    if (drag.move) {
      const delta = Math.min(max-drag.end, Math.max(min-drag.start, Math.round(t-drag.t)))
      start = drag.start+delta
      end = drag.end+delta
    } else if (drag.left) start = Math.max(min, Math.min(end-1, Math.round(t)))
    else end = Math.min(max, Math.max(start+1, Math.round(t)))
    update()
  }
  plot.onlostpointercapture = () => { drag = null }
  const observer = new ResizeObserver(draw)
  observer.observe(chart)
  update()
  return { destroy() { observer.disconnect(); box.remove() } }
}

function checkedViewport(box) {
  if (!box || ![box.x, box.y, box.width, box.height].every(Number.isFinite) ||
      box.width <= 0 || box.height <= 0) throw new RangeError('Expected a finite viewport with positive dimensions')
  return { ...box }
}

/** Overlay a caller-rendered overview. Coordinates are fractions of the whole
 * graphic. The owner reports what is actually visible, including overscroll. */
export function mountViewport(root, { label, view, onMove }) {
  let box = checkedViewport(view)
  if (!label?.trim() || typeof onMove !== 'function') throw new TypeError('Pass a label and onMove to the viewport')
  const button = element('button', 'mb-viewport')
  button.type = 'button'
  button.setAttribute('aria-label', label)
  button.setAttribute('aria-keyshortcuts', 'ArrowUp ArrowDown ArrowLeft ArrowRight Home')
  const plane = svg('svg', { 'aria-hidden': 'true', width: '100%', height: '100%' })
  const ring = svg('rect', { rx: 2 })
  plane.append(ring)
  button.append(plane)
  const events = new AbortController()
  const { signal } = events
  const unit = n => Math.max(0, Math.min(1, n))
  const send = (x, y, source) => onMove({ x: unit(x), y: unit(y) }, source)
  const aim = (event, source) => {
    const area = plane.getBoundingClientRect()
    if (area.width && area.height) send((event.clientX - area.left) / area.width,
      (event.clientY - area.top) / area.height, source)
  }
  let pointer = null
  button.addEventListener('pointerdown', event => {
    if (event.button !== 0 || pointer !== null || !event.isPrimary) return
    button.setPointerCapture(event.pointerId)
    pointer = event.pointerId
  }, { signal })
  button.addEventListener('pointermove', event => {
    if (pointer === event.pointerId) aim(event, 'drag')
  }, { signal })
  button.addEventListener('pointerup', event => {
    if (pointer !== event.pointerId) return
    pointer = null
    aim(event, 'release')
  }, { signal })
  for (const name of ['pointercancel', 'lostpointercapture']) {
    button.addEventListener(name, event => {
      if (pointer === event.pointerId) pointer = null
    }, { signal })
  }
  button.addEventListener('click', event => {
    if (event.detail === 0) send(.5, .5, 'center')
  }, { signal })
  button.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    let x = unit(box.x + box.width / 2), y = unit(box.y + box.height / 2)
    const dx = Math.min(.5, box.width / 2), dy = Math.min(.5, box.height / 2)
    switch (event.key) {
      case 'ArrowUp': y -= dy; break
      case 'ArrowDown': y += dy; break
      case 'ArrowLeft': x -= dx; break
      case 'ArrowRight': x += dx; break
      case 'Home': x = y = .5; break
      default: return
    }
    event.preventDefault()
    event.stopPropagation()
    send(x, y, event.key === 'Home' ? 'center' : 'step')
  }, { signal })
  function update(next) {
    if (signal.aborted) return
    box = checkedViewport(next)
    for (const key of ['x', 'y', 'width', 'height']) ring.setAttribute(key, (box[key] * 100) + '%')
  }
  function destroy() {
    events.abort()
    if (pointer !== null && button.hasPointerCapture(pointer)) button.releasePointerCapture(pointer)
    pointer = null
    button.remove()
  }
  update(view)
  root.replaceChildren(button)
  return { update, destroy }
}

/** Cover the frame or preserve the entire selected rectangle with its padding.
 * The image starts at the frame's width and keeps its own aspect ratio. */
export function imageFrame({ width, height }, aspect, region, { padding = .1, maxZoom = 8, fit = 'cover' } = {}) {
  const box = checkedViewport(region)
  if (![width, height, aspect, padding, maxZoom].every(Number.isFinite) || Math.min(width, height, aspect) <= 0 ||
      padding < 0 || padding >= .5 || maxZoom < 1) throw new RangeError('Expected positive dimensions, padding below .5 and zoom of at least one')
  if (fit !== 'cover' && fit !== 'region') throw new RangeError('Expected cover or region')
  const cover = Math.max(1, height * aspect / width)
  const room = Math.min(1 / box.width, height * aspect / (width * box.height)) * (1 - 2 * padding)
  const scale = Math.min(maxZoom * cover, fit === 'region' ? room : Math.max(cover, room))
  function pan(edge, span, start, length) {
    const center = edge / 2 - (start + length / 2) * span
    const fill = span <= edge ? (edge - span) / 2 : Math.min(0, Math.max(edge - span, center))
    if (fit === 'cover') return fill
    // Retain as much of the surrounding page as fits inside the frame.
    const first = padding * edge - start * span
    const last = (1 - padding) * edge - (start + length) * span
    return Math.max(first, Math.min(last, fill))
  }
  return {
    x: pan(width, width * scale, box.x, box.width),
    y: pan(height, width * scale / aspect, box.y, box.height),
    scale,
  }
}

/** The caller owns the image, its alt text and the size of .mb-image-frame. */
export function mountImageFrame(image, { region, padding, maxZoom, fit }) {
  const host = image.parentElement
  if (!host || image.tagName !== 'IMG') throw new TypeError('Mount a framed image inside its container')
  let box = checkedViewport(region)
  const options = { padding, maxZoom, fit }
  imageFrame({ width: 1, height: 1 }, 1, box, options)
  const media = matchMedia('(prefers-reduced-motion: reduce)')
  let size = { width: host.clientWidth, height: host.clientHeight }
  let target, animation, destroyed = false
  function paint(move = false) {
    if (destroyed || !image.naturalWidth || !image.naturalHeight || !size.width || !size.height) return
    const result = imageFrame(size, image.naturalWidth / image.naturalHeight, box, options)
    const transform = 'translate(' + result.x + 'px,' + result.y + 'px) scale(' + result.scale + ')'
    if (transform === target) return
    const glide = move && target && !media.matches
    const from = glide ? getComputedStyle(image).transform : transform
    animation?.cancel()
    animation = image.animate([{ transform: from }, { transform }], {
      duration: glide ? 320 : 0, fill: 'both', easing: 'cubic-bezier(.22,1,.36,1)',
    })
    target = transform
    image.setAttribute('data-mb-framed', '')
  }
  const observer = new ResizeObserver(([entry]) => { size = entry.contentRect; paint() })
  const loaded = () => paint()
  const settle = () => { if (media.matches) animation?.finish() }
  observer.observe(host)
  image.addEventListener('load', loaded)
  media.addEventListener('change', settle)
  paint()
  return {
    update(region) {
      if (destroyed) return
      box = checkedViewport(region)
      paint(true)
    },
    destroy() {
      if (destroyed) return
      destroyed = true
      observer.disconnect()
      image.removeEventListener('load', loaded)
      media.removeEventListener('change', settle)
      animation?.cancel()
      image.removeAttribute('data-mb-framed')
    },
  }
}

/** Keep an ordered set of thumbnail buttons in step with a player or reader.
 * The strip owns its scroll position. Updating it never moves the page or
 * takes focus away from the control the reader is using. */
export function mountFilmstrip(root, { initial = 0, onSelect }) {
  const items = [...root.children]
  if (!items.length || items.some(item => item.tagName !== 'BUTTON' || item.disabled))
    throw new TypeError('Provide one enabled button per frame')
  if (typeof onSelect !== 'function') throw new TypeError('Provide onSelect')
  function validate(index) {
    if (!Number.isInteger(index) || index < 0 || index >= items.length)
      throw new RangeError('Unknown frame')
  }
  validate(initial)
  const view = root.ownerDocument.defaultView
  const motion = view.matchMedia('(prefers-reduced-motion: reduce)')
  const controller = new AbortController()
  const { signal } = controller
  const original = items.map(button => [button.getAttribute('tabindex'), button.getAttribute('aria-current')])
  let active = initial
  function reveal(animate) {
    if (root.scrollWidth <= root.clientWidth) return
    const rail = root.getBoundingClientRect()
    const frame = items[active].getBoundingClientRect()
    const delta = (frame.left + frame.right - rail.left - rail.right) / 2
    // A long native scroll can leave the focused item offscreen for a second.
    const glide = animate && !motion.matches && Math.abs(delta) < root.clientWidth
    root.scrollBy({ left:delta, behavior:glide ? 'smooth' : 'instant' })
  }
  function update(index) {
    if (signal.aborted) return
    validate(index)
    const animate = index !== active
    active = index
    items.forEach((button,i) => {
      button.tabIndex = i === active ? 0 : -1
      if (i === active) button.setAttribute('aria-current', 'step')
      else button.removeAttribute('aria-current')
    })
    reveal(animate)
  }
  function choose(index) {
    update(index)
    onSelect(index)
  }
  items.forEach((button,index) => {
    button.addEventListener('click', () => choose(index), { signal })
    button.addEventListener('keydown', event => {
      if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      const direction = view.getComputedStyle(root).direction === 'rtl' ? -1 : 1
      const next = { Home:0, End:items.length - 1, ArrowLeft:index - direction, ArrowRight:index + direction }[event.key]
      if (!Number.isInteger(next)) return
      event.preventDefault()
      if (!items[next]) return
      items[next].focus({ preventScroll:true })
      choose(next)
    }, { signal })
  })
  update(initial)
  const size = new view.ResizeObserver(() => reveal(false))
  size.observe(root)
  motion.addEventListener('change', () => reveal(false), { signal })
  return {
    update,
    destroy() {
      if (signal.aborted) return
      controller.abort()
      size.disconnect()
      items.forEach((button,i) => {
        for (const [j,attr] of ['tabindex','aria-current'].entries()) {
          const value = original[i][j]
          if (value == null) button.removeAttribute(attr)
          else button.setAttribute(attr, value)
        }
      })
    },
  }
}

/** A single position in a distribution. Every bin keeps its horizontal
 * space. The native range moves between observations, skipping empty bins. */
export function mountHistogram(root, { bins, label, initial, onSelect, onPreview }) {
  if (!Array.isArray(bins) || !bins.length || bins.some(bin =>
    !Number.isSafeInteger(bin?.count) || bin.count < 0 || !bin.label?.trim()))
    throw new RangeError('Provide labelled bins with non-negative integer counts')
  const positions = bins.flatMap(({count}, i) => count ? [i] : [])
  const start = initial ?? positions[0]
  if (!positions.includes(start)) throw new RangeError('Choose a nonempty bin')
  if (!label?.trim() || typeof onSelect !== 'function') throw new TypeError('Provide a label and onSelect')

  const plot = element('div', 'mb-histogram')
  const chart = svg('svg', {
    viewBox:'0 0 ' + bins.length*10 + ' 50', preserveAspectRatio:'none', 'aria-hidden':true,
  })
  const marker = svg('rect', { class:'mb-bin-marker', width:10, height:50, rx:1 })
  chart.append(marker)
  const peak = bins.reduce((max, bin) => Math.max(bin.count, max), 0)
  const bars = bins.map(({count}, i) => {
    const height = count && Math.max(2, count / peak * 44)
    const bar = svg('rect', { x:i*10 + 1, y:50 - height, width:8, height, rx:.8, class:'mb-bin' })
    chart.append(bar)
    return bar
  })
  return mountPlot(root, {plot, chart, positions, start, label, bins, onSelect, onPreview,
    select(index, previous) {
      if (previous !== undefined) bars[previous].removeAttribute('data-selected')
      bars[index].setAttribute('data-selected', '')
      marker.setAttribute('x', index*10)
    },
    preview(index, previous) {
      if (previous !== undefined) bars[previous].removeAttribute('data-preview')
      if (index !== undefined) bars[index].setAttribute('data-preview', '')
    },
  })
}

/** Equal-width intervals, first series on the baseline. Vertical edges keep
 * each interval's measured value intact, even when its neighbours are zero. */
export function stackAreas(bins) {
  const count = bins?.[0]?.values?.length
  if (!Array.isArray(bins) || !count || Array.from(bins).some(bin =>
    !Array.isArray(bin?.values) || bin.values.length !== count ||
    Array.from(bin.values).some(value => !Number.isFinite(value) || value < 0)))
    throw new RangeError('Provide aligned series with finite non-negative values')
  const heights = bins.map(() => 0)
  const bands = Array.from({length:count}, (_, j) => {
    const lower = heights.slice()
    const upper = bins.map(({values}, i) => heights[i] += values[j])
    return {lower, upper}
  })
  const peak = heights.reduce((max, y) => Math.max(max, y), 0)
  if (!Number.isFinite(peak)) throw new RangeError('Series total is too large')
  const paths = bands.map(({ lower, upper }) => {
    let d = 'M0 ' + (peak - upper[0])
    for (let i = 1; i < upper.length; i++) {
      if (upper[i] !== upper[i-1]) d += 'H' + i + 'V' + (peak - upper[i])
    }
    d += 'H' + lower.length + 'V' + (peak - lower.at(-1))
    for (let i = lower.length - 1; i > 0; i--) {
      if (lower[i] !== lower[i-1]) d += 'H' + i + 'V' + (peak - lower[i-1])
    }
    return d + 'H0Z'
  })
  return { paths, peak }
}

/** Inspect a value across several series. Zero is an observation too. */
export function mountStackedArea(root, {bins, label, initial = 0, onSelect, onPreview}) {
  const { paths, peak } = stackAreas(bins)
  if (!Number.isInteger(initial) || initial < 0 || initial >= bins.length)
    throw new RangeError('Choose an existing interval')
  if (!label?.trim() || typeof onSelect !== 'function' || bins.some(b => !b.label?.trim()))
    throw new TypeError('Provide a label for the control, each interval and an onSelect function')
  const plot = element('div', 'mb-stacked-area')
  const height = peak || 1
  const chart = svg('svg', {viewBox:'0 0 ' + bins.length + ' ' + height, preserveAspectRatio:'none', 'aria-hidden':true})
  const defaults = ['accent-secondary', 'accent', 'muted', 'ink']
  const bands = paths.map((d,i) => {
    const fallback = 'var(--mb-' + defaults[i % defaults.length] + ',currentColor)'
    const path = svg('path', {d, 'data-series':i, fill:'var(--mb-series-' + i + ',' + fallback + ')'})
    chart.append(path)
    return path
  })
  function cursor(name) {
    const line = svg('line', {class:name, y1:0, y2:height, 'vector-effect':'non-scaling-stroke'})
    chart.append(line)
    return index => {
      const x = index === undefined ? -1 : index + .5
      line.setAttribute('x1', x)
      line.setAttribute('x2', x)
    }
  }
  const preview = cursor('mb-area-preview')
  preview()
  const picker = mountPlot(root, {plot, chart, bins, start:initial, positions:bins.map((_,i) => i),
    label, onSelect, onPreview, select:cursor('mb-area-mark'), preview})
  return { ...picker, peak, highlight(series) {
    if (series !== undefined && (!Number.isInteger(series) || !bands[series]))
      throw new RangeError('Unknown series')
    bands.forEach((band,i) => {
      if (series === undefined || series === i) band.removeAttribute('data-muted')
      else band.setAttribute('data-muted', '')
    })
  } }
}

function mountPlot(root, {plot, chart, positions, start, label, bins, onSelect, onPreview, select, preview:showPreview}) {
  const rangeInput = range(label, 0, positions.length - 1, positions.indexOf(start))
  plot.append(chart, rangeInput)
  const controller = new AbortController()
  const { signal } = controller
  let current, preview, pointer
  function update(index) {
    if (signal.aborted) return
    const at = positions.indexOf(index)
    if (at < 0) throw new RangeError('Choose a nonempty bin')
    select(index, current)
    current = index
    rangeInput.value = String(at)
    rangeInput.setAttribute('aria-valuetext', bins[index].label)
  }
  function choose(index) {
    update(index)
    onSelect(index)
  }
  function point(event) {
    const { left, width } = plot.getBoundingClientRect()
    const unit = Math.max(0, Math.min(1, (event.clientX - left) / Math.max(1, width)))
    const x = unit * bins.length - .5
    if (positions.length === bins.length) return Math.max(0, Math.min(positions.length-1, Math.ceil(x - .5)))
    return positions.reduce((a,b) => Math.abs(b-x) < Math.abs(a-x) ? b : a)
  }
  function hover(index) {
    if (preview === index) return
    showPreview(index, preview)
    preview = index
    onPreview?.(index)
  }
  function release(event) {
    if (pointer !== event.pointerId) return
    pointer = undefined
    plot.removeAttribute('data-drag')
    hover(undefined)
  }
  rangeInput.addEventListener('input', () => choose(positions[Number(rangeInput.value)]), { signal })
  plot.addEventListener('pointerdown', event => {
    if (pointer !== undefined || event.button !== 0 || !event.isPrimary) return
    event.preventDefault()
    pointer = event.pointerId
    plot.setPointerCapture(pointer)
    plot.setAttribute('data-drag', '')
    rangeInput.focus({preventScroll:true})
    hover(undefined)
    choose(point(event))
  }, { signal })
  plot.addEventListener('pointermove', event => {
    if (pointer === undefined) {
      if (event.pointerType !== 'touch') hover(point(event))
    } else if (event.pointerId === pointer) {
      const next = point(event)
      if (next !== current) choose(next)
    }
  }, { signal })
  plot.addEventListener('pointerleave', () => hover(undefined), { signal })
  for (const name of ['pointerup','pointercancel','lostpointercapture'])
    plot.addEventListener(name, release, { signal })
  rangeInput.addEventListener('keydown', () => hover(undefined), { signal })
  update(start)
  root.replaceChildren(plot)
  return { update, destroy() { controller.abort(); plot.remove() } }
}

/** Justify complete rows, leaving a short last row at the requested scale.
 * Work backwards so a wide plate can borrow space from the preceding row.
 * Each result row is a contiguous slice in reading order. No pixels are read. */
export function contactSheet(aspects, { width, target = 200, gap = 12, minWidth = 96 }) {
  if (![width, target, gap, minWidth].every(Number.isFinite) || Math.min(width, target, minWidth) <= 0 || gap < 0 ||
      !Array.isArray(aspects) || !Array.from(aspects).every(a => Number.isFinite(a) && a > 0)) {
    throw new RangeError('Expected positive dimensions and aspect ratios, and a nonnegative gap')
  }
  const n = aspects.length
  const cost = new Float64Array(n + 1)
  const rows = new Array(n)
  for (let start = n - 1; start >= 0; start--) {
    cost[start] = Infinity
    let sum = 0, narrowest = Infinity
    for (let end = start; end < n; end++) {
      sum += aspects[end]
      narrowest = Math.min(narrowest, aspects[end])
      const room = width - (end - start) * gap
      const fill = room / sum
      if (end > start && fill * narrowest < minWidth) break
      const short = end === n - 1 && fill > target * 1.25
      const height = short ? Math.max(target, Math.min(fill, minWidth / narrowest)) : fill
      if (!Number.isFinite(height) || height <= 0) throw new RangeError('Unsupported image proportions')
      const next = cost[end + 1] + (Math.log(height) - Math.log(target)) ** 2 + (short ? .3 * (1 - height / fill) ** 2 : 0)
      if (next < cost[start]) {
        cost[start] = next
        rows[start] = { start, end: end + 1, height }
      }
    }
  }
  const result = []
  for (let i = 0; i < n; i = rows[i].end) result.push(rows[i])
  return result
}

/** Calibrate a native linear range. Tick marks span the thumb's travel,
 * not the wider hit box. Keep its readout in view on keyboard changes. */
export function mountRuler(input, output, { format = String, divisions = 10 } = {}) {
  if (!Number.isInteger(divisions) || divisions < 1 || divisions > 100) throw new RangeError('Expected 1–100 divisions')
  const range = mountRange(input)
  const ticks = element('span', 'mb-ruler')
  ticks.setAttribute('aria-hidden', 'true')
  for (let i = 0; i <= divisions; i++) ticks.append(element('span'))
  input.parentElement.append(ticks)
  function sync() {
    range.sync()
    output.textContent = format(input.valueAsNumber)
    input.setAttribute('aria-valuetext', output.textContent)
  }
  const reset = () => queueMicrotask(sync)
  input.addEventListener('input', sync)
  input.form?.addEventListener('reset', reset)
  sync()
  return {
    sync,
    destroy() {
      input.removeEventListener('input', sync)
      input.form?.removeEventListener('reset', reset)
      input.removeAttribute('aria-valuetext')
      ticks.remove()
      range.destroy()
    },
  }
}
