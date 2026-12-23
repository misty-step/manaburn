/**
 * Living glyphs: one symbol, a few hundred to two thousand grains of ink, always in
 * motion. The first is Cantrip's voice signal. The rest are water and the things that
 * move like it. Grains lean away from a hand, ring when pressed and flow from one
 * glyph into the next.
 *
 *   const glyph = mountGlyph(canvas, { form: 'signal' })
 *   glyph.set({ energy: .9 })        // 0 at rest to 1 at full voice
 *   glyph.set({ form: 'caustic' })   // every grain finds its new place
 *   mountGlyph(canvas, { form: 'cup', sound })   // sound from sound.mjs, silent until asked
 *
 * Each form is a pure function of grain, time and energy, so a still frame is the
 * composed glyph. Reduced motion shows that frame.
 */
const TAU = Math.PI * 2
const clamp = (v, a, b) => v < a ? a : v > b ? b : v
const fract = v => v - Math.floor(v)
const ease = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
const { sin, cos, sqrt, abs, exp, hypot } = Math

/* o = [x, y, size, ink]. x runs -A to A where A is width / height, y -1 to 1 downward.
   s = six random numbers belonging to this grain. e = energy. */
const PLACE = {
  signal(o, i, s, t, e, A) {
    const k = i % 3, p = s[0] + t * (.068 + s[1] * .067), x = 2 * fract(p) - 1, a = 1 - x * x, lift = (s[2] + s[3] + s[4] - 1.5) * 10
    const trace = k === 0 ? sin(8.4 * x - 1.8 * t + .45 * sin(t + 7 * x)) : k === 1 ? .85 * cos(6.2 * x + 1.4 * t) : .57 * sin(1.4 * t + 7 * x + 4.2)
    const wake = sin(6 * x - 1.45 * t + k) * a
    o[0] = (x * .93 + wake * (.09 + lift * .007)) * A
    o[1] = a * (.72 * (7 + 10 * e) * trace + wake * 4.2 + lift * (.34 + .65 * abs(wake))) / 21
    o[2] = (.3 + s[5] ** 3 * .95) * Math.min(1, a * 2.4) * (.95 + .35 * cos(x * 11 - t * 3.2)); o[3] = k
  },
  eddy(o, i, s, t, e) {
    const r = sqrt(fract(s[0] - t * (.018 + .03 * e))), arm = i % 3, a = arm * TAU / 3 + 3.9 * (1 - r) ** 1.4 * 2.1 + t * (.3 + .3 * e) + (s[1] + s[2] - 1) * (.42 + .5 * r)
    o[0] = r * .94 * cos(a); o[1] = r * .94 * sin(a); o[2] = (.35 + .8 * s[3] ** 2) * ease(0, .1, r) * ease(1, .9, r) * (1.25 - .5 * r); o[3] = arm === 1 ? 1 : arm === 2 && s[4] > .4 ? 2 : 0
  },
  tide(o, i, s, t, e) {
    const row = i % 9, v = (row - 4) / 4.6, x = fract(s[0] + t * (.02 + .012 * (row % 3))) * 2 - 1, reach = sqrt(1 - v * v)
    const lap = sin(x * 4.4 * reach + t * (.9 + .5 * e) + row * .9) * (.045 + .075 * e) + sin(x * 9 - t * 1.3 + row) * .02
    o[0] = x * reach * .95; o[1] = v * .9 + lap * (1 - x * x * .6) + (s[1] - .5) * .035; o[2] = (.35 + .65 * s[2] ** 2) * ease(1, .84, abs(x)) * (1 + lap * 3); o[3] = row === 3 ? 1 : row > 5 ? 2 : 0
  },
  confluence(o, i, s, t, e, A) {
    const side = i % 2 ? 1 : -1, x = 2 * fract(s[0] + t * (.05 + .035 * s[1] + .03 * e)) - 1, join = ease(-.62, .22, x)
    const lane = (s[2] + s[3] - 1) * (.17 + .06 * join)
    const weave = side * sin(7 * x - 2.1 * t) * .13 * join * (.6 + e * .7)
    o[0] = x * .95 * A; o[1] = side * .62 * (1 - join) + weave + lane + sin(3 * x + t * .7) * .06; o[2] = (.35 + .75 * s[4] ** 2) * ease(1, .86, abs(x)); o[3] = side > 0 ? 1 : s[5] > .8 ? 2 : 0
  },
  shoal(o, i, s, t, e) {
    const u = s[0], q = t * (.55 + .2 * e) - u * 2.5, at = w => [.7 * sin(w + .4), .6 * sin(2 * w)], [x, y] = at(q), [a, b] = at(q + .02), len = hypot(a - x, b - y) || 1
    const girth = .3 * (s[1] + s[2] - 1) * sqrt(u + .02) * (1.12 - u) * 2 + .05 * sin(9 * u - 5 * t) * u
    o[0] = x - (b - y) / len * girth; o[1] = y + (a - x) / len * girth; o[2] = (.45 + .6 * s[3]) * (1.1 - .6 * u); o[3] = i % 7 === 0 ? 1 : i % 5 === 0 ? 2 : 0
  },
  delta(o, i, s, t, e, A) {
    const x = 2 * fract(s[0] + t * (.045 + .03 * s[1] + .03 * e)) - 1; let y = .1 * sin(3.2 * x + t * .5) * (1 - ease(-.4, .6, x) * .6)
    y += (i & 1 ? 1 : -1) * .42 * ease(-.62, .3, x) + (i & 2 ? 1 : -1) * .21 * ease(-.08, .66, x) + (i & 4 ? 1 : -1) * .1 * ease(.36, .98, x)
    o[0] = x * .95 * A; o[1] = y + (s[2] + s[3] - 1) * (.15 - .11 * ease(-.9, .8, x)) + .02 * sin(14 * x - 3 * t + i % 8); o[2] = (.35 + .7 * s[4] ** 2) * ease(1, .88, abs(x)); o[3] = (i & 7) === 5 ? 1 : (i & 7) === 2 ? 2 : 0
  },
  // Light through moving water. Each grain is a ray bent by the slope of the surface; where the bend folds, they crowd.
  caustic(o, i, s, t, e, A) {
    const u = (s[0] * 2.2 - 1.1) * A, v = s[1] * 2.2 - 1.1, k = .0145 + .006 * e; let gx = 0, gy = 0, xx = 0, yy = 0, xy = 0
    for (let n = 0; n < 5; n++) {
      const a = 1.3 * n + .5 + .1 * sin(t * .13 + n), f = 3.6 + n * 1.35, X = f * cos(a), Y = f * sin(a), ph = X * u + Y * v + t * (.5 + .13 * n) + n * 1.7, h = .95 / (1 + n * .34)
      const c = cos(ph) * h, z = -sin(ph) * h; gx += c * X; gy += c * Y; xx += z * X * X; yy += z * Y * Y; xy += z * X * Y
    }
    const x = u + k * gx, y = v + k * gy, bright = 1 / (.16 + abs((1 + k * xx) * (1 + k * yy) - k * k * xy * xy)), edge = A > 1.3 ? ease(1.04, .8, abs(y)) * ease(1.02, .86, abs(x / A)) : ease(1, .82, hypot(x, y))
    o[0] = x; o[1] = y; o[2] = clamp(.1 + bright * .3, 0, 1.15) * edge; o[3] = bright > 2.7 ? 1 : bright < .8 ? 2 : 0
  },
  // The bright curve on the floor of a cup. Parallel rays reflect once off a round wall.
  cup(o, i, s, t, e) {
    const from = -.9 + .5 * sin(t * .22), b = (s[0] * 2 - 1) * 1.5, a = from + b, px = cos(a), py = sin(a), dot = cos(b)
    const rx = cos(from) - 2 * dot * px, ry = sin(from) - 2 * dot * py, tight = i % 10 < 7
    const far = tight ? dot * (.5 + (s[1] - .5) * (s[2] * .5 + .05) * (.7 + e)) : s[1] * 2 * dot, rim = i % 10 === 9
    if (rim) { const w = s[1] * TAU + t * .05; o[0] = .93 * cos(w); o[1] = .93 * sin(w); o[2] = .3 + .3 * s[2]; o[3] = 0; return }
    o[0] = .9 * (px + rx * far); o[1] = .9 * (py + ry * far); o[2] = tight ? .5 + .6 * s[3] : .3; o[3] = tight ? s[4] > .22 ? 1 : 0 : 2
  },
  // A drop bends falling light to a point and lets it go again. Each ink bends a little differently.
  drop(o, i, s, t, e) {
    const k = i % 3, x0 = (s[0] * 2 - 1) * .72, y = fract(s[1] + t * (.07 + .05 * e)) * 2 - 1, lens = -.3, focus = .22 + .09 * sin(t * .6) - .3 * x0 * x0 + (k - 1) * .07
    if (i % 6 === 5) { const w = s[2] * TAU; o[0] = .8 * cos(w); o[1] = lens + (.17 + .02 * sin(t * 1.4 + 3 * w)) * sin(w) * (1 - .25 * cos(w) ** 2); o[2] = .4 + .4 * s[3]; o[3] = 0; return }
    o[0] = y < lens ? x0 : x0 * (focus - y) / (focus - lens) * (y > focus ? .55 : 1); o[0] = clamp(o[0], -1.1, 1.1); o[1] = y * .96; const crowd = clamp(.4 / (.12 + abs(y - focus)), .5, 1.7)
    o[2] = (.3 + .4 * s[4]) * (y < lens ? .8 : crowd) * ease(1, .8, abs(y)); o[3] = y < lens ? 0 : k
  },
  murmur(o, i, s, t, e) {
    const a = s[0] * TAU, z = s[1] * 2 - 1, r = sqrt(1 - z * z) * s[2] ** .4, w = t * (.45 + .3 * e) + z, X = r * cos(a + w), Y = z * .8, Z = r * sin(a + w)
    o[0] = X * .74 + .26 * sin(2.3 * Y + t * .8); o[1] = Y * .56 + .3 * sin(2.4 * X - t) + .1 * Z; o[2] = (.28 + .7 * s[3] ** 2) * (1 + .4 * Z); o[3] = Z > .55 ? 1 : Z < -.6 ? 2 : 0
  },
  kelp(o, i, s, t, e) {
    const k = i % 7, tall = [1.2, 1.62, 1.05, 1.8, 1.36, 1.68, 1.1][k], h = s[1] ** .8, sway = h * h * (.15 + .16 * e) * sin(t * .9 + k * .7 - h * 2.6) + .05 * sin(t * .4)
    const leaf = i % 3 ? sin(Math.PI * fract(h * tall * 5)) * (s[2] - .1) * .13 * (fract(h * tall * 2.5) > .5 ? 1 : -1) : (s[2] - .5) * .02
    o[0] = (k - 3) * .235 + sway + leaf; o[1] = .95 - h * tall - abs(leaf) * .5; o[2] = (.4 + .6 * s[3]) * ease(1.02, .9, h); o[3] = k === 3 ? 1 : k % 2 ? 2 : 0
  },
  bell(o, i, s, t, e) {
    const beat = .5 + .5 * sin(t * (1.3 + .9 * e) + .6 * sin(t * (1.3 + .9 * e))), wide = .5 + .13 * (1 - beat), up = -.26 - .1 * beat
    if (i % 5 < 3) {
      const a = Math.PI * (1 + s[0]), shell = i % 5 === 0 ? 1 : sqrt(s[1]), rib = .94 + .06 * abs(cos(a * 7))
      o[0] = cos(a) * wide * shell * rib; o[1] = up + sin(a) * (.5 + .08 * beat) * shell + .05 * cos(a * 9) * ease(.9, 1, shell) * ease(.3, 0, -sin(a)); o[2] = i % 5 === 0 ? .7 + .3 * s[2] : .3 + .3 * s[2]; o[3] = shell < .42 ? 1 : 0; return
    }
    const k = i % 8, h = s[1], lag = t * 2 - h * 3.4; o[0] = (k - 3.5) / 4 * wide * (1 - .35 * h) + .11 * h * sin(lag + k * .5); o[1] = up + h * (k % 3 ? 1.12 : .72); o[2] = (.75 - .5 * h) * (.6 + .5 * s[2]); o[3] = k % 3 ? 2 : 1
  },
}

const entry = (family, label, motion, meaning, step) => Object.freeze({ family, label, motion, meaning, step })
/** Families: a voice, currents, caustics, and living things. `step` is where each sits on the scale. */
export const GLYPHS = Object.freeze({
  signal: entry('current', 'Signal', 'Three strands braid as they travel', 'Listening', 0),
  tide: entry('current', 'Tide', 'Nine lines lap past each other', 'Saved and settled', 1),
  eddy: entry('current', 'Eddy', 'Three arms wind inward', 'Working', 2),
  confluence: entry('current', 'Confluence', 'Two streams weave into one', 'Merging', 3),
  delta: entry('current', 'Delta', 'One river splits three times', 'Sending to many', 4),
  caustic: entry('caustic', 'Caustic', 'Light folds through moving water', 'Thinking', 5),
  cup: entry('caustic', 'Cup', 'Rays gather on the floor of a cup', 'Focusing', 6),
  drop: entry('caustic', 'Drop', 'A drop pulls falling light to a point', 'Refining', 7),
  shoal: entry('living', 'Shoal', 'One body turns through its own wake', 'Following', 8),
  murmur: entry('living', 'Murmur', 'A flock folds over itself', 'Gathering people', 9),
  kelp: entry('living', 'Kelp', 'Seven fronds lean with the swell', 'Growing', 10),
  bell: entry('living', 'Bell', 'A bell pulses and trails behind', 'Waiting', 11),
})
export const GLYPH_FORMS = Object.freeze(Object.keys(GLYPHS))
const known = form => { if (!Object.hasOwn(PLACE, form)) throw new RangeError(`Unknown Manaburn glyph: ${form}`); return form }

function random(seed) { let s = seed; return () => { s = s * 16807 % 2147483647; return s / 2147483647 } }
export function createGrains(count, seed = 11) {
  const next = random(seed); for (let i = 0; i < 20; i++) next()
  return Array.from({ length: count }, () => Float64Array.from({ length: 6 }, next))
}
/** Where grain `i` of a form sits at time `t`: x, y, size and ink (0 to 2). */
export function placeGrain(form, i, seeds, t, energy = .5, aspect = 1, out = [0, 0, 0, 0]) { PLACE[known(form)](out, i, seeds, t, energy, aspect); return out }

const STILL = 7.3, MORPH = .9
export function mountGlyph(canvas, { form = 'signal', energy = .35, count, label = '', sound = null, interactive = true, tempo = 1 } = {}) {
  known(form)
  const doc = canvas.ownerDocument, win = doc.defaultView, life = new win.AbortController(), { signal } = life, g = canvas.getContext('2d')
  const reduced = win.matchMedia('(prefers-reduced-motion: reduce)')
  let W = 0, H = 0, D = 1, n = 0, grains = [], push = new Float32Array(0), inks = ['#000', '#000', '#000'], raf = 0, last = 0, seen = false, clock = STILL, stir = 0
  let from = form, morph = 1, rings = [], hand = null, hot = false, walked = 0
  canvas.classList.add('mb-glyph')
  if (label) { canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', label) } else canvas.setAttribute('aria-hidden', 'true')
  const a = [0, 0, 0, 0], b = [0, 0, 0, 0]

  function draw(dt) {
    if (!n) return
    const still = reduced.matches, R = Math.min(W, H) / 2, A = W > H * 1.3 ? W / H : 1, X = W / 2, Y = H / 2, power = clamp(energy + stir, 0, 1), grain = clamp(R * .0145, .95, 2.3)
    if (!still) { clock += dt * tempo * (.6 + .8 * power); stir *= exp(-dt * 1.6); morph = Math.min(1, morph + dt / MORPH) }
    for (const ring of rings) ring.t += dt
    rings = rings.filter(ring => ring.t < 1.1)
    const paths = [new win.Path2D(), new win.Path2D(), new win.Path2D()], reach = Math.max(34, R * .5), moving = hand && hand.vx * hand.vx + hand.vy * hand.vy > 4
    let warm = false
    for (let i = 0, j = 0; i < n; i++, j += 4) {
      PLACE[form](a, i, grains[i], still ? STILL : clock, power, A)
      if (morph < 1) {
        // Grains leave in their own time, so one shape pours into the next.
        const m = ease(0, 1, clamp(morph * 1.7 - grains[i][5] * .7, 0, 1)), swirl = sin(m * Math.PI) * .18 * (grains[i][4] - .5)
        PLACE[from](b, i, grains[i], clock, power, A)
        a[0] = b[0] + (a[0] - b[0]) * m + swirl; a[1] = b[1] + (a[1] - b[1]) * m - swirl * .6; a[2] = b[2] + (a[2] - b[2]) * m; if (m < .5) a[3] = b[3]
      }
      let x = X + a[0] * R * .96, y = Y + a[1] * R * .96
      if (!still && (hot || moving || rings.length)) {
        let px = push[j], py = push[j + 1], vx = push[j + 2], vy = push[j + 3]
        if (hand) {
          const dx = x + px - hand.x, dy = y + py - hand.y, d2 = (dx * dx + dy * dy) / (reach * reach)
          if (d2 < 4) { const f = exp(-d2 * 2.6), d = hypot(dx, dy) + 6; vx += (hand.vx * 3.4 + dx / d * 210) * f * dt * 4; vy += (hand.vy * 3.4 + dy / d * 210) * f * dt * 4 }
        }
        for (const ring of rings) { const dx = x - ring.x, dy = y - ring.y, d = hypot(dx, dy) + .01, q = (d - ring.t * R * 2.3) / (R * .16); if (q > -3 && q < 3) { const f = exp(-q * q) * exp(-ring.t * 2.4) * 2600 * dt * (R / 160 + .35); vx += dx / d * f; vy += dy / d * f } }
        vx += (-px * 62 - vx * 8.5) * dt; vy += (-py * 62 - vy * 8.5) * dt; px += vx * dt; py += vy * dt
        push[j] = px; push[j + 1] = py; push[j + 2] = vx; push[j + 3] = vy; if (abs(px) + abs(py) > .12) warm = true
        x += px; y += py
      }
      const r = a[2] * grain
      if (r > .14) { const path = paths[a[3]]; path.moveTo(x + r, y); path.arc(x, y, r, 0, TAU) }
    }
    hot = warm || rings.length > 0 || Boolean(hand)
    if (hand) { hand.vx *= exp(-dt * 14); hand.vy *= exp(-dt * 14) }
    g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, W, H)
    paths.forEach((path, k) => { g.fillStyle = inks[k]; g.fill(path) })
  }
  function frame(now) {
    raf = 0; if (signal.aborted) return
    draw(last ? Math.min(.04, (now - last) / 1000) : 1 / 60); last = now
    if (seen && !reduced.matches && !doc.hidden) raf = win.requestAnimationFrame(frame); else last = 0
  }
  const wake = () => { if (!raf && !signal.aborted) raf = win.requestAnimationFrame(frame) }
  function recolor() { const now = win.getComputedStyle(canvas); inks = [now.color, now.outlineColor, now.textDecorationColor]; wake() }
  function resize() {
    W = canvas.clientWidth; H = canvas.clientHeight; if (!W || !H) return
    D = Math.min(2, win.devicePixelRatio || 1); canvas.width = Math.round(W * D); canvas.height = Math.round(H * D)
    n = count ?? Math.round(clamp(W * H / 42, 260, 2100)); if (n > grains.length) grains = createGrains(n); if (push.length !== n * 4) push = new Float32Array(n * 4)
    draw(0); wake()
  }
  const sizes = new win.ResizeObserver(resize), themes = new win.MutationObserver(recolor), views = new win.IntersectionObserver(([entry]) => { seen = entry.isIntersecting; if (seen) wake() }, { rootMargin: '80px' })
  sizes.observe(canvas); views.observe(canvas)
  themes.observe(doc.documentElement, { attributes: true, attributeFilter: ['data-mb-theme', 'data-mb-palette', 'data-register', 'data-mb-dye', 'class'] })
  win.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', recolor, { signal }); reduced.addEventListener('change', wake, { signal }); doc.addEventListener('visibilitychange', wake, { signal })

  const at = event => { const box = canvas.getBoundingClientRect(); return [event.clientX - box.left, event.clientY - box.top] }
  // Left to right pans, top to bottom is high to low, so a hand can find the same note twice.
  const note = (x, y, v) => { const step = GLYPHS[form].step % 5 + Math.round((1 - y / H) * 5); return { i: step, v, pan: x / W * 1.4 - .7 } }
  function poke(x = W / 2, y = H / 2, power = 1) {
    if (!reduced.matches) { rings.push({ x, y, t: 0 }); if (rings.length > 4) rings.shift(); stir = Math.min(1, stir + .5 * power); hot = true; wake() }
    sound?.play('tap', note(x, y, .55 * power))
  }
  if (interactive) {
    canvas.addEventListener('pointermove', event => {
      const [x, y] = at(event), dt = Math.max(.008, ((event.timeStamp - (hand?.at ?? event.timeStamp - 16)) / 1000)), dx = hand ? x - hand.x : 0, dy = hand ? y - hand.y : 0
      hand = { x, y, vx: clamp(dx / dt, -900, 900) * .06, vy: clamp(dy / dt, -900, 900) * .06, at: event.timeStamp }
      const step = hypot(dx, dy); if (!reduced.matches) stir = Math.min(.7, stir + step / R0() * .1)
      walked += step
      if (sound?.on && step) { sound.flow(clamp(step / dt / 1400, 0, .9), { pan: x / W * 1.4 - .7, tone: 1 - y / H }); if (walked > R0() * .42) { walked = 0; sound.play('tap', { ...note(x, y, .16), tick: true }) } }
      wake()
    }, { signal })
    for (const type of ['pointerleave', 'pointercancel']) canvas.addEventListener(type, () => { hand = null }, { signal })
    canvas.addEventListener('pointerdown', event => poke(...at(event)), { signal })
  }
  const R0 = () => Math.min(W, H) / 2 || 1
  recolor(); resize()
  return {
    get form() { return form },
    get energy() { return energy },
    /** Change the glyph or its energy at any moment, even mid-flight. */
    set(next = {}) {
      if (next.form !== undefined && known(next.form) !== form) { from = morph < .5 ? from : form; form = next.form; morph = reduced.matches ? 1 : 0 }
      if (typeof next.energy === 'number' && Number.isFinite(next.energy)) energy = clamp(next.energy, 0, 1)
      wake()
    },
    poke, recolor,
    destroy() { life.abort(); win.cancelAnimationFrame(raf); sizes.disconnect(); themes.disconnect(); views.disconnect() },
  }
}
