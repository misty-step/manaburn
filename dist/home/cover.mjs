import './tools.mjs'
import { createIcon } from '/src/icons.mjs'
import { createGrains, TAU } from '/src/stage.mjs'
import { springFromRatio, stepSpring, snapSpring } from '/src/springs.mjs'

const query = new URLSearchParams(location.search)
if (!query.has('mark') || !(await import('./identity.mjs')).preview(document.querySelector('.cover h1'), query)) {
  wind()
}

// One stream travels downwind from the cloak. The landscape itself is
// the control. Tap the peaks, rider or tree to bend the same grains.
function wind() {
  const canvas = document.querySelector('#field canvas')
  const ctx = canvas.getContext('2d')
  const seeds = createGrains(1250, 27)
  const pause = document.querySelector('#pause')
  const shapes = document.querySelector('#shapes')
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  const ring = springFromRatio(36, .76)
  const sphere = springFromRatio(36, .76)
  const pull = springFromRatio(90, .75)
  const { cos, sin, sqrt, exp } = Math
  let width = canvas.clientWidth, height = canvas.clientHeight, time = 0, last, frame, paused = false, visible = true
  let pointerX = 0, pointerY = 0
  function paint(now) {
    frame = 0
    const dt = last ? Math.min((now - last) / 1000, .05) : 0
    last = now
    time += dt
    stepSpring(ring, dt)
    stepSpring(sphere, dt)
    stepSpring(pull, dt)
    ctx.clearRect(0, 0, width, height)
    const size = Math.min(width, height)
    const cx = width * .50, cy = height * .48
    const count = width < 500 ? 680 : seeds.length
    const wave = 1 - ring.x - sphere.x
    for (let i = 0; i < count; ++i) {
      const [a,b,c,d,e,k] = seeds[i]
      const u = (a + time * (.058 + .038 * b)) % 1
      const angle = TAU * a + time * .24
      const drift = sin(11 * u - time * .88 + c * 1.8)
      const spread = (d - .5) * (.04 + .54 * k ** 4)
      let x = width * (.55 - u * .54)
      let y = height * (.53 + u * (.21 * drift + spread - .2) + .022 * sin(u * 30 + b * 3 - time))
      if (wave !== 1) {
        const radius = size * (.30 + .045 * sin(4 * angle + b + time) + spread)
        const depth = sqrt(1 - (2 * b - 1) ** 2)
        x = wave * x + (ring.x + sphere.x) * cx + radius * cos(angle) * (ring.x + sphere.x * depth)
        y = wave * y + (ring.x + sphere.x) * cy + radius * (ring.x * sin(angle) + sphere.x * (2 * b - 1))
      }
      if (i % 5 === 0) {
        x = (1 - u) * width
        y = height * (.12 + e * .92 - .18 * u + .04 * drift)
      }
      const dx = x - pointerX, dy = y - pointerY
      const strength = pull.x * exp(-(dx * dx + dy * dy) / 6200)
      const r = (.52 + 1.65 * k ** 4) * Math.min(1, size / 325 + .25)
      ctx.globalAlpha = Math.min(1, u * 9, (1 - u) * 7) * (.68 + .3 * sin(time * 2 + e * TAU))
      ctx.fillStyle = e < .3 ? '#fff1aa' : e < .7 ? '#ff8720' : '#f43709'
      ctx.beginPath()
      ctx.arc(x + (dx - dy) * strength, y + (dy + dx) * strength, r, 0, TAU)
      ctx.fill()
    }
    schedule()
  }
  function schedule() {
    if (!frame && visible && !document.hidden && !paused && !calm.matches) frame = requestAnimationFrame(paint)
  }
  function update() {
    cancelAnimationFrame(frame)
    last = frame = 0
    if (paused || calm.matches) {
      for (const s of [ring,sphere,pull]) snapSpring(s,s.t)
    }
    paint(0)
  }
  function sync() {
    pause.hidden = calm.matches
    pause.setAttribute('aria-label', paused ? 'Play' : 'Pause')
    pause.replaceChildren(createIcon(paused ? 'play' : 'pause'))
    update()
  }
  new ResizeObserver(() => {
    width = canvas.clientWidth
    height = canvas.clientHeight
    const ratio = Math.min(devicePixelRatio, 2)
    canvas.width = width * ratio
    canvas.height = height * ratio
    ctx.setTransform(ratio,0,0,ratio,0,0)
    update()
  }).observe(canvas)
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule() }).observe(canvas)
  document.addEventListener('visibilitychange', schedule)
  shapes.addEventListener('pointermove', event => {
    const rect = canvas.getBoundingClientRect()
    pointerX = event.clientX - rect.left
    pointerY = event.clientY - rect.top
    pull.t = 1
  })
  shapes.addEventListener('pointerleave', () => { pull.t = 0 })
  const buttons = [...shapes.children]
  buttons.forEach((button, index) => button.addEventListener('click', () => {
    buttons.forEach(el => el.setAttribute('aria-pressed',el === button))
    ring.t = Number(index === 0)
    sphere.t = Number(index === 2)
    pull.t = 0
    update()
  }))
  pause.addEventListener('click', () => { paused = !paused; sync() })
  calm.addEventListener('change', sync)
  sync()
}
