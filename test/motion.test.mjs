import assert from 'node:assert/strict'
import { getEventListeners } from 'node:events'
import { test } from 'node:test'
import { FIELD_BEHAVIORS, FIELD_FORMS } from '../src/field.mjs'
import { ACCENTS, DEFAULTS, IDENTITIES, css, exportConsumerCode, fieldFor, normalize, springFor } from '../src/design.mjs'
import { DEFAULT_SPRING, FLOW_STATUSES, createFlowMachine, createSegmentState, createSwapper } from '../src/motion.mjs'
import { ICON_NAMES, ICONS } from '../src/icons.mjs'
import { PRODUCT_MARKS } from '../src/brand.mjs'

test('all living field behaviors are exported with distinct kinematics metadata', () => {
  assert.deepEqual(Object.keys(FIELD_BEHAVIORS), FIELD_FORMS)
  const motions = new Set()
  const pointers = new Set()
  const pokes = new Set()
  for (const [idx, id] of FIELD_FORMS.entries()) {
    const b = FIELD_BEHAVIORS[id]
    assert.equal(b.id, id)
    assert.equal(b.index, idx)
    assert.ok(b.label && b.motion && b.pointer && b.poke && b.summary)
    motions.add(b.motion)
    pointers.add(b.pointer)
    pokes.add(b.poke)
  }
  assert.equal(motions.size, FIELD_FORMS.length)
  assert.equal(pointers.size, FIELD_FORMS.length)
  assert.equal(pokes.size, FIELD_FORMS.length)
})

test('package ships 12 expressive accents and two distinct consumer identities', () => {
  assert.ok(Object.keys(ACCENTS).length >= 12)
  for (const original of ['vermilion', 'ultramarine', 'moss', 'ochre', 'plum']) {
    assert.ok(original in ACCENTS, original)
  }
  const folio = normalize(IDENTITIES.folio.values)
  const instrument = normalize(IDENTITIES.instrument.values)
  assert.equal(folio.form, 'currents')
  assert.equal(instrument.form, 'caustics')
  assert.notEqual(folio.form, instrument.form)
  assert.notEqual(folio.accentL, instrument.accentL)
  assert.notEqual(folio.displayFace, instrument.displayFace)
  assert.notEqual(folio.button, instrument.button)
  assert.notEqual(folio.stiffness, instrument.stiffness)
  assert.notEqual(folio.cell, instrument.cell)
  assert.notEqual(folio.dot, instrument.dot)
  assert.notEqual(fieldFor(folio).form, fieldFor(instrument).form)
  assert.notDeepEqual(springFor(folio), springFor(instrument))
  assert.match(css(folio), /--mb-accent:/)
  assert.match(css(folio), /--mb-display: 'Instrument Serif', serif;/)
  assert.match(css(folio), /--mb-display-weight: 400;/)
  assert.match(css(folio), /--mb-pill-radius: 9999px;/)
  assert.match(css(instrument), /--mb-pill-radius: 2px;/)
  assert.match(exportConsumerCode(folio), /mountSurface/)
  assert.match(exportConsumerCode(folio), /"displayFace": "serif"/)
  assert.match(exportConsumerCode(folio), /"button": 25/)
  assert.match(exportConsumerCode(instrument), /mountSegment/)
})

test('N-item segment spring tracks Day, Week, Month, handles mid-flight interruption and reduced motion', () => {
  const items = [
    { left: 0, width: 92 },
    { left: 92, width: 92 },
    { left: 184, width: 92 },
  ]
  const seg = createSegmentState(items, DEFAULT_SPRING, 0)
  assert.equal(seg.inspect().index, 0)
  assert.equal(seg.inspect().left, 0)
  assert.equal(seg.inspect().right, 184)
  assert.equal(seg.inspect().settled, true)

  // Start gliding from Day (0) -> Month (2), then interrupt mid-flight to Week (1)
  seg.select(2)
  assert.equal(seg.inspect().settled, false)
  let mid
  for (let i = 0; i < 4; i++) mid = seg.step(1 / 60)
  assert.ok(mid.left > 0 && mid.left < 184, `expected mid-flight glide, got left=${mid.left}`)
  const velBeforeInterrupt = mid.velLeft
  assert.ok(velBeforeInterrupt > 0)

  // Change mind mid-transition to Week (1) without snapping or losing position
  const afterInterrupt = seg.select(1)
  assert.equal(afterInterrupt.index, 1)
  assert.ok(Math.abs(afterInterrupt.rawLeft - mid.rawLeft) < 1e-6, 'interrupt preserves live position')
  assert.equal(afterInterrupt.targetLeft, 92)
  assert.equal(afterInterrupt.targetRight, 92)

  let snap = afterInterrupt
  for (let i = 0; i < 180 && !snap.settled; i++) snap = seg.step(1 / 60)
  assert.equal(snap.settled, true)
  assert.equal(snap.left, 92)
  assert.equal(snap.right, 92)

  // Reduced motion snaps cleanly with zero residual velocity
  const red = seg.select(2, { reduced: true })
  assert.equal(red.settled, true)
  assert.equal(red.left, 184)
  assert.equal(red.right, 0)
  assert.equal(red.velLeft, 0)
})

test('a zero-duration swap reveals its content immediately, even mid-animation', () => {
  let started = 0
  let cancelled = 0
  const swap = createSwapper({
    animate() {
      started++
      return { cancel: () => cancelled++ }
    },
  })
  swap.play()
  swap.play({ duration: 0 })
  assert.equal(cancelled, 1)
  assert.equal(started, 1)
})

test('a live reduction cancels only the current swap and releases the motion listener', (t) => {
  const motion = new EventTarget()
  const previous = globalThis.window
  globalThis.window = { matchMedia: () => motion }
  t.after(() => { if (previous === undefined) delete globalThis.window; else globalThis.window = previous })
  const listening = () => getEventListeners(motion, 'change').length
  const animations = []
  const swap = createSwapper({
    animate(frames) {
      const animation = { frames, cancelled: false, cancel() { this.cancelled = true } }
      animations.push(animation)
      return animation
    },
  })
  swap.play()
  swap.play()
  assert.ok(animations[0].cancelled)
  animations[0].oncancel()
  assert.equal(listening(), 1, 'stale animation cancellation cannot detach its successor')
  motion.matches = true
  motion.dispatchEvent(new Event('change'))
  assert.ok(animations[1].cancelled)
  assert.equal(listening(), 0)
  swap.play()
  assert.ok(animations[2].frames.every((frame) => !frame.transform), 'new requests use only opacity')
  motion.matches = false
  swap.play()
  animations[3].onfinish()
  assert.equal(listening(), 0)
})

test('flow state machine supports waiting, cancellation, failure recovery, empty and ignores stale completions', () => {
  const seen = []
  const flow = createFlowMachine({ onChange: (s) => seen.push(s.status) })
  assert.equal(flow.snapshot().status, 'idle')
  assert.equal(flow.snapshot().busy, false)

  const a = flow.begin('Loading A')
  assert.equal(flow.snapshot().status, 'waiting')
  assert.equal(flow.snapshot().busy, true)

  // Interrupt mid-wait with a newer attempt B
  const b = flow.begin('Loading B')
  assert.equal(b.gen, a.gen + 1)
  assert.equal(flow.snapshot().interrupted, 1)
  // Stale completion from A must be ignored
  assert.equal(flow.succeed(a.gen, 'Stale A'), false)
  assert.equal(flow.snapshot().status, 'waiting')

  // B fails, user recovers and retries cleanly
  assert.equal(flow.fail(b.gen, 'Timed out'), true)
  assert.equal(flow.snapshot().status, 'error')
  assert.equal(flow.snapshot().lastError, 'Timed out')

  const c = flow.begin('Retry')
  assert.equal(flow.cancel('Never mind'), true)
  assert.equal(flow.snapshot().status, 'error')
  assert.equal(flow.succeed(c.gen, 'Late C'), false)

  flow.recover('Recovered')
  assert.equal(flow.snapshot().status, 'idle')

  flow.empty(null, 'No items')
  assert.equal(flow.snapshot().status, 'empty')
  flow.recover('Restored')
  assert.equal(flow.snapshot().status, 'idle')
  assert.ok(seen.every((st) => FLOW_STATUSES.includes(st)))
})

test('flow state machine tracks failure retries honestly and resets cycle counters cleanly', () => {
  const flow = createFlowMachine()

  // Simulated timeout on attempt 1 -> retry on attempt 2 must NEVER report firstPass === true
  const first = flow.begin('Syncing')
  assert.equal(flow.snapshot().attempt, 1)
  assert.equal(flow.fail(first.gen, 'Timed out'), true)
  assert.equal(flow.snapshot().failures, 1)
  assert.equal(flow.snapshot().lastError, 'Timed out')

  // Cancelling a retry returns to error while preserving lastError
  const abortedRetry = flow.begin('Retrying')
  assert.equal(flow.cancel('Cancelled'), true)
  assert.equal(flow.snapshot().status, 'error')
  assert.equal(flow.snapshot().lastError, 'Timed out')
  assert.equal(flow.succeed(abortedRetry.gen, 'Stale'), false)

  // Real retry succeeds -> firstPass must be false, failures >= 1
  const retry = flow.begin('Retrying again')
  assert.equal(flow.succeed(retry.gen, 'Synced'), true)
  const doneAfterRetry = flow.snapshot()
  assert.equal(doneAfterRetry.status, 'done')
  assert.equal(doneAfterRetry.firstPass, false)
  assert.equal(doneAfterRetry.failures, 1)
  assert.ok(doneAfterRetry.attempt >= 2)

  // Recover/reset starts a fresh cycle while keeping gen monotonic
  const genBeforeReset = doneAfterRetry.gen
  flow.reset()
  assert.equal(flow.snapshot().status, 'idle')
  assert.equal(flow.snapshot().attempt, 0)
  assert.equal(flow.snapshot().failures, 0)
  assert.equal(flow.snapshot().interrupted, 0)
  assert.ok(flow.snapshot().gen > genBeforeReset)

  // Clean first pass on new cycle reports firstPass === true
  const clean = flow.begin('Clean run')
  assert.equal(flow.succeed(clean.gen, 'OK'), true)
  assert.equal(flow.snapshot().firstPass, true)
  assert.equal(flow.snapshot().attempt, 1)
  assert.equal(flow.snapshot().failures, 0)
  assert.equal(flow.snapshot().interrupted, 0)
})

test('package exports familiar drawn icons and example product marks', () => {
  assert.ok(ICON_NAMES.length >= 20)
  for (const required of ['system', 'light', 'dark', 'search', 'back', 'check', 'x', 'alert', 'arrow', 'out']) {
    assert.ok(required in ICONS, required)
  }
  assert.ok(Object.keys(PRODUCT_MARKS).length >= 6)
  for (const [id, { label, summary, shapes }] of Object.entries(PRODUCT_MARKS)) {
    assert.ok(label && summary, id)
    // One family: a few solid shapes in palette colors, with the accent among them.
    assert.ok(shapes.length >= 2 && shapes.length <= 4, id)
    assert.ok(shapes.every(([, { fill }]) => /^var\(--mb-(?:ink|muted|accent)\)$/.test(fill)), id)
    assert.ok(shapes.some(([, { fill }]) => fill === 'var(--mb-accent)'), id)
  }
})

// A container stand-in: replaceChildren keeps exactly the panels it is given.
function stage() {
  return {
    children: [],
    get firstElementChild() { return this.children[0] ?? null },
    get childElementCount() { return this.children.length },
    replaceChildren(...nodes) { this.children = nodes },
  }
}
function panel(log) {
  return {
    animate(frames, options) {
      const animation = { frames, options, cancelled: false, cancel() { this.cancelled = true; this.oncancel?.() } }
      log.push(animation)
      return animation
    },
  }
}

test('reveal unmounts the outgoing panel before the incoming one settles in', () => {
  const log = []
  const box = stage()
  const swap = createSwapper(box)
  const [a, b, c] = [panel(log), panel(log), panel(log)]
  swap.reveal(a, { duration: 0 })
  assert.deepEqual(box.children, [a])
  assert.equal(log.length, 0, 'a zero duration swaps at once')
  swap.reveal(b, { direction: 1, duration: 320 })
  assert.deepEqual(box.children, [b], 'only the incoming panel is painted')
  assert.deepEqual(log[0].frames, [{ opacity: 0, transform: 'translateX(12px)' }, { opacity: 1, transform: 'none' }])
  assert.ok(log[0].frames.every((frame) => !/scale|clip/.test(JSON.stringify(frame))), 'no curtain or zoom')
  swap.reveal(b)
  assert.equal(log.length, 1, 'revealing the settling panel lets it finish')
  swap.reveal(c, { direction: -1 })
  assert.ok(log[0].cancelled, 'a new reveal interrupts the settle')
  assert.deepEqual(box.children, [c])
  assert.equal(log[1].frames[0].transform, 'translateX(-12px)')
  swap.reveal(a, { direction: 0 })
  assert.equal(log[2].frames[0].transform, 'translateY(7px)')
})

test('reveal swaps immediately under reduced motion', (t) => {
  const previous = globalThis.window
  globalThis.window = { matchMedia: () => Object.assign(new EventTarget(), { matches: true }) }
  t.after(() => { if (previous === undefined) delete globalThis.window; else globalThis.window = previous })
  const log = []
  const box = stage()
  const swap = createSwapper(box)
  const [a, b] = [panel(log), panel(log)]
  swap.reveal(a)
  swap.reveal(b)
  assert.deepEqual(box.children, [b])
  assert.equal(log.length, 0)
})
