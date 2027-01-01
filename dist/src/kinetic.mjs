/**
 * Manaburn's motion as plain arithmetic: seconds in, a position out. No DOM, no clock.
 * A live page and a film rendered frame by frame draw from the same springs, curves and
 * times, so a product and the video that explains it move alike.
 *
 *   const film = createTimeline({ fps: 30, scenes: [{ name: 'ask', seconds: 3 }, { name: 'answer', seconds: 4 }] })
 *   for (let frame = 0; frame < film.frames; frame++) draw(film.at(frame))
 */

/** How long things take, in milliseconds. The same numbers as --mb-*-time. Leaving is quicker than arriving. */
export const TIMING = Object.freeze({ tint: 120, press: 160, exit: 180, lift: 220, drawer: 280, settle: 420 })

/**
 * Three weights. None of them visibly bounces. `ratio` 1 is critical damping.
 *  press   a fingertip on a key
 *  settle  a row finding its new place, a bar reaching its new length
 *  sheet   something wide and heavy
 */
export const SPRINGS = Object.freeze({
  press: Object.freeze({ stiffness: 1400, ratio: .9 }),
  settle: Object.freeze({ stiffness: 340, ratio: .88 }),
  sheet: Object.freeze({ stiffness: 220, ratio: 1 }),
})

const unit = value => value < 0 ? 0 : value > 1 ? 1 : value

/** Where a spring released at rest has got to after `seconds`: 0 at the start, 1 once home. */
export function springAt(seconds, { stiffness, ratio } = SPRINGS.settle) {
  if (seconds <= 0) return 0
  const pull = Math.sqrt(stiffness), fade = Math.exp(-Math.min(ratio, 1) * pull * seconds)
  if (ratio >= 1) return 1 - fade * (1 + pull * seconds)
  const turn = pull * Math.sqrt(1 - ratio * ratio)
  return 1 - fade * (Math.cos(turn * seconds) + ratio * pull / turn * Math.sin(turn * seconds))
}

/** Seconds until a spring stays within `rest` of home. */
export function springSeconds(spring = SPRINGS.settle, rest = .002) {
  let last = 0
  for (let step = 1; step <= 960; step++) if (Math.abs(1 - springAt(step / 240, spring)) > rest) last = step
  return (last + 1) / 240
}

/** The same spring for CSS and Web Animations: { duration in ms, easing: 'linear(…)' }. */
export function springEasing(spring = SPRINGS.settle, points = 20) {
  const seconds = springSeconds(spring)
  const stops = Array.from({ length: points + 1 }, (_, i) => i === points ? 1 : Number(springAt(seconds * i / points, spring).toFixed(3)))
  return { duration: Math.round(seconds * 100) * 10, easing: `linear(${stops.join(', ')})` }
}

/** CSS cubic-bezier() as a function of time from 0 to 1. */
export function cubicBezier(x1, y1, x2, y2) {
  const along = (a, b, t) => ((1 - 3 * b + 3 * a) * t + (3 * b - 6 * a)) * t * t + 3 * a * t
  return time => {
    if (time <= 0 || time >= 1) return unit(time)
    let low = 0, high = 1
    for (let i = 0; i < 24; i++) { const mid = (low + high) / 2; if (along(x1, x2, mid) < time) low = mid; else high = mid }
    return along(y1, y2, (low + high) / 2)
  }
}

/** The curves behind --mb-ease-out, --mb-ease-in-out and --mb-ease-drawer. */
export const EASING = Object.freeze({
  out: cubicBezier(.23, 1, .32, 1),
  inOut: cubicBezier(.77, 0, .175, 1),
  drawer: cubicBezier(.32, .72, 0, 1),
})

/**
 * One value at one moment. `at` is when it starts moving, in seconds.
 * Pass a spring to let it run its own course, or `seconds` and `ease` for a fixed time.
 */
export function tween(now, { from = 0, to = 1, at = 0, seconds = TIMING.lift / 1000, ease = EASING.out, spring } = {}) {
  const amount = spring ? springAt(now - at, spring) : seconds > 0 ? ease(unit((now - at) / seconds)) : Number(now >= at)
  return from + (to - from) * amount
}

/**
 * A film as scenes in a row. `at(frame)` gives the scene on screen with its own clock:
 * { name, index, seconds, progress, enter, leave }. `enter` runs 0 to 1 as the scene
 * arrives and `leave` as it goes, at the drawer's and the exit's pace times `pace`.
 * A viewer needs longer than a user who just pressed something, so film defaults to 2.
 */
export function createTimeline({ fps = 30, scenes, pace = 2 }) {
  if (!(fps > 0) || !scenes?.length || scenes.some(scene => !(scene.seconds > 0))) throw new TypeError('Give a frame rate and at least one scene with a length in seconds')
  let total = 0
  const cuts = scenes.map(({ name, seconds }) => {
    const first = total
    total += Math.max(1, Math.round(seconds * fps))
    return { name, first, end: total }
  })
  const arrive = TIMING.drawer / 1000 * pace, depart = TIMING.exit / 1000 * pace
  return {
    fps, frames: total, seconds: total / fps,
    /** First frame of a named scene, to line up sound or captions. */
    frameOf: name => cuts.find(cut => cut.name === name)?.first ?? -1,
    at(frame) {
      const held = Math.min(total - 1, Math.max(0, Math.trunc(frame))), index = cuts.findIndex(cut => held < cut.end)
      const { name, first, end } = cuts[index], seconds = (held - first) / fps, length = (end - first) / fps
      return {
        name, index, seconds, progress: end - first === 1 ? 1 : (held - first) / (end - first - 1),
        enter: tween(seconds, { seconds: Math.min(arrive, length / 2), ease: EASING.drawer }),
        leave: tween(seconds, { at: Math.max(length / 2, length - depart), seconds: Math.min(depart, length / 2), ease: EASING.inOut }),
      }
    },
  }
}
