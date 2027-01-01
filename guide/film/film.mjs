// A seven-second film of one fix. Everything that moves asks kinetic.mjs where it is at this
// frame, so the film and the app share one motion. Drawing never reads a clock.
import { EASING, SPRINGS, TIMING, createTimeline, isReducedMotion, readVizTokens, springAt, tween } from '/manaburn/kit.mjs'

const W = 1280, H = 720
export const film = createTimeline({ fps: 30, scenes: [{ name: 'wrong', seconds: 2.4 }, { name: 'move', seconds: 2.4 }, { name: 'right', seconds: 2.2 }] })

const HARBORS = [['Port Askaig', 6.1, 7.1], ['Craighouse', 5.6, 6.6], ['Oban', 6.4, 6.4]]
const X = hour => 380 + (hour - 4) * 200, clock = hour => `${Math.floor(hour)}:${String(Math.round(hour % 1 * 60)).padStart(2, '0')}`

export function drawFilm(canvas, frame) {
  const pen = canvas.getContext('2d'), scene = film.at(frame), color = readVizTokens(canvas), css = getComputedStyle(canvas), fonts = { sans: css.getPropertyValue('--mb-sans'), mono: css.getPropertyValue('--mb-mono') }
  const words = (text, x, y, { size = 36, weight = 400, face = 'sans', fill = color.ink, align = 'left', show = 1 } = {}) => {
    pen.globalAlpha = show; pen.fillStyle = fill; pen.textAlign = align; pen.font = `${weight} ${size}px ${fonts[face]}`; pen.fillText(text, x, y); pen.globalAlpha = 1
  }
  const paper = getComputedStyle(document.documentElement).backgroundColor
  pen.fillStyle = paper
  pen.fillRect(0, 0, W, H)

  // The headline is the only thing that changes with the scene.
  const headline = { wrong: 'Two harbors were an hour early', move: 'Count the clock change once', right: 'Now they match the pier gauge' }[scene.name]
  const shown = scene.enter * (scene.index === 2 ? 1 : 1 - scene.leave)
  words(headline, 80, 142 + (1 - scene.enter) * 18, { size: 60, weight: 500, show: shown })

  const since = frame / film.fps, moved = film.frameOf('move') / film.fps + .35
  for (let hour = 4; hour <= 8; hour++) {
    pen.fillStyle = color.wire; pen.fillRect(X(hour), 250, 1.5, 330)
    words(hour + ':00', X(hour), 632, { size: 32, face: 'mono', fill: color.labelMuted, align: 'center' })
  }
  HARBORS.forEach(([name, before, after], i) => {
    const y = 310 + i * 100, wrong = before !== after, at = moved + i * .12
    // Each bar arrives on the drawer curve, then settles on the same spring as a live row.
    const grown = tween(since, { at: .1 + i * .08, seconds: TIMING.drawer / 1000 * 2, ease: EASING.drawer }), hour = before + (after - before) * springAt(since - at, { ...SPRINGS.settle, stiffness: SPRINGS.settle.stiffness / 4 })
    const fixed = tween(since, { at, seconds: .4 })
    words(name, 80, y + 12, { show: grown })
    pen.fillStyle = color.primary; pen.fillRect(X(4), y - 12, (X(hour) - X(4)) * grown, 24)
    if (wrong && fixed < 1) { pen.globalAlpha = (1 - fixed) * grown; pen.fillStyle = color.caution; pen.fillRect(X(4), y - 12, (X(hour) - X(4)) * grown, 24); pen.globalAlpha = 1 }
    // The value keeps its own patch of paper, so no gridline runs through a digit.
    const edge = X(4) + (X(hour) - X(4)) * grown
    pen.globalAlpha = grown; pen.fillStyle = paper; pen.fillRect(edge + 8, y - 20, 100, 40); pen.globalAlpha = 1
    words(clock(hour), edge + 16, y + 12, { size: 34, weight: 500, face: 'mono', show: grown })
  })
}

/** Canvas words need their faces loaded first. */
export const filmFonts = () => Promise.all(['500 60px "IBM Plex Sans"', '400 36px "IBM Plex Sans"', '400 32px "IBM Plex Mono"', '500 34px "IBM Plex Mono"'].map(font => document.fonts.load(font)))

/** Play it live, once, and rest on the last frame. Reduced motion goes straight there. */
export function playFilm(canvas) {
  const begun = performance.now(), last = film.frames - 1
  let next = 0
  const step = now => {
    const frame = isReducedMotion(canvas) ? last : Math.min(last, Math.max(0, Math.floor((now - begun) / 1000 * film.fps)))
    drawFilm(canvas, frame)
    next = frame < last ? requestAnimationFrame(step) : 0
  }
  next = requestAnimationFrame(step)
  return () => cancelAnimationFrame(next)
}
