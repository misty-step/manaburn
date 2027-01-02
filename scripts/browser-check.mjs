// Real-browser behaviour check for the site, with no dependencies.
// Starts the preview (or takes a URL), drives Chrome over the DevTools
// protocol and fails on any promise unit tests cannot see:
//   site     five public destinations, live controls, keyboard focus, motion, resizing, docs
//   pages    every page shares its heading, side, bar and paper; no bar covers the ending; the front page and old links
//   craft    flip letters, drag the ink, tune nine values, hear and mute real output, pass the craft checks and fail them flattened
//   room     hover, focus and press everything on every page, in every library component and in open menus and dialogs: each highlight clears its words
//   laws     measure layout, keyboard access, multiple choices and stationary overlays
//   table    gliding sort, bounded live-guide resize, shift-range select, gliding focus ring and zero-jump expand
//   loading  enter Components and Motion over a cold, throttled connection and check visual stability
//   playground  cross-route search, width, edit restoration, inline table and toast controls
//   catalog  every public example and control in both themes and widths (optional CATALOG_SHOTS directory)
//   library  navigate, remix, tune and share live examples and prints
//   controls tuning panel navigation, exports, footer, keyboard focus, landscape and live motion changes
//   footers the shared nav and ending on every reading page, in both themes, and the way back to top
//   render   every setting visibly changes the page or field (static frames under reduced motion)
//   motion   springs paint frames and tune differently; lens and ripple follow strength and reach
//   state    compare keeps task state; reload keeps design and theme; live OS theme follows System
//   navigation library specimens for the pill bar, capsule, drawer and route shell
//   overlays the select (keys, typeahead, check, change events) and forgiving menus (origin, safe triangle, chaining, reduced motion)
//   play     ambient dot field paints, answers the pointer and rests under reduced motion; tactile quiz pops, shakes and sparks
//   shell    registers repaint the skin; the shared footer stays below the fold at 1440, 1280 and 390
//   print    /portal/ redirects to the library print study; processes, forces, subjects; rapid swaps never stack
//   links    a v2 link and a first-preview link reopen their view and design in a fresh profile
//   palettes drag a pot, recolor and remember it on another page, Light beside Dark, audit, moved colors, links, undo, house colors
//   glyphs   stroke and pour living glyphs, stay silent until asked, rest under reduced motion, three page-sized fields
//   calm      follow changes in quiet areas even without resizing or scrolling
//   viz       interactive WebGL2 stage and inline chat card, phone DPR, reduced motion and context loss
//   activity  Ember, Current and Orbit at all preview sizes, state changes, live theme and motion preferences
//   particles every form shows its data, says it in words, sleeps when settled, unseen or told to, and wears another palette
//   fit      1280 and 390 wide, Light and Dark, every view: 0px overflow, 44px targets, extremes
//   edges    four unreadable colors: every word and every field edge on every page still clears its floor, as the checker says
//   contrast every accent preset, both themes: text meets 4.5:1 (3:1 large)
// and always: no console, CSP or page errors.
//   npm run check:browser [-- <url>]   HEADED=1 opens a visible Chrome   ONLY=render,links,…
// It starts only on a Boat box, so it never takes over the computer someone is working on.
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { inflateSync } from 'node:zlib'

// Boat writes this file on every box. BOAT_ID would not do: Boat's own docs have people set it on their computers.
const args = process.argv.slice(2)
if (!existsSync('/etc/ascii/identity/vm') && !args.includes('--on-this-computer')) {
  console.error(`The browser check did not start: this computer is not a Boat box, and the check opens Chrome.

Run it on a new box, from the root of this checkout:
  boat run --push . -- npm run check:browser

Put settings before the --, for example: boat run --push . -e ONLY=links -- npm run check:browser

Agents: stop here. Only the person who owns this computer may allow it, one run at a time:
  npm run check:browser -- --on-this-computer`)
  process.exit(1)
}

function decodePngPixels(buf) {
  let pos = 8
  let width = 0
  let height = 0
  let colorType = 0
  const idats = []
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos)
    const type = buf.toString('ascii', pos + 4, pos + 8)
    const data = buf.subarray(pos + 8, pos + 8 + len)
    if (type === 'IHDR') {
      width = data.readUInt32BE(0)
      height = data.readUInt32BE(4)
      colorType = data[9]
    } else if (type === 'IDAT') idats.push(data)
    else if (type === 'IEND') break
    pos += 12 + len
  }
  const bpp = colorType === 6 ? 4 : 3
  const raw = inflateSync(Buffer.concat(idats))
  const stride = width * bpp
  const out = Buffer.alloc(height * stride)
  for (let y = 0; y < height; y++) {
    const f = raw[y * (stride + 1)]
    const rowIn = y * (stride + 1) + 1
    const rowOut = y * stride
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? out[rowOut + x - bpp] : 0
      const b = y > 0 ? out[rowOut - stride + x] : 0
      const c = x >= bpp && y > 0 ? out[rowOut - stride + x - bpp] : 0
      let recon = raw[rowIn + x]
      if (f === 1) recon = (recon + a) & 255
      else if (f === 2) recon = (recon + b) & 255
      else if (f === 3) recon = (recon + ((a + b) >> 1)) & 255
      else if (f === 4) {
        const p = a + b - c
        const pa = Math.abs(p - a)
        const pb = Math.abs(p - b)
        const pc = Math.abs(p - c)
        recon = (recon + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 255
      }
      out[rowOut + x] = recon
    }
  }
  return { width, height, bpp, data: out }
}

function diffPngBelowY(pngA, pngB, yStart) {
  const a = decodePngPixels(pngA)
  const b = decodePngPixels(pngB)
  let changed = 0
  for (let y = yStart; y < a.height; y++) {
    for (let x = 0; x < a.width; x++) {
      const i = (y * a.width + x) * a.bpp
      if (a.data[i] !== b.data[i] || a.data[i + 1] !== b.data[i + 1] || a.data[i + 2] !== b.data[i + 2]) changed++
    }
  }
  return changed
}

const root = fileURLToPath(new URL('../', import.meta.url))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const children = []
const profile = mkdtempSync(join(tmpdir(), 'manaburn-chrome-'))
let cleaned = false
const cleanup = () => {
  if (cleaned) return
  cleaned = true
  for (const child of children) child.kill()
  try { rmSync(profile, { recursive: true, force: true, maxRetries: 5 }) } catch {}
}
process.on('exit', cleanup)
async function waitFor(fn, what, ms = 20000) {
  const end = Date.now() + ms
  for (;;) {
    try { const v = await fn(); if (v) return v } catch {}
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}`)
    await sleep(100)
  }
}

const preview = args.find((arg) => arg !== '--on-this-computer')
let url = preview
if (!url) {
  const port = 4300 + Math.floor(Math.random() * 500)
  children.push(spawn(process.execPath, [join(root, 'scripts/serve.mjs')], { env: { ...process.env, PORT: String(port) }, stdio: 'ignore' }))
  url = `http://127.0.0.1:${port}/`
  await waitFor(() => fetch(url).then((r) => r.ok), 'the preview server')
}
// The journeys append relative routes, even when given a bare HTTPS origin.
url = url.replace(/[?#].*$/, '').replace(/\/?$/, '/')
const cdpPort = 9500 + Math.floor(Math.random() * 400)
children.push(spawn(process.env.CHROME ?? 'google-chrome', [
  '--user-agent=Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 MistyStep-QA/1.0',
  ...(process.env.HEADED ? [] : ['--headless=new']),
  `--remote-debugging-port=${cdpPort}`, `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check',
  '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1300,1000', 'about:blank',
], { stdio: 'ignore' }))
const { webSocketDebuggerUrl } = await waitFor(async () => (await fetch(`http://127.0.0.1:${cdpPort}/json/version`)).json(), 'Chrome')
const ws = new WebSocket(webSocketDebuggerUrl)
await new Promise((r) => ws.addEventListener('open', r, { once: true }))
let seq = 0
const pending = new Map()
const problems = []
const createdTargets = []
ws.addEventListener('message', ({ data }) => {
  const m = JSON.parse(data)
  if (m.id) {
    const p = pending.get(m.id)
    pending.delete(m.id)
    m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result)
    return
  }
  if (m.method === 'Target.targetCreated' && m.params.targetInfo?.type === 'page') {
    createdTargets.push({ ...m.params.targetInfo })
    return
  }
  if (m.method === 'Target.targetInfoChanged' && m.params.targetInfo?.type === 'page') {
    const existing = createdTargets.find((item) => item.targetId === m.params.targetInfo.targetId)
    if (existing) Object.assign(existing, m.params.targetInfo)
    return
  }
  const where = m.sessionId ? sessions.get(m.sessionId) ?? '' : ''
  if (m.method === 'Runtime.exceptionThrown') problems.push(`${where} page exception: ${m.params.exceptionDetails.exception?.description}`)
  else if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning', 'assert'].includes(m.params.type)) problems.push(`${where} console ${m.params.type}: ${JSON.stringify(m.params.args.map((a) => a.value ?? a.description))}`)
  else if (m.method === 'Log.entryAdded' && ['error', 'warning'].includes(m.params.entry.level)) problems.push(`${where} log: ${m.params.entry.url ? new URL(m.params.entry.url, url).pathname : ""} ${m.params.entry.text}`)
})
const sessions = new Map()
const raw = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
  const n = ++seq
  pending.set(n, { resolve, reject })
  ws.send(JSON.stringify({ id: n, method, params, sessionId }))
})
await raw('Target.setDiscoverTargets', { discover: true })

// A tab in its own browser context (fresh storage) unless `context` is shared.
async function tab(name, { w = 1280, h = 900, dark = false, reduced = false, context } = {}) {
  const ownsContext = !context
  const browserContextId = context ?? (await raw('Target.createBrowserContext')).browserContextId
  const { targetId } = await raw('Target.createTarget', { url: 'about:blank', browserContextId })
  const { sessionId } = await raw('Target.attachToTarget', { targetId, flatten: true })
  sessions.set(sessionId, name)
  const send = (method, params) => raw(method, params, sessionId)
  await send('Runtime.enable')
  await send('Log.enable')
  await send('Page.enable')
  // Chrome can create a background window for an isolated profile. Its
  // requestAnimationFrame and the visibility-aware field would both be paused.
  await send('Page.bringToFront')
  const t = {
    context: browserContextId,
    targetId,
    send,
    async close() {
      sessions.delete(sessionId)
      if (ownsContext) await raw('Target.disposeBrowserContext', { browserContextId }).catch(() => {})
      else await raw('Target.closeTarget', { targetId }).catch(() => {})
    },
    async size(width, height) { await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 }) },
    async media(d, r) { await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: d ? 'dark' : 'light' }, { name: 'prefers-reduced-motion', value: r ? 'reduce' : 'no-preference' }] }) },
    async ev(expression) {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true })
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
      return r.result.value
    },
    async open(hash = '#kit') {
      await send('Page.navigate', { url: url + 'tune/' + hash })
      await waitFor(() => t.ev(`document.readyState === 'complete' && !!document.querySelector('.kp-view')`), 'the page tuner')
      await t.ev(`document.getElementById('tuner').dataset.panel === 'open' || document.getElementById('toggle').click()`)
      await sleep(100)
      await t.ev(`Promise.all(document.getElementById('panel').getAnimations().map(a => a.finished)).then(() => true)`)
      await sleep(500)
    },
    async click(sel) {
      const [x, y] = await t.ev(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] })()`)
      for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 })
      await sleep(80)
    },
    async hash() {
      await send('Page.bringToFront')
      await t.ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))')
      await sleep(120)
      const { data } = await send('Page.captureScreenshot', { format: 'png' })
      return createHash('sha256').update(data).digest('hex').slice(0, 12)
    },
    set: (key, value) => t.ev(`(() => {
      const range = document.getElementById('k-${key}')
      if (range && range.type !== 'color') { range.value = ${JSON.stringify(value)}; range.dispatchEvent(new Event('input', { bubbles: true })); return }
      const color = document.getElementById('k-${key}')
      if (color) { color.value = ${JSON.stringify(value)}; color.dispatchEvent(new Event('input', { bubbles: true })); return }
      const radio = document.querySelector('input[name="k-${key}"][value="${value}"]')
      radio.checked = true; radio.dispatchEvent(new Event('change', { bubbles: true }))
    })()`),
    go: (view) => t.ev(`document.querySelector('.kp-view[data-view=${view}]').click()`),
    link: () => t.ev(`document.querySelector('.kp-link-out').value`),
  }
  await t.size(w, h)
  await t.media(dark, reduced)
  return t
}

const results = []
const only = process.env.ONLY?.split(',') ?? null
const want = (section) => !only || only.includes(section)
const check = (name, ok, detail) => {
  results.push({ name, ok })
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`)
}
const VIEWS = ['studio', 'advisory', 'spellbook', 'guide', 'inbox', 'run', 'ledger', 'settings', 'components', 'brand']

// Exercise the primary navigation against the same build that ships.
if (want('site')) {
  // Rotate a live cover. The canvas's previous intrinsic size must not
  // push the controls off screen when the new viewport is shorter.
  const phone = await tab('short cover', { w: 390, h: 844 })
  await phone.send('Page.navigate', { url })
  await waitFor(() => phone.ev("document.readyState === 'complete' && document.querySelector('#field canvas')?.width > 0"), 'cover canvas')
  await phone.ev('document.fonts.ready.then(() => true)')
  for (const [w, h] of [[320, 568], [568, 320], [844, 390], [800, 600], [360, 640]]) {
    await phone.size(w, h)
    const clipped = await phone.ev(`['h1', '.entrances a', '.install', '#field canvas', '#shapes', '#pause'].filter(selector => {
      const box = document.querySelector(selector).getBoundingClientRect()
      return box.top < document.querySelector('.shell').getBoundingClientRect().bottom ||
        box.bottom > innerHeight || box.left < 0 || box.right > innerWidth || box.height < 44
    })`)
    check(`cover ${w}×${h} fits before scrolling`, !clipped.length, clipped.join(', '))
  }
  await phone.size(761, 844)
  check('tablet navigation keeps full targets and single-line labels', await phone.ev(`[...document.querySelectorAll('.shell-main a,.shell-theme')].every(el => {
    const r = el.getBoundingClientRect(), text = document.createRange()
    text.selectNodeContents(el)
    return r.width >= 44 && r.height >= 44 && (el.matches('button') || text.getClientRects().length === 1)
  })`))
  await phone.close()

  for (const [w, h] of [[1440, 900], [390, 844]]) for (const dark of [false, true]) {
    const name = `site ${w}px ${dark ? 'Dark' : 'Light'}`
    const t = await tab(name, { w, h, dark })
    const fits = () => t.ev('document.documentElement.scrollWidth <= innerWidth')
    const visit = async (path, ready) => {
      if (path) {
        if (w === 390) await t.click('.shell-more')
        await t.click('.shell-main a[href="/' + path + '/"]')
      } else await t.send('Page.navigate', { url })
      await waitFor(() => t.ev(`location.pathname === '/${path ? path + '/' : ''}' && document.readyState === 'complete' && !!document.querySelector('${ready}')`), name + ' ' + ready)
      check(name + ' /' + path + ' fits with five destinations and one current page', await fits() && await t.ev(
        "document.querySelectorAll('.shell nav a').length === 5 && document.querySelector('.shell [aria-current=page]')?.pathname === location.pathname"))
    }
    await visit('', '#field canvas')
    const cover = () => t.ev("[getComputedStyle(document.documentElement).backgroundColor, getComputedStyle(document.querySelector('h1')).color].join()")
    const original = await cover()
    await t.click('#shapes button:nth-child(3)')
    await t.click('#pause')
    check(name + ' shape and pause respond', await t.ev("document.querySelector('#shapes [aria-pressed=true]').textContent === 'Sphere' && document.querySelector('#pause').ariaLabel === 'Play'"))
    await visit('components', '#stage .mb-action-labels')
    check(name + ' enters the interactive catalog', await t.ev("!!document.querySelector('#entries a[href=\"#accordions\"]') && !!document.querySelector('#controls select')"))
    await t.ev("document.querySelector('#control-shape').value = 'Square'; document.querySelector('#control-shape').dispatchEvent(new Event('change'))")
    await visit('palettes', '#starts button')
    check(name + ' all palette starting points update both themes', await t.ev(`(() => {
      const starts = [...document.querySelectorAll('#starts button')]
      return starts.length === 14 && starts.every(button => {
        button.click()
        return document.documentElement.dataset.mbDye === button.value &&
          document.querySelector('#verdict').dataset.ok === 'true' &&
          document.querySelectorAll('#sheet .half').length === 2
      })
    })()`))
    await t.click('#surprise')
    check(name + ' palette can be applied and undone', await t.ev("!!document.documentElement.dataset.mbDye && !document.querySelector('#undo').disabled"))
    await t.click('#undo')
    const dye = await t.ev("document.documentElement.dataset.mbDye")
    await visit('', '#field canvas')
    check(name + ' retains the original cover after trying a palette', await cover() === original && await t.ev("!document.documentElement.dataset.mbDye"))
    await t.click('.entrances a[href="/components/"]')
    await waitFor(() => t.ev("!!document.querySelector('#control-shape')"), 'edited buttons')
    check(name + ' returns to the edited example and palette', !!dye && await t.ev("document.documentElement.dataset.mbDye") === dye && await t.ev("document.querySelector('#control-shape').value === 'Square'"))
    await t.ev("document.querySelector('#reset').click()")
    await visit('palettes', '#starts button')
    await t.ev("document.querySelector('#house').click()")
    await visit('docs', '#command')
    await t.ev("document.querySelector('a[href=\"/components/copy\"]').click()")
    await waitFor(() => t.ev("!!document.querySelector('#variant .mb-segment-ink')"), 'copy button')
    await t.ev("document.querySelector('#symbol').click(); document.querySelector('#disable').click()")
    check(name + ' button and markup agree', await t.ev("document.querySelector('#sample').disabled && !!document.querySelector('#sample svg') && document.querySelector('#code').textContent.includes('disabled')"))
    await t.ev("document.querySelector('#disable').click()")
    await t.click('#open')
    check(name + ' opens a named dialog with focus inside', await t.ev("!!document.querySelector('dialog[open] [autofocus]:focus')"))
    await t.click('[data-mb-close]')
    check(name + ' dismissal restores focus', await t.ev("document.activeElement.id === 'open'"))
    await t.send('Page.navigate', { url: url + 'components/?look=quiet&icon=1' })
    await waitFor(() => t.ev("location.pathname === '/components/copy' && !!document.querySelector('#sample svg')"), 'saved button link')
    check(name + ' saved button links preserve treatment and icon', await fits() && await t.ev("document.querySelector('#sample').classList.contains('mb-pill-ghost') && document.querySelector('#symbol').checked"))
    await visit('motion', '#large[data-mb-activity]')
    check(name + ' activity choices update both demo and code', await t.ev(`[...document.querySelectorAll('#variant button')].every(button => {
      button.click()
      const variant = button.textContent.toLowerCase()
      return document.querySelector('#large').ariaLabel.startsWith(variant) &&
        document.querySelector('#code').textContent.includes("variant: '" + variant + "'")
    })`))
    for (const [id, label] of [['run','Paused'],['run','Working'],['fail','Failed'],['run','Working'],['finish','Complete']]) {
      await t.click('#' + id)
      check(name + ' task ' + label, await t.ev(`document.querySelector('#state').textContent === '${label}'`))
    }
    await visit('surfaces', '#field canvas')
    await waitFor(() => t.ev("!!document.querySelector('#backend').textContent"), 'renderer')
    const width = () => t.ev("document.querySelector('#field canvas').width")
    const wide = await width()
    await t.ev("const density = document.querySelector('#density'); density.value = 35; density.dispatchEvent(new Event('input'))")
    check(name + ' density updates the readout', await t.ev("document.querySelector('#amount').value === '35%'"))
    await t.ev("document.querySelector('#compact').click()")
    await waitFor(async () => await width() < wide, 'surface resize')
    await t.media(dark, true)
    await waitFor(() => t.ev("document.querySelector('#pause').hidden"), 'live reduced motion preference')
    await t.ev("document.querySelector('#shapes button').click()")
    check(name + ' reflows and accepts input with reduced motion', await fits() && await t.ev(
      "document.querySelector('#pause').hidden && document.querySelector('#field canvas').ariaLabel === 'Ring of embers'"))
    await visit('docs', '#command')
    check(name + ' installation and version', await t.ev("document.querySelector('#command').textContent.includes('github:misty-step/manaburn') && document.querySelector('.meta a').textContent.includes('v0.')"))
    await t.send('Page.navigate', { url: url + 'canvas-viz/' })
    await waitFor(() => t.ev("!!document.querySelector('#mode')?.textContent"), 'Canvas Viz')
    await t.click('[value=chat]')
    await t.ev("document.querySelector('#pulse').click()")
    check(name + ' Canvas Viz fits in a chat card', await fits() && await t.ev("!!document.querySelector('#preview.chat #field canvas') && !document.querySelector('.message').hidden"))
    await t.send('Page.navigate', { url: url + 'library/#identity?mark=Pass' })
    await waitFor(() => t.ev("!!document.querySelector('.br-offer a')"), 'identity')
    await t.ev("document.querySelector('.br-offer a').click()")
    await waitFor(() => t.ev("!!document.querySelector('h1.imprint img')?.naturalWidth"), 'cover preview')
    check(name + ' identity preview shows the chosen mark and pairing', await fits() && await t.ev("document.querySelector('h1').dataset.face === 'Cut' && document.querySelector('h1 img').src.endsWith('/marks/pass.svg')"))
    await t.click('.marks button:last-child')
    check(name + ' identity preview cycles marks and updates the link', await t.ev("location.search.includes('mark=Ember') && document.querySelector('h1 img').src.endsWith('/marks/ember.svg') && !!document.querySelector('.mb-field canvas')"))
    await t.close()
  }
}

// One site: every page opens at the same place, in the same type, on the same paper, and its bar leaves before the ending.
if (want('pages')) {
  const ROUTES = ['specimens/', 'canvas-viz/', 'library/', 'library/#motion-press', 'palettes/', 'glyphs/', 'particles/', 'craft/', 'tune/', 'laws/', 'table-behaviors/', 'press/', 'atlas/', 'atlas/guide.html', 'changelog/', 'privacy', 'terms', '404.html']
  for (const [w, h] of [[1440, 900], [390, 844]]) for (const dark of [false, true]) {
    const t = await tab(`pages-${w}-${dark}`, { w, h, dark, reduced: true }), label = `pages ${w}px ${dark ? 'Dark' : 'Light'}`
    const looks = new Map()
    for (const path of ROUTES) {
      await t.send('Page.navigate', { url: url + path })
      await waitFor(() => t.ev("document.readyState === 'complete' && !!document.querySelector('.opening h1')?.textContent"), path)
      await sleep(250)
      const page = await t.ev(`(async () => {
        const at = s => document.querySelector(s), box = s => at(s)?.getBoundingClientRect(), h1 = at('.opening h1'), css = getComputedStyle(h1), bar = box('.pagebar'), section = at('.part-head h2'), intro = at('.opening > p')
        const look = { size: css.fontSize, face: css.fontFamily.split(',')[0], ink: css.color, paper: getComputedStyle(document.documentElement).backgroundColor, nav: Math.round(box('.shell').height) }
        const own = { left: Math.round(h1.getBoundingClientRect().left), top: Math.round(h1.getBoundingClientRect().top), bar: bar ? [Math.round(bar.top), Math.round(bar.height)].join() : 'none', section: section ? getComputedStyle(section).fontSize : '', sentence: intro ? getComputedStyle(intro).fontSize : '' }
        const wide = document.documentElement.scrollWidth - innerWidth
        const pill = at('.pagebar .choice [aria-current]')?.getBoundingClientRect(), strip = box('.pagebar .choice')
        const seen = !pill || pill.left >= strip.left - 1 && pill.right <= strip.right + 1
        const foot = at('.shell-end'); let covered = 0
        for (let y = document.documentElement.scrollHeight - innerHeight * 2; y <= document.documentElement.scrollHeight; y += 120) {
          scrollTo({ top: y, behavior: 'instant' }); await new Promise(r => requestAnimationFrame(r))
          const b = box('.pagebar'); if (b && b.bottom > foot.getBoundingClientRect().top + 1) covered++
        }
        scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
        const whole = foot.getBoundingClientRect().top >= box('.shell').bottom - 1
        return { look: JSON.stringify(look), own, wide, covered, seen, whole }
      })()`)
      // A chosen button keeps its colors under the pointer that chose it.
      await t.ev("scrollTo({ top: 0, behavior: 'instant' })")
      const chosen = '.page .choice :is([aria-current],[aria-pressed=true],[aria-selected=true]), .page .modes [aria-pressed=true], .pagebar .choice [aria-current], #grades [aria-pressed=true]'
      page.lost = []
      for (let i = 0; i < await t.ev(`document.querySelectorAll('${chosen}').length`); i++) {
        const read = () => t.ev(`(() => { const s = getComputedStyle(document.querySelectorAll('${chosen}')[${i}]); return s.color + ' on ' + s.backgroundColor })()`)
        await t.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1 }); await sleep(200)
        const before = await read()
        const [x, y] = await t.ev(`(() => { const el = document.querySelectorAll('${chosen}')[${i}]; if (!el.closest('.pagebar')) el.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] })()`)
        await t.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }); await sleep(200)
        if (await read() !== before) page.lost.push(before + ' became ' + await read())
      }
      looks.set(path, page)
    }
    const all = [...looks], main = JSON.stringify(all[0][1].look), side = w > 820 ? 48 : 16, section = all.find(([, page]) => page.own.section)[1].own.section, sentence = all.find(([, page]) => page.own.sentence)[1].own.sentence
    const odd = test => all.filter(([, page]) => !test(page)).map(([path, page]) => path + ' ' + JSON.stringify([page.look, page.own]))
    const list = (name, bad) => check(`${label}: ${name}`, !bad.length, bad.slice(0, 3).join(' | '))
    list('every page has the same heading, sentence, ink and paper', odd(page => JSON.stringify(page.look) === main && (!page.own.sentence || page.own.sentence === sentence)))
    list('every page keeps the same side', odd(page => page.own.left === side || page.own.left > 200 && w > 820))
    list('every bar sits under the navigation at one height', odd(page => ['none', '64,60'].includes(page.own.bar)))
    list('every page opens at the same height', odd(page => page.own.bar === 'none' || Math.abs(page.own.top - all[0][1].own.top) <= 2))
    list('sections share one heading size', odd(page => !page.own.section || page.own.section === section))
    list('no page is wider than the screen', odd(page => page.wide <= 0))
    list('the chosen place in the bar is always in view', odd(page => page.seen))
    check(`${label}: a chosen button keeps its colors under the pointer`, all.every(([, page]) => !page.lost.length), all.flatMap(([path, page]) => page.lost.map(l => path + ' ' + l)).slice(0, 3).join(' | '))
    list('the last view shows the whole ending, clear of the navigation', odd(page => page.whole))
    list('no bar ever covers the ending', odd(page => page.covered === 0))
    await t.send('Page.navigate', { url })
    await waitFor(() => t.ev("document.readyState === 'complete' && !!document.querySelector('#field canvas')"), 'the front page')
    check(`${label}: one live surface and one five-item navigation`, await t.ev(`(() => {
      const links = [...document.querySelectorAll('.shell-main a')]
      const jump = document.querySelector('.cover .kit-jump[href="#kit"]')
      const menu = document.querySelector('.shell-more')
      if (innerWidth < 760) menu.click()
      return document.querySelector('.cover h1').textContent.trim() === 'Manaburn'
        && links.map(a => a.pathname).join() === '/components/,/motion/,/surfaces/,/palettes/,/docs/'
        && links.every(a => { const b = a.getBoundingClientRect(); return b.bottom < innerHeight && b.height >= 44 })
        && menu.checkVisibility() === (innerWidth < 760)
        && jump && [...document.links].filter(link => link !== jump).length <= 14
        && document.documentElement.scrollWidth <= innerWidth
    })()`))
    check(`${label}: status rows and disclosure keep their words clear of the focus ring`, await t.ev(`(() => {
      const rows = [...document.querySelectorAll('#kit-rows .mb-rule-row, #status-rails summary')]
      return rows.length === 6 && rows.every(row => {
        row.focus({ preventScroll: true, focusVisible: true })
        const css = getComputedStyle(row)
        const pad = Math.min(parseFloat(css.paddingInlineStart), parseFloat(css.paddingInlineEnd))
        return pad >= 12 && pad <= 16 && css.outlineStyle === 'solid' && pad + parseFloat(css.outlineOffset) >= 10
      })
    })()`))
    await t.send('Page.navigate', { url: url + '#kit?v=2&view=ledger&radius=6' })
    check(`${label}: old tuner links still arrive`, await waitFor(() => t.ev(`location.pathname === '/tune/' && document.querySelector('#stage')?.dataset.view === 'ledger'`), 'the tuner').then(() => true, () => false))
    await t.close()
  }
}

if (want('craft')) {
  for (const [w, h, dark, reduced] of [[1440, 900, false, false], [390, 844, true, false], [1280, 800, true, true]]) {
    const name = `craft ${w}px ${dark ? 'Dark' : 'Light'}${reduced ? ' reduced motion' : ''}`, t = await tab(name, { w, h, dark, reduced })
    await t.send('Page.navigate', { url: url + 'craft/' })
    await waitFor(() => t.ev("!!document.querySelector('#frame')?.contentWindow.specimen && document.querySelectorAll('#sounds path').length === 5"), name)
    await sleep(1200)
    const inFrame = code => t.ev(`(w => { const d = w.document; return ${code} })(document.querySelector('#frame').contentWindow)`)
    check(name + ': fits, with six palettes, nine settings and quiet page sound', await t.ev(`document.documentElement.scrollWidth <= innerWidth && document.querySelectorAll('.family').length === 6 &&
      document.querySelectorAll('#sliders input').length === 9 && document.querySelector('#sound').getAttribute('aria-pressed') === '${!reduced}'`))
    check(name + ': every color shows its token, both hex values and contrast', await t.ev(`[...document.querySelectorAll('#tokens tbody tr')].length === 11 && [...document.querySelectorAll('#tokens tbody tr :is(code, .color span, small)')].every(n => n.checkVisibility() && n.getBoundingClientRect().right <= innerWidth) && document.querySelectorAll('#tokens small').length > 8`))
    const speaker = () => t.ev("[document.querySelector('#sound').getAttribute('aria-pressed'), localStorage.getItem('manaburn.sound.craft'), document.querySelector('#heard').textContent, document.querySelector('#hear').textContent].join('|')")
    // One speaker for the page: header and frame agree, and a mute in either reaches both.
    const icons = async () => (await t.ev("document.querySelector('#sound').getAttribute('aria-pressed')")) + ' ' + (await inFrame("d.querySelector('#sound').getAttribute('aria-pressed')"))
    check(name + ': both speakers start alike', await icons() === `${!reduced} ${!reduced}`, await icons())
    if (reduced) await t.ev("document.querySelector('#sound').click()")
    await t.ev("document.querySelector('#sound').click()"); const muted = await icons()
    await inFrame("d.querySelector('#sound').click()"); const loudAgain = await icons()
    await inFrame("d.querySelector('#sound').click()"); const mutedAgain = await icons()
    check(name + ': a mute beside the palettes or in the frame reaches both', [muted, loudAgain, mutedAgain].join() === 'false false,true true,false false', [muted, loudAgain, mutedAgain].join())
    const sayings = [await speaker()]; for (const target of ['#sounds button', '#sounds button', '#hear', '#sounds button']) { await t.ev(`document.querySelector('${target}').click()`); sayings.push(await speaker()) }
    check(name + ': a muted card asks, then turns sound on', sayings.join() === ['false|off|Sound is off.|Turn sound on', 'false|off|Sound is off. Press the card again to turn it on.|Turn sound on', 'true|on|Sound is on.|Turn sound off', 'false|off|Sound is off.|Turn sound on', 'false|off|Sound is off. Press the card again to turn it on.|Turn sound on'].join(), sayings.join())
    // Back to nobody having chosen, for the checks below.
    await t.ev("localStorage.removeItem('manaburn.sound.craft'); location.reload()"); await sleep(500)
    await waitFor(() => t.ev("!!document.querySelector('#frame')?.contentWindow.specimen && document.querySelectorAll('#sounds path').length === 5"), name)
    await sleep(1200)
    const letter = () => t.ev("document.querySelector('.cell').getAttribute('aria-label') + ' ' + document.querySelector('.cell .face').dataset.mbPalette")
    const before = await letter(); await t.click('.cell'); await waitFor(async () => (await letter()) === 'm, Claret claret', name + ' letter')
    check(name + ': a letter turns to its next palette', before === 'm, Volt volt', before)

    check(name + ': each family opens on the palette page with both sides', await t.ev(`[...document.querySelectorAll('.kin a')].length === 6 &&
      [...document.querySelectorAll('.kin a')].every(a => /^\\/palettes\\/#p=([0-9A-F]{6}-){3}[0-9A-F]{6}~([0-9A-F]{6}-){3}[0-9A-F]{6}$/.test(a.getAttribute('href'))) &&
      document.querySelector('.kin a').getAttribute('href').startsWith('/palettes/#p=EEF0F3-0C0D10-D23F1E-1846CE~0C0D10-F3F4F6-FF6A45-8FB4FF')`))
    // A site palette repaints the letters, the frame and the table, then lets go again.
    const look = () => t.ev(`(() => { const d = document.querySelector('#frame').contentDocument; return [getComputedStyle(document.querySelector('.cell .face')).backgroundColor, d.defaultView.getComputedStyle(d.documentElement).backgroundColor, document.querySelector('#tokens .color span').textContent, document.querySelector('.cell canvas').toDataURL().length > 2000 && document.querySelector('.cell canvas').toDataURL()].join('|') })()`)
    const plain = await look()
    await t.ev("window.dyeing = import('/shell/shell.mjs').then(({ store }) => store.set({ paper: '#F6E7C8', ink: '#2B1A3D', accent: '#E0457B', second: '#1F7A6B', dark: { paper: '#102A2A', ink: '#F6E7C8', accent: '#FF8FB0', second: '#7FE0C8' } }))"); await sleep(700)
    const dyed = await look(), [face, framed, token] = dyed.split('|'), paperNow = dark ? 'rgb(16, 42, 42)' : 'rgb(246, 231, 200)'
    check(name + ': a site palette repaints letters, frame and table', face !== plain.split('|')[0] && framed === paperNow && token === '#F6E7C8' && dyed.split('|')[3] !== plain.split('|')[3], [face, framed, token].join(' '))
    await t.ev("window.dyeing = import('/shell/shell.mjs').then(({ store }) => store.clear())"); await sleep(700)
    check(name + ': clearing it brings the six palettes back', (await look()).split('|').slice(0, 3).join() === plain.split('|').slice(0, 3).join())

    // The number answers a real drag, and the picture follows.
    await t.ev("document.querySelector('#stage').scrollIntoView({ block: 'center' })"); await sleep(200)
    const at = await t.ev(`(() => { const f = document.querySelector('#frame').getBoundingClientRect(), d = document.querySelector('#frame').contentDocument, r = d.querySelector('.scrub').getBoundingClientRect(), k = f.width / d.defaultView.innerWidth; return [f.x + (r.x + r.width / 2) * k, f.y + (r.y + r.height / 2) * k] })()`)
    const mouse = (type, dx = 0) => t.send('Input.dispatchMouseEvent', { type, x: at[0] + dx, y: at[1], button: 'left', buttons: 1, clickCount: 1 })
    let loud = 0; await mouse('mousePressed')
    // Keep dragging until the speaker has woken; a cold audio device can take a second.
    for (let i = 1; i <= 24 || !reduced && !loud && i < 200; i++) { await mouse('mouseMoved', i <= 24 ? i * 3 : 72 + i % 2 * 9); loud = Math.max(loud, await inFrame('w.specimen.sound.level()')); await sleep(16) }
    await mouse('mouseReleased', 64)
    const year = await inFrame("Number(d.querySelector('.scrub').getAttribute('aria-valuenow'))")
    check(name + ': dragging moves the year', year > 1900 && await inFrame(`d.querySelector('[data-craft-primary]').textContent === 'Guess ${year}'`), String(year))
    check(name + (reduced ? ': a game starts silent under reduced motion' : ': a game starts with sound that is really playing'), reduced ? loud === 0 && !await inFrame('w.specimen.sound.on') : loud > .002 && await inFrame('w.specimen.sound.on'), loud.toFixed(4))
    if (!reduced) {
      // Let the last note finish leaving the speakers, then press while muted.
      await inFrame("d.querySelector('#sound').click()"); await waitFor(async () => await inFrame('w.specimen.sound.level()') < .0005, name + ' to fall silent', 3000)
      await inFrame("d.querySelector('[data-craft-primary]').dispatchEvent(new w.PointerEvent('pointerdown', { bubbles: true }))")
      let leak = 0; for (let i = 0; i < 20; i++) { leak = Math.max(leak, await inFrame('w.specimen.sound.level()')); await sleep(16) }
      check(name + ': mute is silence', leak < .0005, leak.toFixed(5)); await inFrame("d.querySelector('[data-craft-primary]').dispatchEvent(new w.PointerEvent('pointerup', { bubbles: true }))")
      await inFrame("d.querySelector('#sound').click()")
    }
    const tuned = await t.ev(`(() => { for (const input of document.querySelectorAll('#sliders input')) { input.value = input.max; input.dispatchEvent(new Event('input', { bubbles: true })) } const m = document.querySelector('#frame').contentWindow.specimen.ink.motion; return [...document.querySelectorAll('#sliders input')].every(i => m[i.id.slice(2)] === Number(i.max)) })()`)
    await t.ev("document.querySelector('#tuner button').click()")
    check(name + ': nine settings reach the ink and reset together', tuned && await t.ev("document.querySelector('#frame').contentWindow.specimen.ink.motion.stiffness === 260"))

    // Colors follow the device while the page is open, and a palette reaches the frame.
    await t.ev("document.querySelector('.family[data-value=moss]').click()")
    const paper = () => inFrame("w.getComputedStyle(d.documentElement).backgroundColor"), first = await paper(); await t.media(!dark, reduced); await sleep(150); const second = await paper(); await t.media(dark, reduced)
    check(name + ': palette follows the device in the frame', new Set([first, second]).size === 2 && [first, second].includes('rgb(216, 221, 213)') && [first, second].includes('rgb(13, 17, 14)'), first + ' / ' + second)

    const verdict = async () => waitFor(() => t.ev("/^(All|\\d+ of)/.test(document.querySelector('#verdict').textContent) && document.querySelector('#verdict').textContent"), name + ' verdict', 40000)
    for (const kind of ['game', 'app']) {
      await t.ev(`document.querySelector('#kinds [data-value=${kind}]').click()`); await waitFor(() => inFrame(`w.specimen?.kind === '${kind}'`), kind); await sleep(300)
      if (kind === 'app') {
        await t.ev("localStorage.removeItem('manaburn.sound.craft')")
        // Enter on Ship and Hold keeps the keyboard in the queue, and the next row answers while the last one ships.
        const focused = () => inFrame("d.activeElement.getAttribute('aria-label') || d.activeElement.tagName")
        const enter = async label => { await inFrame(`d.querySelector('[aria-label="${label}"]').focus()`); for (const type of ['keyDown', 'keyUp']) await t.send('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: type === 'keyDown' ? '\r' : undefined }); await sleep(100); return focused() }
        const trail = [await enter('Ship Reader'), await enter('Hold Quiz')], during = await inFrame("[...d.querySelectorAll('.row')].map(n => n.dataset.status).join()"); await sleep(1300); trail.push(await focused(), await enter('Hold Parlor'), await enter('Ship Recorder')); await sleep(1300); trail.push(await focused())
        check(name + ': Ship and Hold keep keyboard focus', trail.join() === 'Ship Quiz,Hold Parlor,Hold Parlor,Hold Recorder,P,BUTTON', trail.join())
        check(name + ': a row can be decided while another ships', during === 'shipping,held,open,open', during)
        // Nobody has chosen again, so the app's own default shows.
        await t.ev("localStorage.removeItem('manaburn.sound.craft'); location.reload()"); await sleep(500)
        await waitFor(() => inFrame("w.specimen?.kind === 'app'"), 'app'); await sleep(1000)
      }
      check(`${name}: ${kind} starts ${kind === 'game' && !reduced ? 'on' : 'silent'}`, await inFrame("d.querySelector('#sound').getAttribute('aria-pressed')") === String(kind === 'game' && !reduced))
      await t.ev("document.querySelector('#run').click()"); const good = await verdict()
      check(`${name}: ${kind} passes its craft checks`, good === 'All 12 checks pass.', good + await t.ev("[...document.querySelectorAll('[data-pass=false]')].map(n => ' ' + n.textContent).join('')"))
    }
    await sleep(700); await t.ev("document.querySelector('#flat').click()"); await sleep(100); const bad = await verdict()
    check(name + ': a flattened page fails every check', bad === '12 of 12 checks fail.', bad)
    await t.close()
  }
}

if (want('room')) {
  const PAGES = ['', 'components/', 'motion/', 'surfaces/', 'docs/', 'library/', 'laws/', 'craft/', 'specimens/', 'palettes/', 'glyphs/', 'particles/', 'press/', 'atlas/', 'tune/', 'table-behaviors/', 'changelog/', 'privacy', '404.html']
  // Closed until someone opens them: [page, name, how to open, what must then be on screen].
  const OPENED = [
    ['', 'mobile navigation', '.shell-more', '#shell-index:popover-open'],
    ['laws/', 'drawer', '#open', '#drawer[open]'],
    ['laws/', 'dialog', '#review', '#proof[open]'],
    ['library/?capsule#capsule', 'capsule', '.cp-capsule-trigger', '#cp-capsule:popover-open'],
    ['library/?menu#menu', 'menu', '#stage [aria-haspopup]', '.mb-menu:popover-open'],
    ['library/?select#select', 'select', '#stage .mb-select-trigger', '.mb-listbox:popover-open'],
  ]
  const probe = (within = 'document') => `import('/src/craft.mjs').then(({ checkCraft }) => checkCraft(window, { only: ['room'], within: ${within} })).then(([{ pass, detail }]) => ({ pass, detail }))`
  await Promise.all([[1280, false], [1280, true], [390, false], [390, true]].map(async ([w, dark]) => {
    const name = `room ${w}px ${dark ? 'Dark' : 'Light'}`, t = await tab(name, { w, h: w === 390 ? 844 : 900, dark, reduced: true })
    const visit = async path => { const asked = Date.now(); await t.send('Page.navigate', { url: url + path }); await waitFor(() => t.ev(`document.readyState === 'complete' && location.pathname === ${JSON.stringify('/' + path.replace(/[?#].*/, ''))} && performance.timeOrigin >= ${asked - 50}`), `${name} ${path}`); await sleep(250) }
    const tight = []
    for (const path of PAGES) { await visit(path); const { pass, detail } = await t.ev(probe()); if (pass !== true) tight.push(`/${path}: ${detail}`) }
    check(`${name}: every highlight on ${PAGES.length} pages clears its words`, !tight.length, tight.join(' | ')); tight.length = 0
    await visit('library/'); const parts = await t.ev("[...document.querySelectorAll('#entries a')].map(a => a.getAttribute('href'))")
    for (const part of parts) {
      await t.ev(`location.hash = '${part}'`); await sleep(120)
      const { pass, detail } = await t.ev(probe("document.querySelector('#stage')")); if (pass === false) tight.push(`${part}: ${detail}`)
    }
    check(`${name}: so does every one of ${parts.length} components`, parts.length > 30 && !tight.length, tight.join(' | ')); tight.length = 0
    for (const [path, label, trigger, open] of OPENED) {
      if (trigger === '.shell-more' && w > 760) continue
      await visit(path); await waitFor(() => t.ev(`!!document.querySelector(${JSON.stringify(trigger)})`), `${name} ${label}`)
      await t.ev(`document.querySelector(${JSON.stringify(trigger)}).click()`); await waitFor(() => t.ev(`!!document.querySelector(${JSON.stringify(open)})`), `${name} ${label} open`); await sleep(150)
      const { pass, detail } = await t.ev(probe(`document.querySelector(${JSON.stringify(open)})`)); if (pass !== true) tight.push(`${label}: ${detail}`)
    }
    check(`${name}: so does each open menu, drawer and dialog`, !tight.length, tight.join(' | '))
    // A link in a sentence has one space on each side. Neither its highlight nor its ring may reach the next word.
    await visit('laws/')
    const reach = await t.ev(`(() => {
      const link = document.querySelector('#room p a'), side = (node, at) => { const r = document.createRange(), i = at === 'before' ? node.data.trimEnd().length - 1 : node.data.search(/\\S/); r.setStart(node, i); r.setEnd(node, i + 1); return r.getBoundingClientRect() }
      link.focus({ focusVisible: true }); const css = getComputedStyle(link), out = Math.max(0, parseFloat(css.outlineOffset) + parseFloat(css.outlineWidth)), box = link.getBoundingClientRect()
      return { before: box.left - out - side(link.previousSibling, 'before').right, after: side(link.nextSibling, 'after').left - box.right - out, ring: css.outlineStyle }
    })()`)
    check(`${name}: a focused link in a sentence stays off the words beside it`, reach.ring === 'solid' && reach.before > -.75 && reach.after > -.75, JSON.stringify(reach))
    // The check must be able to fail: strip the room from one row and from a sentence link's highlight.
    await visit('laws/')
    await t.ev("document.querySelector('.runs a').classList.remove('mb-lit', 'mb-lit-row'), (s => { s.replaceSync('.runs a:hover{background:gold}'); document.adoptedStyleSheets = [s] })(new CSSStyleSheet()), document.querySelector('.runs a').id = 'bare'")
    const caught = await t.ev(probe())
    check(`${name}: a row without room is caught and named`, caught.pass === false && /Tight highlight on “0\.13\.0/.test(caught.detail), caught.detail)
    await t.close()
  }))
}

if (want('specimens')) {
  for (const w of [390,1280,1440]) {
    const name = 'specimens ' + w
    const t = await tab(name, { w, h: 844, dark: false, reduced: false })
    const key = async (key, windowsVirtualKeyCode, modifiers = 0) => {
      for (const type of ['keyDown','keyUp']) await t.send('Input.dispatchKeyEvent', { type, key, windowsVirtualKeyCode, modifiers })
    }
    await t.send('Page.navigate', { url: url + 'specimens/' })
    await waitFor(() => t.ev("document.readyState === 'complete' && !!document.querySelector('.mb-plot circle')"), name)
    // Four products, each answering its own controls.
    const cloth = () => t.ev("document.querySelector('#cloth').toDataURL()")
    const woven = await cloth(); await t.ev("document.querySelector('#chapters li:last-child button').click()"); await sleep(1300)
    const guide = await t.ev("[document.querySelector('#guide-play').getAttribute('aria-label'), document.querySelector('#chapters [aria-current]').textContent, document.querySelector('#guide-now').textContent].join('|')")
    await t.ev("document.querySelector('#guide-play').click()")
    check(name + ' the guide jumps to a chapter, plays and weaves', /^Pause\|5Why it stops1:04\|6:0[6-9]$/.test(guide) && woven !== await cloth(), guide)
    await t.ev("document.querySelector('#lamp').scrollIntoView({ block: 'center' }); for (let i = 0; i < 9; i++) document.querySelector('#dark-less').click(); document.querySelector('#dark-go').click()"); await sleep(300)
    const exposing = await t.ev("[document.querySelector('#dark-go').textContent, document.querySelector('#dark-more').disabled].join()")
    await waitFor(() => t.ev("/^Print 1 done. 2.0 s/.test(document.querySelector('#dark-log').textContent)"), 'the exposure', 6000)
    check(name + ' the timer counts down, locks its dials and logs the print', exposing === 'Stop,true' && await t.ev("document.querySelector('#dark-count').textContent === '1 print' && !document.querySelector('#dark-more').disabled"), exposing)
    await t.ev("document.querySelector('#read-book').value = 'Pea and the Comet'; document.querySelector('#read-form button').click()")
    const grown = await t.ev("[document.querySelectorAll('.ring').length, document.querySelector('#read-count').textContent, document.querySelector('#read-last').textContent].join('|')")
    await t.ev("document.querySelector('#read-undo').click()")
    check(name + ' the worm grows a ring for a book and gives it back', grown === '14|14|Last one: Pea and the Comet' && await t.ev("document.querySelectorAll('.ring').length === 13"), grown)
    await t.ev("document.querySelectorAll('button.slot').forEach(b => b.click())")
    const covered = await t.ev("document.querySelector('#rota-title').textContent"); await t.ev("document.querySelectorAll('button.slot').forEach(b => b.click())")
    check(name + ' the rota fills and reopens', covered === 'Every shift is covered' && await t.ev("document.querySelector('#rota-title').textContent === '5 shifts need someone'"), covered)
    // One site palette dyes all four, and clearing it gives each its own colors back.
    const papers = () => t.ev("[...document.querySelectorAll('.screen')].map(n => getComputedStyle(n).backgroundColor)"), own = await papers()
    await t.ev("window.dyeing = import('/shell/shell.mjs').then(({ store }) => store.set({ paper: '#F6E7C8', ink: '#2B1A3D', accent: '#E0457B', second: '#1F7A6B' }))"); await sleep(200)
    const shared = await papers(), ridge = await t.ev("document.querySelector('.inks').textContent"); await t.ev("window.dyeing = import('/shell/shell.mjs').then(({ store }) => store.clear())"); await sleep(200)
    check(name + ' a site palette dyes all four products and the plates', new Set(own).size === 4 && shared.filter(paper => paper === 'rgb(246, 231, 200)').length === 3 && ridge.includes('#f6e7c8') && (await papers()).join() === own.join(), shared.join(' '))
    const inks = new Set()
    for (const dark of [false,true]) {
      await t.media(dark, dark)
      const mode = name + (dark ? ' Dark' : ' Light')
      // Wait for both the OS signal and the canvas paint, not a fixed delay.
      const palette = await waitFor(async () => {
        const value = await t.ev(`matchMedia('(prefers-color-scheme: dark)').matches === ${dark}
          && document.querySelector('.inks').textContent`)
        return value && !inks.has(value) && value
      }, mode + ' palette')
      inks.add(palette)
      check(mode + ' fits every specimen and spells out Terms of Service', await t.ev(`
        document.documentElement.scrollWidth <= innerWidth &&
        document.querySelectorAll('main section').length === 8 && document.querySelectorAll('.screen').length === 4 &&
        document.querySelector('.shell-end a[href="/terms"]').textContent === 'Terms of Service' &&
        !document.querySelector('#footer strong').getAnimations().length &&
        document.querySelectorAll('tbody .mb-table-sparkline').length === 5 &&
        [...document.querySelectorAll('.mb-node,#footer a,.screen button')].every(b => b.scrollWidth <= b.clientWidth + 1)
      `))
      check(mode + ' pulse respects live motion preference', await t.ev("document.querySelector('.pulse.active').getAnimations().length") === (dark ? 0 : 1))
      await t.ev("document.querySelector('tbody tr td:nth-child(2)').click()")
      await key('ArrowRight', 39)
      await key('ArrowDown', 40, 8)
      const focused = await waitFor(() => t.ev(`(() => {
        const cell = document.activeElement
        const rect = cell.getBoundingClientRect(), ring = document.querySelector('.mb-table-focus-ring').getBoundingClientRect()
        return cell.cellIndex === 2 && cell.parentElement.sectionRowIndex === 1 &&
          document.querySelectorAll('tbody [aria-selected=true]').length === 2 &&
          Math.abs(rect.left-ring.left)<2 && Math.abs(rect.top-ring.top)<2 && Math.abs(rect.width-ring.width)<2
      })()`), 'the spring to settle over the selected cell', 2400).catch(() => false)
      check(mode + ' focus follows both axes and range selection', focused)
      await key('Enter',13)
      await sleep(350)
      check(mode + ' opens details without losing the cell', await t.ev("document.activeElement.parentElement.dataset.expanded === 'true'"))
      await key('Enter',13)
      await t.ev("document.querySelector('#fork [data-kind=model]').click()")
      check(mode + ' only the inspected branch carries the pulse and its outcome', await t.ev(`(() => {
        const fork = document.querySelector('#fork')
        const lit = [...fork.querySelectorAll('.pulse')].filter(p => getComputedStyle(p).display !== 'none')
        const weight = selector => parseFloat(getComputedStyle(fork.querySelector(selector)).strokeWidth)
        return weight('.wire.active') > weight('.wire:not(.active)') &&
          lit.length === 2 && lit.every(p => p.classList.contains('active')) &&
          fork.querySelector('[data-kind=model]').getAttribute('aria-pressed') === 'true' &&
          fork.querySelector('.mb-inspection').textContent.includes('hikers')
      })()`))
      await t.ev("document.querySelector('.mb-plot input').focus()")
      const before = await t.ev("document.querySelector('.mb-scrub output').textContent")
      await key('ArrowRight',39)
      check(mode + ' keyboard filters readings', before !== await t.ev("document.querySelector('.mb-scrub output').textContent"))
      await t.ev("document.querySelector('.mb-transport input').focus()")
      await key('End',35)
      check(mode + ' seek to the final node with three distinct glyphs', await t.ev(`
        new Set([...document.querySelectorAll('#timeline .mb-node path')].map(p => p.getAttribute('d'))).size === 3 &&
        document.querySelector('#timeline [aria-pressed=true]').textContent.includes('Publish')`))
      await t.ev("document.querySelector('.mb-transport button').click()")
      check(mode + ' restart playback', await t.ev("document.querySelector('.mb-transport button').textContent === 'Pause' && document.querySelector('.mb-transport input').value === '0'"))
      await t.ev("document.querySelector('.mb-transport button').click()")
      check(mode + ' an independent player seeks, stops on input, and tears down', await t.ev(`(async () => {
        const { mountPlayback } = await import('/src/instruments.mjs')
        const host = document.body.appendChild(document.createElement('div'))
        const seen = []
        const playback = mountPlayback(host, {
          frames: [{ time: 'March' }, { time: 'May' }, { time: 'August' }],
          initial: 1, label: 'Month', onFrame: (frame, index) => seen.push(frame.time + index)
        })
        const slider = host.querySelector('input')
        const started = slider.value === '1' && slider.getAttribute('aria-valuetext') === 'May'
        playback.seek(2)
        playback.play()
        slider.value = 1
        slider.dispatchEvent(new Event('input'))
        const held = host.querySelector('button').textContent === 'Play'
          && host.querySelector('output').textContent === 'May'
        playback.destroy()
        playback.play()
        playback.seek(0)
        host.remove()
        return started && held && !host.childElementCount && seen.join('/') === 'May1/August2/March0/May1'
      })()`))
      check(mode + ' frames the requested area of an image and releases the original', await t.ev(`(async () => {
        const { mountImageFrame } = await import('/src/instruments.mjs')
        const style = new CSSStyleSheet()
        style.replaceSync('.mb-frame-test { width:120px; height:100px } .mb-frame-test.narrow { width:80px }')
        document.adoptedStyleSheets = [...document.adoptedStyleSheets, style]
        const host = document.body.appendChild(document.createElement('div'))
        host.className = 'mb-image-frame mb-frame-test'
        const img = host.appendChild(new Image())
        img.alt = 'Emblem'
        const frame = mountImageFrame(img, {region:{x:0, y:0, width:.25, height:.25}, padding:0})
        try {
          img.src = '/src/manaburn.svg'
          await img.decode()
          const draw = () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))
          await draw()
          const rect = el => el.getBoundingClientRect()
          const start = rect(img)
          if (Math.abs(start.left - rect(host).left) > 1 || Math.abs(start.width - 400) > 1) return false
          frame.update({x:.75,y:.75,width:.25,height:.25})
          await Promise.all(img.getAnimations().map(animation => animation.finished))
          const end = rect(img)
          if (Math.abs(end.right - rect(host).right) > 1 || Math.abs(end.bottom - rect(host).bottom) > 1) return false
          host.classList.add('narrow')
          await draw()
          if (Math.abs(rect(img).width - 320) > 1) return false
          frame.destroy()
          return !img.getAnimations().length && img.alt === 'Emblem' && !img.hasAttribute('style') && !img.hasAttribute('data-mb-framed')
        } finally {
          frame.destroy()
          host.remove()
          document.adoptedStyleSheets = document.adoptedStyleSheets.filter(s => s !== style)
        }
      })()`))
      check(mode + ' viewport tracks its owner, handles arrows and releases listeners', await t.ev(`(async () => {
        const { mountViewport } = await import('/src/instruments.mjs')
        const host = document.body.appendChild(document.createElement('div'))
        const seen = []
        const nav = mountViewport(host, {
          label: 'Overview', view: { x: -.25, y: 0, width: .5, height: 1 },
          onMove: ({ x, y }, source) => seen.push([x, y, source].join(','))
        })
        const control = host.querySelector('button')
        const rectangle = host.querySelector('rect')
        const arrow = key => control.dispatchEvent(new KeyboardEvent('keydown', {key, cancelable:true, bubbles:true}))
        control.focus()
        const first = rectangle.getAttribute('x') === '-25%' && !arrow('ArrowRight')
        nav.update({ x:.5, y:.25, width:.25, height:.25 })
        arrow('ArrowUp')
        arrow('Home')
        const focused = control === document.activeElement && rectangle.getAttribute('width') === '25%'
        nav.destroy()
        arrow('ArrowUp')
        control.click()
        const gone = !host.childNodes.length
        host.remove()
        return first && focused && gone && seen.join('/') === '0.25,0.5,step/0.625,0.25,step/0.5,0.5,center'
      })()`))
      check(mode + ' optional playback steps pause, describe and retain focus at an endpoint', await t.ev(`(async () => {
        const { mountPlayback } = await import('/src/instruments.mjs')
        const host = document.body.appendChild(document.createElement('div'))
        const seen = []
        const player = mountPlayback(host, {
          frames: [{ time:'01' }, { time:'02', description:'Two readings' }, { time:'03' }],
          steps:true, onFrame: frame => seen.push(frame.time)
        })
        const [back, play, forward] = host.querySelectorAll('button')
        const slider = host.querySelector('input')
        back.click()
        player.play()
        forward.focus()
        forward.click()
        const manual = play.textContent === 'Play' && slider.getAttribute('aria-valuetext') === 'Two readings'
        forward.click()
        forward.click()
        const end = forward.getAttribute('aria-disabled') === 'true' && forward === document.activeElement
        back.click()
        player.destroy()
        forward.click()
        host.remove()
        return manual && end && seen.join('/') === '01/02/03/02'
      })()`))
      check(mode + ' playback finishes at the last observation and returns to Play', await t.ev(`(async () => {
        const { mountPlayback } = await import('/src/instruments.mjs')
        const host = document.createElement('div')
        const seen = []
        const player = mountPlayback(host, {
          frames: [{ time: 0 }, { time: 1 }, { time: 3 }], interval: 20,
          onFrame: frame => seen.push(frame.time)
        })
        player.play()
        await new Promise(resolve => setTimeout(resolve, 160))
        const stopped = host.querySelector('button').textContent === 'Play'
          && host.querySelector('input').getAttribute('aria-valuetext') === '3'
        player.destroy()
        return stopped && seen.join(',') === '0,1,3'
      })()`))
      const plates = new Set()
      for (const process of ['am','fm','bayer']) {
        const image = await t.ev(`document.querySelector('[data-process="${process}"]').click(); document.querySelector('#print canvas').toDataURL()`)
        plates.add(createHash('sha256').update(image).digest('hex'))
      }
      check(mode + ' three distinct print processes', plates.size === 3)
    }
    check(name + ' OS change repaints palette', inks.size === 2, [...inks].join(' → '))
    for (const dark of [false,true,false]) {
      await t.media(dark, false)
      const expected = [...inks][Number(dark)]
      await waitFor(() => t.ev(`document.querySelector('.inks').textContent === ${JSON.stringify(expected)}`), name + ' returns to ' + expected)
    }
    await t.ev("document.querySelector('#footer .source').click()")
    const snippet = await t.ev("document.querySelector('dialog[open] pre').textContent")
    const footer = await t.ev("document.querySelector('#footer footer').outerHTML")
    const indent = footer.match(/\n( +)<\/footer>$/)[1]
    check(name + ' footer is copyable HTML matching the specimen', snippet.endsWith(footer.replaceAll('\n' + indent, '\n')))
    await key('Escape',27)
    await t.close()
  }
}

// Registers swap the skin while the structure holds, and the Misty Step footer
// never starts above the fold on the library or on a short page.
if (want('shell')) {
  const tall = await tab('tall screen', { w:1440, h:1600, reduced:true })
  for (const path of ['privacy', 'terms', 'canvas-viz/']) {
    await tall.send('Page.navigate', { url:url + path })
    await waitFor(() => tall.ev(`location.pathname === '/${path}' && document.readyState === 'complete'`), path)
    check(path + ' keeps the footer below a tall first screen', await tall.ev(`
      document.querySelector('.shell-end').getBoundingClientRect().top >= innerHeight - 1`))
  }
  await tall.close()
  for (const [w, h] of [[1440, 900], [1280, 800], [390, 844]]) for (const dark of [false, true]) {
    const name = 'shell ' + w + 'x' + h + (dark ? ' Dark' : ' Light')
    const t = await tab(name, { w, h, dark, reduced: true })
    const foot = "document.querySelector('body > [data-shell=footer]')"
    const below = () => t.ev(`(() => {
      const foot = ${foot}, links = [...foot.querySelectorAll('nav a, .shell-legal a')]
      const terms = links.find(a => a.textContent.trim() === 'Terms of Service')
      return document.querySelectorAll('[data-shell=footer]').length === 1 && foot.getBoundingClientRect().top >= innerHeight - 1
        && terms?.pathname === '/terms' && links.length === 5 && links.some(a => a.pathname === '/atlas/') && links.some(a => a.pathname === '/privacy')
        && links.every(a => { const r = a.getBoundingClientRect(); return r.height >= 44 && r.width >= 44 }) && document.documentElement.scrollWidth <= innerWidth
    })()`)
    for (const path of ['404.html', 'library/#buttons', 'library/#registers', 'library/#motion-glyph', 'glyphs/']) {
      await t.send('Page.navigate', { url: url + path })
      await waitFor(() => t.ev(`document.readyState === 'complete' && !!${foot}`), path)
      if (path.startsWith('library')) await waitFor(() => t.ev("!!document.querySelector('#title').textContent"), 'the library')
      await sleep(300)
      if (path === '404.html' || path.startsWith('library')) check(name + ' ' + path + ' starts the shared footer below the fold, with 44px links and Terms of Service', await below())
      check(name + ' ' + path + ' wears one navigation bar and one theme button', await t.ev("document.querySelectorAll('[data-shell=nav]').length === 1 && document.querySelectorAll('#theme').length === 1 && document.querySelector('.shell').getBoundingClientRect().top === 0"))
      const reached = await t.ev(`(() => { scrollTo(0, document.documentElement.scrollHeight); return new Promise(r => requestAnimationFrame(() => r(${foot}.getBoundingClientRect().bottom <= innerHeight + 1))) })()`)
      check(name + ' ' + path + ' reaches the footer at the end of the page', reached)
      if (path === 'library/#buttons') check(name + ' the library bar leaves with the library instead of covering the footer', await t.ev(`document.querySelector('.pagebar').getBoundingClientRect().bottom <= ${foot}.getBoundingClientRect().top + 1`))
    }
    await t.send('Page.navigate', { url: url + 'library/?bar#buttons' })
    await waitFor(() => t.ev("!!document.querySelector('#stage button')"), 'the library bar')
    check(name + ' the library bar and index stay put under the navigation while the example scrolls', await t.ev(`(async () => {
      const nav = document.querySelector('.shell'), bar = document.querySelector('.pagebar'), rail = document.querySelector('#catalog')
      scrollTo(0, 60)
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
      const n = nav.getBoundingClientRect(), b = bar.getBoundingClientRect(), c = rail.getBoundingClientRect()
      const segment = document.querySelector('.filter').getBoundingClientRect()
      return Math.abs(b.top - n.bottom) < 1 && segment.top >= b.top && segment.bottom <= b.bottom && (!rail.getClientRects().length || Math.abs(c.top - b.bottom) < 1)
    })()`))
    const small = () => t.ev(`[...document.querySelectorAll('.pagebar a, .pagebar button, .bar button, .settings button, #controls select, #controls .mb-select-trigger, .mount .foot button, .verdict button, #review .foot button, #board .foot a, #board .foot button')]
      .filter(el => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden')
      .map(el => [el.id || el.textContent.trim().slice(0, 24), Math.round(el.getBoundingClientRect().width), Math.round(el.getBoundingClientRect().height)])
      .filter(([, w, h]) => w < 44 || h < 44)`)
    // Touch targets: the phone layout. The desktop switch is deliberately compact for a mouse.
    if (w === 390) for (const path of ['library/#buttons', 'library/#mix?buttons=shape%3DRounded&marks=']) {
      await t.send('Page.navigate', { url: url + path })
      await waitFor(() => t.ev("!!document.querySelector('#title').textContent"), path)
      await sleep(400)
      const under = await small()
      check(name + ' ' + path + ' keeps every library control at least 44 by 44 pixels', !under.length, JSON.stringify(under))
    }
    await t.send('Page.navigate', { url: url + 'library/#registers?view=Side%20by%20side' })
    await waitFor(() => t.ev("document.querySelectorAll('.rg-sheet').length === 2"), 'two registers')
    check(name + ' registers repaint palette, lettering and corners while spacing holds', await t.ev(`(() => {
      const [a, b] = [...document.querySelectorAll('.rg-sheet')].map(el => {
        const s = getComputedStyle(el), title = getComputedStyle(el.querySelector('.mb-title')), pill = getComputedStyle(el.querySelector('.mb-pill'))
        return { bg: s.backgroundColor, font: title.fontFamily, weight: title.fontWeight, radius: pill.borderTopLeftRadius, row: pill.minHeight }
      })
      return a.bg !== b.bg && a.font !== b.font && a.weight !== b.weight && a.radius !== b.radius && a.row === b.row
    })()`))
    const neutralSurface = 'rgb(255, 255, 255)|rgb(22, 22, 22)'.split('|')[dark ? 1 : 0]
    const editorialSurface = 'rgb(243, 239, 229)|rgb(19, 23, 28)'.split('|')[dark ? 1 : 0]
    const instrumentSurface = 'rgb(247, 249, 251)|rgb(14, 19, 27)'.split('|')[dark ? 1 : 0]
    check(name + ' unqualified :root defaults to neutral fallback without editorial-ink serif or cream', await t.ev(`(() => {
      const r = getComputedStyle(document.documentElement)
      return !document.documentElement.hasAttribute('data-register')
        && getComputedStyle(document.querySelector('.pagebar')).backgroundColor === ${JSON.stringify(neutralSurface)}
        && !/Instrument Serif/i.test(r.getPropertyValue('--mb-display'))
    })()`))
    await t.send('Page.navigate', { url: url + 'library/#registers?register=Instrument&scope=Whole%20library' })
    await waitFor(() => t.ev("document.documentElement.dataset.register === 'instrument'"), 'library-wide instrument')
    await t.ev("location.hash = '#buttons'")
    await waitFor(() => t.ev("document.querySelector('#title').textContent === 'Buttons'"), 'leaving registers')
    const kept = await t.ev("document.documentElement.dataset.register === 'instrument' && getComputedStyle(document.querySelector('.pagebar')).backgroundColor")
    await t.send('Page.reload')
    await waitFor(() => t.ev("document.readyState === 'complete' && document.querySelector('#title').textContent === 'Buttons'"), 'reload')
    const reloaded = await t.ev("document.documentElement.dataset.register === 'instrument'")
    check(name + ' a library-wide instrument register dresses every example and survives a reload', kept === instrumentSurface && reloaded, String(kept))
    await t.send('Page.navigate', { url: url + 'library/#registers?register=Editorial%20ink&scope=Whole%20library' })
    await waitFor(() => t.ev("document.documentElement.dataset.register === 'editorial-ink'"), 'explicit editorial ink opt-in')
    check(name + ' a single Neutral example keeps its own paper, type and corners inside Editorial ink', await t.ev(`(() => {
      for (const [key, value] of [['scope', 'This example'], ['view', 'Single'], ['register', 'Neutral']]) {
        const control = document.getElementById('control-' + key)
        control.value = value
        control.dispatchEvent(new Event('change', { bubbles: true }))
      }
      const sheet = document.querySelector('.rg-sheet')
      const title = getComputedStyle(sheet.querySelector('.mb-title'))
      return document.querySelectorAll('.rg-sheet').length === 1
        && getComputedStyle(sheet).backgroundColor === ${JSON.stringify(neutralSurface)}
        && title.fontFamily.includes('IBM Plex Sans') && title.fontWeight === '500'
        && getComputedStyle(sheet.querySelector('.mb-pill')).borderTopLeftRadius === '8px'
        && document.documentElement.dataset.register === 'editorial-ink'
        && localStorage.getItem('manaburn.library.register') === 'editorial-ink'
    })()`))
    await t.ev("location.hash = '#buttons'")
    await waitFor(() => t.ev("document.querySelector('#title').textContent === 'Buttons'"), 'buttons in editorial')
    check(name + ' explicit Editorial ink opt-in activates archival paper and Instrument Serif', await t.ev(`document.documentElement.dataset.register === 'editorial-ink'
      && getComputedStyle(document.querySelector('.pagebar')).backgroundColor === ${JSON.stringify(editorialSurface)}
      && /Instrument Serif/i.test(getComputedStyle(document.documentElement).getPropertyValue('--mb-display'))
      && localStorage.getItem('manaburn.library.register') === 'editorial-ink'`))
    await t.send('Page.navigate', { url: url + 'library/#registers?register=Neutral&scope=Whole%20library' })
    await waitFor(() => t.ev("!document.documentElement.hasAttribute('data-register')"), 'neutral again')
    await t.ev("location.hash = '#buttons'")
    await waitFor(() => t.ev("document.querySelector('#title').textContent === 'Buttons'"), 'buttons in neutral')
    check(name + ' choosing Neutral returns the whole library to the unqualified :root fallback', await t.ev(`!document.documentElement.hasAttribute('data-register')
      && getComputedStyle(document.querySelector('.pagebar')).backgroundColor === ${JSON.stringify(neutralSurface)} && !localStorage.getItem('manaburn.library.register')`))
    // Verify all four roots (unqualified :root, product-native override, instrument, explicit editorial-ink) in real computed CSS.
    const fourRoots = await t.ev(`(() => {
      const read = () => {
        const s = getComputedStyle(document.documentElement)
        const probe = document.createElement('div')
        probe.className = 'mb'
        probe.innerHTML = ''
        const h = document.createElement('h1'); h.className = 'mb-display'; h.textContent = 'A'
        const b = document.createElement('button'); b.className = 'mb-pill'; b.textContent = 'Go'
        const c = document.createElement('div'); c.className = 'mb-card'
        probe.append(h, b, c)
        document.body.append(probe)
        const ps = getComputedStyle(probe), hs = getComputedStyle(h), bs = getComputedStyle(b), cs = getComputedStyle(c)
        const out = { bg: ps.backgroundColor, fg: ps.color, display: hs.fontFamily, weight: hs.fontWeight, cardBg: cs.backgroundColor, cardRadius: cs.borderTopLeftRadius, pillRadius: bs.borderTopLeftRadius, ctaBg: bs.backgroundColor, ctaFg: bs.color, space4: s.getPropertyValue('--mb-space-4').trim(), tap: s.getPropertyValue('--mb-tap').trim() }
        probe.remove()
        return out
      }
      const rootEl = document.documentElement
      rootEl.removeAttribute('data-register')
      const unqualified = read()
      const nativeSheet = new CSSStyleSheet()
      nativeSheet.replaceSync(":root { --mb-canvas: light-dark(#F4F1FA, #110E1B); --mb-surface: light-dark(#FFFFFF, #1B162A); --mb-ink: light-dark(#1A1529, #F2EEFF); --mb-accent: light-dark(#6D3CE8, #B197FC); --mb-accent-text: light-dark(#5829CC, #C4B0FF); --mb-cta-bg: light-dark(#6D3CE8, #B197FC); --mb-cta-fg: light-dark(#FFFFFF, #110E1B); --mb-display: 'IBM Plex Mono', monospace; --mb-card-radius: 12px; --mb-pill-radius: 6px; }")
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, nativeSheet]
      const productNative = read()
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter(s => s !== nativeSheet)
      rootEl.setAttribute('data-register', 'instrument')
      const instrument = read()
      rootEl.setAttribute('data-register', 'editorial-ink')
      const editorial = read()
      rootEl.removeAttribute('data-register')
      return { unqualified, productNative, instrument, editorial, overflow: document.documentElement.scrollWidth - innerWidth }
    })()`)
    const bgs = new Set([fourRoots.unqualified.bg, fourRoots.productNative.bg, fourRoots.instrument.bg, fourRoots.editorial.bg])
    check(name + ' all four roots (unqualified :root, product-native, instrument, editorial-ink) compute distinct surfaces, display faces and radii with shared mechanics',
      bgs.size === 4
      && /IBM Plex Sans/i.test(fourRoots.unqualified.display) && !/Instrument Serif/i.test(fourRoots.unqualified.display)
      && /IBM Plex Mono/i.test(fourRoots.productNative.display) && fourRoots.productNative.cardRadius === '12px'
      && /IBM Plex Sans/i.test(fourRoots.instrument.display) && fourRoots.instrument.weight === '600' && fourRoots.instrument.cardRadius === '3px'
      && /Instrument Serif/i.test(fourRoots.editorial.display) && fourRoots.editorial.weight === '400' && fourRoots.editorial.cardRadius === '16px'
      && [fourRoots.unqualified, fourRoots.productNative, fourRoots.instrument, fourRoots.editorial].every(r => r.space4 === '16px' && r.tap === '44px')
      && fourRoots.overflow <= 0,
      JSON.stringify(fourRoots))
    await t.ev("location.hash = '#studio-footer'")
    await waitFor(() => t.ev("!!document.querySelector('.cp-viewport .mb-studio-footer')"), 'the footer specimen')
    const said = () => t.ev("document.querySelector('.cp-viewport + [role=status]').textContent")
    // The status follows the preview's scroll; give a busy first tab up to 2 s to say so.
    const settles = async ok => { let text = ''; for (const end = Date.now() + 2000; Date.now() < end; await sleep(100)) if (ok(text = await said())) break; return text }
    const first = await settles(s => s.startsWith('Below the fold'))
    check(name + ' the footer specimen waits below its own fold on a short page', await t.ev(`(() => {
      const frame = document.querySelector('.cp-viewport'), foot = frame.querySelector('.mb-studio-footer')
      return foot.getBoundingClientRect().top >= frame.getBoundingClientRect().top + frame.clientHeight - 1
    })()`) && first.startsWith('Below the fold'), first)
    await t.ev("document.querySelector('.cp-viewport').scrollTop = 1e6")
    const reached = await settles(s => s === 'The footer is in view.')
    await t.ev("document.querySelector('.cp-viewport').scrollTop = 0")
    const back = await settles(s => s.startsWith('Below the fold'))
    check(name + ' the footer specimen reports the footer only while it is in view', reached === 'The footer is in view.' && back.startsWith('Below the fold'), reached)
    await t.close()
  }
}

// The retired Brand Portal redirects into the library's print study, and the
// panel swapper never paints two panels at once.
if (want('print')) {
  for (const w of [390,1440]) for (const dark of [false,true]) {
    const name = 'print ' + w + (dark ? ' Dark' : ' Light')
    const t = await tab(name, { w, h: w === 390 ? 844 : 900, dark, reduced: true })
    await t.send('Page.navigate', { url: url+'portal/' })
    await waitFor(() => t.ev("document.readyState === 'complete' && !!document.querySelector('#stage canvas')"), 'the print study')
    check(name+' redirects /portal/ into the library print study',
      await t.ev("location.pathname === '/library/' && location.hash === '#print' && document.querySelector('#title').textContent === 'Imagery and print'"))
    const bitmap = () => t.ev("document.querySelector('#stage canvas').toDataURL()")
    await waitFor(() => t.ev(`(() => {
      const c = document.querySelector('#stage canvas')
      // Read only once mountPrint owns the context (it sets the label first).
      return c.hasAttribute('aria-label') && c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i) => i%4 === 3 && v > 0)
    })()`), 'a printed subject')
    const select = (key,value) => t.ev(`(() => {
      const input = document.getElementById('control-${key}')
      input.value = '${value}'
      input.dispatchEvent(new Event('change'))
    })()`)
    const prints = new Set()
    for (const process of ['AM halftone','FM stipple','Bayer dither','Atkinson dither','Particles']) {
      await select('process',process)
      const data = await bitmap()
      if (data.length > 2000) prints.add(data)
    }
    check(name+' paints five distinct processes', prints.size === 5)
    const still = await bitmap()
    await sleep(120)
    check(name+' reduced motion holds the print', await bitmap() === still && await t.ev("document.querySelector('.br-print-tools .mb-pill-secondary').hidden"))
    await select('force','None')
    await t.media(dark,false)
    await waitFor(() => t.ev("!document.querySelector('.br-print-tools .mb-pill-secondary').hidden"), 'motion to resume')
    await select('subject','Crossing')
    await waitFor(() => t.ev("document.querySelector('#stage canvas').getAttribute('aria-label').includes('bridge')"), 'second subject')
    const inFlight = await t.ev(`new Promise(resolve => {
      const canvas = document.querySelector('#stage canvas')
      const first = canvas.toDataURL()
      requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => {
        resolve(canvas.toDataURL() !== first)
      })))
    })`)
    check(name+' particles travel to the new subject without ambient forces', inFlight)
    await t.media(dark,true)
    await waitFor(() => t.ev("document.querySelector('.br-print-tools .mb-pill-secondary').hidden"), 'live preference')
    const end = await bitmap()
    await sleep(180)
    check(name+' live motion change settles on the second subject', end !== still && end === await bitmap())
    check(name+' keeps the URL on the chosen variations', await t.ev("location.hash === '#print?process=Particles&force=None&subject=Crossing'"), await t.ev('location.hash'))
    check(name+' fits the viewport', await t.ev('document.documentElement.scrollWidth <= innerWidth'))
    // A palette of your own reaches every printed canvas without a reload.
    // Keep a strong reference through the paint. Chrome's debugger only holds
    // a weak reference to the promise while waiting for a dynamic import.
    const loadStore = () => t.ev(`window.printStoreReady = import('/shell/shell.mjs').then(({ store }) => {
      window.printStore = store
    })`)
    const dye = colors => t.ev(colors
      ? "window.printStore.set({ paper: '#F6E7C8', ink: '#2B1A3D', accent: '#E0457B', second: '#1F7A6B' })"
      : 'window.printStore.clear()')
    await loadStore()
    await dye(true)
    await sleep(200)
    check(name+' repaints the print when the page palette changes', await bitmap() !== end)
    await dye(false)
    for (const id of ['field-glyphs', 'motion-field', 'motion-glyph', 'ambient']) {
      await t.send('Page.navigate', { url: url+'library/?' + id + '#' + id })
      await waitFor(() => t.ev(`location.hash === '#${id}' && document.readyState === 'complete' && !!document.querySelector('#stage canvas')`), id)
      await loadStore()
      await sleep(500)
      const shot = async () => {
        const [x, y, width, height] = await t.ev("(() => { const c = document.querySelector('#stage canvas'); c.scrollIntoView({ block: 'center' }); const r = c.getBoundingClientRect(); return [r.x + scrollX, r.y + scrollY, r.width, r.height] })()")
        await t.ev('window.printPaint = new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))')
        const { data, height: h, width: w, bpp } = decodePngPixels(Buffer.from((await t.send('Page.captureScreenshot', { format: 'png', clip: { x, y, width, height, scale: 1 } })).data, 'base64'))
        const seen = new Map()
        for (let i = 0; i < w * h * bpp; i += bpp) { const key = [data[i], data[i + 1], data[i + 2]].join(); seen.set(key, (seen.get(key) ?? 0) + 1) }
        return [...seen].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([color]) => color)
      }
      const house = await shot()
      await dye(true)
      await sleep(400)
      const dyed = await shot()
      const [paper, card, ink, accent] = await t.ev(`(() => { const set = window.printStore.palette['${dark ? 'dark' : 'light'}']; return ['canvas', 'surface', 'ink', 'accent'].map(k => [1, 3, 5].map(i => parseInt(set[k].slice(i, i + 2), 16)).join()) })()`)
      // Fields and ambient dots blend at their edges, so only their paper is exact. Glyph grains are solid ink.
      check(name+' '+id+' repaints in the new palette', !dyed.some(c => house.includes(c)) && [paper, card].includes(dyed[0]) && (id !== 'motion-glyph' || dyed.includes(ink) && dyed.includes(accent)), JSON.stringify({ house: house.slice(0, 3), dyed: dyed.slice(0, 4), paper, ink, accent }))
      await dye(false)
    }
    // Rapid Next presses over the swap: at most one panel is ever in the frame.
    await t.media(dark,false)
    await t.send('Page.navigate', { url: url+'library/#motion-swap?pace=Slow' })
    await waitFor(() => t.ev("document.readyState === 'complete' && !!document.querySelector('.mo-slide img')"), 'the swap')
    const stacked = await t.ev(`new Promise(done => {
      const slide = document.querySelector('.mo-slide')
      const next = [...document.querySelectorAll('#stage button')].find(b => b.textContent === 'Next')
      let max = 0, presses = 0
      const t0 = performance.now()
      const timer = setInterval(() => { next.click(); if (++presses === 6) clearInterval(timer) }, 60)
      ;(function frame() {
        max = Math.max(max, slide.childElementCount)
        if (performance.now() - t0 < 1400) requestAnimationFrame(frame)
        else done(max)
      })()
    })`)
    check(name+' rapid panel swaps never stack two panels', stacked === 1, 'max ' + stacked)
    await t.close()
  }
}

// The library catalogues every navigation primitive as a working specimen.
// The Manaburn select and forgiving popovers, by keyboard, pointer and touch size.
if (want('overlays')) {
  for (const w of [390, 1280]) for (const dark of [false, true]) {
    const name = 'overlays ' + w + (dark ? ' Dark' : ' Light')
    const t = await tab(name, { w, h: w === 390 ? 844 : 900, dark })
    const key = async (k, code = { ArrowDown: 40, ArrowUp: 38, Enter: 13, Escape: 27, End: 35, Home: 36 }[k] ?? k.toUpperCase().charCodeAt(0)) => {
      // Enter carries its character so native buttons activate as they do for a person.
      const text = k.length === 1 ? k : k === 'Enter' ? '\r' : undefined
      await t.send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', key: k, code: k === 'Enter' ? 'Enter' : undefined, windowsVirtualKeyCode: code, text })
      await t.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, windowsVirtualKeyCode: code })
    }
    const moveTo = async (x, y, steps = 1, from) => {
      for (let i = 1; i <= steps; i++) {
        const [px, py] = from ? [from[0] + (x - from[0]) * i / steps, from[1] + (y - from[1]) * i / steps] : [x, y]
        await t.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: px, y: py })
        if (steps > 1) await sleep(24)
      }
    }
    const show = async hash => {
      await t.send('Page.navigate', { url: url + 'library/?' + hash.replace(/\W/g, '') + '#' + hash })
      await waitFor(() => t.ev("document.readyState === 'complete' && !!document.querySelector('#stage button')"), hash)
      await sleep(200)
    }
    await show('select')
    const field = '#stage .mb-select-trigger'
    check(name + ' select replaces the native chrome with a named combobox and keeps the native value', await t.ev(`(() => {
      const b = document.querySelector('${field}'), native = document.querySelector('#cp-sailing'), r = b.getBoundingClientRect()
      return b.getAttribute('role') === 'combobox' && b.getAttribute('aria-label') === 'Destination' && native.hidden && !native.getClientRects().length
        && b.textContent === native.value && r.height >= 44 && getComputedStyle(b).appearance !== 'menulist'
    })()`))
    await t.ev(`document.querySelector('${field}').focus()`)
    await key('ArrowDown')
    await sleep(30)
    const opening = await t.ev(`(() => { const s = getComputedStyle(document.querySelector('.mb-listbox')); return [Number(s.opacity), s.transform, s.transformOrigin] })()`)
    await sleep(200)
    await t.ev(`Promise.all(document.querySelector('.mb-listbox').getAnimations().filter(a => a.playState === 'running').map(a => a.finished))`)
    const opened = await t.ev(`(() => {
      const b = document.querySelector('${field}'), list = document.querySelector('.mb-listbox'), l = list.getBoundingClientRect(), r = b.getBoundingClientRect()
      const selected = list.querySelector('[aria-selected=true]')
      const fails = []
      if (b.getAttribute('aria-expanded') !== 'true' || b.getAttribute('aria-activedescendant') !== selected.id || document.activeElement !== b) fails.push('state')
      if (getComputedStyle(selected.querySelector('.mb-listbox-check')).visibility !== 'visible'
        || ![...list.querySelectorAll('[aria-selected=false] .mb-listbox-check')].every(c => getComputedStyle(c).visibility === 'hidden')) fails.push('check')
      if (!(l.top >= r.bottom && l.width >= r.width - 1 && l.right <= innerWidth)) fails.push('place ' + JSON.stringify([Math.round(l.top), Math.round(r.bottom), Math.round(l.width), Math.round(r.width), Math.round(l.right)]))
      if (![...list.querySelectorAll('[role=option]')].every(o => o.offsetHeight >= 44)) fails.push('rows')
      return fails
    })()`)
    check(name + ' select opens by keyboard from the field edge without a zero scale', !opened.length && opening[0] < 1 && /matrix\(0\.9[5-9]/.test(opening[1]) && / 0px$/.test(opening[2]), JSON.stringify([opening, opened]))
    await key('End')
    await key('Enter')
    await sleep(250)
    check(name + ' select chooses with Enter, fires change and returns to the field', await t.ev(`(() => {
      const b = document.querySelector('${field}')
      return document.querySelector('#cp-sailing').value === 'Saltholm' && b.textContent === 'Saltholm' && document.activeElement === b
        && b.getAttribute('aria-expanded') === 'false' && document.querySelector('#stage [role=status]').textContent === 'Destination: Saltholm'
    })()`))
    await key('l')
    const typed = await t.ev(`document.querySelector('#cp-sailing').value`)
    await key('ArrowDown'); await sleep(200); await key('ArrowUp'); await key('Escape'); await sleep(250)
    check(name + ' select jumps by typing and Escape leaves the choice unchanged', typed === 'Lantern Point' && await t.ev(`document.querySelector('#cp-sailing').value === 'Lantern Point' && document.querySelector('${field}').getAttribute('aria-expanded') === 'false'`), typed)
    await t.click(field)
    await sleep(250)
    await t.click('.mb-listbox [role=option]:first-child')
    await sleep(250)
    check(name + ' select chooses by pointer and closes', await t.ev(`document.querySelector('#cp-sailing').value === 'Grey Skerry' && !document.querySelector('.mb-listbox').matches(':popover-open')`))
    await t.ev(`document.querySelector('#controls .mb-select-trigger').scrollIntoView({ block: 'center' })`)
    await sleep(100)
    await t.click('#controls label:nth-child(1) .mb-select-trigger')
    await sleep(250)
    await t.ev(`[...document.querySelectorAll('.mb-listbox:popover-open [role=option]')].find(o => o.textContent === 'Disabled').click()`)
    await waitFor(() => t.ev(`location.hash === '#select?state=Disabled'`), 'the disabled variation')
    check(name + ' the library inspector wears the same select and applies its choice', await t.ev(`document.querySelector('${field}').disabled && document.querySelector('#controls .mb-select-trigger').textContent === 'Disabled' && document.documentElement.scrollWidth <= innerWidth`))
    // Narrowing the window while the list is open keeps it inside the screen.
    if (w === 1280) {
      await show('select?list=Long%2C%20grouped')
      await t.click(field)
      await sleep(300)
      await t.size(390, 844)
      await sleep(400)
      await t.ev(`document.querySelector('${field}').focus()`)
      await key('End'); await sleep(200)
      const fit = await t.ev(`(() => { const l = document.querySelector('.mb-listbox').getBoundingClientRect(), vw = document.documentElement.clientWidth; return [Math.round(l.left), Math.round(l.right), vw] })()`)
      await key('Escape'); await sleep(200)
      await t.size(1280, 900)
      check(name + ' an open select narrows with the window and stays on screen', fit[0] >= 0 && fit[1] <= fit[2], JSON.stringify(fit))
    }
    await show('select?list=Long%2C%20grouped')
    await t.ev(`document.querySelector('${field}').focus()`)
    await key('ArrowDown'); await sleep(200)
    for (let i = 0; i < 10; i++) await key('ArrowDown')
    await sleep(150)
    const landed = await t.ev(`(() => {
      const list = document.querySelector('.mb-listbox'), row = list.querySelector('[data-active]'), l = list.getBoundingClientRect(), r = row.getBoundingClientRect()
      return r.top >= l.top - 1 && r.bottom <= l.bottom + 1 ? row.textContent : row.textContent + ' (out of view)'
    })()`)
    await key('Home'); await key('End'); await sleep(150)
    const end = await t.ev(`(() => {
      const list = document.querySelector('.mb-listbox'), row = list.querySelector('[data-active]'), l = list.getBoundingClientRect(), r = row.getBoundingClientRect()
      return row.textContent + (r.top >= l.top - 1 && r.bottom <= l.bottom + 1 ? '' : ' (out of view)')
    })()`)
    await key('Escape')
    check(name + ' select steps over a cancelled sailing and keeps the active option in view', landed === 'Whistling Sands' && end === 'Whistling Sands'
      && await t.ev(`document.querySelectorAll('.mb-listbox [role=group]').length === 3`), landed + ' / ' + end)
    // Tab commits the active option and moves on, even from a list long enough to scroll.
    await t.ev(`document.querySelector('${field}').focus()`)
    await key('Enter'); await sleep(200); await key('Home'); await key('End'); await sleep(150)
    await key('Tab', 9); await sleep(300)
    const tabbed = await t.ev(`[document.activeElement.tagName, document.activeElement.textContent.trim().slice(0, 20), document.querySelector('#cp-sailing').value, !!document.querySelector('.mb-listbox:popover-open')]`)
    check(name + ' Tab from a long open list commits the choice and moves focus to the next control', tabbed[0] !== 'BODY' && tabbed[2] === 'Whistling Sands' && !tabbed[3]
      && await t.ev(`document.activeElement !== document.querySelector('${field}') && !document.activeElement.closest('.mb-listbox')`), JSON.stringify(tabbed))

    if (w === 1280) {
      await show('menu?corridor=Shown')
      const box = sel => t.ev(`(() => { const r = ${sel}.getBoundingClientRect(); return [r.left, r.top, r.width, r.height] })()`)
      const openMenus = () => t.ev(`[...document.querySelectorAll('.mb-menu:popover-open')].map(m => m.getAttribute('aria-label'))`)
      await t.click('.cp-menubar > button:nth-of-type(2)')
      await sleep(250)
      const [l, top, mw, h] = await box(`[...document.querySelectorAll('.mb-menu:popover-open .mb-menu-item')].find(n => n.textContent === 'Save as')`)
      await moveTo(l + 40, top + h / 2)
      const early = await openMenus()
      await sleep(260)
      const [sl, st, , sh] = await box(`document.querySelector('.mb-menu[aria-label="Save as"]')`)
      const start = [l + mw - 30, top + h / 2], end = [sl + 30, st + sh - 22]
      await moveTo(...start)
      let drawn = false
      for (let i = 1; i <= 14; i++) {
        await moveTo(start[0] + (end[0] - start[0]) * i / 14, start[1] + (end[1] - start[1]) * i / 14)
        await sleep(28)
        if (i === 4) drawn = await t.ev(`document.querySelector('.cp-corridor').matches(':popover-open') && document.querySelector('.cp-corridor polygon').getAttribute('points').split(' ').length === 4`)
      }
      await sleep(250)
      check(name + ' a submenu waits for hover intent and survives a diagonal sweep across its neighbours', early.length === 1 && drawn
        && JSON.stringify(await openMenus()) === '["Export","Save as"]', JSON.stringify(early))
      await key('Escape'); await sleep(200)
      const afterOne = await openMenus()
      await key('Escape'); await sleep(250)
      check(name + ' Escape closes one layer at a time and returns focus to the trigger', JSON.stringify(afterOne) === '["Export"]'
        && await t.ev(`!document.querySelector('.mb-menu:popover-open') && document.activeElement.textContent === 'Export'`), JSON.stringify(afterOne))
      // Keys inside a submenu stay in the submenu.
      await show('menu')
      await t.ev(`document.querySelectorAll('.cp-menubar > button')[1].focus()`)
      await key('Enter'); await sleep(250)
      await key('ArrowRight', 39); await sleep(250)
      // Beside its menu or, with no room there, stacked clear of it: never over it.
      const overlap = await t.ev(`(() => {
        const [a, b] = [...document.querySelectorAll('.mb-menu:popover-open')].map(m => m.getBoundingClientRect())
        return !b ? -1 : Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))
      })()`)
      check(name + ' an open submenu leaves every command in its menu uncovered', overlap === 0, overlap)
      await key('ArrowDown'); await key('ArrowDown')
      const focused = await t.ev('document.activeElement.textContent')
      await key('Enter'); await sleep(300)
      check(name + ' arrow keys move within a submenu and Enter chooses there', focused === 'SVG outline'
        && await t.ev(`document.querySelector('#stage [role=status]').textContent === 'Chose Export › Save as › SVG outline.' && !document.querySelector('.mb-menu:popover-open')`), focused)
      await show('menu?grace=Strict')
      await t.click('.cp-menubar > button:nth-of-type(2)')
      await sleep(250)
      await moveTo(l + 40, top + h / 2); await sleep(260)
      await moveTo(...start)
      for (let i = 1; i <= 14; i++) { await moveTo(start[0] + (end[0] - start[0]) * i / 14, start[1] + (end[1] - start[1]) * i / 14); await sleep(28) }
      await sleep(250)
      check(name + ' the strict comparison drops the same submenu', !(await openMenus()).includes('Save as'))
      // A real mouse can leave a row on its last pixel; the panel must still close.
      await key('Escape'); await sleep(250)
      await t.click('.cp-menubar > button:nth-of-type(2)')
      await sleep(250)
      await moveTo(l + 40, top + h / 2); await sleep(260)
      const edge = Math.ceil(top + h)
      await moveTo(l + 40, edge)
      await sleep(60)
      await moveTo(l + 40, edge + 8)
      await sleep(200)
      check(name + ' leaving a row on its edge pixel still closes a strict submenu', !(await openMenus()).includes('Save as'), String(edge))
      await key('Escape'); await sleep(250)
      await show('menu')
      await t.click('.cp-menubar > button:nth-of-type(1)')
      await sleep(250)
      const [ex, ey, ew, eh] = await box(`document.querySelectorAll('.cp-menubar > button')[1]`)
      await moveTo(ex + ew / 2, ey + eh / 2)
      check(name + ' a neighbouring menu opens at once and fully inked', await t.ev(`(() => {
        const open = [...document.querySelectorAll('.mb-menu:popover-open')]
        return open.length === 1 && open[0].getAttribute('aria-label') === 'Export' && getComputedStyle(open[0]).opacity === '1'
      })()`))
      await key('Escape'); await sleep(250)
      await show('popover?pace=Slow')
      await t.click('#stage .mb-pill')
      await sleep(60)
      const moving = await t.ev(`document.querySelector('#cp-stock').getAnimations().some(a => a.playState === 'running')`)
      await t.media(dark, true)
      // Well inside the 720 ms slowed entrance: only a settle can have ended it.
      await sleep(120)
      const settled = await t.ev(`(() => {
        const p = document.querySelector('#cp-stock'), s = getComputedStyle(p)
        return [p.getAnimations().filter(a => a.playState === 'running').length, s.opacity, s.transform]
      })()`)
      check(name + ' turning on reduced motion settles a moving popover at once', moving && settled[0] === 0 && settled[1] === '1' && settled[2] === 'none', JSON.stringify([moving, settled]))
      await t.click('#stage .mb-pill')
      await sleep(30)
      await t.click('#stage .mb-pill')
      await sleep(20)
      check(name + ' under reduced motion the popover opens and closes without travel', await t.ev(`(() => { const p = document.querySelector('#cp-stock'); return p.matches(':popover-open') && !p.getAnimations().some(a => a.playState === 'running') && getComputedStyle(p).transform === 'none' })()`))
      await t.media(dark, false)
    }
    if (w === 390) {
      // A phone has no room beside a menu: the submenu stacks clear of it, and its rows stay tappable.
      await show('menu')
      await t.ev(`document.querySelector('.cp-menubar').scrollIntoView({ block: 'center' })`)
      await t.click('.cp-menubar > button:nth-of-type(2)'); await sleep(300)
      await t.ev(`[...document.querySelectorAll('.mb-menu:popover-open .mb-menu-item')].find(n => n.textContent === 'Save as').click()`); await sleep(350)
      const phone = await t.ev(`(() => {
        const [a, b] = [...document.querySelectorAll('.mb-menu:popover-open')].map(m => m.getBoundingClientRect())
        if (!b) return 'no submenu'
        const covered = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))
        const own = document.querySelector('.mb-menu[aria-label=Export]')
        const hidden = [...own.querySelectorAll('.mb-menu-item')].filter(n => n.closest('.mb-menu') === own).filter(n => {
          const r = n.getBoundingClientRect()
          return !n.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
        }).map(n => n.textContent)
        return covered === 0 && !hidden.length && b.bottom <= innerHeight && b.top >= 0 ? 'clear' : JSON.stringify({ covered, hidden })
      })()`)
      check(name + ' on a phone an open submenu leaves every command in its menu readable and tappable', phone === 'clear', phone)
      await key('Escape'); await sleep(200); await key('Escape'); await sleep(250)
    }
    // Page examples wear the same select: Settings explores without committing, Ledger filters.
    await t.send('Page.navigate', { url: url + 'tune/#kit/settings' })
    await waitFor(() => t.ev("document.readyState === 'complete' && !!document.querySelector('[data-field=vessel] .mb-select-trigger')?.getClientRects().length"), 'settings')
    const model = '[data-field=vessel] .mb-select-trigger'
    await t.ev(`(() => { const b = document.querySelector('${model}'); b.scrollIntoView({ block: 'center' }); b.focus() })()`)
    await key('Home'); await sleep(250); await key('ArrowDown'); await sleep(120); await key('Escape'); await sleep(250)
    const kept = await t.ev(`[document.querySelector('#s-vessel').value, document.querySelector('${model}').textContent, document.querySelector('${model}').getAttribute('aria-label')]`)
    await key('ArrowDown'); await sleep(250); await key('ArrowDown'); await key('Enter'); await sleep(250)
    check(name + ' the Settings example explores vessels without committing and chooses with Enter', JSON.stringify(kept) === '["marram","Marram","Usual vessel"]'
      && await t.ev(`document.querySelector('#s-vessel').value === 'fulmar' && document.querySelector('${model}').textContent === 'Fulmar'`), JSON.stringify(kept))
    await t.send('Page.navigate', { url: url + 'tune/#kit/ledger' })
    await waitFor(() => t.ev("!!document.querySelector('.om-filters .mb-select-trigger')?.getClientRects().length"), 'ledger')
    await t.ev(`document.querySelector('.om-filters .mb-select-trigger').scrollIntoView({ block: 'center' })`)
    await t.click('.om-filters .mb-select-trigger')
    await sleep(300)
    await t.ev(`[...document.querySelectorAll('.mb-listbox:popover-open [role=option]')].find(o => o.textContent === 'Held').click()`)
    await sleep(250)
    check(name + ' the Ledger example filters by status through the same select', await t.ev(`document.querySelector('#ledger-status').value === 'held'
      && [...document.querySelectorAll('[data-view-panel=ledger] .om-table tbody tr')].every(r => /Held/.test(r.textContent))`))
    check(name + ' overlays leave no horizontal overflow', await t.ev('document.documentElement.scrollWidth <= innerWidth'))
    await t.close()
  }
}

if (want('navigation')) {
  for (const w of [390,1280,1440]) for (const dark of [false,true]) {
    const name = 'navigation ' + w + (dark ? ' Dark' : ' Light')
    const t = await tab(name, { w, h: w === 390 ? 844 : 900, dark })
    const show = async id => {
      // A fresh document per specimen keeps each layer's lifecycle independent.
      await t.send('Page.navigate', { url: url+'library/?' + id + '#' + id })
      await waitFor(() => t.ev(`document.readyState === 'complete' && !!document.querySelector('#stage button')`), id)
      await sleep(150)
    }
    const escape = async () => { for (const type of ['keyDown','keyUp']) await t.send('Input.dispatchKeyEvent', { type, key: 'Escape', windowsVirtualKeyCode: 27 }) }
    const fits = () => t.ev('document.documentElement.scrollWidth <= innerWidth')
    await show('segment')
    check(name+' lists the four primitives under Navigation', await t.ev(`(() => {
      const text = document.querySelector('#entries')?.textContent ?? ''
      return ['Pill bar','Capsule menu','Drawer index','Route shell','Collapsible rail','Directory rail','Section tabs'].every(n => text.includes(n))
    })()`))
    await t.click('#stage button[role=tab]:last-of-type')
    await sleep(400)
    check(name+' pill bar moves the selection', await t.ev("document.querySelector('#stage button[role=tab]:last-of-type').getAttribute('aria-selected') === 'true'"))
    await show('capsule')
    await t.click('.cp-capsule-trigger')
    await waitFor(() => t.ev("document.querySelector('#cp-capsule').matches(':popover-open')"), 'capsule open')
    await sleep(400)
    check(name+' capsule stays inside its stage, clear of prose and its visible trigger', await t.ev(`(() => {
      const m = document.querySelector('#cp-capsule').getBoundingClientRect()
      const b = document.querySelector('.cp-capsule-trigger').getBoundingClientRect()
      const stage = document.querySelector('#stage').getBoundingClientRect()
      const lede = document.querySelector('#lede').getBoundingClientRect()
      const op = getComputedStyle(document.querySelector('.cp-capsule-trigger')).opacity
      return m.left >= stage.left - 1 && m.right <= stage.right + 1 && m.top >= stage.top && m.bottom <= stage.bottom + 1
        && m.top >= lede.bottom && m.top >= b.bottom - 1 && m.left >= 0 && m.right <= innerWidth && m.top >= 0 && m.bottom <= innerHeight
        && Math.abs(m.right - b.right) < 2 && op === '1'
        && document.querySelector('.cp-capsule-trigger').getAttribute('aria-expanded') === 'true'
    })()`) && await fits())
    check(name+' capsule links are visible and take the pointer', await t.ev(`(() => {
      const menu = document.querySelector('#cp-capsule')
      return getComputedStyle(menu).visibility === 'visible' && [...menu.querySelectorAll('a, button')].every(n => {
        const r = n.getBoundingClientRect()
        return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === n
      })
    })()`))
    await t.click('.cp-capsule-trigger')
    await waitFor(() => t.ev("!document.querySelector('#cp-capsule').matches(':popover-open')"), 'capsule trigger toggle close')
    await t.click('.cp-capsule-trigger')
    await waitFor(() => t.ev("document.querySelector('#cp-capsule').matches(':popover-open')"), 'capsule reopen')
    await escape()
    await waitFor(() => t.ev("!document.querySelector('#cp-capsule').matches(':popover-open')"), 'capsule dismissal')
    await show('drawer')
    await t.click('#stage .mb-pill')
    await waitFor(() => t.ev("document.querySelector('#cp-drawer').open"), 'drawer open')
    check(name+' drawer lists real navigation examples', await t.ev("[...document.querySelectorAll('#cp-drawer nav a')].map(a => a.hash).includes('#route')"))
    await escape()
    await waitFor(() => t.ev("!document.querySelector('#cp-drawer').open"), 'drawer dismissal')
    check(name+' drawer returns focus to its button', await t.ev("document.activeElement === document.querySelector('#stage .mb-pill')"))
    await show('route')
    await waitFor(() => t.ev("[...document.querySelectorAll('#stage img')].every(img => img.complete)"), 'route print')
    await t.ev('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))')
    const first = await t.ev("document.querySelector('.cp-route .mb-title').textContent")
    await t.click('#stage .cp-line:last-child .mb-pill:last-child')
    await waitFor(() => t.ev(`document.querySelector('.cp-route .mb-title').textContent !== ${JSON.stringify(first)} && !document.querySelector('.mb-route')`), 'next print')
    await t.click('#stage .cp-line:last-child .mb-pill-secondary')
    await waitFor(() => t.ev(`document.querySelector('.cp-route .mb-title').textContent === ${JSON.stringify(first)} && !document.querySelector('.mb-route')`), 'previous print')
    check(name+' route shell travels both ways and settles', await fits())
    const overlap = await t.ev(`new Promise(done => {
      document.querySelector('#stage .cp-line:last-child .mb-pill:last-child').click()
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const timing = part => document.getAnimations().find(a => a.effect?.pseudoElement === '::view-transition-' + part + '(mb-page)')?.effect.getComputedTiming()
        const old = timing('old'), next = timing('new')
        done(old && next ? next.delay - old.endTime : 'none')
      }))
    })`)
    check(name+' route pages never cross-fade: the new page waits for the old', overlap === 'none' || overlap >= 0, String(overlap))
    const tap = async sel => {
      await t.ev(`document.querySelector(${JSON.stringify(sel)}).scrollIntoView({ block: 'center' })`)
      await sleep(120)
      await t.click(sel)
    }
    await show('section-tabs')
    await tap('#stage [aria-label=Sections] button:last-of-type')
    await sleep(500)
    check(name+' section tabs and filters stay on one scannable row and keep every icon and label inside the spring pill', await t.ev(`[...document.querySelectorAll('#stage .mb-segment')].every(bar => {
      const buttons = [...bar.querySelectorAll(':scope > button')], copies = [...bar.querySelectorAll('.mb-segment-ink > span')]
      const singleRow = new Set(buttons.map(b => Math.round(b.getBoundingClientRect().top))).size === 1
      return singleRow && copies.length === buttons.length && buttons.every((b, i) => {
        const a = b.getBoundingClientRect(), c = copies[i].getBoundingClientRect()
        return Math.abs(a.left - c.left) < 1 && Math.abs(a.width - c.width) < 1 && Math.abs(a.top - c.top) < 1
          && copies[i].querySelector('svg')?.getAttribute('aria-hidden') === 'true' && b.scrollWidth <= b.clientWidth + 1
      }) && !bar.querySelector('.mb-segment-ink [id]')
    })`) && await fits())
    await t.ev("localStorage.removeItem('manaburn.library.rail.product')")
    await show('rail')
    const wide = await t.ev("document.querySelector('#sc-rail').offsetWidth")
    const home = `(() => {
      const rail = document.querySelector('#sc-rail').getBoundingClientRect(), icon = document.querySelector('#sc-rail .mb-rail-toggle svg').getBoundingClientRect()
      const logo = document.querySelector('#sc-rail .sc-logo').getBoundingClientRect()
      return { x: Math.round((icon.left - rail.left) * 2) / 2, y: Math.round((icon.top - rail.top) * 2) / 2, belowLogo: icon.top >= logo.bottom }
    })()`
    const open = await t.ev(home)
    await tap('#sc-rail .mb-rail-toggle')
    await sleep(500)
    const shut = await t.ev(home)
    check(name+' rail toggle keeps one home, open or collapsed', open.x === shut.x && open.y === shut.y, JSON.stringify({ open, shut }))
    check(name+' collapsed rail shows one centered, coloured active icon and no trailing marker', await t.ev(`(() => {
      const rail = document.querySelector('#sc-rail'), active = rail.querySelector('[aria-current]'), icon = active.querySelector('svg')
      const r = rail.getBoundingClientRect(), a = active.getBoundingClientRect(), i = icon.getBoundingClientRect()
      const centre = (r.left + r.right) / 2, tint = getComputedStyle(icon).color, plain = getComputedStyle(rail.querySelector('.mb-rail-item:not([aria-current]) svg')).color
      const markers = [...active.children].filter(n => !n.matches('svg, .mb-rail-label') && n.getClientRects().length).length
      return Math.abs((i.left + i.right) / 2 - centre) <= .5 && Math.abs((i.top + i.bottom) / 2 - (a.top + a.bottom) / 2) <= .5
        && Math.abs((a.left + a.right) / 2 - centre) <= .5 && tint !== plain && markers === 0
        && getComputedStyle(active, '::after').content === 'none'
    })()`))
    check(name+' rail collapses to named icons and remembers it', await t.ev(`(() => {
      const rail = document.querySelector('#sc-rail'), toggle = rail.querySelector('.mb-rail-toggle')
      return rail.dataset.collapsed === 'true' && rail.offsetWidth < ${wide} && rail.offsetWidth <= 72 && toggle.getAttribute('aria-expanded') === 'false'
        && [...rail.querySelectorAll('.mb-rail-item')].every(n => n.querySelector('.mb-rail-label')?.textContent.trim())
    })()`) && await t.ev("localStorage.getItem('manaburn.library.rail.product') === 'true'") && await fits())
    const row = '#sc-rail .sc-group button:nth-child(2)'
    const focusedChip = `(() => {
      const item = document.querySelector('#sc-rail .sc-group button:focus')
      return item && getComputedStyle(item).overflow === 'visible' && getComputedStyle(item.querySelector('.mb-rail-label')).opacity === '1'
    })()`
    if (w === 390) {
      await t.send('Emulation.setTouchEmulationEnabled', { enabled: true })
      const point = await t.ev(`(() => {
        const item = document.querySelector('${row}')
        item.scrollIntoView({ block: 'center', behavior: 'instant' })
        const r = item.getBoundingClientRect()
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
      })()`)
      await t.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] })
      await t.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await sleep(300)
      check(name+' tapping an icon reveals its label', await t.ev(focusedChip))
      await sleep(1800)
      check(name+' the tap label clears the page without stealing focus', await t.ev(`(() => {
        const item = document.querySelector('${row}')
        return item.matches(':focus') && getComputedStyle(item.querySelector('.mb-rail-label')).opacity === '0'
      })()`))
      await t.send('Emulation.setTouchEmulationEnabled', { enabled: false })
    } else {
      await tap(row)
      await t.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1 })
      await sleep(300)
      check(name+' leaving a clicked icon hides its label while the button keeps focus', await t.ev(`(() => {
        const item = document.querySelector('${row}')
        return item.matches(':focus:not(:hover)') && getComputedStyle(item.querySelector('.mb-rail-label')).opacity === '0'
      })()`))
      for (const type of ['keyDown', 'keyUp']) await t.send('Input.dispatchKeyEvent', { type, key: 'Tab', windowsVirtualKeyCode: 9 })
      await sleep(200)
      check(name+' tabbing to the next icon reveals its label', await t.ev(focusedChip))
    }
    await t.ev('location.reload()')
    await sleep(300)
    await waitFor(() => t.ev(`document.readyState === 'complete' && !!document.querySelector('#sc-rail')`), 'rail reload')
    check(name+' a remembered rail opens collapsed without animating', await t.ev("document.querySelector('#sc-rail').dataset.collapsed === 'true' && !document.querySelector('#sc-rail').hasAttribute('data-rail-live')"))
    await t.ev("localStorage.removeItem('manaburn.library.rail.product')")
    // Sample every frame of a collapse and an expand: rows, icons and the
    // reading pane must hold their lines while only the rail edge moves.
    const smooth = id => t.ev(`new Promise(done => {
      const rail = document.getElementById(${JSON.stringify(id)}), view = rail.nextElementSibling
      const seen = new Map(), note = (key, value) => (seen.get(key) ?? seen.set(key, new Set()).get(key)).add(value)
      let moving = false, frames = 0
      const sample = () => {
        frames++
        moving ||= rail.hasAttribute('data-rail-moving')
        for (const row of rail.querySelectorAll('.mb-rail-item')) {
          if (!row.getClientRects().length) continue
          // The toggle's chevron turns on purpose, so only its row is held still.
          const box = row.getBoundingClientRect(), icon = row.matches('.mb-rail-toggle') ? box : row.firstElementChild.getBoundingClientRect()
          note(row, Math.round(box.top) + '/' + Math.round(box.height) + '/' + Math.round(icon.left) + '/' + Math.round(icon.top))
        }
        for (const text of view.querySelectorAll('h3, p')) if (text.getClientRects().length) note(text, Math.round(text.getBoundingClientRect().height))
      }
      const run = (left, then) => { const end = performance.now() + 700; const tick = () => { sample(); performance.now() < end ? requestAnimationFrame(tick) : then() }; tick() }
      const toggle = rail.querySelector('.mb-rail-toggle')
      toggle.click()
      run(0, () => { toggle.click(); run(0, () => done({ moving, settled: !rail.hasAttribute('data-rail-moving'), frames,
        jumps: [...seen.values()].filter(v => v.size > 1).map(v => [...v].join(' | ')) })) })
    })`)
    for (const [id, example] of [['sc-rail', 'rail'], ['sc-directory', 'directory-rail']]) {
      await show(example)
      await sleep(300)
      const motion = await smooth(id)
      check(name+' '+example+' collapses and expands without text wrapping, row jumps or pane reflow mid-flight',
        motion.moving && motion.settled && motion.frames > 20 && !motion.jumps.length, JSON.stringify(motion))
    }
    await t.ev("['manaburn.library.rail.product', 'manaburn.library.rail.projects'].forEach(k => localStorage.removeItem(k))")
    await show('directory-rail')
    await tap('#sc-directory .mb-rail-toggle')
    await sleep(600)
    check(name+' collapsed emblems stay in place when a label is scrolled into view or found in page', await t.ev(`(() => {
      const rail = document.querySelector('#sc-directory')
      rail.querySelectorAll('.mb-rail-label').forEach(label => label.scrollIntoView({ block: 'nearest', inline: 'center' }))
      const edge = rail.getBoundingClientRect()
      return [...rail.querySelectorAll('.mb-rail-item')].filter(row => row.getClientRects().length).every(row => {
        const icon = row.firstElementChild.getBoundingClientRect()
        return row.scrollLeft === 0 && icon.left >= edge.left && icon.right <= edge.right
      })
    })()`))
    await t.ev("localStorage.removeItem('manaburn.library.rail.projects')")
    if (w === 390) {
      await show('directory-rail')
      await tap('#sc-directory .sc-group .mb-rail-item:nth-child(2)')
      await sleep(700)
      check(name+' choosing a place on a phone folds the list away to show it', await t.ev(`(() => {
        const rail = document.querySelector('#sc-directory'), view = rail.nextElementSibling
        return rail.dataset.collapsed === 'true' && getComputedStyle(view).display !== 'none' && view.querySelector('h3')?.textContent === 'Saltholm Ferries'
          && view.getBoundingClientRect().right <= rail.parentElement.getBoundingClientRect().right + 1
      })()`))
      await t.ev("localStorage.removeItem('manaburn.library.rail.projects')")
    }
    await show('flipbook')
    const folio = () => t.ev("document.querySelector('.mb-flipbook-folio').textContent")
    await tap('.mb-flipbook-folio + .mb-flipbook-turn')
    await sleep(450)
    const second = await folio()
    await t.ev("document.querySelector('.mb-flipbook-stage').focus()")
    for (const type of ['keyDown','keyUp']) await t.send('Input.dispatchKeyEvent', { type, key: 'ArrowLeft', code: 'ArrowLeft', windowsVirtualKeyCode: 37 })
    await sleep(450)
    check(name+' flipbook turns by button and arrow key, one spread at a time', second.startsWith('02') && (await folio()).startsWith('01')
      && await t.ev("document.querySelectorAll('.mb-flipbook-stage > *').length === 1") && await fits())
    if (w === 390) {
      await t.send('Emulation.setTouchEmulationEnabled', { enabled: true })
      const y = await t.ev(`(() => {
        const stage = document.querySelector('.mb-flipbook-stage')
        stage.scrollIntoView({ block: 'start', behavior: 'instant' })
        return Math.round(stage.getBoundingClientRect().top + 140)
      })()`)
      for (const [type,x] of [['touchStart', 290], ['touchMove', 214], ['touchMove', 125], ['touchEnd', 0]]) {
        await t.send('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y, id: 1 }] : [] })
      }
      await sleep(450)
      check(name+' one horizontal swipe turns one spread', (await folio()).startsWith('02') && await fits())
      await t.send('Emulation.setTouchEmulationEnabled', { enabled: false })
    }
    await t.ev("document.querySelector('.mb-flipbook-stage').focus({ preventScroll: true })")
    await t.ev("scrollTo(0, document.querySelector('.mb-flipbook').getBoundingClientRect().top + scrollY + 400)")
    await sleep(200)
    for (const type of ['keyDown','keyUp']) await t.send('Input.dispatchKeyEvent', { type, key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 })
    await sleep(900)
    check(name+' flipbook keeps its turn buttons in reach and opens each spread at its start', await t.ev(`(() => {
      const next = document.querySelector('.mb-flipbook-folio + .mb-flipbook-turn').getBoundingClientRect()
      const book = document.querySelector('.mb-flipbook').getBoundingClientRect()
      return next.top >= 0 && next.bottom <= innerHeight && book.top >= -1 && [...document.querySelectorAll('.mb-flipbook-chapters > button')].every(b => b.textContent.trim() && b.scrollWidth <= b.clientWidth + 1)
    })()`))
    await tap('.mb-flipbook-source-toggle')
    await waitFor(() => t.ev("document.querySelector('.mb-flipbook-source').open && document.querySelector('.mb-flipbook-source-text').textContent.includes('$description')"), 'flipbook source')
    await escape()
    await waitFor(() => t.ev("!document.querySelector('.mb-flipbook-source').open"), 'source dismissal')
    check(name+' flipbook source opens as plain text and returns focus', await t.ev("document.activeElement === document.querySelector('.mb-flipbook-source-toggle')"))
    await t.ev("document.querySelector('.mb-flipbook-chapters > button:nth-child(3)').click()")
    await waitFor(() => t.ev("!!document.querySelector('.mb-plate-face')"), 'type spread')
    check(name+' flipbook samples grow when readers double the root font size', await t.ev(`(() => {
      const samples = [...document.querySelectorAll('.mb-plate-face > :first-child')]
      const size = el => parseFloat(getComputedStyle(el).fontSize)
      const before = samples.map(size)
      const sheet = new CSSStyleSheet()
      sheet.replaceSync(':root { font-size: ' + 2 * size(document.documentElement) + 'px !important }')
      document.adoptedStyleSheets.push(sheet)
      return samples.every((el, i) => size(el) > before[i] && el.scrollWidth <= el.clientWidth + 1)
    })()`))
    await t.close()
  }
  // Classic scrollbars take a gutter from the viewport; no frame of a route
  // transition may scroll sideways in either layout.
  const sample = (t, go) => t.ev(`new Promise(done => {
    let max = 0
    const t0 = performance.now()
    ;${go}
    ;(function frame() {
      max = Math.max(max, document.documentElement.scrollWidth - document.documentElement.clientWidth)
      if (performance.now() - t0 < 700) requestAnimationFrame(frame)
      else done(max)
    })()
  })`)
  for (const mobile of [false, true]) {
    const name = 'navigation 390 ' + (mobile ? 'overlay' : 'classic') + ' scrollbars'
    const t = await tab(name, { w: 390, h: 844, dark: true })
    await t.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile })
    await t.send('Page.navigate', { url: url+'library/#print' })
    await waitFor(() => t.ev("document.readyState === 'complete' && !!document.querySelector('#stage canvas')"), 'print study')
    await sleep(400)
    const examples = []
    for (const hash of ['motion-swap', 'print', 'motion-field', 'identity']) examples.push(await sample(t, `location.hash = '${hash}'`))
    check(name+': library example changes never overflow', examples.every(v => v <= 0), examples.join(','))
    await t.send('Page.navigate', { url: url+'library/?route#route' })
    await waitFor(() => t.ev("document.readyState === 'complete' && !!document.querySelector('.cp-route')"), 'route specimen')
    await sleep(300)
    const library = [await sample(t, "document.querySelector('#stage .cp-line:last-child .mb-pill:last-child').click()"),
      await sample(t, "document.querySelector('#stage .cp-line:last-child .mb-pill-secondary').click()")]
    check(name+': library route transitions never overflow', library.every(v => v <= 0), library.join(','))
    await t.close()
  }
}

// The ambient field paints, lights up under the pointer, rests under
// reduced motion; the tactile quiz answers taps with pop, shake and sparks.
if (want('play')) {
  for (const [w, dark, reduced] of [[1280, false, false], [390, true, false], [1280, false, true]]) {
    const name = 'play ' + w + (dark ? ' Dark' : ' Light') + (reduced ? ' reduced' : '')
    const t = await tab(name, { w, h: w === 390 ? 844 : 900, dark, reduced })
    const fits = () => t.ev('document.documentElement.scrollWidth <= innerWidth')
    await t.send('Page.navigate', { url: url + 'library/?ambient#ambient' })
    await waitFor(() => t.ev(`document.readyState === 'complete' && !!document.querySelector('#stage .mb-ambient')`), 'ambient')
    await t.ev("document.querySelector('#stage .mb-ambient').scrollIntoView({ block: 'center' })")
    await sleep(600)
    // toDataURL, not getImageData: one readback per sample without a canvas warning.
    const ink = `(() => { const c = document.querySelector('#stage .mb-ambient'), blank = document.createElement('canvas')
      blank.width = c.width; blank.height = c.height
      const png = c.toDataURL(); let sum = 0; for (let i = 0; i < png.length; i++) sum = (sum * 31 + png.charCodeAt(i)) | 0
      return { bytes: png.length, empty: blank.toDataURL().length, sum, w: c.width } })()`
    const before = await t.ev(ink)
    check(name+' ambient field paints dots across its box', before.bytes > before.empty * 2 && before.w > 200, JSON.stringify(before))
    const [x, y] = await t.ev(`(() => { const r = document.querySelector('#stage .mb-ambient').getBoundingClientRect(); return [r.left + 40, r.top + 40] })()`)
    for (let i = 0; i < 12; i++) { await t.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x + i * 8, y: y + i * 3 }); await sleep(16) }
    await sleep(120)
    const after = await t.ev(ink)
    if (reduced) check(name+' ambient field holds one still frame under reduced motion', after.sum === before.sum, JSON.stringify({ before, after }))
    else check(name+' ambient field answers the pointer', after.sum !== before.sum, JSON.stringify({ before, after }))
    check(name+' ambient field never takes a click from the content above it', await t.ev(`(() => {
      const b = document.querySelector('#stage .sc-arcade .mb-pill').getBoundingClientRect()
      return document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)?.closest('.mb-pill') !== null
    })()`) && await fits())
    await t.send('Page.navigate', { url: url + 'library/?tactile#tactile' })
    await waitFor(() => t.ev(`document.readyState === 'complete' && document.querySelectorAll('#stage .sc-answer').length === 4`), 'quiz')
    await t.ev("document.querySelector('#stage .sc-quiz').scrollIntoView({ block: 'center' })")
    await sleep(700)
    await t.click('#stage .sc-answer:nth-child(2)')
    const wrong = await t.ev(`({ state: document.querySelector('#stage .sc-answer:nth-child(2)').dataset.state,
      moving: document.querySelector('#stage .sc-answer:nth-child(2)').getAnimations().length, status: document.querySelector('#stage .sc-status').textContent })`)
    check(name+' a wrong answer shakes and says so', wrong.state === 'wrong' && /Try another/.test(wrong.status) && (reduced ? wrong.moving === 0 : wrong.moving > 0), JSON.stringify(wrong))
    await t.click('#stage .sc-answer:nth-child(1)')
    const right = await t.ev(`({ state: document.querySelector('#stage .sc-answer:nth-child(1)').dataset.state, score: document.querySelector('#stage .sc-score-value').textContent,
      sparks: document.querySelectorAll('#stage .mb-spark').length, locked: [...document.querySelectorAll('#stage .sc-answer')].every(b => b.disabled) })`)
    check(name+' a right answer scores, locks the round and sparks unless motion is reduced', right.state === 'right' && right.score === '1' && right.locked
      && (reduced ? right.sparks === 0 : right.sparks > 0), JSON.stringify(right))
    await sleep(900)
    check(name+' sparks clean up after themselves', await t.ev("!document.querySelector('#stage .mb-sparks')") && await fits())
    await t.close()
  }
}

if (want('loading')) {
  for (const w of [390, 1440]) for (const entry of ['.shell-main', '.entrances']) for (const [path, ready] of [
    ['/components/', '#stage .mb-action-labels'], ['/motion/', '#large[data-mb-activity]'],
  ]) {
    const t = await tab('loading-' + w + path, { w, h: 844 })
    const door = entry + ' a[href="' + path + '"]'
    await t.send('Page.navigate', { url })
    await waitFor(() => t.ev(`document.readyState === 'complete' && !!document.querySelector('${door}')`), 'the shared menu')
    await t.send('Network.enable')
    await t.send('Network.setCacheDisabled', { cacheDisabled: true })
    await t.send('Network.emulateNetworkConditions', {
      offline: false, latency: 105, downloadThroughput: 390000, uploadThroughput: 120000,
    })
    // Include shifts immediately after the click. A user waiting for navigation
    // can see these even if they are excluded from the usual CLS calculation.
    await t.send('Page.addScriptToEvaluateOnNewDocument', { source: `
      window.shifts = []
      window.jumps = [0]
      new PerformanceObserver(list => {
        for (const e of list.getEntries()) {
          shifts.push(e.value)
          for (const { previousRect, currentRect } of e.sources) {
            jumps.push(Math.abs(currentRect.y - previousRect.y))
          }
        }
      }).observe({type:'layout-shift',buffered:true})
    ` })
    const mobileMenu = w === 390 && entry === '.shell-main'
    if (mobileMenu) await t.click('.shell-more')
    const feedback = mobileMenu ? '.shell-more' : door
    await t.ev(`document.addEventListener('click', () => {
      const target = document.querySelector('${feedback}')
      sessionStorage.setItem('press', getComputedStyle(target).outlineWidth)
    }, { once: true })`)
    await t.click(door)
    await waitFor(() => t.ev(`!!document.querySelector('${ready}')`), 'cold ' + path + ' example')
    check('loading ' + w + 'px ' + entry + ' ' + path + ' acknowledges activation', await t.ev("sessionStorage.getItem('press') === '3px'"))
    await t.ev('document.fonts.ready.then(() => true)')
    await sleep(700)
    const stats = await t.ev(`({
      shift: shifts.reduce((sum, v) => sum + v, 0), jump: Math.max(...jumps),
      current: document.querySelector('.shell-main [aria-current]')?.pathname,
      state: getComputedStyle(document.querySelector('${ready}')).visibility,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    })`)
    check('loading ' + w + 'px ' + entry + ' ' + path + ' settles without a visible jump',
      stats.shift < .05 && stats.jump < 16 && stats.current === path && stats.state === 'visible' && stats.overflow === 0, JSON.stringify(stats))
    await t.close()
  }
}

// The release inventory is independent of the current UI. Walk the actual index,
// including the phone's inline index, then exercise each setting in isolation.
if (want('catalog')) {
  const { default: inventory } = await import('../test/library-inventory.json', { with: { type: 'json' } })
  const { mkdir, writeFile } = await import('node:fs/promises')
  const shots = process.env.CATALOG_SHOTS
  if (shots) await mkdir(shots, { recursive: true })
  for (const [w, h] of [[1440, 900], [390, 844]]) for (const dark of [false, true]) {
    const name = w + '-' + (dark ? 'dark' : 'light')
    let t
    const shot = async label => {
      if (!shots) return
      // Marks can take more than two frames on a cold load. Offscreen
      // search thumbnails stay lazy until the results are scrolled.
      await waitFor(() => t.ev(`[...document.images].every(img =>
        img.loading === 'lazy' || !img.src || (img.complete && img.naturalWidth > 0))`), label + ' images')
      await t.ev('document.fonts.ready.then(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))))')
      const height = await t.ev('document.documentElement.scrollHeight')
      const { data } = await t.send('Page.captureScreenshot', {
        format: 'jpeg', quality: 88, captureBeyondViewport: true, clip: { x: 0, y: 0, width: w, height, scale: 1 },
      })
      await writeFile(join(shots, name + '-' + label + '.jpg'), Buffer.from(data, 'base64'))
    }
    for (const [i, [id, settings]] of Object.entries(inventory).entries()) {
      // Hundreds of shareable changes in one tab can trigger Chrome's history
      // rate limit. Start fresh at each batch and at the motion section.
      if (i % 15 === 0) {
        await t?.close()
        t = await tab(name, { w, h, dark, reduced: true })
        await t.send('Page.navigate', { url: url + 'components/' })
        await waitFor(() => t.ev("!!document.querySelector('#stage button')"), 'public catalog')
      }
      if (id === 'motion-press') {
        await t.click('#motion')
        await waitFor(() => t.ev("location.hash === '#motion-press'"), 'motion catalog')
      }
      if (w === 390) await t.ev("document.querySelector('#browse').click()")
      if (!i || id === 'motion-press') await shot('index-' + id)
      const entered = await t.ev(`(() => {
        const a = document.querySelector('#entries a[href="#${id}"]')
        if (!a?.checkVisibility() || !a.offsetWidth) return false
        a.click()
        return true
      })()`)
      if (!entered) throw new Error(name + ' missing index link ' + id)
      await waitFor(() => t.ev(`location.hash === '#${id}' && !!document.querySelector('#entries a[href="#${id}"][aria-current]')`), id)
      await shot(String(i + 1).padStart(2, '0') + '-' + id)
      const issues = await t.ev(`(() => {
        const failures = [], at = selector => document.querySelector(selector)
        const fits = () => document.documentElement.scrollWidth <= innerWidth && at('#stage').childElementCount && at('#stage').checkVisibility()
        if (!fits() || !at('#title').textContent || !at('#lede').textContent || !at('#symbol').textContent) failures.push('stage or documentation')
        for (const [key, values] of Object.entries(${JSON.stringify(settings)})) {
          const field = at('#control-' + key)
          const rendered = field?.type === 'range' ? field : field?.parentElement.querySelector('.mb-select-trigger')
          if (!rendered?.checkVisibility() || !rendered.offsetWidth || field.disabled) { failures.push(key); continue }
          for (const value of [...values.slice(1), values[0]]) {
            if (field.type === 'range') {
              field.value = value
              field.dispatchEvent(new Event('input', { bubbles: true }))
              field.dispatchEvent(new Event('change', { bubbles: true }))
            } else {
              rendered.click()
              const list = document.getElementById(rendered.getAttribute('aria-controls'))
              const index = [...field.options].findIndex(option => option.value === value)
              const option = list.children[index]
              if (!option?.checkVisibility()) failures.push(key + ' option ' + value)
              option?.click()
            }
            const query = new URLSearchParams(location.hash.split('?')[1])
            if (field.value !== value || (query.get(key) ?? values[0]) !== value || !fits()) failures.push(key + '=' + value)
          }
          at('#reset').click()
        }
        at('#replay').click()
        if (!fits()) failures.push('replay')
        return failures
      })()`)
      check(name + ' ' + id + ' variations and replay', !issues.length, issues.join(', '))
    }
    await t.close()
  }
}

// Follow the shared rail across documents, then back into two live component
// studies. Exercise the inline index with the same links on a phone.
if (want('playground')) {
  for (const [w, h] of [[1440,900],[390,844]]) for (const dark of [false,true]) {
    const name = `playground ${w}px ${dark ? 'Dark' : 'Light'}`
    const t = await tab(name, { w,h,dark,reduced:true })
    const openRail = async () => {
      if (w === 390) await t.ev("document.querySelector('#browse').click()")
      await waitFor(() => t.ev("!!document.querySelector('#find')?.checkVisibility() && !document.querySelector('dialog:modal')"), 'inline search')
    }
    const search = term => t.ev(`(() => {
      const field = document.querySelector('#find')
      field.value = ${JSON.stringify(term)}
      field.dispatchEvent(new Event('input'))
      field.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}))
    })()`)
    await t.send('Page.navigate',{url:url+'components/'})
    await waitFor(() => t.ev("!!document.querySelector('#control-shape')"), 'buttons')
    await t.ev("const shape = document.querySelector('#control-shape'); shape.value = 'Square'; shape.dispatchEvent(new Event('change'))")
    const box = () => t.ev(`(() => {
      const content = document.querySelector('#content').getBoundingClientRect()
      return [content.x, content.width, document.querySelector('.opening h1').getBoundingClientRect().left].join()
    })()`)
    const original = await box()
    for (const path of ['motion/', 'surfaces/', 'canvas-viz/', 'glyphs/', 'palettes/', 'specimens/', 'docs/']) {
      await openRail()
      await t.ev(`document.querySelector('#catalog a[href="/${path}"]').click()`)
      await waitFor(() => t.ev(`location.pathname === '/${path}' && document.readyState === 'complete'`),path)
      check(name + ' one canvas width on ' + path, await box() === original && await t.ev(
        "document.documentElement.scrollWidth <= innerWidth && document.querySelectorAll('#catalog [data-entry]').length >= 59 && document.querySelector('#catalog [aria-current]')?.pathname === location.pathname"))
    }
    await openRail()
    await search('buttons')
    await waitFor(() => t.ev("!!document.querySelector('#control-shape')"), 'return to buttons')
    check(name + ' a return from docs restores the chosen variation', await t.ev("document.querySelector('#control-shape').value === 'Square'"))
    await openRail()
    await search('tables')
    await waitFor(() => t.ev("!!document.querySelector('#repairs-table[data-mb-columns-locked=true]')"), 'inline table')
    check(name + ' both tables work inside the selected component', await t.ev(`(() => {
      const filter = document.querySelector('#tb-filter')
      filter.value = 'mantel'
      filter.dispatchEvent(new Event('input'))
      return location.hash === '#table' && document.querySelector('#stage table').checkVisibility()
        && document.querySelectorAll('#repairs-body .mb-table-row:not([hidden])').length === 1
        && document.querySelector('#repairs-table').checkVisibility()
    })()`))
    await openRail()
    await search('toasts')
    await waitFor(() => t.ev("!!document.querySelector('#control-duration')"), 'toasts')
    check(name + ' toasts can persist, dismiss and replay', await t.ev(`(() => {
      const duration = document.querySelector('#control-duration')
      duration.value = 'Persistent'
      duration.dispatchEvent(new Event('change'))
      document.querySelector('#stage .mb-pill').click()
      const toast = document.querySelector('#stage .mb-toast')
      const visible = toast.hasAttribute('data-visible') && toast.textContent.includes('saved')
      toast.querySelector('button').click()
      document.querySelector('#replay').click()
      return visible && !toast.isConnected && !document.querySelector('#stage .mb-toast[data-visible]')
        && location.hash === '#toast?duration=Persistent' && document.querySelector('#repairs').hidden
    })()`))
    await t.close()
  }
}

if (want('library')) {
  for (const w of [390, 1440]) {
    const t = await tab('library-' + w, { w, h: 900, dark: w === 390, reduced: true })
    await t.send('Page.navigate', { url: url + 'library/' })
    const ready = () => waitFor(() => t.ev("!!document.querySelector('#stage button')"), 'library button')
    await ready()
    await t.click('#notes')
    check('library ' + w + 'px: first note starts in the editor without an empty modal', await t.ev(
      "document.activeElement.id === 'thoughts' && !document.querySelector('dialog[open]')"))
    await t.ev('window.scrollTo(0,0)')
    if (w === 390) {
      await t.click('#browse')
      check('library 390px: catalog browses inline without a blocking modal dialog', await t.ev(`(() => {
        const inline = document.querySelector('#mobile-catalog')
        const title = document.querySelector('#title')
        return !!inline && !inline.hidden && inline.contains(document.querySelector('#entries'))
          && !document.querySelector('dialog[open]') && !document.querySelector('#index-sheet')
          && document.querySelector('#browse').getAttribute('aria-expanded') === 'true'
          && title.getBoundingClientRect().bottom <= inline.getBoundingClientRect().top && document.querySelector('#stage').getBoundingClientRect().top >= inline.getBoundingClientRect().bottom - 1
      })()`))
      await t.ev("const find = document.querySelector('#find'); find.value='accordion'; find.dispatchEvent(new Event('input')); find.focus()")
      for (const type of ['keyDown', 'keyUp']) await t.send('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 })
    } else await t.click('#entries a[href="#accordions"]')
    await waitFor(() => t.ev("!!document.querySelector('#stage details[open]') && document.querySelector('#mobile-catalog').hidden && !document.querySelector('dialog[open]')"), 'accordion')
    await t.click('#stage details:nth-child(2) summary')
    const open = () => t.ev("document.querySelectorAll('#stage details[open]').length")
    const single = await open() === 1
    await t.ev(`(() => {
      const select = document.querySelector('#controls select')
      select.value = 'Multiple'
      select.dispatchEvent(new Event('change'))
      const note = document.querySelector('#thoughts')
      note.value = 'my private note'
      note.dispatchEvent(new Event('input'))
    })()`)
    await t.click('#stage details:nth-child(2) summary')
    const ink = await t.ev(`(() => {
      const range = document.querySelector('#control-settle')
      range.value = '660'
      for (const event of ['input','change']) range.dispatchEvent(new Event(event))
      return getComputedStyle(document.querySelector('#stage .mb-accordion')).getPropertyValue('--mb-reveal-time').trim()
    })()`)
    const both = await open() === 2
    await t.send('Page.reload')
    await waitFor(() => t.ev("document.querySelector('#controls select')?.value === 'Multiple'"), 'shared settings')
    const restored = await t.ev("location.hash === '#accordions?open=Multiple&settle=660' && document.querySelector('#control-settle').value === '660' && document.querySelector('#thoughts').value === 'my private note'")
    check('library ' + w + 'px: individual and multiple panels, local note, shareable settings', single && both && restored && ink === '660ms')
    await t.click('#notes')
    check('library ' + w + 'px: saved feedback can be reviewed and exported', await t.ev(
      "document.querySelector('#notebook:modal #records').textContent.includes('my private note') && !!document.querySelector('#download').href"))
    await t.click('#notebook [data-close]')
    await t.ev("document.querySelector('#pin').click()")
    check('library ' + w + 'px: mix acknowledges the change without covering the editor', await t.ev(
      "document.querySelector('#pin').getAttribute('aria-pressed') === 'true' && !document.querySelector('#notice').textContent"))
    await t.click('#motion')
    await waitFor(() => t.ev("location.hash === '#motion-press'"), 'motion switch')
    await t.ev("document.querySelector('#pin').click()")
    await t.click('#mix')
    await waitFor(() => t.ev("document.querySelectorAll('#board article').length === 2"), 'live mix')
    const mix = await t.ev(`location.hash === '#mix?accordions=open%3DMultiple%26settle%3D660&motion-press=' &&
      !!document.querySelector('#board .mb-accordion') && !document.querySelector('#thoughts').getClientRects().length`)
    await t.send('Page.reload')
    await waitFor(() => t.ev("document.querySelectorAll('#board article').length === 2"), 'shared mix')
    await t.click('#all')
    await waitFor(() => t.ev("!!document.querySelector('#stage .mb-action-labels')"), 'back to buttons')
    const stable = await t.ev(`(async () => {
      const button = document.querySelector('#stage button')
      const size = () => [button.offsetWidth,button.offsetHeight].join('x')
      const ready = size()
      button.click()
      const saving = size()
      await new Promise(resolve => setTimeout(resolve,1050))
      return ready === saving && size() === ready &&
        button.querySelector('[aria-hidden=false]').textContent === 'Undo'
    })()`)
    check('library ' + w + 'px: reload a mix without notes, switch libraries and keep button size', mix && stable)
    await t.ev("location.hash = 'mix?tabs=&segment=&motion-underline=&motion-capsule='")
    await waitFor(() => t.ev("document.querySelectorAll('#board article').length === 4"), 'tab mix')
    check('library ' + w + 'px: each mixed tab addresses its own panel', await t.ev(`[...document.querySelectorAll('#board [role=tab]')].every(tab => {
      const panel = document.getElementById(tab.getAttribute('aria-controls'))
      return tab.closest('article').contains(panel) && document.getElementById(tab.id) === tab
    })`))
    await t.ev("location.hash = 'motion-capsule?feel=Loose'")
    await waitFor(() => t.ev("!!document.querySelector('#stage .mb-segment')"), 'selection spring')
    check('library ' + w + 'px: direct motion example fits', await t.ev("document.documentElement.scrollWidth <= innerWidth && document.querySelector('#motion').getAttribute('aria-selected') === 'true'"))
    check('library ' + w + 'px: compact category switch, clear of the bar edges', await t.ev(`(() => {
      const segment = document.querySelector('.filter').getBoundingClientRect()
      const bar = document.querySelector('.pagebar').getBoundingClientRect()
      return bar.height <= 64 && segment.height <= 54 && segment.top - bar.top >= 3 && bar.bottom - segment.bottom >= 3
    })()`))
    await t.ev("location.hash = 'accordions?reveal=Plain'")
    await waitFor(() => t.ev("!!document.querySelector('#control-settle')?.disabled"), 'plain disclosure')
    await t.ev("location.hash = 'range'")
    await waitFor(() => t.ev("!!document.querySelector('#cp-group')"), 'group size')
    await t.ev("document.querySelector('#cp-group').focus()")
    for (const type of ['keyDown', 'keyUp']) await t.send('Input.dispatchKeyEvent', { type, key: 'End', code: 'End', windowsVirtualKeyCode: 35 })
    check('library ' + w + 'px: native End key aligns the grip with the final stop', await t.ev(`(() => {
      const rail = document.querySelector('.mb-range-rail')
      const grip = rail.querySelector('.mb-range-thumb').getBoundingClientRect()
      return document.querySelector('#cp-group').value === '100' &&
        Math.abs(grip.left + grip.width / 2 - rail.getBoundingClientRect().right) < 1 &&
        getComputedStyle(rail, '::before').backgroundImage.includes('repeating-linear-gradient')
    })()`))
    await t.ev("location.hash = 'motion-swap?pace=Slow'")
    await waitFor(() => t.ev("!!document.querySelector('.mo-slide img')?.naturalWidth"), 'panel print')
    await t.ev("document.querySelector('.mo-row button:last-child').click()")
    await waitFor(() => t.ev("!!document.querySelector('.mo-slide img[src*=cyanotype]')"), 'second print')
    check('library ' + w + 'px: reduced motion switches the whole print immediately',
      await t.ev("document.querySelector('.mo-slide').childElementCount === 1 && !document.querySelector('.mo-slide img').getAnimations().length"))
    await t.media(w === 390, false)
    const interrupted = await t.ev(`(async () => {
      const panel = document.querySelector('.mo-slide')
      const [back, next] = document.querySelectorAll('.mo-row button')
      const tick = () => new Promise(r => requestAnimationFrame(r))
      next.click()
      for (let i = 0; i < 120 && !panel.querySelector('img[src*=halftone]'); i++) await tick()
      const animation = panel.firstChild.getAnimations()[0]
      const frames = animation.effect.getKeyframes()
      const settling = panel.children.length === 1 && animation.effect.getTiming().duration === 560 &&
        Number(frames[0].opacity) === 0 && !frames.some(f => /scale|inset/.test(String(f.transform) + String(f.clipPath)))
      back.click()
      for (let i = 0; i < 120 && !panel.querySelector('img[src*=cyanotype]'); i++) await tick()
      await panel.firstChild.getAnimations()[0]?.finished
      await tick()
      return settling && animation.playState === 'idle' && panel.children.length === 1 && !panel.firstChild.inert && panel.firstChild.src.includes('cyanotype')
    })()`)
    check('library ' + w + 'px: one print settles at a time and a press interrupts it', interrupted)
    await t.media(w === 390, true)
    await t.ev("location.hash = 'identity?mark=Pass&type=Cut'")
    await waitFor(() => t.ev("!!document.querySelector('.br-lockup[data-face=Cut]')"), 'identity')
    check('library ' + w + 'px: compare marks while keeping lettering fixed', await t.ev(`
      document.querySelectorAll('.br-choices a').length === 7 &&
      document.querySelector('.br-choices [aria-current]').textContent === 'Pass' &&
      document.querySelector('.br-offer a').href.endsWith('?mark=Pass&type=Cut') &&
      document.documentElement.scrollWidth <= innerWidth`))
    await t.ev("location.hash = 'identity-kit?ink=Jade'")
    await waitFor(() => t.ev("!!document.querySelector('#proof-name')"), 'identity kit')
    check('library ' + w + 'px: the local name survives lettering changes and stays out of the link', await t.ev(`(() => {
      const input = document.querySelector('#proof-name')
      input.value = 'Frond'
      input.dispatchEvent(new Event('input'))
      const type = document.querySelector('#control-type')
      type.value = 'Sans'
      type.dispatchEvent(new Event('change'))
      return document.querySelector('.fm-name').textContent === 'Frond' &&
        document.querySelector('.fm-header').textContent === 'Frond' &&
        location.hash === '#identity-kit?type=Sans&ink=Jade'
    })()`))
    await t.ev("location.hash = 'family?product=Spellbook&mark=Emblem'")
    await waitFor(() => t.ev("document.querySelectorAll('.br-signature svg').length === 6"), 'example marks')
    check('library ' + w + 'px: a link to the retired product studies opens the six example marks', await t.ev("document.querySelector('#title').textContent === 'Product marks' && document.documentElement.scrollWidth <= innerWidth"))
    // The palette sampler follows the page's one store, and its trial can be undone.
    await t.ev("location.hash = 'custom-palette?theme=Side+by+side'")
    await waitFor(() => t.ev("document.querySelectorAll('.pl-sheet').length === 2 && !!document.querySelector('.pl-study > .pl-row button')"), 'custom palette')
    const sampler = () => t.ev("[...document.querySelectorAll('.pl-sheet')].map(n => getComputedStyle(n).backgroundColor).concat(document.querySelector('.pl-seeds code').textContent, document.querySelector('.pl-study > .pl-row a').pathname)")
    const house = await sampler()
    await t.ev("document.querySelector('.pl-study > .pl-row button').click()")
    const dyed = await sampler(), marked = await t.ev("!!document.documentElement.dataset.mbDye")
    await t.ev("document.querySelector('.pl-study > .pl-row button').click()")
    const undone = await sampler()
    check('library ' + w + 'px: the custom palette sampler follows the store in both themes and returns to the house colors', house[0] !== house[1] && marked
      && [0, 1, 2].every(i => dyed[i] !== house[i]) && undone.join() === house.join() && house[3] === '/palettes/' && !await t.ev("!!document.documentElement.dataset.mbDye"), JSON.stringify({ house, dyed }))
    // Living glyphs share their settings and say nothing until asked.
    await t.ev("location.hash = 'motion-glyph?form=Kelp&energy=Full'")
    await waitFor(() => t.ev("!!document.querySelector('.mo-glyph[role=img]')"), 'living glyphs')
    check('library ' + w + 'px: a living glyph keeps one canvas, updates its link and starts silent', await t.ev(`(() => {
      const canvas = document.querySelector('.mo-glyph'), speaker = document.querySelector('#stage [data-mb-sound]'), quiet = speaker.getAttribute('aria-pressed') === 'false'
      const first = canvas.getAttribute('aria-label') === 'Kelp glyph'
      const form = document.querySelector('#control-form')
      form.value = 'Shoal'
      form.dispatchEvent(new Event('change'))
      speaker.click()
      const loud = speaker.getAttribute('aria-pressed') === 'true'
      speaker.click()
      localStorage.removeItem('manaburn.sound.library')
      return quiet && first && loud && canvas.isConnected && canvas.getAttribute('aria-label') === 'Shoal glyph' && location.hash === '#motion-glyph?form=Shoal&energy=Full'
    })()`))
    for (const [old, now] of [['Bloom', 'Caustics'], ['Orbits', 'Caustics'], ['Cinders', 'Currents']]) {
      await t.ev(`location.hash = 'motion-field?form=${old}'`)
      await waitFor(() => t.ev(`document.querySelector('#title').textContent === 'Field and ripple' && !!document.querySelector('.mo-study .br-pick')`), old)
      const opened = await t.ev("document.querySelector('#control-form').value")
      check('library ' + w + 'px: a saved ' + old + ' link opens ' + now, opened === now, opened)
      await t.ev("location.hash = 'buttons'")
      await waitFor(() => t.ev("document.querySelector('#title').textContent === 'Buttons'"), 'buttons')
    }
    await t.ev("location.hash = 'motion-field?form=Currents'")
    await waitFor(() => t.ev("!!document.querySelector('.mo-study .br-pick')"), 'field picks')
    check('library ' + w + 'px: field picks tune a single canvas and update the shared link', await t.ev(`(() => {
      const canvas = document.querySelector('.mo-field canvas')
      const picks = document.querySelectorAll('.mo-study .br-pick')
      picks[2].click()
      const select = document.querySelector('#control-form')
      if (picks.length !== 3 || select.value !== 'Caustics' || location.hash !== '#motion-field?form=Caustics') return false
      select.value = 'Organic'
      select.dispatchEvent(new Event('change'))
      return canvas.isConnected && picks[0].getAttribute('aria-pressed') === 'true' && location.hash === '#motion-field'
    })()`))
    await t.send('Page.navigate', { url: url + 'press/#woodblock-product' })
    await waitFor(() => t.ev("document.querySelector('#save')?.disabled === false && !!document.querySelector('#modes button')"), 'cliff print')
    const sample = () => t.ev("document.querySelector('#print').toDataURL().slice(-2000)")
    const fine = await sample()
    await t.ev("document.querySelector('#adaptive').click()")
    await sleep(400)
    const even = await sample()
    check('press ' + w + 'px: adaptive spacing changes the print, subject defaults to 4 px', fine !== even && await t.ev("document.querySelector('#fine').value === '4' && document.documentElement.scrollWidth <= innerWidth"))
    await t.ev("document.querySelector('#palette input[value=indigo]').click()")
    await waitFor(() => t.ev("location.hash.endsWith('ink=indigo')"), 'indigo ink')
    const beforeReload = await t.ev('performance.timeOrigin')
    await t.send('Page.reload')
    await waitFor(() => t.ev(`performance.timeOrigin !== ${beforeReload} && document.querySelector('#save')?.disabled === false`), 'ink reload')
    check('press ' + w + 'px: a single ink survives reload and changes the plate',
      await t.ev("document.querySelector('#palette input:checked').value === 'indigo'") && fine !== await sample())
    await t.ev("location.hash = 'halftone-product'")
    await waitFor(() => t.ev("document.querySelector('#title').textContent === 'Switchyard'"), 'Switchyard')
    check('press ' + w + 'px: reduced motion starts paused', await t.ev("document.querySelector('#play').textContent === 'Play'"))
    await t.close()
  }
}

if (want('atlas')) {
  for (const [w, h] of [[390, 844], [1440, 900]]) {
    const t = await tab('atlas-' + w, { w, h, dark: w === 390, reduced: true })
    await t.send('Page.navigate', { url })
    await waitFor(() => t.ev("document.readyState === 'complete' && !!document.querySelector('.cover')"), 'cover')
    const atlas = '.shell-end a[href="/atlas/"]'
    await t.ev(`document.querySelector('${atlas}').scrollIntoView({block:'center',behavior:'instant'})`)
    await t.click(atlas)
    const ready = () => waitFor(() => t.ev("document.readyState === 'complete' && !!document.querySelector('#strip button')"), 'the visual atlas')
    await ready()
    await t.ev("document.querySelector('#primary .save').scrollIntoView({ block: 'center' })")
    await t.click('#primary .save')
    await t.ev('scrollTo(0, 0)')
    await t.click('#compare')
    await waitFor(() => t.ev("!!document.querySelector('#secondary img')"), 'comparison')
    const pair = await t.ev("location.hash === '#woodblock/scene/cyanotype' && document.documentElement.scrollWidth <= document.documentElement.clientWidth")
    await t.send('Page.reload')
    await ready()
    const restored = await t.ev("document.querySelector('#primary .save').getAttribute('aria-pressed') === 'true' && !document.querySelector('#secondary').hidden")
    check(`atlas ${w}px: compare link, saved study and fit survive reload`, pair && restored)
    await t.click('#compare')
    await t.ev(`document.querySelector('[data-kind=surface]').click()
      document.querySelector('#primary .save').click()
      const canvas = document.createElement('canvas')
      new Promise(resolve => canvas.toBlob(blob => {
        const files = new DataTransfer(), input = document.querySelector('#file')
        files.items.add(new File([blob], 'private-reference.png', { type:'image/png' }))
        input.files = files.files
        input.dispatchEvent(new Event('change'))
        resolve(true)
      }))`)
    await waitFor(() => t.ev("!!document.querySelector('#secondary canvas[aria-label]')"), 'local reference')
    check(`atlas ${w}px: private comparison stays out of links and bookmarks`, await t.ev(`
      document.querySelector('#link').disabled && !document.querySelector('#secondary .save').checkVisibility()
      && location.hash === '#woodblock/surface' && !JSON.stringify(localStorage).includes('private-reference')`))
    await t.ev("document.querySelector('#compare').click()")
    await t.ev("document.querySelector('[data-kind=motion]').scrollIntoView({ block: 'center', behavior: 'instant' })")
    await t.click('[data-kind=motion]')
    await waitFor(() => t.ev("document.querySelector('.transport button')?.textContent === 'Play'"), 'motion controls')
    const stopped = await t.ev("document.querySelector('.transport input').value")
    await t.ev("document.querySelector('.transport button').scrollIntoView({ block: 'center', behavior: 'instant' })"); await sleep(150)
    await t.click('.transport button')
    await waitFor(() => t.ev("document.querySelector('.transport input').value !== '2000'"), 'manual play')
    await t.click('.transport button')
    check(`atlas ${w}px: reduced motion starts paused and allows play and pause`, stopped === '2000' && await t.ev("document.querySelector('.transport button').textContent === 'Play'"))
    await t.ev("document.querySelector('#primary .save').click(); document.querySelector('#saved').click()")
    const downloads = mkdtempSync(join(profile, 'brief-'))
    await raw('Browser.setDownloadBehavior', { behavior:'allow', browserContextId:t.context, downloadPath:downloads })
    await t.click('#inspector a[download]')
    const file = join(downloads, 'artwork-brief.md')
    await waitFor(() => existsSync(file), 'offline brief')
    const { readFile } = await import('node:fs/promises')
    const brief = await readFile(file, 'utf8')
    check(`atlas ${w}px: the offline commission contains all three studies and no private file`,
      ['The crossing','Mountain grain','Short passage','eight-second','[subject]','#1E292D'].every(word => brief.includes(word))
      && !/private-reference|data:image|blob:/.test(brief))
    await t.ev("document.querySelector('#inspector').close()")
    await t.ev("document.querySelector('#primary .expand').scrollIntoView({ block: 'center', behavior: 'instant' })")
    await t.click('#primary .expand')
    await t.click('#full .transport button')
    const ratios = await t.ev(`import('/src/craft.mjs').then(({ contrast }) => {
      const bar = document.querySelector('#full .transport')
      const style = (selector, pseudo) => getComputedStyle(bar.querySelector(selector), pseudo)
      const rgb = color => color.match(/\\d+/g).map(Number)
      const surface = rgb(getComputedStyle(bar).backgroundColor)
      const rail = style('.mb-range-rail', '::before')
      const unplayed = rgb(rail.color).map((v, i) => surface[i] + (v - surface[i]) * rail.opacity)
      return {
        pause: contrast(rgb(style('button').color), surface),
        thumb: contrast(rgb(style('.mb-range-thumb').backgroundColor), surface),
        played: contrast(rgb(style('.mb-range-fill', '::before').color), surface),
        unplayed: contrast(unplayed, surface)
      }
    })`)
    check(`atlas ${w}px: fullscreen Pause and scrub bar contrast`, ratios.pause >= 4.5 && ratios.thumb >= 3 && ratios.played >= 3 && ratios.unplayed >= 3, JSON.stringify(ratios))
    await t.close()
  }
}

if (want('footers')) {
  const PAGES = ['craft/', 'specimens/', 'laws/', 'table-behaviors/', 'press/', 'atlas/', 'atlas/guide.html', 'privacy', 'terms', 'examples/folio.html', 'examples/instrument.html']
  for (const [w, h] of [[390, 844], [1440, 900]]) {
    const t = await tab(`footers-${w}`, { w, h, reduced: true })
    for (const path of PAGES) {
      await t.send('Page.navigate', { url: url + path })
      await waitFor(() => t.ev("document.readyState === 'complete' && /Theme:/.test(document.querySelector('#theme')?.getAttribute('aria-label'))"), path)
      const end = await t.ev(`(async () => {
        const wide = document.documentElement.scrollWidth <= innerWidth, below = document.querySelector('.shell-end').getBoundingClientRect().top > innerHeight / 2
        scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
        const foot = document.querySelector('.shell-end'), links = [...foot.querySelectorAll('nav a, .shell-legal a')].map(a => a.getBoundingClientRect())
        return { wide, below, one: document.querySelectorAll('#theme, .shell, .shell-end').length === 3, reached: Math.abs(foot.getBoundingClientRect().bottom - innerHeight) < 2, touch: links.every(r => r.height >= 44), terms: foot.querySelector('a[href="/terms"]').textContent }
      })()`)
      check(`footers ${w}px ${path}: one shell, a reachable ending and 44px links`, end.wide && end.below && end.one && end.reached && end.touch && end.terms === 'Terms of Service', JSON.stringify(end))
      await t.ev("document.querySelector('.shell-legal a[href=\"#top\"]').click()")
      await waitFor(() => t.ev('scrollY === 0'), path + ' back to top')
    }
    const paper = () => t.ev("getComputedStyle(document.querySelector('.shell-end')).backgroundColor")
    const day = await paper()
    await t.media(true, true)
    const night = await paper()
    await t.ev("document.querySelector('#theme').click()")
    check(`footers ${w}px: the footer follows the device, and a chosen Light wins`, day !== night && await paper() === day)
    await t.close()
  }
}

if (want('controls')) {
  const t = await tab('controls', { w: 390, h: 844 })
  await t.open('?source=private#kit?v=3&view=inbox&theme=dark&radius=6')
  const share = await t.link()
  await t.click('#tab-field')
  await t.ev("document.getElementById('kp-body').scrollTop = 340")
  await t.click('#tab-share')
  const shared = await t.ev(`(() => {
    const [css, settings, code] = document.querySelectorAll('.kp-export textarea')
    return { top: document.getElementById('kp-body').scrollTop, form: JSON.parse(settings.value).field.form,
      recipe: code.value.includes('"form": "currents"'), css: css.value.includes('--mb-card-radius: 6px') }
  })()`)
  check('Share starts at the link, strips the incoming query and exports the page field', shared.top === 0 &&
    !share.includes('private') && !share.includes('form=') && shared.form === 'currents' && shared.recipe && shared.css, JSON.stringify(shared))
  await t.click('#tab-field')
  check('each tuning tab keeps its own position', await t.ev("document.getElementById('kp-body').scrollTop === 340"))
  const skipped = await t.ev(`(() => {
    document.querySelector('.shell-skip').click()
    const page = document.activeElement.id
    document.getElementById('skip-controls').click()
    return page === 'content' && document.activeElement.id === 'tab-field' 
  })()`)
  await sleep(150)
  check('focus shortcuts preserve the complete shared route', skipped && share.endsWith(await t.ev('location.hash')), share)
  const dock = await t.ev(`(() => {
    const toggle = document.getElementById('toggle')
    const panel = document.getElementById('panel')
    toggle.click()
    const label = toggle.innerText.trim().toLowerCase()
    const hidden = label === 'tune' && panel.inert && document.activeElement === toggle &&
      toggle.getAttribute('aria-label').toLowerCase().includes(label)
    document.getElementById('skip-controls').click()
    return hidden && !panel.inert && document.activeElement.id === 'tab-field'
  })()`)
  check('hiding controls leaves focus on the named dock and Skip to controls restores the active tab', dock)

  await t.go('guide')
  const footer = await t.ev(`(async () => {
    const own = [...document.querySelectorAll('.sb-guide .mb-footer a, [data-view-panel=guide] .ms-foot a, .app .ms-foot a')].filter(a => a.checkVisibility())
    const frame = () => new Promise(r => setTimeout(r, 300)), end = document.querySelector('.shell-end')
    scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })
    await frame()
    const panel = document.querySelector('#panel').getBoundingClientRect(), legal = document.querySelector('.shell-legal a[href="/terms"]').getBoundingClientRect()
    const hit = document.elementFromPoint(legal.x + legal.width / 2, legal.y + legal.height / 2)
    const out = { own: own.length, big: own.every(a => { const r = a.getBoundingClientRect(); return r.width >= 44 && r.height >= 44 }), last: Math.abs(end.getBoundingClientRect().bottom - innerHeight) < 2, clear: panel.bottom <= end.getBoundingClientRect().top + 1, hit: hit?.getAttribute('href') }
    document.querySelector('.shell-legal a[href="#top"]').click()
    for (let i = 0; i < 40 && scrollY > 0; i++) await new Promise(r => setTimeout(r, 100))
    return { ...out, top: scrollY, hash: location.hash.slice(0, 5) }
  })()`)
  check('the example keeps its own footer, then the shared footer closes the page and Back to top returns', footer.own > 0 && footer.big && footer.last && footer.clear && footer.hit === '/terms' && footer.top === 0 && footer.hash === '#kit?', JSON.stringify(footer))
  await t.size(667, 375)
  const reachable = await t.ev(`(() => {
    const target = document.querySelector('#tp-field .kp-group-reset')
    target.scrollIntoView({ block: 'center' })
    const r = target.getBoundingClientRect()
    return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === target
  })()`)
  check('the last Field control is reachable on a short landscape screen', reachable)
  await t.size(1020, 800)
  await t.open('#kit?v=3&theme=light&bodyFace=mono&bodySize=160&bodyTracking=40&size=60&margin=200&gap=200')
  const fit = await t.ev(`(() => {
    const stage = document.getElementById('stage')
    const ink = document.querySelector('.ms-seg .mb-segment-ink')
    const first = document.querySelector('.ms-seg button')
    return stage.scrollWidth === stage.clientWidth && ink.offsetTop === first.offsetTop
  })()`)
  check('160% Mono with large gaps and margins fits a tablet and keeps both segment labels aligned', fit)
  await t.set('timing', 0)
  await t.go('components')
  const instant = await t.ev(`(() => {
    document.getElementById('cx-t3').click()
    return document.querySelector('[data-view-panel=components]').getAnimations().length === 0 &&
      document.getElementById('cx-p1').getAnimations().length === 0
  })()`)
  check('zero transition time shows the new page and its selected period immediately', instant)
  await t.set('timing', 360)
  const moving = await t.ev(`(() => {
    document.getElementById('cx-t1').click()
    document.querySelector('#cx-tabs button:nth-child(2)').click()
    return document.getElementById('cx-p1').getAnimations().length > 0
  })()`)
  await t.media(false, true)
  const settled = await t.ev(`new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => {
    const left = s => document.querySelector(s).getBoundingClientRect().left
    const bar = document.querySelector('#cx-tabs .mb-tabs-bar').getBoundingClientRect(), tab = document.querySelector('#cx-tabs button[aria-selected=true]'), pad = parseFloat(getComputedStyle(tab).paddingLeft)
    // The line sits under the words, inside the room the tab keeps for its highlight.
    resolve({ left: bar.left - left('#cx-tabs button[aria-selected=true]') - pad, width: bar.width - tab.offsetWidth + 2 * pad, pad, running: document.getElementById('cx-p1').getAnimations().length })
  })))`)
  check('live reduced motion settles the tab underline and active period transition', moving && Math.abs(settled.left) < 1 && Math.abs(settled.width) < 1 && settled.running === 0, JSON.stringify(settled))
  await t.close()

  // Fresh page + design controls stays neutral (no cream paper without opt-in), and both Folio exports
  // (CSS variables + JS package module) keep Instrument Serif headings and pill buttons in Light and Dark.
  for (const dark of [false, true]) {
    const mode = dark ? 'Dark' : 'Light'
    const ft = await tab(`controls-folio-exports-${mode}`, { w: 1440, h: 900, dark })
    await ft.open('#kit')
    const freshTune = await ft.ev(`(() => {
      const page = document.getElementById('tuned')
      const h1 = page.querySelector('h1')
      const btn = page.querySelector('.mb-pill, .ms-cta')
      return {
        pageRegister: page.getAttribute('data-register'),
        fieldRegister: document.querySelector('.mb-field')?.getAttribute('data-register') ?? null,
        bg: getComputedStyle(page).backgroundColor,
        rootBg: getComputedStyle(document.documentElement).backgroundColor,
        font: getComputedStyle(h1).fontFamily,
        weight: getComputedStyle(h1).fontWeight,
        pillRadius: btn ? getComputedStyle(btn).borderRadius : null,
      }
    })()`)
    const expectNeutralBg = dark ? 'rgb(16, 16, 16)' : 'rgb(245, 245, 245)'
    check(`controls ${mode}: fresh /tune/ starts neutral without editorial-ink cream paper or serif`,
      freshTune.pageRegister === null && freshTune.fieldRegister === null
      && freshTune.rootBg === expectNeutralBg
      && /IBM Plex Sans/i.test(freshTune.font) && !/Instrument Serif/i.test(freshTune.font)
      && freshTune.weight === '500' && freshTune.pillRadius === '8px',
      JSON.stringify(freshTune))

    // Apply Folio in /tune/ and read BOTH exports (CSS variables & JS module code).
    await ft.ev(`document.querySelector('[data-identity=folio]').click()`)
    await sleep(150)
    await ft.click('#tab-share')
    const folioExports = await ft.ev(`(() => {
      const [cssBox, , codeBox] = document.querySelectorAll('.kp-export textarea')
      const page = document.getElementById('tuned')
      const h1 = page.querySelector('h1')
      const btn = page.querySelector('.mb-pill, .ms-cta')
      return {
        css: cssBox.value,
        code: codeBox.value,
        previewFont: getComputedStyle(h1).fontFamily,
        previewWeight: getComputedStyle(h1).fontWeight,
        previewPill: btn ? getComputedStyle(btn).borderRadius : null,
      }
    })()`)
    await ft.close()

    // Test on a clean unqualified :root page (/404.html has manaburn.css + primitives.css and no data-register):
    // 1) mountSurface() with default DEFAULTS keeps neutral :root + neutral field (no cream paper!)
    // 2) Folio CSS export reproduces Instrument Serif 400 + 9999px pills + Folio canvas
    // 3) Folio JS module export (parsed design passed to mountSurface) reproduces Instrument Serif 400 + 9999px pills + Folio canvas
    const clean = await tab(`controls-clean-export-${mode}`, { w: 1440, h: 900, dark })
    await clean.send('Page.navigate', { url: url + '404.html' })
    await waitFor(() => clean.ev(`document.readyState === 'complete'`), 'clean page')
    await sleep(200)
    const roundTrip = await clean.ev(`(async () => {
      const { mountSurface, fieldFor, DEFAULTS } = await import('/src/design.mjs')
      const wrap = document.createElement('div')
      wrap.className = 'mb'
      const box = document.createElement('div')
      box.className = 'mb-field'
      const canvas = document.createElement('canvas')
      canvas.width = 240; canvas.height = 160
      box.append(canvas)
      const h1 = document.createElement('h1')
      h1.className = 'mb-display'
      h1.textContent = 'Heading'
      const btn = document.createElement('button')
      btn.className = 'mb-pill'
      btn.textContent = 'Action'
      wrap.append(box, h1, btn)
      document.body.append(wrap)
      const measure = () => ({
        bg: getComputedStyle(document.documentElement).backgroundColor,
        font: getComputedStyle(h1).fontFamily,
        weight: getComputedStyle(h1).fontWeight,
        pillRadius: getComputedStyle(btn).borderRadius,
      })

      // 1) Adding design controls (default mountSurface) to a fresh page stays neutral, no cream paper.
      const defaultSurface = mountSurface({ fieldBox: box, canvas, theme: ${JSON.stringify(dark ? 'dark' : 'light')} })
      const withControls = { ...measure(), fieldCanvas: fieldFor(DEFAULTS).colors.canvas }
      defaultSurface.destroy()

      // 2) Applying Folio CSS export to the fresh page reproduces serif headings and pill buttons.
      const cssSheet = new CSSStyleSheet()
      cssSheet.replaceSync(${JSON.stringify(folioExports.css)})
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, cssSheet]
      const withCssExport = measure()
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== cssSheet)

      // 3) Applying Folio module export (design object -> mountSurface) reproduces serif headings and pill buttons.
      const parsedDesign = ${JSON.stringify((() => { const m = /const design = (\{[\s\S]*?\n\})/.exec(folioExports.code); return m ? JSON.parse(m[1]) : null })())}
      const folioSurface = mountSurface({ design: parsedDesign, fieldBox: box, canvas, theme: ${JSON.stringify(dark ? 'dark' : 'light')} })
      const withModuleExport = measure()
      folioSurface.destroy()
      wrap.remove()
      return { withControls, withCssExport, withModuleExport, parsedHasSerif: parsedDesign?.displayFace === 'serif', parsedHasPill: parsedDesign?.button === 25 }
    })()`)
    const expectFolioBg = dark ? 'rgb(13, 20, 17)' : 'rgb(244, 239, 227)'
    check(`controls ${mode}: adding design controls to a fresh page keeps neutral :root with zero cream paper`,
      roundTrip.withControls.bg === expectNeutralBg
      && roundTrip.withControls.fieldCanvas[0] === '#F5F5F5' && roundTrip.withControls.fieldCanvas[1] === '#101010'
      && /IBM Plex Sans/i.test(roundTrip.withControls.font) && !/Instrument Serif/i.test(roundTrip.withControls.font)
      && roundTrip.withControls.weight === '500' && roundTrip.withControls.pillRadius === '8px',
      JSON.stringify(roundTrip.withControls))
    check(`controls ${mode}: both Folio exports (CSS and module) preserve Instrument Serif headings and pill buttons on a fresh page`,
      roundTrip.parsedHasSerif && roundTrip.parsedHasPill
      && /Instrument Serif/i.test(roundTrip.withCssExport.font) && roundTrip.withCssExport.weight === '400' && roundTrip.withCssExport.pillRadius === '9999px' && roundTrip.withCssExport.bg === expectFolioBg
      && /Instrument Serif/i.test(roundTrip.withModuleExport.font) && roundTrip.withModuleExport.weight === '400' && roundTrip.withModuleExport.pillRadius === '9999px' && roundTrip.withModuleExport.bg === expectFolioBg,
      JSON.stringify({ css: roundTrip.withCssExport, mod: roundTrip.withModuleExport }))
    await clean.close()
  }
}

// ---- render: every setting changes what is drawn --------------------------------
// Reduced motion freezes the field on one frame, so any pixel change is the setting.
// Motion-only settings are checked under `motion` and must explain why they are off here.
const EXTREME = {
  canvasL: '#FFE4F2', canvasD: '#2A0F24', surfaceL: '#FFF0F6', surfaceD: '#3A1A33', textL: '#000000', textD: '#FFFFFF', accentL: '#0055FF', accentD: '#66FFCC',
  lineL: '#FF0000', lineD: '#FF0000', lineAlphaL: 60, lineAlphaD: 60, displayFace: 'mono', bodyFace: 'serif', metaFace: 'sans',
  displaySize: 160, bodySize: 160, metaSize: 160, displayWeight: 600, bodyWeight: 600, metaWeight: 500, displayLeading: 130, bodyLeading: 200, metaLeading: 200,
  displayTracking: 40, bodyTracking: 40, metaTracking: 80, measure: 40, margin: 200, gap: 200, pad: 48, row: 72, radius: 0, stroke: 3, elevation: 3,
  button: 0, size: 60, texture: 'dots', form: 'caustics', cell: 8, dot: 40, count: 2, balance: 100, intensity: 30, calm: 96,
}
const VIEW_FOR = { measure: 'guide', metaLeading: 'guide', bodyWeight: 'guide' }
const MOTION_ONLY = ['speed', 'lens', 'lensReach', 'ripple', 'rippleReach', 'timing', 'stiffness', 'damping']
if (want('render')) {
  for (const dark of [false, true]) {
    const t = await tab(`render-${dark ? 'dark' : 'light'}`, { dark, reduced: true })
    await t.open()
    await t.ev(`document.getElementById('toggle').click()`)
    await t.ev(`document.getElementById('toggle').click()`)
    for (const [key, value] of Object.entries(EXTREME)) {
      if (/[LD]$/.test(key) && key.endsWith(dark ? 'L' : 'D')) continue
      if (dark && !/[LD]$/.test(key)) continue
      await t.ev(`document.getElementById('reset').click()`)
      await t.go(VIEW_FOR[key] ?? 'studio')
      await sleep(150)
      if (key.endsWith('Weight')) await t.set(key.replace('Weight', 'Face'), 'sans')
      const before = await t.hash()
      await t.set(key, value)
      const after = await t.hash()
      const off = await t.ev(`document.querySelector('[data-key=${key}]')?.hasAttribute('data-off')`)
      check(`render ${dark ? 'dark' : 'light'}: ${key} → ${value} changes the page`, before !== after && !off, `${before} → ${after}`)
    }
    // press depth only shows while pressed: its custom property must reach the pill.
    await t.ev(`document.getElementById('reset').click()`)
    await t.set('press', 10)
    const press = await t.ev(`getComputedStyle(document.querySelector('.ms-cta')).getPropertyValue('--mb-press-scale').trim()`)
    check('render: press depth reaches the buttons', press === '0.9', press)
    for (const key of MOTION_ONLY) {
      const why = await t.ev(`document.querySelector('[data-key=${key}] .kc-why')?.textContent ?? ''`)
      check(`reduced motion: ${key} is off with a reason`, /Reduced motion/.test(why), why)
    }
    // Unavailable options say why.
    await t.set('texture', 'off')
    const offWhy = await t.ev(`document.querySelector('[data-key=count] .kc-why').textContent`)
    check('unavailable: field settings explain when the background is off', /background is off/.test(offWhy), offWhy)
    await t.set('texture', 'halftone')
    await t.set('displayFace', 'serif')
    const weightWhy = await t.ev(`({ why: document.querySelector('[data-key=displayWeight] .kc-why').textContent, disabled: [...document.querySelectorAll('input[name=k-displayWeight]')].filter((r) => r.disabled).length })`)
    check('unavailable: Instrument Serif weights it does not ship are disabled with a reason', weightWhy.disabled === 2 && /one weight/.test(weightWhy.why), JSON.stringify(weightWhy))
    await t.close()
  }
}

// ---- motion: springs, lens and ripple --------------------------------------------
if (want('motion')) {
  const t = await tab('motion')
  await t.open()
  const sample = `new Promise((done) => {
    const ink = document.querySelector('.ms-seg .mb-segment-ink')
    const frames = []
    const t0 = performance.now()
    const tick = () => {
      frames.push(getComputedStyle(ink).clipPath)
      if (performance.now() - t0 < 1400) requestAnimationFrame(tick)
      else done(frames)
    }
    document.querySelector('.ms-seg button[data-go=advisory]').click()
    requestAnimationFrame(tick)
  })`
  const run = async (stiffness, damping) => {
    await t.go('studio')
    await sleep(300)
    await t.set('stiffness', stiffness)
    await t.set('damping', damping)
    const frames = await t.ev(sample)
    const distinct = new Set(frames).size
    return { distinct, frames }
  }
  const calm = await run(60, 100)
  const bouncy = await run(600, 15)
  check('segment spring paints intermediate frames', calm.distinct > 5, `${calm.distinct} distinct frames`)
  check('stiffness and damping change the motion', calm.frames.join() !== bouncy.frames.join(), `calm ${calm.distinct} vs bouncy ${bouncy.distinct} distinct frames`)
  // CSS lens and ripple (dots texture) take their size and opacity from strength and reach.
  await t.go('studio')
  await t.set('texture', 'dots')
  await t.set('lensReach', 250)
  await t.set('lens', 50)
  const lensSettled = () => t.ev(`new Promise(resolve => requestAnimationFrame(() => {
    const transitions = document.querySelector('.kit-lens').getAnimations().filter(a => a instanceof CSSTransition)
    Promise.allSettled(transitions.map(a => a.finished)).then(() => resolve(true))
  }))`)
  await t.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 640, y: 420 })
  await lensSettled()
  const lens = await t.ev(`(() => { const l = document.querySelector('.kit-lens'); const r = l.getBoundingClientRect(); return { w: Math.round(r.width), x: Math.round(r.left + r.width / 2), o: getComputedStyle(l).opacity } })()`)
  await t.set('intensity', 100)
  await lensSettled()
  const lensFull = await t.ev(`getComputedStyle(document.querySelector('.kit-lens')).opacity`)
  check('lens follows the pointer at the tuned reach and strength', lens.w === 800 && Math.abs(lens.x - 640) < 40 && Math.abs(Number(lens.o) - 0.4) < 0.02 && Math.abs(Number(lensFull) - 0.5) < 0.02, JSON.stringify({ ...lens, oFull: lensFull }))
  await t.ev(`document.getElementById('reset').click()`)
  const still = await t.ev(`(async () => { const c = document.querySelector('.mb-field canvas'); return c.classList.contains('ready') })()`)
  check('halftone field renders with WebGL2', still)
  const a = await t.hash()
  await sleep(450)
  const b = await t.hash()
  check('halftone forms move at default restrained speed (60%)', a !== b)
  await t.set('texture', 'still')
  await sleep(200)
  const c = await t.hash()
  await sleep(400)
  const d = await t.hash()
  check('Still holds one frame', c === d)
  await t.set('texture', 'halftone')
  await t.set('speed', 0)
  await sleep(200)
  const e = await t.hash()
  await sleep(400)
  const f = await t.hash()
  check('speed 0% freezes the forms', e === f)
  // Interactive pointer sweep and poke visibly disturb a frozen field.
  await t.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 640, y: 260 })
  await t.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 640, y: 260, button: 'left', clickCount: 1 })
  await t.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 640, y: 260, button: 'left', clickCount: 1 })
  await sleep(160)
  const poked = await t.hash()
  check('poking the field visibly disturbs the halftone', poked !== f)

  // Each selectable field needs a matching glyph and its own still composition.
  const { FIELD_FORMS: forms } = await import('../src/field.mjs')
  const bTab = await tab('motion-behaviors', { w: 1280, h: 900, dark: false, reduced: true })
  await bTab.open()
  const roster = await bTab.ev(`({
    formRadios: [...document.querySelectorAll('input[name="k-form"]')].map((r) => r.value),
    brandBtns: [...document.querySelectorAll('#brand-behaviors button[data-behavior]')].map((b) => b.dataset.behavior),
    decorativeArrows: [...document.querySelectorAll('button, a[href]')].filter((el) => el.querySelector('use[href="#i-arrow"], use[href="#i-out"]') || /[→↗»]/.test(el.textContent)).map((el) => el.textContent.trim()),
  })`)
  check('field roster matches the shipped fields with zero decorative arrows', JSON.stringify(roster.formRadios) === JSON.stringify(['auto', ...forms]) && JSON.stringify(roster.brandBtns) === JSON.stringify(forms) && roster.decorativeArrows.length === 0, JSON.stringify(roster))
  await bTab.click('#toggle')
  await sleep(250)
  const bHashes = {}
  for (const form of forms) {
    await bTab.set('form', form)
    await sleep(140)
    bHashes[form] = await bTab.hash()
  }
  check('all living field behaviors render distinct halftone compositions', new Set(Object.values(bHashes)).size === forms.length, JSON.stringify(bHashes))
  await bTab.close()
  await t.send('Page.bringToFront')

  // Day / Week / Month spring selection glides and handles mid-flight interruption cleanly.
  await t.ev(`document.getElementById('reset').click()`)
  await t.go('components')
  await sleep(250)
  const cxSegResult = await t.ev(`new Promise((done) => {
    const seg = document.getElementById('cx-seg')
    const ink = seg.querySelector('.mb-segment-ink')
    const frames = []
    const t0 = performance.now()
    let interrupted = false
    const tick = () => {
      frames.push(getComputedStyle(ink).clipPath)
      const elapsed = performance.now() - t0
      if (!interrupted && elapsed > 70) {
        interrupted = true
        document.getElementById('cx-t2').click()
      }
      if (elapsed < 950) requestAnimationFrame(tick)
      else done({
        distinct: new Set(frames).size,
        selected: document.getElementById('cx-t2').getAttribute('aria-selected'),
        title: document.getElementById('cx-w-title').textContent,
      })
    }
    document.getElementById('cx-t3').click()
    requestAnimationFrame(tick)
  })`)
  check('Day/Week/Month spring selection glides and interrupts mid-flight cleanly', cxSegResult.distinct > 5 && cxSegResult.selected === 'true' && /7 days/.test(cxSegResult.title), JSON.stringify(cxSegResult))

  // Waiting -> mid-wait Cancel -> simulated Failure -> Retry recovery -> Empty -> Return lifecycle.
  // The simulated response runs on the page clock. Under software rendering
  // a fixed delay on the driver can expire while the response is still queued.
  const orderResult = () => waitFor(() => t.ev("document.querySelector('#flow-stage .mb-notice')?.textContent"), 'the mill response', 4000)
  await t.ev(`document.getElementById('flow-run').click()`)
  await sleep(160)
  const midWait = await t.ev(`({ cancelVisible: !document.getElementById('flow-cancel').hidden, hasCadence: !!document.querySelector('#flow-stage .mb-pulse') })`)
  await t.ev(`document.getElementById('flow-cancel').click()`)
  await sleep(100)
  await t.ev(`document.getElementById('flow-fail').click(); document.getElementById('flow-run').click()`)
  await orderResult()
  const afterFail = await t.ev(`({ err: document.querySelector('#flow-stage .mb-notice-bad')?.textContent ?? '' })`)
  await t.ev(`document.querySelector('#flow-stage button.mb-pill').click()`)
  await sleep(100)
  const retryWaiting = await t.ev(`document.getElementById('flow-stage').textContent`)
  await orderResult()
  const afterRetry = await t.ev(`({ done: document.querySelector('#flow-stage .mb-notice')?.textContent ?? '', meta: document.querySelector('#flow-stage .cx-row .mb-meta')?.textContent ?? '' })`)
  await t.ev(`document.getElementById('flow-empty').click()`)
  await sleep(120)
  const atEmpty = await t.ev(`({ empty: !!document.querySelector('#flow-stage .mb-empty') })`)
  await t.ev(`document.getElementById('flow-reset').click()`)
  await sleep(120)
  const atReturn = await t.ev(`({ ready: /Mill order ready/.test(document.getElementById('flow-stage').textContent) })`)
  // A fresh timeout, then a resend, must report the second try and never the first.
  await t.ev(`document.getElementById('flow-reset').click()`)
  await sleep(100)
  await t.ev(`document.getElementById('flow-run').click()`)
  await orderResult()
  const cleanFail = await t.ev(`document.querySelector('#flow-stage .mb-notice-bad')?.textContent ?? ''`)
  await t.ev(`document.querySelector('#flow-stage button.mb-pill').click()`)
  await sleep(100)
  const attempt2Waiting = await t.ev(`document.getElementById('flow-stage').textContent`)
  await orderResult()
  const attempt2Done = await t.ev(`({ done: document.querySelector('#flow-stage .mb-notice')?.textContent ?? '', meta: document.querySelector('#flow-stage .cx-row .mb-meta')?.textContent ?? '' })`)
  // A clean run after starting over reports the first try.
  await t.ev(`document.getElementById('flow-reset').click(); document.getElementById('flow-fail').click(); document.getElementById('flow-run').click()`)
  await orderResult()
  const cleanFirstPass = await t.ev(`document.querySelector('#flow-stage .cx-row .mb-meta')?.textContent ?? ''`)
  check('interruptible waiting, cancel, failure recovery, empty and returning flow', midWait.cancelVisible && midWait.hasCadence && /timed out/.test(afterFail.err) && /Try 3/.test(retryWaiting) && /Order sent/.test(afterRetry.done) && /Sent on try 3/.test(afterRetry.meta) && !/first try/i.test(afterRetry.meta) && atEmpty.empty && atReturn.ready && /timed out/.test(cleanFail) && /Try 2/.test(attempt2Waiting) && /Sent on try 2, after a failure/.test(attempt2Done.meta) && !/first try/i.test(attempt2Done.meta) && /Sent on the first try/.test(cleanFirstPass), JSON.stringify({ midWait, afterFail, retryWaiting, afterRetry, atEmpty, atReturn, cleanFail, attempt2Waiting, attempt2Done, cleanFirstPass }))
  await t.close()

  // Regression: hovered keyboard-selected segment button keeps contrasting foreground/background in Light & Dark, reduced & normal motion, across Components, Folio and Instrument.
  for (const [surfaceName, pageUrl, segSel, daySel] of [
    ['Components', `${url}tune/#kit?v=2&view=components`, '#cx-seg', '#cx-t1'],
    ['Folio', `${url}examples/folio.html`, '#window-seg', '#f-t1'],
    ['Instrument', `${url}examples/instrument.html`, '#window-seg', '#i-t1'],
  ]) {
    for (const reduced of [true, false]) {
      for (const dark of [false, true]) {
        const kt = await tab(`seg-kbd-hover-${surfaceName}-${reduced ? 'red' : 'norm'}-${dark ? 'dark' : 'light'}`, { w: 1280, h: 900, dark, reduced })
        await kt.send('Page.navigate', { url: pageUrl })
        await waitFor(() => kt.ev(`document.readyState === 'complete' && !!document.querySelector(${JSON.stringify(daySel)})`), surfaceName)
        await sleep(250)
        const [x, y] = await kt.ev(`(() => { const el = document.querySelector(${JSON.stringify(daySel)}); el.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] })()`)
        for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await kt.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 })
        await sleep(60)
        await kt.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'End', code: 'End' })
        await kt.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'End', code: 'End' })
        await sleep(60)
        await kt.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Home', code: 'Home' })
        await kt.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Home', code: 'Home' })
        await kt.ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))')
        await sleep(200)
        const state = await kt.ev(`(() => {
          const parse = (c) => {
            const m = /rgba?\\(([^)]+)\\)/.exec(c)
            if (!m) return null
            const p = m[1].split(/[,\\s/]+/).filter(Boolean).map(Number)
            return [p[0] / 255, p[1] / 255, p[2] / 255, p[3] ?? 1]
          }
          const lum = ([r, g, b]) => [r, g, b].map((c) => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0)
          const day = document.querySelector(${JSON.stringify(daySel)})
          const ink = document.querySelector(${JSON.stringify(segSel + ' .mb-segment-ink')})
          const cs = getComputedStyle(day)
          const fg = parse(cs.color)
          const bg = parse(cs.backgroundColor)
          const ratio = fg && bg && bg[3] > 0.99 ? (Math.max(lum(fg), lum(bg)) + 0.05) / (Math.min(lum(fg), lum(bg)) + 0.05) : 0
          return {
            selected: day.getAttribute('aria-selected'),
            hover: day.matches(':hover'),
            focusVisible: day.matches(':focus-visible'),
            inkHidden: getComputedStyle(ink).visibility === 'hidden',
            color: cs.color,
            bg: cs.backgroundColor,
            ratio: Number(ratio.toFixed(2)),
          }
        })()`)
        check(`segment hover+keyboard ${surfaceName} (${reduced ? 'reduced' : 'motion'}, ${dark ? 'Dark' : 'Light'}): Day stays high-contrast`, state.selected === 'true' && state.hover && state.focusVisible && state.inkHidden && state.color !== state.bg && state.ratio >= 4.5, JSON.stringify(state))
        await kt.close()
      }
    }
  }

  // Regression: Folio and Instrument recovery state coherence across window switches and dynamic node counts.
  {
    const ft = await tab('folio-recovery', { w: 1280, h: 900, dark: false })
    await ft.send('Page.navigate', { url: `${url}examples/folio.html` })
    await waitFor(() => ft.ev(`document.readyState === 'complete' && !!document.getElementById('empty-btn')`), 'folio recovery')
    await sleep(200)
    await ft.ev(`document.getElementById('empty-btn').click()`)
    await sleep(80)
    await ft.ev(`document.getElementById('f-t3').click()`)
    await sleep(100)
    const afterMonth = await ft.ev(`({ notesHidden: document.getElementById('notes').hidden, emptyHidden: document.getElementById('empty-slot').hidden, status: document.getElementById('status-line').textContent })`)
    await ft.ev(`document.getElementById('empty-btn').click()`)
    await sleep(80)
    await ft.ev(`document.getElementById('f-t3').click()`)
    await sleep(100)
    const afterSameTab = await ft.ev(`({ notesHidden: document.getElementById('notes').hidden, emptyHidden: document.getElementById('empty-slot').hidden, status: document.getElementById('status-line').textContent })`)
    await ft.ev(`document.getElementById('empty-btn').click()`)
    await sleep(80)
    await ft.ev(`document.querySelector('#empty-slot button').click()`)
    await sleep(100)
    const afterRestore = await ft.ev(`({ notesHidden: document.getElementById('notes').hidden, emptyHidden: document.getElementById('empty-slot').hidden, status: document.getElementById('status-line').textContent })`)
    check('Folio empty state never contradicts populated rows after Day/Month/Restore', !afterMonth.notesHidden && afterMonth.emptyHidden && !/empty/i.test(afterMonth.status) && !afterSameTab.notesHidden && afterSameTab.emptyHidden && !/empty/i.test(afterSameTab.status) && !afterRestore.notesHidden && afterRestore.emptyHidden && afterRestore.status === 'Notes restored.', JSON.stringify({ afterMonth, afterSameTab, afterRestore }))
    await ft.close()

    const it = await tab('instrument-recovery', { w: 1280, h: 900, dark: true })
    await it.send('Page.navigate', { url: `${url}examples/instrument.html` })
    await waitFor(() => it.ev(`document.readyState === 'complete' && !!document.getElementById('fail-btn')`), 'instrument recovery')
    await sleep(200)
    await it.ev(`document.getElementById('fail-btn').click()`)
    await sleep(1000)
    await it.ev(`document.getElementById('i-t2').click()`)
    await sleep(120)
    const afterSwitch = await it.ev(`({ stateHidden: document.getElementById('state-slot').hidden, retryBtn: !!document.querySelector('#state-slot button'), status: document.getElementById('status-line').textContent })`)
    await it.ev(`document.getElementById('i-t3').click()`)
    await sleep(100)
    await it.ev(`document.getElementById('fail-btn').click()`)
    await sleep(1000)
    await it.ev(`document.querySelector('#state-slot button').click()`)
    await sleep(1000)
    const afterMonthRecovery = await it.ev(`({ activeNodes: [...document.querySelectorAll('#metrics div')].find((d) => /Active nodes/.test(d.textContent))?.querySelector('dd')?.textContent, status: document.getElementById('status-line').textContent, stateHidden: document.getElementById('state-slot').hidden })`)
    check('Instrument fault switch clears retry prompt and Month recovery matches 20 active nodes', afterSwitch.stateHidden && !afterSwitch.retryBtn && afterSwitch.status === '' && afterMonthRecovery.activeNodes === '20' && /All 20 nodes healthy/.test(afterMonthRecovery.status) && afterMonthRecovery.stateHidden, JSON.stringify({ afterSwitch, afterMonthRecovery }))
    await it.close()
  }
}

// ---- state: compare, reload, theme -----------------------------------------------
if (want('state')) {
  // On a Light device the theme button cycles System → Dark → Light → System.
  const t = await tab('state')
  await t.open()
  await t.go('spellbook')
  await t.ev(`(() => { document.querySelector('#q').value = 'tomato'; document.querySelector('#search').requestSubmit() })()`)
  await t.set('accentL', '#0055ff')
  await t.set('radius', 2)
  const edited = await t.link()
  await t.ev(`document.getElementById('compare').click()`)
  const comparing = await t.ev(`({ accent: getComputedStyle(document.getElementById('tuned')).getPropertyValue('--mb-accent').trim(), q: document.getElementById('q').value, rows: document.querySelectorAll('#results li').length, disabled: document.getElementById('k-radius').disabled })`)
  check('compare shows the starting point and keeps the search', /0E6E6B/i.test(comparing.accent) && comparing.q === 'tomato' && comparing.rows > 0 && comparing.disabled, JSON.stringify(comparing))
  await t.ev(`document.getElementById('compare').click()`)
  await t.go('inbox')
  await t.go('spellbook')
  const back = await t.ev(`({ link: document.querySelector('.kp-link-out').value, q: document.getElementById('q').value })`)
  check('edits and task state survive compare and a page change', back.q === 'tomato' && back.link === edited.replace('view=spellbook', 'view=spellbook'))
  await t.ev(`document.getElementById('theme').click()`)
  const darkLink = await t.link()
  await t.send('Page.reload')
  await waitFor(() => t.ev(`document.readyState === 'complete' && !!document.querySelector('.kp-view')`), 'reload')
  await sleep(3400)
  const reloaded = await t.ev(`(async () => { await document.fonts.ready; return { link: document.querySelector('.kp-link-out').value, theme: document.documentElement.dataset.mbTheme, view: document.getElementById('stage').dataset.view, fonts: [...document.fonts].filter((f) => f.status === 'loaded').length } })()`)
  check('reload keeps the design, the page, the explicit Dark theme and all seven local faces', /theme=dark/.test(darkLink) && reloaded.link === darkLink && reloaded.theme === 'dark' && reloaded.view === 'spellbook' && reloaded.fonts === 7, JSON.stringify(reloaded))
  await t.ev(`document.getElementById('theme').click(); document.getElementById('theme').click()`)
  const bg = () => t.ev(`getComputedStyle(document.documentElement).backgroundColor`)
  await t.media(false, false)
  const light = await bg()
  await t.media(true, false)
  await sleep(200)
  const dark = await bg()
  check('System follows a live OS theme change', light !== dark, `${light} → ${dark}`)
  await t.close()
}

// ---- links: fresh sessions reopen the view and design ----------------------------
if (want('links')) {
  const a = await tab('links-author')
  await a.open()
  await a.go('ledger')
  for (const [k, v] of Object.entries({ accentL: '#0055ff', displayFace: 'sans', radius: 4, cell: 6, texture: 'hatch', ripple: 0 })) await a.set(k, v)
  await a.ev(`document.getElementById('ledger-q').value = 'secret query'; document.getElementById('ledger-q').dispatchEvent(new Event('input', { bubbles: true }))`)
  const link = await a.link()
  check('a share link carries no form input', !/secret/.test(link) && /view=ledger/.test(link), link)
  const b = await tab('links-fresh')
  await b.open(link.slice(link.indexOf('#')))
  const replay = await b.ev(`({ link: document.querySelector('.kp-link-out').value, view: document.getElementById('stage').dataset.view, texture: document.querySelector('.mb-field').dataset.mbTexture, hash: location.hash })`)
  check('the link reopens the view and design in a fresh browser', replay.link === link && replay.view === 'ledger' && replay.texture === 'hatch', JSON.stringify(replay))
  const old = await tab('links-old')
  await old.open('#kit?accent=moss&type=120&density=compact&shape=square&press=deep&spring=bouncy&texture=hatch&pointer=ripple&intensity=40')
  const legacy = await old.ev(`(() => { const s = getComputedStyle(document.getElementById('tuned')); return { accent: s.getPropertyValue('--mb-accent').trim(), radius: s.getPropertyValue('--mb-pill-radius').trim(), texture: document.querySelector('.mb-field').dataset.mbTexture, size: document.getElementById('k-bodySize').value } })()`)
  check('a first-preview link still opens its design', /4A6A26/i.test(legacy.accent) && legacy.radius === '4px' && legacy.texture === 'hatch' && legacy.size === '120', JSON.stringify(legacy))
  await a.close(); await b.close(); await old.close()

  // Pre-neutral v2 Folio links (omitting displayFace, displayWeight, and button) still open with Instrument Serif and 9999px pill buttons in Light & Dark at 1440px and 390px.
  const preNeutralFolioParams = 'canvasL=F4EFE3&canvasD=0D1411&surfaceL=FAF7F0&surfaceD=131D19&textL=1E1B16&textD=EAE7DD&accentL=167048&accentD=54CF95&lineL=1E1B16&lineD=EAE7DD&lineAlphaL=13&lineAlphaD=14&displaySize=110&displayLeading=94&displayTracking=-18&bodySize=105&bodyLeading=164&metaSize=95&metaTracking=10&measure=62&margin=110&gap=115&pad=24&row=48&radius=22&elevation=1&size=46&press=2.5&timing=220&stiffness=250&damping=88&form=currents&cell=2.5&dot=65&count=6&speed=55&balance=20&intensity=85&calm=24&lens=130&lensReach=120&ripple=120&rippleReach=120'
  for (const [vw, vh] of [[1440, 900], [390, 844]]) {
    for (const mode of ['light', 'dark']) {
      const ft = await tab(`links-v2-folio-${vw}-${mode}`, { w: vw, h: vh, dark: mode === 'dark' })
      await ft.open(`#kit?v=2&theme=${mode}&${preNeutralFolioParams}`)
      const r = await ft.ev(`(() => {
        const h1 = document.querySelector('#stage h1')
        const visit = document.querySelector('.ms-bar .mb-pill, #stage .mb-pill')
        const seg = document.querySelector('.ms-seg')
        const stage = document.getElementById('stage')
        return {
          theme: document.documentElement.dataset.mbTheme,
          canvas: getComputedStyle(document.querySelector('.mb-field')).backgroundColor,
          h1Font: getComputedStyle(h1).fontFamily,
          h1Weight: getComputedStyle(h1).fontWeight,
          visitRadius: getComputedStyle(visit).borderRadius,
          segRadius: getComputedStyle(seg).borderRadius,
          overflow: document.documentElement.scrollWidth - innerWidth,
          link: document.querySelector('.kp-link-out').value,
        }
      })()`)
      const expectedCanvas = mode === 'dark' ? 'rgb(13, 20, 17)' : 'rgb(244, 239, 227)'
      check(
        `pre-neutral v2 Folio link (${vw}px ${mode}) preserves Instrument Serif 400 headings and 9999px pill buttons`,
        r.theme === mode &&
          r.canvas === expectedCanvas &&
          /Instrument Serif/i.test(r.h1Font) &&
          r.h1Weight === '400' &&
          r.visitRadius === '9999px' &&
          r.segRadius === '9999px' &&
          r.overflow <= 0 &&
          /#kit\?v=3&/.test(r.link) &&
          /displayFace=serif/.test(r.link) &&
          /button=25/.test(r.link),
        JSON.stringify(r),
      )
      await ft.close()
    }
  }

  // Explicit Dark travels laptop -> phone (saved Light, OS Light), survives view change and return, leaves saved theme untouched (fresh load & same-tab hashchange).
  const laptop = await tab('links-rt-laptop', { w: 1280, h: 900, dark: false })
  await laptop.open()
  await laptop.ev(`document.getElementById('theme').click()`)
  await laptop.go('advisory')
  await laptop.set('accentD', '#66FFCC')
  const darkShare = await laptop.link()
  const darkHash = darkShare.slice(darkShare.indexOf('#'))
  const phoneSeed = await tab('links-rt-phone-seed', { w: 390, h: 844, dark: false })
  await phoneSeed.open()
  await phoneSeed.ev(`document.getElementById('theme').click(); document.getElementById('theme').click()`)
  await phoneSeed.set('radius', 6)
  // 1) Fresh document load in same browser context (existing saved Light + radius=6)
  const phoneFresh = await tab('links-rt-phone-fresh', { w: 390, h: 844, dark: false, context: phoneSeed.context })
  await phoneFresh.open(darkHash)
  const freshRes = await phoneFresh.ev(`({ view: document.getElementById('stage').dataset.view, theme: document.documentElement.dataset.mbTheme, bg: getComputedStyle(document.documentElement).backgroundColor, storedTheme: localStorage.getItem('manaburn.theme'), radius: document.getElementById('k-radius').value, link: document.querySelector('.kp-link-out').value })`)
  await phoneFresh.go('studio')
  const backShare = await phoneFresh.link()
  check('fresh load carries explicit Dark and edits without touching saved Light', freshRes.view === 'advisory' && freshRes.theme === 'dark' && freshRes.storedTheme === 'light' && freshRes.radius === '10' && /theme=dark/.test(backShare) && !/view=advisory/.test(backShare), JSON.stringify({ freshRes, backShare }))
  // 2) Same-tab hash navigation in already-open phoneSeed session (no reload)
  await phoneSeed.ev(`location.hash = ${JSON.stringify(darkHash)}`)
  await sleep(250)
  const sameTabRes = await phoneSeed.ev(`({ view: document.getElementById('stage').dataset.view, theme: document.documentElement.dataset.mbTheme, storedTheme: localStorage.getItem('manaburn.theme'), radius: document.getElementById('k-radius').value, link: document.querySelector('.kp-link-out').value })`)
  check('same-tab hash navigation applies view, edits and traveling Dark without touching saved Light', sameTabRes.view === 'advisory' && sameTabRes.theme === 'dark' && sameTabRes.storedTheme === 'light' && sameTabRes.radius === '10' && sameTabRes.link === darkShare, JSON.stringify(sameTabRes))
  // 3) System link (including default Studio + System) follows receiving device OS live despite saved explicit theme
  const sysSender = await tab('links-rt-sys', { w: 1280, h: 900, dark: true })
  await sysSender.open()
  const defaultSysShare = await sysSender.link()
  const defaultSysHash = defaultSysShare.slice(defaultSysShare.indexOf('#'))
  await phoneSeed.ev(`location.hash = ${JSON.stringify(defaultSysHash)}`)
  await sleep(250)
  await phoneSeed.media(false, false)
  await sleep(150)
  const sysLightBg = await phoneSeed.ev(`({ bg: getComputedStyle(document.documentElement).backgroundColor, attr: document.documentElement.dataset.mbTheme ?? null, storedTheme: localStorage.getItem('manaburn.theme'), radius: document.getElementById('k-radius').value })`)
  await phoneSeed.media(true, false)
  await sleep(200)
  const sysDarkBg = await phoneSeed.ev(`getComputedStyle(document.documentElement).backgroundColor`)
  // Outside the link (fresh bare #kit tab in phoneSeed.context) still uses saved Light!
  const outsideTab = await tab('links-rt-outside', { w: 390, h: 844, dark: true, context: phoneSeed.context })
  await outsideTab.open('#kit')
  const outsideRes = await outsideTab.ev(`({ theme: document.documentElement.dataset.mbTheme, radius: document.getElementById('k-radius').value, storedTheme: localStorage.getItem('manaburn.theme') })`)
  check('shared default Studio + System follows receiver OS live and leaves usual theme/edits alone outside link', /theme=system/.test(defaultSysHash) && sysLightBg.attr === null && sysLightBg.storedTheme === 'light' && sysLightBg.radius === '10' && sysLightBg.bg !== sysDarkBg && outsideRes.theme === 'light' && outsideRes.radius === '6', JSON.stringify({ defaultSysHash, sysLightBg, sysDarkBg, outsideRes }))
  await laptop.close(); await sysSender.close(); await outsideTab.close(); await phoneFresh.close(); await phoneSeed.close()

  // Native browser navigation: real trusted desktop mouse, keyboard Enter, and phone touch
  // activations on the studio credit, internal #kit/<view> links, and standalone
  // proofs, with zero per-link allowlists, real Browser Back, and preserved design/sharing on return.
  const expectedExternal = [['Studio credit', 'https://mistystep.io']]
  const attachNewTarget = async (targetId, label) => {
    const { sessionId } = await raw('Target.attachToTarget', { targetId, flatten: true })
    sessions.set(sessionId, label)
    const send = (method, params) => raw(method, params, sessionId)
    await send('Runtime.enable')
    await send('Log.enable')
    await send('Page.enable')
    return {
      send,
      async ev(expression) {
        const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true })
        if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
        return r.result.value
      },
      async close() {
        sessions.delete(sessionId)
        await raw('Target.closeTarget', { targetId }).catch(() => {})
      },
    }
  }
  const waitForCreatedTarget = async (contextId, fromIndex, ms = 4000) => waitFor(
    () => createdTargets.slice(fromIndex).find((item) => item.browserContextId === contextId),
    'browser new target',
    ms,
  )

  for (const [mode, w, h, mobile] of [['desktop-1440', 1440, 900, false], ['phone-390', 390, 844, true]]) {
    const nt = await tab(`links-native-${mode}`, { w, h, dark: false })
    if (mobile) await nt.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
    await nt.open('#kit')
    // Tune a conspicuous design before following links so we prove return keeps the same design.
    await nt.set('accentL', '#167048')
    await nt.set('radius', 4)
    await nt.set('button', 2)
    await nt.set('form', 'caustics')
    const tunedLink = await nt.link()
    await nt.click('#toggle')
    await sleep(300)

    const boundary = await nt.ev(`(() => {
      const anchors = [...document.querySelectorAll('#content a[href]')]
      return {
        anyExternalAttr: anchors.some((a) => a.hasAttribute('data-external')),
        anyStandaloneAttr: anchors.some((a) => a.hasAttribute('data-standalone')),
        anyNoopAttr: anchors.some((a) => a.hasAttribute('data-noop')),
        anyGoAttr: anchors.some((a) => a.hasAttribute('data-go')),
      }
    })()`)
    await nt.ev(`(() => {
      window.__lastClick = null
      document.addEventListener('click', (e) => {
        window.__lastClick = {
          isTrusted: e.isTrusted,
          defaultPrevented: e.defaultPrevented,
          href: e.target?.closest?.('a[href]')?.getAttribute('href') ?? null,
        }
      }, false)
    })()`)

    const outboundResults = []
    for (const [idx, [name, href]] of expectedExternal.entries()) {
      const beforeIdx = createdTargets.length
      const box = await nt.ev(`(() => {
        const a = [...document.querySelectorAll('.shell-end a')].find((el) => el.getAttribute('href') === ${JSON.stringify(href)})
        a.scrollIntoView({ block: 'center', behavior: 'instant' })
        const r = a.getBoundingClientRect()
        return { x: r.left + r.width / 2, y: r.top + r.height / 2, target: a.getAttribute('target'), rel: a.getAttribute('rel') }
      })()`)
      await sleep(50)
      if (mobile) {
        await nt.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x, y: box.y, radiusX: 5, radiusY: 5, force: 1, id: 1 }] })
        await sleep(40)
        await nt.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      } else if (idx === 0) {
        // Prove keyboard Enter activation on desktop in addition to mouse clicks.
        await nt.ev(`(() => {
          const a = [...document.querySelectorAll('.shell-end a')].find((el) => el.getAttribute('href') === ${JSON.stringify(href)})
          a.focus()
        })()`)
        await nt.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13, text: '\r' })
        await nt.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13 })
      } else {
        for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
          await nt.send('Input.dispatchMouseEvent', { type, x: box.x, y: box.y, button: 'left', clickCount: 1 })
        }
      }
      const opened = await waitForCreatedTarget(nt.context, beforeIdx, 3000).catch(() => null)
      const clickInfo = await nt.ev(`window.__lastClick`)
      if (opened) await raw('Target.closeTarget', { targetId: opened.targetId }).catch(() => {})
      outboundResults.push({
        name,
        href,
        ok: Boolean(opened) && clickInfo?.isTrusted === true && clickInfo?.defaultPrevented === false && box.target === '_blank' && box.rel === 'noopener noreferrer',
      })
    }

    // Native internal #kit/<view> links + Browser Back + continued editing/sharing.
    const activateAnchor = async (sel, useKeyboard = false) => {
      const box = await nt.ev(`(() => {
        const a = document.querySelector(${JSON.stringify(sel)})
        a.scrollIntoView({ block: 'center', behavior: 'instant' })
        const r = a.getBoundingClientRect()
        return { x: r.left + r.width / 2, y: r.top + r.height / 2, href: a.getAttribute('href') }
      })()`)
      await sleep(50)
      if (useKeyboard) {
        await nt.ev(`document.querySelector(${JSON.stringify(sel)}).focus()`)
        await nt.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13, text: '\r' })
        await nt.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13 })
      } else if (mobile) {
        await nt.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x, y: box.y, radiusX: 5, radiusY: 5, force: 1, id: 1 }] })
        await sleep(40)
        await nt.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      } else {
        for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
          await nt.send('Input.dispatchMouseEvent', { type, x: box.x, y: box.y, button: 'left', clickCount: 1 })
        }
      }
      await sleep(180)
      return nt.ev(`({ view: document.getElementById('stage').dataset.view, hash: location.hash, click: window.__lastClick })`)
    }

    const toAdv = await activateAnchor('.ms-door', false)
    const toBrand = await activateAnchor('.ms-foot a[href="#kit/brand"]', !mobile)
    await nt.ev(`history.back()`)
    await sleep(180)
    const backAdv = await nt.ev(`({ view: document.getElementById('stage').dataset.view, hash: location.hash })`)
    await nt.ev(`history.back()`)
    await sleep(180)
    const backStudio = await nt.ev(`({ view: document.getElementById('stage').dataset.view, hash: location.hash, link: document.querySelector('.kp-link-out').value })`)

    // A finished design opens in its own tab from the panel. Returning to the tuner finds the same saved design.
    await nt.click('#toggle')
    await sleep(300)
    // The drawer slides in; wait for it to rest before aiming at its tabs.
    await waitFor(() => nt.ev(`Promise.all(document.getElementById('panel').getAnimations().map(a => a.finished)).then(() => true)`), 'the panel to open')
    await nt.click('#tab-share')
    await waitFor(() => nt.ev(`document.getElementById('tab-share').getAttribute('aria-selected') === 'true'`), 'the Share tab')
    const beforeProofIdx = createdTargets.length
    await activateAnchor('#panel a[href="/examples/folio.html"]', false)
    const proofTarget = await waitForCreatedTarget(nt.context, beforeProofIdx, 4000).catch(() => null)
    let roundTripOk = false
    let roundTripDetail = {}
    if (proofTarget) {
      const pt = await attachNewTarget(proofTarget.targetId, `proof-rt-${mode}`)
      await waitFor(() => pt.ev(`document.readyState === 'complete' && /examples\\/folio\\.html$/.test(location.pathname) && !!document.querySelector('a[href="instrument.html"]')`), 'folio load')
      await pt.ev(`document.querySelector('a[href="instrument.html"]').click()`)
      await waitFor(() => pt.ev(`document.readyState === 'complete' && /examples\\/instrument\\.html$/.test(location.pathname)`), 'instrument load')
      await pt.send('Page.navigate', { url: url + 'tune/' })
      await waitFor(() => pt.ev(`document.readyState === 'complete' && !!document.querySelector('.kp-link-out')`), 'return to the tuner')
      await sleep(300)
      roundTripDetail = await pt.ev(`({
        hash: location.hash,
        view: document.getElementById('stage').dataset.view,
        accent: getComputedStyle(document.getElementById('tuned')).getPropertyValue('--mb-accent').trim(),
        radius: document.getElementById('k-radius').value,
        button: document.getElementById('k-button').value,
        form: document.querySelector('input[name="k-form"]:checked')?.value,
      })`)
      roundTripOk = /167048/i.test(roundTripDetail.accent) && roundTripDetail.radius === '4' && roundTripDetail.button === '2' && roundTripDetail.form === 'caustics'
      await pt.close()
    }

    // Continue editing and sharing in the first tab.
    await nt.set('cell', 6)
    const afterReturnLink = await nt.link()

    // Components #cx-tabs works via real button clicks and keyboard arrows with zero fake links.
    await nt.go('components')
    await sleep(200)
    const cxTabsCheck = await nt.ev(`(() => {
      const box = document.getElementById('cx-tabs')
      const links = box.querySelectorAll('a').length
      const btns = [...box.querySelectorAll('button[role=tab]')]
      btns[2].click()
      return { links, count: btns.length, thirdSelected: btns[2].getAttribute('aria-selected') === 'true' }
    })()`)

    const ok = !boundary.anyExternalAttr && !boundary.anyStandaloneAttr && !boundary.anyNoopAttr && !boundary.anyGoAttr
      && outboundResults.every((r) => r.ok)
      && toAdv.view === 'advisory' && toAdv.hash === '#kit/advisory' && toAdv.click?.defaultPrevented === false
      && toBrand.view === 'brand' && toBrand.hash === '#kit/brand' && toBrand.click?.defaultPrevented === false
      && backAdv.view === 'advisory' && backStudio.view === 'studio' && backStudio.link === tunedLink
      && roundTripOk && /cell=6/.test(afterReturnLink) && /accentL=167048/i.test(afterReturnLink)
      && cxTabsCheck.links === 0 && cxTabsCheck.count === 3 && cxTabsCheck.thirdSelected
    check(`native navigation (${mode}, ${mobile ? 'touch' : 'mouse+keyboard'}): the studio credit opens natively, internal #kit/<view> + Back + standalone proof return preserve design`, ok, JSON.stringify({ boundary, outboundOk: outboundResults.filter((r) => r.ok).length + '/' + outboundResults.length, toAdv: { view: toAdv.view, hash: toAdv.hash, dp: toAdv.click?.defaultPrevented }, toBrand: { view: toBrand.view, hash: toBrand.hash, dp: toBrand.click?.defaultPrevented }, backAdv, backStudio: { view: backStudio.view, sameLink: backStudio.link === tunedLink }, roundTripOk, roundTripDetail, cxTabsCheck }))
    await nt.close()
  }

  // Shared-link session native #kit/<view> navigation & Browser Back preserve link-scoped design & theme without touching saved usual theme.
  {
    const seed = await tab('links-shared-nav-seed', { w: 1280, h: 900, dark: false })
    await seed.open('#kit')
    await seed.ev(`document.getElementById('theme').click(); document.getElementById('theme').click()`) // save usual Light
    const st = await tab('links-shared-nav', { w: 1280, h: 900, dark: false, context: seed.context })
    await st.open('#kit?v=3&view=advisory&theme=dark&accentD=66FFCC&radius=6')
    // The page's own footer waits below the fold; scroll to it like a reader.
    await st.ev(`document.querySelector('.ms-foot a[href="#kit/brand"]').scrollIntoView({ block: 'center', behavior: 'instant' })`)
    await st.click('.ms-foot a[href="#kit/brand"]')
    await sleep(200)
    const onBrand = await st.ev(`({ view: document.getElementById('stage').dataset.view, hash: location.hash, theme: document.documentElement.dataset.mbTheme, storedTheme: localStorage.getItem('manaburn.theme'), radius: document.getElementById('k-radius').value })`)
    await st.ev(`history.back()`)
    await sleep(200)
    const backAdv = await st.ev(`({ view: document.getElementById('stage').dataset.view, hash: location.hash, theme: document.documentElement.dataset.mbTheme, storedTheme: localStorage.getItem('manaburn.theme'), radius: document.getElementById('k-radius').value })`)
    check('shared-link native #kit/<view> navigation and Browser Back keep link-scoped edits/Dark without touching saved Light', onBrand.view === 'brand' && /view=brand&theme=dark&accentD=66FFCC&radius=6/.test(onBrand.hash) && onBrand.theme === 'dark' && onBrand.storedTheme === 'light' && onBrand.radius === '6' && backAdv.view === 'advisory' && /view=advisory&theme=dark&accentD=66FFCC&radius=6/.test(backAdv.hash) && backAdv.theme === 'dark' && backAdv.storedTheme === 'light', JSON.stringify({ onBrand, backAdv }))
    await st.close(); await seed.close()
  }
}

// ---- fit: overflow and touch targets ------------------------------------------------
const fitScan = `(() => {
  const small = []
  for (const el of document.querySelectorAll('#stage a, #stage button, #stage input, #stage select, #panel button, #panel input, #panel select, .kit-float button')) {
    if (!el.checkVisibility()) continue
    if (el.closest('p, .kit-detail p') && el.matches('a')) continue
    const box = (el.matches('input[type=radio], input[type=checkbox]') ? el.closest('label') : el).getBoundingClientRect()
    if (!box.width) continue
    const hit = el.matches('.kc-reset') ? 44 : Math.min(box.width, box.height)
    if (hit < 43.5 && !(el.type === 'range' && box.height >= 43.5)) small.push((el.textContent.trim() || el.getAttribute('aria-label') || el.name || el.className).slice(0, 24) + ' ' + Math.round(box.width) + 'x' + Math.round(box.height))
  }
  const stage = document.getElementById('stage')
  return { overflow: Math.max(document.documentElement.scrollWidth - innerWidth, stage.scrollWidth - stage.clientWidth), small }
})()`
if (want('fit')) {
  for (const [w, h] of [[1440, 900], [1280, 900], [390, 844]]) {
    for (const dark of [false, true]) {
      const t = await tab(`fit-${w}-${dark ? 'dark' : 'light'}`, { w, h, dark })
      await t.open()
      for (const view of VIEWS) {
        await t.go(view)
        await sleep(120)
        const r = await t.ev(fitScan)
        check(`fit ${w}px ${dark ? 'Dark' : 'Light'} ${view}: 0px overflow${w < 600 ? ', 44px targets' : ''}`, r.overflow <= 0 && (w >= 600 || r.small.length === 0), `overflow ${r.overflow}px${r.small.length ? '; small: ' + r.small.join(', ') : ''}`)
        if (view === 'ledger') {
          if (w === 390) check('Ledger phone: sortable rows fit, including route and status', await t.ev(`(() => {
            const wrap = document.querySelector('.om-ledger .om-table-wrap')
            const visible = [...wrap.querySelectorAll('tbody tr')].every(row =>
              [row.cells[2], row.cells[4]].every(cell => cell.clientWidth > 0 && cell.scrollWidth <= cell.clientWidth))
            return visible && wrap.scrollWidth <= wrap.clientWidth && document.querySelector('#ledger-order').checkVisibility()
          })()`))
          // A status pill in a table row is one line: no 'Deliver / ed' or 'Needs / paper / s'.
          const split = await t.ev(`[...document.querySelectorAll('td .k-badge')].filter(b => b.getBoundingClientRect().height > parseFloat(getComputedStyle(b).lineHeight) * 1.5 + 8).map(b => b.textContent)`)
          check(`fit ${w}px ${dark ? 'Dark' : 'Light'} ledger: status pills stay on one line`, split.length === 0, split.slice(0, 4).join(', '))
        }
      }
      await t.close()
    }
  }
  for (const dark of [false, true]) {
    const label = dark ? 'Dark' : 'Light'
    const m = await tab(`fit-mobile-hidden-${dark ? 'dark' : 'light'}`, { w: 390, h: 844, dark })
    await m.open()
    await m.click('#toggle')
    await sleep(350)
    const hit = await m.ev(`(() => {
      const stage = document.getElementById('stage')
      const door = document.querySelector('.ms-door')
      const go = document.querySelector('.ms-door .ms-go')
      go.scrollIntoView({ block: 'center', behavior: 'instant' })
      const fl = document.querySelector('.kit-float')
      const ab = go.getBoundingClientRect()
      const top = document.elementFromPoint(ab.left + ab.width / 2, ab.top + ab.height / 2)
      return {
        scrollTop: stage.scrollTop,
        disjoint: stage.getBoundingClientRect().bottom <= fl.getBoundingClientRect().top + 0.5,
        hitsDoor: Boolean(top && door.contains(top)),
        hitsFloat: Boolean(top && fl.contains(top)),
        ctaCenter: [Math.round(ab.left + ab.width / 2), Math.round(ab.top + ab.height / 2)],
        floatBottom: Math.round(fl.getBoundingClientRect().bottom),
      }
    })()`)
    await m.click('.ms-door .ms-go')
    await sleep(300)
    const nav = await m.ev(`({ view: document.getElementById('stage').dataset.view, panel: document.getElementById('tuner').dataset.panel })`)
    check(`fit 390x844 ${label} front page controls-hidden: the door is unobstructed and opens Prices`, hit.disjoint && hit.hitsDoor && !hit.hitsFloat && nav.view === 'advisory' && nav.panel === 'hidden', JSON.stringify({ hit, nav }))
    const advFit = await m.ev(fitScan)
    await m.click('.ms-rung[data-rung="a build"]')
    const advAction = await m.ev(`(() => {
      const req = document.getElementById('request')
      req.scrollIntoView({ block: 'center', behavior: 'instant' })
      const b = req.getBoundingClientRect()
      const top = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)
      const fl = document.querySelector('.kit-float')
      return {
        label: document.getElementById('request-label').textContent,
        hitsRequest: Boolean(top && req.contains(top)),
        hitsFloat: Boolean(top && fl.contains(top)),
      }
    })()`)
    await m.click('#toggle')
    await sleep(350)
    const reopened = await m.ev(`({ panel: document.getElementById('tuner').dataset.panel, view: document.getElementById('stage').dataset.view })`)
    check(`fit 390x844 ${label} mobile Prices controls-hidden: rung, CTA and Show controls work with 0px overflow`, advFit.overflow <= 0 && advFit.small.length === 0 && advAction.label === 'Ask about a build' && advAction.hitsRequest && !advAction.hitsFloat && reopened.panel === 'open' && reopened.view === 'advisory', JSON.stringify({ advFit, advAction, reopened }))
    await m.close()
  }
  const ph = await tab('fit-phone-heights', { w: 390, h: 667 })
  await ph.open()
  await ph.click('#toggle')
  await sleep(300)
  for (const h of [667, 740, 844, 915]) {
    await ph.size(390, h)
    await sleep(150)
    const studio = await ph.ev(`(() => {
      document.getElementById('tuner').scrollIntoView({ block: 'start', behavior: 'instant' })
      const stage = document.getElementById('stage')
      stage.scrollTop = 0
      const go = document.querySelector('.ms-door .ms-go')
      if (go.getBoundingClientRect().bottom > stage.getBoundingClientRect().bottom) go.scrollIntoView({ block: 'center', behavior: 'instant' })
      document.getElementById('tuner').scrollIntoView({ block: 'start', behavior: 'instant' })
      const ab = go.getBoundingClientRect()
      const fl = document.querySelector('.kit-float').getBoundingClientRect()
      const top = document.elementFromPoint(ab.left + ab.width / 2, ab.top + ab.height / 2)
      return {
        disjoint: stage.getBoundingClientRect().bottom <= fl.top + 0.5,
        hitsDoor: Boolean(top && document.querySelector('.ms-door').contains(top)),
        overflow: Math.max(document.documentElement.scrollWidth - innerWidth, stage.scrollWidth - stage.clientWidth),
      }
    })()`)
    const scan = await ph.ev(fitScan)
    check(`fit 390x${h} controls-hidden front page: 0px overflow, 44px targets, the door is unobstructed`, studio.disjoint && studio.hitsDoor && studio.overflow <= 0 && scan.overflow <= 0 && scan.small.length === 0, JSON.stringify({ studio, small: scan.small }))
  }
  await ph.close()
  const dt = await tab('fit-desktop-hidden', { w: 1280, h: 900 })
  await dt.open()
  await dt.click('#toggle')
  await sleep(300)
  const desk = await dt.ev(`(() => {
    const s = document.getElementById('stage').getBoundingClientRect()
    const f = document.querySelector('.kit-float').getBoundingClientRect()
    const k = document.getElementById('tuner'), b = k.getBoundingClientRect()
    return { frameW: k.clientWidth, frameRight: Math.round(b.right), frameMidY: Math.round(b.top + b.height / 2), stageW: Math.round(s.width), stageH: Math.round(s.height), floatW: Math.round(f.width), floatRight: Math.round(f.right), floatMidY: Math.round(f.top + f.height / 2) }
  })()`)
  check('fit 1280x900 desktop controls-hidden gives the page the whole frame and keeps a mid-right float', desk.stageW === desk.frameW && desk.stageH > 700 && desk.floatW < 100 && Math.abs(desk.floatRight - desk.frameRight + 12) < 3 && Math.abs(desk.floatMidY - desk.frameMidY) < 20, JSON.stringify(desk))
  await dt.close()
  const t = await tab('fit-extreme', { w: 390, h: 844 })
  await t.open()
  for (const [k, v] of Object.entries({ displaySize: 160, bodySize: 160, metaSize: 160, gap: 200, margin: 200, pad: 48, size: 60, row: 72, displayTracking: 40, bodyTracking: 40, metaTracking: 80 })) await t.set(k, v)
  for (const view of VIEWS) {
    await t.go(view)
    await sleep(120)
    const r = await t.ev(fitScan)
    check(`fit 390px at extreme type and spacing, ${view}: 0px overflow`, r.overflow <= 0, `overflow ${r.overflow}px`)
  }
  await t.close()
  // Price cards on a phone at large mono type: price and duration stay readable inside every card.
  for (const dark of [false, true]) {
    const adv = await tab(`fit-advisory-mono-${dark ? 'dark' : 'light'}`, { w: 390, h: 844, dark })
    await adv.open()
    await adv.go('advisory')
    for (const [k, v] of Object.entries({ displayFace: 'mono', displaySize: 160, metaFace: 'mono', metaSize: 160 })) await adv.set(k, v)
    await adv.click('#toggle')
    await sleep(300)
    const cards = await adv.ev(`(() => {
      const stage = document.getElementById('stage')
      return {
        stageOverflow: Math.max(document.documentElement.scrollWidth - innerWidth, stage.scrollWidth - stage.clientWidth),
        cards: [...document.querySelectorAll('.ms-rung')].map((card) => {
          const cr = card.getBoundingClientRect()
          const cs = getComputedStyle(card)
          const innerRight = cr.right - parseFloat(cs.paddingRight) + 0.5
          const dur = card.querySelector('.n span:last-child').getBoundingClientRect()
          const nm = card.querySelector('.nm').getBoundingClientRect()
          const pr = card.querySelector('.pr').getBoundingClientRect()
          const overlap = Math.min(nm.right, pr.right) > Math.max(nm.left, pr.left) && Math.min(nm.bottom, pr.bottom) > Math.max(nm.top, pr.top)
          return {
            rung: card.dataset.rung,
            overflowX: card.scrollWidth - card.clientWidth,
            durFits: dur.right <= innerRight && dur.left >= cr.left,
            priceFits: pr.right <= innerRight && pr.left >= cr.left,
            nameFits: nm.right <= innerRight && nm.left >= cr.left,
            overlap,
          }
        }),
      }
    })()`)
    const ok = cards.stageOverflow <= 0 && cards.cards.every((c) => c.overflowX <= 0 && c.durFits && c.priceFits && c.nameFits && !c.overlap)
    check(`fit 390px ${dark ? 'Dark' : 'Light'} large mono price cards: price and duration stay inside every card`, ok, JSON.stringify(cards))
    await adv.close()
  }
  // Inner text ranges and interactive geometry across all views at offered mono/tracking extremes (controls open and hidden, fresh and same-tab).
  const innerRangeScan = `(() => {
    const stage = document.getElementById('stage')
    const sr = stage.getBoundingClientRect()
    const badText = []
    const walker = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT)
    for (let node; (node = walker.nextNode());) {
      const text = node.textContent.trim()
      if (!text) continue
      const el = node.parentElement
      if (!el || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || el.closest('.mb-sr, [aria-hidden="true"], .om-table-wrap, pre')) continue
      const range = document.createRange()
      range.selectNodeContents(node)
      for (const r of range.getClientRects()) {
        if (r.width <= 0.1 || r.height <= 0.1) continue
        if (r.left < sr.left - 0.75 || r.right > sr.right + 0.75) { badText.push(text.slice(0, 28) + ' [' + r.left.toFixed(1) + ',' + r.right.toFixed(1) + ']'); break }
      }
    }
    const badEl = []
    for (const el of document.querySelectorAll('#stage a, #stage button, #stage .ms-hdr, #stage .app-top, #stage .app-nav, #stage .ms-cta-row, #stage .ms-note, #stage .kit-result-head, #stage .inbox-row')) {
      if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || el.closest('.mb-sr, [aria-hidden="true"], .om-table-wrap')) continue
      const r = el.getBoundingClientRect()
      if (r.width > 0.5 && (r.left < sr.left - 0.75 || r.right > sr.right + 0.75)) badEl.push((el.textContent || el.className).trim().slice(0, 28) + ' right=' + r.right.toFixed(1))
    }
    return { docOx: document.documentElement.scrollWidth - innerWidth, stageOx: stage.scrollWidth - stage.clientWidth, badText, badEl }
  })()`
  const monoHash = '#kit?v=3&view=inbox&theme=light&accentL=4A6A26&accentD=9CBF6A&bodyFace=mono&bodySize=160&bodyTracking=40&metaSize=160'
  for (const mode of ['fresh', 'sametab']) {
    const m = await tab(`fit-390-inner-${mode}`, { w: 390, h: 844, dark: false })
    if (mode === 'fresh') await m.open(monoHash)
    else { await m.open('#kit'); await m.ev(`location.hash = ${JSON.stringify(monoHash)}`); await sleep(300) }
    for (const hide of [true, false]) {
      await m.ev(`(() => { const open = document.getElementById('tuner').dataset.panel === 'open'; if (open === ${hide}) document.getElementById('toggle').click() })()`)
      await sleep(250)
      const issues = []
      for (const view of VIEWS) {
        await m.go(view)
        await sleep(120)
        if (view === 'advisory') await m.ev(`document.querySelector('.ms-rung[data-rung="upkeep"]').click()`)
        const r = await m.ev(innerRangeScan)
        if (r.docOx > 0 || r.stageOx > 0 || r.badText.length || r.badEl.length) issues.push(`${view}: ${JSON.stringify(r)}`)
      }
      check(`fit 390px ${mode} ${hide ? 'controls-hidden' : 'controls-open'} mono 160% + tracking across all ${VIEWS.length} views: 0 inner clipping/overflow`, issues.length === 0, issues.slice(0, 4).join(' | '))
    }
    await m.close()
  }
  // Empty search for "watermelonradish" at 160% Mono on a 390px phone in both Light and Dark.
  for (const dark of [false, true]) {
    const label = dark ? 'Dark' : 'Light'
    const accTab = await tab(`fit-accessibility-${label}`, { w: 390, h: 844, dark })
    await accTab.open(`#kit?v=3&view=spellbook&theme=${dark ? 'dark' : 'light'}&displayFace=mono&displaySize=160&bodyFace=mono&bodySize=160&metaFace=mono&metaSize=160`)
    await accTab.click('#toggle')
    await sleep(250)
    await accTab.ev(`document.getElementById('q').value = 'watermelonradish'; document.getElementById('search').requestSubmit()`)
    await sleep(250)
    const r = await accTab.ev(innerRangeScan)
    const visibleEmpty = await accTab.ev(`!document.getElementById('empty').hidden && document.getElementById('empty-query').textContent === 'watermelonradish'`)
    check(`fit 390px ${label} empty search for one long word at 160% Mono: 0px overflow and 0 clipped text`, visibleEmpty && r.docOx <= 0 && r.stageOx <= 0 && r.badText.length === 0 && r.badEl.length === 0, JSON.stringify({ visibleEmpty, ...r }))
    await accTab.close()
  }

  // Standalone package-only consumer identity proofs (Folio vs Instrument) at 1440 and 390 in both themes.
  const proofData = {}
  for (const id of ['folio', 'instrument']) {
    for (const [w, h] of [[1440, 900], [390, 844]]) {
      for (const dark of [false, true]) {
        const pt = await tab(`proof-${id}-${w}-${dark ? 'dark' : 'light'}`, { w, h, dark })
        await pt.send('Page.navigate', { url: `${url}examples/${id}.html` })
        await waitFor(() => pt.ev(`document.readyState === 'complete' && !!document.getElementById('window-seg')`), `${id} proof`)
        await sleep(350)
        const snap = await pt.ev(`(() => {
          const cs = getComputedStyle(document.documentElement)
          const btn = document.querySelector('.mb-pill')
          const bcs = getComputedStyle(btn)
          const h1 = document.querySelector('h1')
          const hcs = getComputedStyle(h1)
          const small = []
          for (const el of document.querySelectorAll('a, button')) {
            if (!el.checkVisibility()) continue
            const r = el.getBoundingClientRect()
            if (Math.min(r.width, r.height) < 43.5) small.push((el.textContent || el.getAttribute('aria-label') || '').trim() + ' ' + Math.round(r.width) + 'x' + Math.round(r.height))
          }
          const decorativeArrows = [...document.querySelectorAll('button, a[href]')].filter((el) => el.querySelector('use[href="#i-arrow"], use[href="#i-out"]') || /[→↗»]/.test(el.textContent)).length
          return {
            overflow: document.documentElement.scrollWidth - innerWidth,
            small,
            decorativeArrows,
            bg: cs.backgroundColor,
            accent: cs.getPropertyValue('--mb-accent').trim(),
            pillRadius: bcs.borderRadius,
            font: hcs.fontFamily,
            canvasReady: document.querySelector('.mb-field canvas')?.classList.contains('ready') ?? false,
          }
        })()`)
        if (w === 1440 && !dark) proofData[id] = snap
        check(`standalone ${id} proof ${w}px ${dark ? 'Dark' : 'Light'}: 0px overflow, ready field, 0 arrows${w < 600 ? ', 44px targets' : ''}`, snap.overflow <= 0 && snap.canvasReady && snap.decorativeArrows === 0 && (w >= 600 || snap.small.length === 0), JSON.stringify(snap))
        await pt.close()
      }
    }
  }
  check('standalone Folio and Instrument proofs look unmistakably distinct using only the package', proofData.folio && proofData.instrument && proofData.folio.accent !== proofData.instrument.accent && proofData.folio.pillRadius !== proofData.instrument.pillRadius && proofData.folio.font !== proofData.instrument.font && proofData.folio.bg !== proofData.instrument.bg, JSON.stringify(proofData))

  // Regression: standalone Instrument (Caustics) and Folio (Currents) fields must be visibly alive
  // and touch-interactive below the header on 390x844 phones in both Light and Dark without hurting readability.
  for (const [id, topTap] of [['instrument', [180, 145]], ['folio', [180, 210]]]) {
    for (const dark of [false, true]) {
      const label = dark ? 'Dark' : 'Light'
      const pt = await tab(`proof-phone-field-${id}-${label}`, { w: 390, h: 844, dark })
      await pt.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
      await pt.send('Page.navigate', { url: `${url}examples/${id}.html` })
      await waitFor(() => pt.ev(`document.readyState === 'complete' && document.querySelector('.mb-field canvas')?.classList.contains('ready')`), `${id} phone field`)
      await pt.send('Page.reload')
      await waitFor(() => pt.ev(`document.readyState === 'complete' && document.querySelector('.mb-field canvas')?.classList.contains('ready')`), `${id} phone reload`)
      await pt.send('Page.bringToFront')
      await sleep(800)
      const geom = await pt.ev(`(() => {
        const hdr = document.querySelector('.pagebar').getBoundingClientRect()
        const hero = document.querySelector('.proof-hero-copy').getBoundingClientRect()
        const h1 = document.querySelector('.proof-hero h1')
        const p = document.querySelector('.proof-hero p')
        const parse = (c) => {
          const m = /rgba?\\(([^)]+)\\)/.exec(c)
          if (!m) return null
          return m[1].split(/[,\\s/]+/).filter(Boolean).map(Number)
        }
        const lum = ([r, g, b]) => [r, g, b].map((v) => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0)
        const ratio = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return Number(((hi + 0.05) / (lo + 0.05)).toFixed(2)) }
        const bg = parse(getComputedStyle(document.documentElement).backgroundColor)
        return {
          hdrBottom: Math.ceil(hdr.bottom),
          heroTop: Math.round(hero.top),
          overflow: document.documentElement.scrollWidth - innerWidth,
          h1Contrast: ratio(parse(getComputedStyle(h1).color), bg),
          pContrast: ratio(parse(getComputedStyle(p).color), bg),
        }
      })()`)
      const grab = async () => Buffer.from((await pt.send('Page.captureScreenshot', { format: 'png' })).data, 'base64')
      const baseShot = await grab()
      await sleep(320)
      const driftShot = await grab()
      const driftPixels = diffPngBelowY(baseShot, driftShot, geom.hdrBottom)
      const tapChanges = []
      for (const [x, y] of [[8, 360], [381, 590], [6, 812], topTap]) {
        const before = await grab()
        await pt.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, radiusX: 5, radiusY: 5, force: 1, id: 1 }] })
        await sleep(40)
        await pt.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        await sleep(180)
        const after = await grab()
        tapChanges.push({ tap: [x, y], changed: diffPngBelowY(before, after, geom.hdrBottom) })
      }
      const ok = geom.overflow <= 0 && geom.hdrBottom <= 140 && geom.heroTop - geom.hdrBottom >= 80 && geom.h1Contrast >= 4.5 && geom.pContrast >= 4.5 && driftPixels > 500 && tapChanges.every((t) => t.changed > 500)
      check(`standalone ${id} phone 390x844 ${label}: living field visible & touch-interactive below header with readable hero`, ok, JSON.stringify({ geom, driftPixels, tapChanges }))
      await pt.close()
    }
  }
}

// ---- contrast: every accent preset, both themes --------------------------------------
const contrastScan = `(() => {
  const parse = (c) => {
    const m = /rgba?\\(([^)]+)\\)/.exec(c) ?? /color\\(srgb ([^)]+)\\)/.exec(c)
    if (!m) return null
    const p = m[1].replace(/\\//, ' ').split(/[\\s,]+/).filter(Boolean).map(Number)
    const scale = c.startsWith('color(') ? 255 : 1
    return [p[0] * scale, p[1] * scale, p[2] * scale, p[3] ?? 1]
  }
  const lum = ([r, g, b]) => [r, g, b].map((v) => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0)
  const over = (top, under) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3])).concat(1)
  const background = (el) => {
    const layers = []
    for (let n = el; n; n = n.parentElement) {
      const c = parse(getComputedStyle(n).backgroundColor)
      if (c && c[3] > 0) { layers.push(c); if (c[3] === 1) break }
    }
    let base = parse(getComputedStyle(document.documentElement).backgroundColor) ?? [255, 255, 255, 1]
    for (const layer of layers.reverse()) base = over(layer, base)
    return base
  }
  const fails = []
  let checked = 0
  const hints = [...document.querySelectorAll('[placeholder]')].filter((el) => !el.value).map((el) => ({ textContent: el.placeholder, parentElement: el, hint: true }))
  const walker = document.createTreeWalker(document.querySelector('.page'), NodeFilter.SHOW_TEXT), nodes = []
  for (let node; (node = walker.nextNode());) nodes.push(node)
  const rail = document.querySelector('#shelf')
  if (rail) for (const el of rail.querySelectorAll('h2, a, span')) if (el.childElementCount === 0) nodes.push({ textContent: el.textContent, parentElement: el })
  for (const node of [...nodes, ...hints]) {
    const el = node.parentElement
    if (!node.textContent.trim() || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || el.closest('.mb-sr, [aria-hidden=true]')) continue
    if (el.closest('button:disabled, input:disabled, label:has(input:disabled), fieldset:disabled')) continue
    const css = getComputedStyle(el, node.hint ? '::placeholder' : null)
    const bg = background(el)
    const fg = over(parse(css.color), bg)
    const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x)
    const ratio = (a + 0.05) / (b + 0.05)
    const size = parseFloat(css.fontSize)
    const large = size >= 24 || (size >= 18.66 && Number(css.fontWeight) >= 700)
    checked++
    if (ratio < (large ? 3 : 4.5)) fails.push(node.textContent.trim().slice(0, 24) + ' ' + ratio.toFixed(2) + ':1 @' + size.toFixed(1) + 'px')
  }
  // The edge a field really paints, against the field and against the page around it: 3:1.
  const edgeOf = (el) => {
    const css = getComputedStyle(el)
    if (el.matches('.mb-switch-track, .k-switch-track')) return css.backgroundColor
    if (parseFloat(css.borderTopWidth) > 0 && css.borderTopStyle !== 'none') return css.borderTopColor
    return css.boxShadow === 'none' ? null : css.boxShadow
  }
  let edges = 0
  for (const el of document.querySelectorAll('input:not([type=range], [type=radio], [type=color], [type=file]), select, textarea, .mb-select-trigger, .mb-switch-track, .k-switch-track')) {
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || el.matches(':disabled, :focus, :disabled + *') || (el.type === 'checkbox' && getComputedStyle(el).appearance !== 'none')) continue
    const wearer = [el, el.parentElement].find(edgeOf)
    // A quiet select is known by its words and chevron. Anything typed into needs an edge.
    if (!wearer) { if (!el.matches('select, .mb-select-trigger')) fails.push('no edge on ' + (el.id || el.name || el.type)); continue }
    const track = el.matches('.mb-switch-track, .k-switch-track'), outside = background(wearer.parentElement), inside = track ? outside : background(wearer), edge = over(parse(edgeOf(wearer)), inside)
    const ratio = Math.min(...[inside, outside].map((bg) => { const [a, b] = [lum(edge), lum(bg)].sort((x, y) => y - x); return (a + 0.05) / (b + 0.05) }))
    edges++
    if (ratio < 3) fails.push('edge of ' + (el.id || el.name || el.className || el.type) + ' ' + ratio.toFixed(2) + ':1')
  }
  return { checked, edges, fails }
})()`
if (want('laws')) {
  for (const w of [390, 1280]) for (const dark of [false, true]) {
    const name = 'laws ' + w + (dark ? ' Dark' : ' Light')
    const t = await tab(name, { w, h: 844, dark, reduced: dark })
    await t.send('Page.navigate', { url: url + 'laws/' })
    await waitFor(() => t.ev("document.readyState === 'complete' && !!document.querySelector('#inside-field')"), 'lawbook')
    await t.ev('document.fonts.ready.then(() => true)')
    const key = async key => {
      for (const type of ['rawKeyDown', 'keyUp']) await t.send('Input.dispatchKeyEvent', { type, key })
    }
    check(name + ' card, nested corner, quiet zone, figures and page fit', await t.ev(`(() => {
      const css = s => getComputedStyle(document.querySelector(s))
      return css('.corners').padding === '16px' && css('.corners div').borderRadius === '15px' &&
        css('.quiet .mb-quiet').backgroundColor === css('html').backgroundColor &&
        css('.type .mb-figures').fontVariantNumeric === 'tabular-nums' &&
        document.documentElement.scrollWidth <= innerWidth
    })()`))
    await t.ev("document.querySelector('#flavors button').focus()")
    for (const id of ['desk', 'diff', 'party', 'go']) {
      await key('ArrowRight')
      check(name + ' switch to ' + id, await t.ev(`document.querySelector('#${id}').checkVisibility() &&
        document.querySelectorAll('[role=tabpanel]:not([hidden])').length === 1 &&
        document.activeElement.getAttribute('aria-controls') === '${id}'`))
    }
    await t.ev("document.querySelector('#inside-field').focus()")
    await key('End')
    await key(' ')
    check(name + ' multi-select toggles the last print and keeps the list open', await t.ev(`
      document.querySelector('#inside').options.length >= 20 &&
      document.querySelector('#inside').selectedOptions.length === 3 &&
      document.querySelector('#inside').selectedOptions[2].label === 'Zenith' &&
      document.querySelector('#inside-field').getAttribute('aria-expanded') === 'true'`))
    await key('Escape')
    await t.ev("document.querySelector('#review').focus(); document.querySelector('#review').click()")
    const box = selector => t.ev(`JSON.stringify(document.querySelector('${selector}').getBoundingClientRect())`)
    // Measure once the entrance has finished, however slowly this machine draws it.
    await waitFor(() => t.ev("document.querySelector('#proof').open && !document.querySelector('#proof').getAnimations().some(a => a.playState !== 'finished')"), 'dialog entrance')
    const frame = await box('#proof'), action = await box('#confirm')
    await t.ev("document.querySelector('#proof summary').click()")
    check(name + ' the dialog and its action stay put', frame === await box('#proof') && action === await box('#confirm'))
    await t.ev("document.querySelector('#confirm').click()")
    await waitFor(() => t.ev("document.querySelector('#receipt [role=status]').textContent.includes('confirmed')"), 'toast')
    check(name + ' confirmation returns focus and keeps a badge', await t.ev("document.activeElement.id === 'review' && document.querySelector('#count').textContent === 'Confirmed'"))
    await t.ev("document.querySelector('#rail').scrollIntoView({block:'center'})")
    const column = await box('#rail + div')
    await t.ev("document.querySelector('.mb-rail-toggle').click()")
    await sleep(400)
    check(name + ' collapsing the rail leaves the text column in place', column === await box('#rail + div'))
    await t.ev("document.querySelector('#open').click()")
    check(name + ' drawer leaves the text column in place', column === await box('#rail + div') && await t.ev("document.querySelector('#drawer').open"))
    await t.close()
  }
}

if (want('table')) {
  for (const [w, h] of [[1280, 900], [390, 844]]) for (const dark of [false, true]) {
    const name = 'table ' + w + (dark ? ' Dark' : ' Light')
    const t = await tab(name, { w, h, dark, reduced: false })
    await t.send('Page.navigate', { url: url + 'table-behaviors/' })
    await waitFor(() => t.ev("document.readyState === 'complete' && document.querySelector('#repairs-table')?.dataset.mbColumnsLocked === 'true'"), 'table-behaviors')
    await t.ev('document.fonts.ready.then(() => true)')
    await sleep(200)

    const key = async (k, { shift = false } = {}) => {
      const codes = { ArrowDown: 40, ArrowUp: 38, ArrowLeft: 37, ArrowRight: 39, Enter: 13, Escape: 27, End: 35, Home: 36, ' ': 32 }
      const modifiers = shift ? 8 : 0
      const text = k === ' ' ? ' ' : k === 'Enter' ? '\r' : undefined
      await t.send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', key: k, windowsVirtualKeyCode: codes[k] ?? 0, modifiers, text })
      await t.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, windowsVirtualKeyCode: codes[k] ?? 0, modifiers })
      await sleep(70)
    }

    // Fit, footer below fold, and 44px mobile touch targets.
    check(name + ' fits viewport with footer below the fold and 44px controls', await t.ev(`(() => {
      const foot = document.querySelector('body > .shell-end')
      const scrollOk = document.documentElement.scrollWidth <= innerWidth
      const footBelow = foot && foot.getBoundingClientRect().top >= innerHeight - 1
      const targets = [...document.querySelectorAll('#repairs-table .mb-table-sort, #repairs-table .mb-table-expand, #repairs-table .mb-table-check-wrap')]
      const targetOk = targets.length > 0 && targets.every(el => el.getBoundingClientRect().height >= 43.5)
      return scrollOk && footBelow && targetOk
    })()`))

    // 1. Gliding sort: tri-state aria-sort, row reordering, FLIP animation, and reduced-motion snap.
    const origOrder = await t.ev(`[...document.querySelectorAll('#repairs-body > tr.mb-table-row')].map(r => r.dataset.rowId)`)
    await t.ev(`document.querySelector('th[data-sort-key=cost] .mb-table-sort').click()`)
    await sleep(40)
    const midSortAnims = await t.ev(`[...document.querySelectorAll('#repairs-body > tr.mb-table-row')].some(r => r.getAnimations().some(a => a.playState === 'running'))`)
    await sleep(360)
    const asc = await t.ev(`({
      aria: document.querySelector('th[data-sort-key=cost]').getAttribute('aria-sort'),
      first: document.querySelector('#repairs-body > tr.mb-table-row')?.dataset.rowId,
      last: [...document.querySelectorAll('#repairs-body > tr.mb-table-row')].at(-1)?.dataset.rowId,
    })`)
    await t.ev(`document.querySelector('th[data-sort-key=cost] .mb-table-sort').click()`)
    await sleep(360)
    const desc = await t.ev(`({
      aria: document.querySelector('th[data-sort-key=cost]').getAttribute('aria-sort'),
      first: document.querySelector('#repairs-body > tr.mb-table-row')?.dataset.rowId,
    })`)
    await t.ev(`document.querySelector('th[data-sort-key=cost] .mb-table-sort').click()`)
    await sleep(360)
    const cleared = await t.ev(`({
      aria: document.querySelector('th[data-sort-key=cost]').getAttribute('aria-sort'),
      order: [...document.querySelectorAll('#repairs-body > tr.mb-table-row')].map(r => r.dataset.rowId),
    })`)
    check(name + ' gliding sort cycles ascending, descending, and original order with aria-sort and spring FLIP',
      midSortAnims && asc.aria === 'ascending' && asc.first === 'RB-372' && asc.last === 'RB-386'
      && desc.aria === 'descending' && desc.first === 'RB-386'
      && cleared.aria === 'none' && JSON.stringify(cleared.order) === JSON.stringify(origOrder),
      JSON.stringify({ midSortAnims, asc, desc, clearedAria: cleared.aria }))

    // Reduced motion sorts immediately with zero running FLIP animations.
    await t.media(dark, true)
    await t.ev(`document.querySelector('th[data-sort-key=duration] .mb-table-sort').click()`)
    const reducedAnims = await t.ev(`[...document.querySelectorAll('#repairs-body > tr.mb-table-row')].some(r => r.getAnimations().some(a => a.playState === 'running'))`)
    const reducedFirst = await t.ev(`document.querySelector('#repairs-body > tr.mb-table-row')?.dataset.rowId`)
    // Clear back to original order before further checks.
    await t.ev(`document.querySelector('th[data-sort-key=duration] .mb-table-sort').click(); document.querySelector('th[data-sort-key=duration] .mb-table-sort').click()`)
    await t.media(dark, false)
    check(name + ' reduced motion sorts immediately with zero row travel', !reducedAnims && reducedFirst === 'RB-372', `${reducedAnims} ${reducedFirst}`)

    // 2. Bounded column resize with full-height live guide (desktop pointer drag + keyboard).
    if (w === 1280) {
      const beforeResize = await t.ev(`({
        taskW: Math.round(document.querySelector('th[data-sort-key=task]').getBoundingClientRect().width),
        projW: Math.round(document.querySelector('th[data-sort-key=project]').getBoundingClientRect().width),
        handle: (() => { const r = document.querySelector('th[data-sort-key=task] .mb-table-resizer').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] })(),
      })`)
      const [hx, hy] = beforeResize.handle
      await t.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: hx, y: hy })
      await t.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: hx, y: hy, button: 'left', clickCount: 1 })
      await t.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: hx + 80, y: hy, buttons: 1 })
      await sleep(40)
      const midDrag = await t.ev(`(() => {
        const g = document.querySelector('#tb-wrap .mb-table-guide')
        const wrapH = document.querySelector('#tb-wrap').getBoundingClientRect().height
        return {
          visible: !g.hidden && g.getBoundingClientRect().height >= wrapH - 4,
          taskW: Math.round(document.querySelector('th[data-sort-key=task]').getBoundingClientRect().width),
          projW: Math.round(document.querySelector('th[data-sort-key=project]').getBoundingClientRect().width),
          sortAria: document.querySelector('th[data-sort-key=task]').getAttribute('aria-sort'),
        }
      })()`)
      // Clamp to min bound (drag well left, staying inside viewport).
      await t.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 50, y: hy, buttons: 1 })
      await sleep(30)
      const minClamped = await t.ev(`({
        taskW: Math.round(document.querySelector('th[data-sort-key=task]').getBoundingClientRect().width),
        clamped: document.querySelector('#tb-wrap .mb-table-guide').dataset.clamped,
      })`)
      // Clamp to max bound (drag well right, staying inside viewport).
      await t.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1200, y: hy, buttons: 1 })
      await sleep(30)
      const maxClamped = await t.ev(`({
        taskW: Math.round(document.querySelector('th[data-sort-key=task]').getBoundingClientRect().width),
        clamped: document.querySelector('#tb-wrap .mb-table-guide').dataset.clamped,
      })`)
      await t.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 1200, y: hy, button: 'left', clickCount: 1 })
      await sleep(60)
      const afterDrag = await t.ev(`({
        guideHidden: document.querySelector('#tb-wrap .mb-table-guide').hidden,
        sortAria: document.querySelector('th[data-sort-key=task]').getAttribute('aria-sort'),
        overflow: document.documentElement.scrollWidth > innerWidth,
      })`)
      // Keyboard resize on the separator handle, then reset widths.
      await t.ev(`document.querySelector('th[data-sort-key=task] .mb-table-resizer').focus({ preventScroll: true })`)
      await key('Home')
      const keyMin = await t.ev(`Math.round(document.querySelector('th[data-sort-key=task]').getBoundingClientRect().width)`)
      await key('ArrowRight')
      const keyStep = await t.ev(`Math.round(document.querySelector('th[data-sort-key=task]').getBoundingClientRect().width)`)
      await t.ev(`document.querySelector('#tb-reset-widths').click()`)
      await sleep(60)
      check(name + ' bounded column resize shows live full-height guide, clamps min/max, preserves neighbours and never sorts',
        midDrag.visible && midDrag.taskW > beforeResize.taskW + 50 && Math.abs(midDrag.projW - beforeResize.projW) <= 1
        && midDrag.sortAria === 'none' && minClamped.taskW === 140 && minClamped.clamped === 'min'
        && maxClamped.taskW === 520 && maxClamped.clamped === 'max'
        && keyMin === 140 && keyStep === 152
        && afterDrag.guideHidden && afterDrag.sortAria === 'none' && !afterDrag.overflow,
        JSON.stringify({ before: beforeResize.taskW, midDrag, minClamped, maxClamped, keyMin, keyStep, afterDrag }))
    }

    // 3. Shift-range selection & gliding focus ring without scroll jump.
    await t.ev(`document.querySelectorAll('#repairs-body > tr.mb-table-row')[1].scrollIntoView({ block: 'center' })`)
    await sleep(60)
    const rowPts = await t.ev(`[1, 4].map(i => {
      const td = document.querySelectorAll('#repairs-body > tr.mb-table-row')[i].querySelector('.tb-task-title')
      const r = td.getBoundingClientRect()
      return [r.left + Math.min(40, r.width / 2), r.top + r.height / 2]
    })`)
    await t.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: rowPts[0][0], y: rowPts[0][1] })
    await t.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: rowPts[0][0], y: rowPts[0][1], button: 'left', clickCount: 1 })
    await t.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: rowPts[0][0], y: rowPts[0][1], button: 'left', clickCount: 1 })
    await sleep(60)
    await t.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: rowPts[1][0], y: rowPts[1][1] })
    await t.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: rowPts[1][0], y: rowPts[1][1], button: 'left', clickCount: 1, modifiers: 8 })
    await t.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: rowPts[1][0], y: rowPts[1][1], button: 'left', clickCount: 1, modifiers: 8 })
    await sleep(80)
    const rangeSel = await t.ev(`({
      selected: [...document.querySelectorAll('#repairs-body > tr.mb-table-row[aria-selected=true]')].map(r => r.dataset.rowId),
      indeterminate: document.querySelector('.mb-table-check-all').indeterminate,
      summary: document.querySelector('#tb-summary').textContent,
    })`)
    check(name + ' Shift+Click selects a contiguous row range and marks select-all indeterminate',
      rangeSel.selected.length === 4 && rangeSel.selected[0] === 'RB-409' && rangeSel.selected[3] === 'RB-401'
      && rangeSel.indeterminate && rangeSel.summary.startsWith('4 of 12'),
      JSON.stringify(rangeSel))

    // Keyboard roving focus, gliding focus ring, Space toggle, and zero scroll jump.
    await t.ev(`document.querySelector('#tb-clear-sel').click()`)
    await sleep(50)
    const scrollBeforeKeys = await t.ev(`window.scrollY`)
    await t.ev(`document.querySelector('#repairs-body > tr.mb-table-row').focus({ preventScroll: true })`)
    await key('ArrowDown')
    await key('ArrowDown')
    await sleep(260)
    const afterArrows = await t.ev(`(() => {
      const active = document.activeElement
      const ring = document.querySelector('#tb-wrap .mb-table-focus-ring')
      const ar = active.getBoundingClientRect(), rr = ring.getBoundingClientRect()
      return {
        rowId: active.dataset?.rowId,
        tabIndex: active.tabIndex,
        ringVisible: ring.hasAttribute('data-visible'),
        topDelta: Math.abs(ar.top - rr.top),
        heightDelta: Math.abs(ar.height - rr.height),
        scrollY: window.scrollY,
      }
    })()`)
    await key(' ')
    await key('ArrowDown', { shift: true })
    await sleep(80)
    const afterSpaceShift = await t.ev(`({
      selected: [...document.querySelectorAll('#repairs-body > tr.mb-table-row[aria-selected=true]')].map(r => r.dataset.rowId),
      scrollY: window.scrollY,
    })`)
    check(name + ' keyboard navigation glides the focus ring and Space / Shift+Arrow select without scroll jumps',
      afterArrows.rowId === 'RB-407' && afterArrows.tabIndex === 0 && afterArrows.ringVisible
      && afterArrows.topDelta <= 2 && afterArrows.heightDelta <= 2
      && Math.abs(afterArrows.scrollY - scrollBeforeKeys) <= 2
      && Math.abs(afterSpaceShift.scrollY - scrollBeforeKeys) <= 2
      && afterSpaceShift.selected.length === 2,
      JSON.stringify({ scrollBeforeKeys, afterArrows, afterSpaceShift }))

    // 4. Zero-jump row expand: header alignment stays 0px identical before, during and after expand/collapse.
    const thRects = () => t.ev(`[...document.querySelectorAll('#repairs-table thead th')].map(th => {
      const r = th.getBoundingClientRect()
      return [Math.round(r.left * 10) / 10, Math.round(r.width * 10) / 10]
    })`)
    const maxDrift = (a, b) => Math.max(...a.map((p, i) => Math.max(Math.abs(p[0] - b[i][0]), Math.abs(p[1] - b[i][1]))))
    const headersBefore = await thRects()
    await t.ev(`document.querySelector('#repairs-body > tr.mb-table-row .mb-table-expand').click()`)
    await sleep(80)
    const headersMid = await thRects()
    await sleep(280)
    const headersOpen = await thRects()
    const expandedState = await t.ev(`({
      aria: document.querySelector('#repairs-body > tr.mb-table-row .mb-table-expand').getAttribute('aria-expanded'),
      detailHeight: Math.round(document.querySelector('#repairs-body > tr.mb-table-detail-row').getBoundingClientRect().height),
      overflow: document.documentElement.scrollWidth > innerWidth,
    })`)
    await t.ev(`document.querySelector('#repairs-body > tr.mb-table-row .mb-table-expand').click()`)
    await sleep(340)
    const headersClosed = await thRects()
    const collapsedState = await t.ev(`({
      aria: document.querySelector('#repairs-body > tr.mb-table-row .mb-table-expand').getAttribute('aria-expanded'),
      hidden: document.querySelector('#repairs-body > tr.mb-table-detail-row').hidden,
    })`)
    check(name + ' zero-jump row expand keeps header alignment identical before, during and after toggle',
      maxDrift(headersBefore, headersMid) <= 0.5
      && maxDrift(headersBefore, headersOpen) <= 0.5
      && maxDrift(headersBefore, headersClosed) <= 0.5
      && expandedState.aria === 'true' && expandedState.detailHeight > 40 && !expandedState.overflow
      && collapsedState.aria === 'false' && collapsedState.hidden,
      JSON.stringify({ midDrift: maxDrift(headersBefore, headersMid), openDrift: maxDrift(headersBefore, headersOpen), expandedState, collapsedState }))

    // 5. Library specimen at /library/#table renders and behaves cleanly.
    await t.send('Page.navigate', { url: url + 'library/#table' })
    await waitFor(() => t.ev("document.readyState === 'complete' && document.querySelector('#stage table.mb-table')?.dataset.mbColumnsLocked === 'true'"), 'library table specimen')
    await sleep(150)
    await t.ev(`document.querySelector('#stage th[data-sort-key=copies] .mb-table-sort').click()`)
    await sleep(250)
    const libOk = await t.ev(`document.querySelector('#stage th[data-sort-key=copies]').getAttribute('aria-sort') === 'ascending' && document.documentElement.scrollWidth <= innerWidth`)
    check(name + ' library #table specimen sorts with locked columns and zero overflow', libOk)
    await t.close()
  }
}

if (want('palettes')) {
  for (const [w, h, dark, reduced] of [[1440, 900, false, false], [390, 844, true, true]]) {
    const name = `palettes ${w}px ${dark ? 'Dark' : 'Light'}`, t = await tab(name, { w, h, dark, reduced })
    const visit = async path => { const asked = Date.now(); await t.send('Page.navigate', { url: 'about:blank' }); await t.send('Page.navigate', { url: url + path }); await waitFor(() => t.ev(`location.pathname === '/${path}' && document.readyState === 'complete'`), path); await sleep(500) }
    // What the page really paints: a probe takes each token's color.
    const token = (role, at = 'body') => t.ev(`(() => { const probe = document.createElement('i'); document.querySelector('${at}').append(probe); const sheet = new CSSStyleSheet(); sheet.replaceSync('i.probe { color: var(--mb-${role}) !important }'); probe.className = 'probe'; document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]; const c = getComputedStyle(probe).color; probe.remove(); document.adoptedStyleSheets = document.adoptedStyleSheets.filter(s => s !== sheet); return c })()`)
    const swatches = async () => [await token('canvas'), await token('ink'), await token('accent')].join(' ')
    await visit('palettes/'); await waitFor(() => t.ev("document.querySelectorAll('.pot').length === 8"), name)
    const house = await swatches()
    check(name + ': fits, with 14 starting points and eight pots', await t.ev("document.documentElement.scrollWidth <= innerWidth && document.querySelectorAll('.start').length === 14 && !document.querySelector('main [style]')"))
    const halves = async () => [await token('canvas', '.half[data-mode=light]'), await token('canvas', '.half[data-mode=dark]')]
    const pair = await halves(); check(name + ': Light and Dark show at once and differ', pair[0] !== pair[1], pair.join(' / '))

    await t.ev("document.querySelector('#pot-day-accent').scrollIntoView({ block: 'center' })"); await sleep(150)
    const [x, y, pw, ph] = await t.ev("(() => { const r = document.querySelector('#pot-day-accent .jar').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width, r.height] })()")
    const mouse = (type, dx = 0, dy = 0) => t.send('Input.dispatchMouseEvent', { type, x: x + dx, y: y + dy, button: 'left', buttons: 1, clickCount: 1 })
    await mouse('mousePressed'); for (let i = 1; i <= 8; i++) { await mouse('mouseMoved', pw * .3 * i / 8, ph * .08 * i / 8); await sleep(20) }
    const during = await token('accent'), unsaved = await t.ev("localStorage.getItem('manaburn.palette')")
    await mouse('mouseReleased', pw * .3, ph * .08); await sleep(100)
    const dragged = await swatches()
    check(name + ': dragging a pot recolors the site, and saves when let go', !house.endsWith(during) && dragged.endsWith(during) && unsaved === null && await t.ev("!!localStorage.getItem('manaburn.palette')"), `${house} > ${dragged}`)
    const passes = () => t.ev("import('/src/palette.mjs').then(async m => { const { store } = await import('/shell/shell.mjs'), rows = m.auditPalette(store.palette); return rows.length === 14 && rows.every(row => row.ok) && document.querySelector('#verdict').dataset.ok === 'true' })")
    check(name + ': all 14 pairs are readable after a drag', await passes())
    for (const path of ['glyphs/', 'specimens/']) { await visit(path); check(`${name}: the colors are there on /${path}`, await swatches() === dragged, await swatches()) }

    await visit('palettes/'); await t.ev("document.querySelector('#pot-day-accent .jar').focus()")
    for (const type of ['keyDown', 'keyUp']) await t.send('Input.dispatchKeyEvent', { type, key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 })
    await sleep(750); const keyed = await swatches(); await t.ev("document.querySelector('#undo').click()")
    check(name + ': arrow keys stir a pot and Undo puts it back', keyed !== dragged && await swatches() === dragged, keyed)
    let surprises = 0; for (let i = 0; i < 6; i++) { await t.ev("document.querySelector('#surprise').click()"); surprises += await passes() }
    check(name + ': six surprises in a row are readable', surprises === 6)
    await t.ev("(() => { const code = document.querySelector('#pot-day-accent .pot-codes input'); code.value = '#FFFDE0'; for (const type of ['input', 'change']) code.dispatchEvent(new Event(type, { bubbles: true })); document.querySelector('[value^=EEF0F3]').click(); code.value = '#F4F4F0'; for (const type of ['input', 'change']) code.dispatchEvent(new Event(type, { bubbles: true })) })()")
    check(name + ': a color that had to move says so, with both swatches', await t.ev("/Accent prints darker in Light/.test(document.querySelector('#moves').textContent) && document.querySelector('#moves li').querySelectorAll('rect').length === 2") && await passes())
    const night = () => t.ev("document.querySelector('#pot-night-paper input').value + document.querySelector('#night-how').textContent"), chosen = await night()
    await t.ev("document.querySelector('#own-night').click()"); const worked = await night()
    check(name + ': the night side can be chosen or worked out', /Chosen by you/.test(chosen) && /Worked out for you/.test(worked) && chosen.slice(0, 7) !== worked.slice(0, 7), `${chosen} > ${worked}`)

    const link = await t.ev("import('/shell/shell.mjs').then(({ store }) => '#p=' + store.palette.code)"), sent = await swatches(), other = await tab(name + ' link', { w, h, dark, reduced })
    await other.send('Page.navigate', { url: url + 'palettes/' + link }); await waitFor(() => other.ev(`document.documentElement.dataset.mbDye === '${link.slice(3)}' && location.hash === ''`), name + ' link'); await other.close()
    await t.ev("document.querySelector('#house').click()"); const home = await swatches()
    check(name + ': one press returns to the house colors', home === house && await t.ev("localStorage.getItem('manaburn.palette') === null && !('mbDye' in document.documentElement.dataset)"), home)
    await t.ev(`location.hash = '${link}'`); await sleep(200); check(name + ': a link opens the same palette', await swatches() === sent, sent)
    await t.ev("location.hash = '#p=nonsense'"); await sleep(200)
    check(name + ': a broken link changes nothing and says so', await swatches() === sent && await t.ev("/nothing changed/.test(document.querySelector('#said').textContent)"))
    await t.close()
  }
}

if (want('glyphs')) {
  // The stage as numbers: how many of its pixels differ from an earlier look.
  const look = "look(document.querySelector('#stage'))"
  for (const [w, h, dark, reduced] of [[1440, 900, false, false], [1440, 900, true, false], [390, 844, false, false], [390, 844, true, false], [1280, 800, true, true]]) {
    const name = `glyphs ${w}px ${dark ? 'Dark' : 'Light'}${reduced ? ' reduced motion' : ''}`, t = await tab(name, { w, h, dark, reduced })
    // Hold on to every meter the page makes, so silence is measured rather than assumed.
    await t.send('Page.addScriptToEvaluateOnNewDocument', { source: "(() => { window.look = from => { const copy = document.createElement('canvas'); copy.width = from.width; copy.height = from.height; const g = copy.getContext('2d', { willReadFrequently: true }); g.drawImage(from, 0, 0); return g.getImageData(0, 0, copy.width, copy.height).data }; window.meters = []; const make = BaseAudioContext.prototype.createAnalyser; BaseAudioContext.prototype.createAnalyser = function () { const meter = make.call(this); window.meters.push(meter); return meter } })()" })
    await t.send('Page.navigate', { url: url + 'glyphs/#cup' })
    await waitFor(() => t.ev("document.readyState === 'complete' && document.querySelectorAll('.choices a').length === 12"), name); await sleep(700)
    const loud = () => t.ev("Math.max(0, ...meters.map(meter => { const wave = new Float32Array(meter.fftSize); meter.getFloatTimeDomainData(wave); return wave.reduce((top, v) => Math.max(top, Math.abs(v)), 0) }))")
    const keepLook = () => t.ev(`(window.seen = ${look}, true)`), changed = () => t.ev(`(() => { const now = ${look}; let n = 0; for (let i = 3; i < now.length; i += 4) n += Math.abs(now[i] - seen[i]) > 40; return n })()`)
    check(name + ': a link opens its glyph on a stage at least 60% of the screen high', await t.ev("document.querySelector('#name').textContent === 'Cup' && document.querySelector('.choices [aria-current]').hash === '#cup' && document.querySelector('#stage').clientHeight >= innerHeight * .6 - 1 && document.documentElement.scrollWidth <= innerWidth"))
    const named = await t.ev("document.querySelector('main').textContent + [...document.querySelectorAll('main button')].map(b => b.value)")
    check(name + ': Bloom and Cinders are gone', !/bloom|cinders/i.test(named))
    const [x, y, r] = await t.ev("(() => { const b = document.querySelector('#stage').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2, Math.min(b.width, b.height) / 2] })()")
    const mouse = (type, dx, dy = 0) => t.send('Input.dispatchMouseEvent', { type, x: x + dx, y: y + dy, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 })
    const stroke = async () => { let top = 0; for (let i = 0; i < 40; i++) { await mouse('mouseMoved', Math.sin(i / 3) * r * .6, Math.cos(i / 4) * r * .5); top = Math.max(top, await loud()); await sleep(16) } return top }

    if (reduced) {
      await keepLook(); await sleep(500); await stroke(); await mouse('mousePressed', 0); await mouse('mouseReleased', 0); await sleep(300)
      check(name + ': nothing moves, even under the hand', await changed() === 0, String(await changed()))
    } else {
      // Freeze the glyph's own motion, so any change left belongs to the hand.
      const hand = await t.ev(`(async () => {
        const { mountGlyph } = await import('/src/glyphs.mjs'), wait = ms => new Promise(done => setTimeout(done, ms)), made = [0, 1].map(() => { const c = document.createElement('canvas'); document.querySelector('.stage').append(c); return c })
        const sheet = new CSSStyleSheet(); sheet.replaceSync('.stage > canvas.twin { position: fixed; inset: 0 auto auto 0; width: 300px; height: 300px; min-height: 0 }'); document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]; made.forEach(c => c.classList.add('twin'))
        const glyphs = made.map(c => mountGlyph(c, { form: 'cup', count: 600, tempo: 0 })); await wait(300)
        const differ = () => { const [a, b] = made.map(look); let n = 0; for (let i = 3; i < a.length; i += 4) n += Math.abs(a[i] - b[i]) > 40; return n }
        const before = differ(); let after = 0; for (let i = 0; i < 12 || after <= 200 && i < 120; i++) { made[0].dispatchEvent(new PointerEvent('pointermove', { clientX: 190 + i % 12 * 4, clientY: 110 + i % 12 * 3 })); await wait(16); after = differ() }
        glyphs.forEach(g => g.destroy()); made.forEach(c => c.remove()); return [before, after] })()`)
      check(name + ': the hand itself moves the grains', hand[0] === 0 && hand[1] > 200, hand.join(' > '))
    }
    const quiet = await stroke(); await mouse('mousePressed', 0); await mouse('mouseReleased', 0)
    check(name + ': silent until somebody asks for sound', quiet === 0 && await t.ev("meters.length === 0 && document.querySelector('#sound').getAttribute('aria-pressed') === 'false' && document.querySelector('#sound-name').textContent === 'Sound off'"))
    await t.ev("document.querySelector('#sound').click()"); await sleep(900)
    let heard = 0; for (let i = 0; i < 6 && heard < .002; i++) heard = Math.max(heard, await stroke())
    check(name + ': water under the hand once sound is on', heard > .002, heard.toFixed(4))
    await t.ev("document.querySelector('#sound').click()"); await waitFor(async () => await loud() < .0005, name + ' to fall silent', 4000); const muted = await stroke()
    check(name + ': off is silence again', muted < .0005, muted.toFixed(5))

    await mouse('mouseMoved', 0, -r * 3); await keepLook(); await t.ev("document.querySelector('.choices [href=\"#tide\"]').click()"); await sleep(1300)
    const poured = await changed()
    check(name + ': choosing Tide pours the grains into a new shape everywhere', poured > 800 && await t.ev("location.hash === '#tide' && document.querySelector('#name').textContent === 'Tide' && document.querySelector('#snippet').textContent.includes(\"form: 'tide'\")"), `${poured} pixels`)
    await t.ev("document.querySelector('#water').scrollIntoView()"); await sleep(400)
    const fields = []; for (const field of ['organic', 'currents', 'caustics']) { await t.ev(`document.querySelector('#fields [value=${field}]').click()`); await sleep(reduced ? 300 : 2200); fields.push(await t.hash()) }
    check(name + ': three page-sized fields, each its own', await t.ev("document.querySelector('#field canvas').classList.contains('ready')") && new Set(fields).size === 3, fields.join())
    await t.close()
  }
}

if (want('calm')) {
  const t = await tab('calm', { w: 390, h: 844, reduced: true })
  await t.send('Page.navigate', { url: url + 'privacy' })
  await waitFor(() => t.ev("document.readyState === 'complete' && !!document.querySelector('.opening h1')"), 'quiet field host')
  const result = await t.ev(`(async () => {
    const { mountField } = await import('/src/field.mjs')
    const box = document.createElement('div'), canvas = document.createElement('canvas')
    box.className = 'mb-field'
    box.append(canvas)
    document.body.append(box)
    const field = mountField(box, canvas, 'light')
    const read = async () => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      return field.inspect().calm.join()
    }
    await document.fonts.ready
    const empty = await read()
    const first = document.querySelector('h1'), last = document.querySelector('main section:last-child')
    first.dataset.calm = ''
    const top = await read()
    last.dataset.calm = ''
    const both = await read()
    last.parentElement.inert = true
    const inert = await read()
    last.parentElement.inert = false
    const restored = await read()
    last.hidden = true
    const one = await read()
    const replacement = first.cloneNode(true)
    first.remove()
    last.after(replacement)
    const moved = await read()
    delete replacement.dataset.calm
    const gone = await read()
    field.destroy()
    return { empty, top, both, inert, restored, one, moved, gone }
  })()`)
  const { empty, top, both, inert, restored, one, moved, gone } = result
  check('Field: new and replaced calm targets follow layout without a scroll', empty !== top && moved !== empty && moved !== top && gone === empty, JSON.stringify(result))
  check('Field: only the visible union survives hidden and inert ancestors', both !== top && inert === empty && restored === both && one === top)
  await t.close()
}

if (want('viz')) {
  const t = await tab('canvas-viz', { w: 1440, h: 900, dark: true })
  await t.send('Page.navigate', { url: url + 'canvas-viz/' })
  await waitFor(() => t.ev("document.querySelector('#mode')?.textContent === 'WebGL2'"), 'WebGL2 study')
  const measure = () => t.ev("(() => { const c = document.querySelector('#field canvas'); return [c.width,c.height,c.clientWidth,c.clientHeight] })()")
  const [wide] = await measure()
  await t.click('[value=chat]')
  await waitFor(async () => (await measure())[0] < wide / 2, 'chat width')
  check('Canvas Viz: stage becomes an inline card', await t.ev("!document.querySelector('.message').hidden"))
  await t.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, mobile: true, deviceScaleFactor: 3 })
  await t.click('[value=stage]')
  await waitFor(async () => { const [w, h, x, y] = await measure(); return w === 2*x && h === 2*y && y > 300 }, 'phone DPR')
  check('Canvas Viz: phone buffer caps at 2x and fits', await t.ev('document.documentElement.scrollWidth <= innerWidth'))
  await t.media(false, true)
  await waitFor(() => t.ev("document.querySelector('#pause').hidden"), 'reduced motion')
  await sleep(350)
  await t.ev("document.querySelector('#pulse').focus({preventScroll:true})")
  const still = await t.hash()
  const resting = () => t.ev("import('/src/stage.mjs').then(m => m.stageLoad().moving === 0)")
  check('Canvas Viz: reduced motion rests', await resting() && still === await t.hash() && await resting())
  const aim = async key => {
    for (const type of ['keyDown', 'keyUp']) await t.send('Input.dispatchKeyEvent', { type, key, code: key })
  }
  await aim('ArrowRight')
  check('Canvas Viz: step redraws the still', still !== await t.hash())
  await t.ev("document.querySelector('#field canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
  await waitFor(() => t.ev("document.querySelector('#mode').textContent === 'Canvas 2D'"), '2D after context loss')
  check('Canvas Viz: one replacement canvas with visible ink', await t.ev(`(() => {
    const cards = document.querySelectorAll('#field canvas'), c = cards[0]
    return cards.length === 1 && c.getContext('2d').getImageData(10,10,1,1).data[3] === 255
  })()`))
  const fallback = await t.hash()
  await aim('ArrowLeft')
  check('Canvas Viz: keyboard still directs the pulse after loss', fallback !== await t.hash())
  // A second card tests the public API without any hooks in the study.
  await t.media(false, false)
  await t.ev(`(async () => {
    const { mountCanvasViz } = await import('/src/canvas-viz.mjs')
    const host = document.createElement('div')
    host.className = 'scene'
    document.body.append(host)
    window.card = mountCanvasViz(host, {
      label: 'Reading', data: 1,
      fallback: ctx => ({
        draw({ data }) { ctx.fillRect(0, 0, data, 1) },
        destroy() { window.released = (window.released || 0) + 1 },
      }),
    })
  })()`)
  await sleep(200)
  check('Canvas Viz: a card below the fold has no frames', await t.ev('card.frames === 0'))
  await t.ev("card.canvas.scrollIntoView({ behavior: 'instant' })")
  await waitFor(() => t.ev('card.frames > 2'), 'visible frames')
  await t.ev("scrollTo({ top: 0, behavior: 'instant' })")
  await sleep(350)
  const asleep = await t.ev('card.frames')
  await t.ev('card.set(8)')
  await sleep(300)
  check('Canvas Viz: offscreen updates defer drawing', asleep === await t.ev('card.frames'))
  await t.ev("card.canvas.scrollIntoView({ behavior: 'instant' })")
  await waitFor(async () => await t.ev('card.frames') > asleep, 'visible again')
  check('Canvas Viz: the first frame back has current data', await t.ev("card.canvas.getContext('2d').getImageData(7,0,1,1).data[3] === 255"))
  check('Canvas Viz: release removes the canvas and calls the renderer once', await t.ev('card.destroy(); card.destroy(); window.released === 1 && !card.canvas.isConnected'))
  await t.ev(`(async () => {
    const { mountCanvasViz } = await import('/src/canvas-viz.mjs')
    const wrap = document.createElement('div'), host = document.createElement('div')
    wrap.append(host)
    document.body.prepend(wrap)
    window.cleaned = 0
    const make = () => ({ draw() {}, destroy() { cleaned++ } })
    window.detached = mountCanvasViz(host, { label:'Signal', webgl2:make, fallback:make, fps:0 })
    host.scrollIntoView({behavior:'instant'})
  })()`)
  await waitFor(() => t.ev('detached.frames > 0'), 'a visible static card')
  await t.ev('document.body.append(detached.canvas.parentNode.parentNode)')
  check('Canvas Viz: moving a message retains its drawing', await t.ev('cleaned === 0 && detached.canvas.isConnected'))
  await t.ev('detached.canvas.parentNode.parentNode.remove()')
  check('Canvas Viz: discarding a message releases its static renderer', await t.ev('cleaned === 1 && !detached.canvas.parentNode'))
  await t.ev('detached.destroy()')
  await t.close()
}

if (want('activity')) {
  for (const w of [1440, 390]) for (const dark of [false, true]) {
    const name = `activity ${w}px ${dark ? 'Dark' : 'Light'}`
    const t = await tab(name, { w, h: w === 390 ? 844 : 900, dark })
    await t.send('Page.navigate', { url: url + 'particles/' })
    await waitFor(() => t.ev("document.querySelectorAll('.activity-art canvas').length === 6"), name)
    const select = (group, value) => t.ev(`document.querySelector('#${group} [value="${value}"]').click()`)
    await t.ev(`window.pictures = id => [...document.querySelectorAll('#' + id + ' .activity-art canvas')]
      window.framesOf = id => pictures(id).map(c => c.toDataURL())
      window.inView = id => document.getElementById(id).scrollIntoView({block:'center', behavior:'instant'})
      inView('turn')`)
    const changing = async () => {
      await sleep(180)
      await t.ev("window.before = framesOf('turn'); true")
      await sleep(300)
      return t.ev("framesOf('turn').filter((value, i) => value !== before[i]).length")
    }
    check(name + ' all three animate', await changing() === 3)
    await t.media(dark, true)
    check(name + ' live reduced motion stops all three', await changing() === 0)
    await t.ev("document.querySelector('#turn .activity-example button').click()")
    for (const size of ['stage', 20, 24, 32]) {
      await select('activity-size', size)
      await sleep(100)
      const ok = await t.ev(`(async () => {
        const images = pictures('turn').map(() => new Set())
        const shapes = images.map(() => ({}))
        for (const button of document.querySelectorAll('#turn-state button')) {
          button.click()
          await new Promise(resolve => requestAnimationFrame(resolve))
          for (const [i, c] of pictures('turn').entries()) {
            if (!( ${size === 'stage' ? 'c.width > 90 && c.height > 90' : 'c.width === ' + size + ' && c.height === ' + size} )) return false
            if (c.getAttribute('aria-label') !== button.value || !document.querySelector('#turn-code pre').textContent.includes(button.value)) return false
            const ctx = c.getContext('2d')
            const visible = (v, k) => k % 4 === 3 && v > 100
            const pixels = ctx.getImageData(0, 0, c.width, c.height).data
            let area = 0, red = 0, opaque = 0, spread = 0
            for (let p = 0; p < pixels.length; p += 4) {
              if (pixels[p + 3] <= 100) continue
              area++
              if (pixels[p] > 1.6 * Math.max(pixels[p+1], pixels[p+2])) red++
              if (pixels[p+3] >= 235) opaque++
              const y = Math.floor(p / 4 / c.width) + .5
              spread += (y / c.height - .5) ** 2
            }
            if (!area) return false
            shapes[i][button.value] = { area, red: red / area, dense: opaque / area, spread: Math.sqrt(spread / area) }
            // No state glyph in the open centers of Ember and Orbit.
            if (i !== 1 && c.height > 90) {
              const r = Math.floor(Math.min(c.width, c.height) * .06)
              if (ctx.getImageData(c.width/2 - r, c.height/2 - r, 2*r, 2*r).data.some(visible)) return false
            }
            images[i].add(c.toDataURL())
          }
        }
        // Measure the painted silhouettes, independent of the number of grains.
        return images.every(set => set.size === 6) && shapes.every(({ active, waiting, complete, error }, i) =>
          waiting.spread < active.spread * .7 && (i !== 1 || waiting.spread < .035) &&
          complete.area > active.area * 1.15 && complete.area > error.area * 1.3 &&
          error.red > .95 && error.dense > .25)
      })()`)
      check(name + ' ' + size + ' has six distinct stills, flat pauses, fuller bands, dense reds and matching code', ok)
    }
    await select('turn-state', 'active')
    await t.media(dark, false)
    check(name + ' active resumes', await changing() === 3)
    await select('activity-size', 'stage')
    await t.ev("document.querySelector('#turn .activity-example button').click(); inView('turn')")
    await select('turn-state', 'idle')
    check(name + ' idle drifts', await changing() === 3)
    await select('turn-state', 'active')
    await sleep(400)
    // Count actual uploads to each visible canvas against Chrome's own clock.
    // A busy machine may miss a frame, but halving the paint rate must fail.
    const rates = await t.ev(`(async () => {
      const counts = [0, 0, 0]
      const contexts = pictures('turn').map(c => c.getContext('2d'))
      for (const [i, ctx] of contexts.entries()) {
        const put = ctx.putImageData
        ctx.putImageData = function (...args) { counts[i]++; put.apply(this, args) }
      }
      const frame = () => new Promise(resolve => requestAnimationFrame(resolve))
      const start = await frame()
      let now = start, frames = 0
      while (now - start < 1000) { now = await frame(); frames++ }
      for (const ctx of contexts) delete ctx.putImageData
      return { counts, expected: Math.min(frames, (now - start) * .06) }
    })()`)
    check(name + ' draws up to 60 frames a second', rates.counts.every(n => n >= rates.expected * .9), rates.counts.join(' / ') + ' paints')
    for (const state of ['waiting', 'complete', 'error']) {
      await select('turn-state', state)
      check(name + ' ' + state + ' moves into place', await changing() === 3)
      await sleep(600)
      check(name + ' ' + state + ' rests', await changing() === 0)
    }
    await select('turn-state', 'complete')
    await sleep(125)
    await t.media(dark, true)
    check(name + ' reduced motion interrupts convergence', await changing() === 0)
    await t.media(dark, false)
    check(name + ' settled work does not replay', await changing() === 0)
    await t.media(dark, true)
    await t.ev("document.querySelector('#turn .activity-example button').click(); inView('cleanup'); document.querySelector('#cleanup .activity-example:nth-child(2) button').click()")
    await select('cleanup-variant', 'orbit')
    await sleep(180)
    check(name + ' one shape in three inks and matching code', await t.ev(`new Set(framesOf('cleanup')).size === 3 &&
      document.querySelector('#cleanup-code pre').textContent.includes("variant: 'orbit'") &&
      document.querySelector('#cleanup-code pre').textContent.includes('var(--mb-accent-secondary)')`))
    await t.ev("window.before = framesOf('cleanup'); true")
    await t.media(!dark, true)
    await sleep(220)
    check(name + ' still pictures follow the system palette', await t.ev("framesOf('cleanup').every((frame, i) => frame !== before[i])"))
    check(name + ' no overflow with both examples open', await t.ev(`document.documentElement.scrollWidth <= innerWidth &&
      [...document.querySelectorAll('#activity .choice, #activity pre, .activity-row')].every(node => node.scrollWidth <= node.clientWidth + 1)`))
    check(name + ' changing inks and unmounting restore the canvas and release the stage', await t.ev(`(async () => {
      const { mountActivity } = await import('/src/activity.mjs')
      const canvas = document.createElement('canvas'), sheets = document.adoptedStyleSheets.length
      canvas.setAttribute('aria-label', 'original')
      document.querySelector('#cleanup').append(canvas)
      const mark = mountActivity(canvas, { variant: 'ember', state: 'thinking', size: 22 })
      const before = canvas.toDataURL()
      mark.set({ label: '', palette: { accent: 'var(--mb-accent-secondary)' } })
      const changed = before !== canvas.toDataURL() && canvas.getAttribute('aria-hidden') === 'true'
      mark.destroy()
      const restored = canvas.width === 300 && canvas.getAttribute('aria-label') === 'original' && !canvas.hasAttribute('aria-hidden')
      canvas.remove()
      return changed && restored && !mark.moving && document.adoptedStyleSheets.length === sheets
    })()`))
    await t.close()
  }
}

if (want('particles')) {
  for (const [w, h, dark, reduced] of [[1440, 900, false, false], [1440, 900, true, false], [390, 844, false, false], [390, 844, true, false], [1280, 800, true, true]]) {
    const name = `particles ${w}px ${dark ? 'Dark' : 'Light'}${reduced ? ' reduced motion' : ''}`, t = await tab(name, { w, h, dark, reduced })
    // Count what reaches each canvas, so "asleep" is measured rather than assumed.
    await t.send('Page.addScriptToEvaluateOnNewDocument', { source: "(() => { const put = CanvasRenderingContext2D.prototype.putImageData; CanvasRenderingContext2D.prototype.putImageData = function (...args) { this.canvas.draws = (this.canvas.draws || 0) + 1; return put.apply(this, args) }; window.ink = id => { const c = document.querySelector('#' + id + ' canvas'), px = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < px.length; i += 4) n += px[i]; return Math.round(n / 255) }; window.drawn = async (id, ms = 500) => { const c = document.querySelector('#' + id + ' canvas'), was = c.draws || 0; await new Promise(done => setTimeout(done, ms)); return (c.draws || 0) - was } })()" })
    await t.send('Page.navigate', { url: url + 'particles/' })
    await waitFor(() => t.ev("document.readyState === 'complete' && [...document.querySelectorAll('.form output')].every(o => o.textContent)"), name)
    const forms = await t.ev("[...document.querySelectorAll('.form')].map(f => f.id)"), show = id => t.ev(`document.querySelector('#${id} .picture').scrollIntoView({ block: 'center', behavior: 'instant' })`)
    check(name + ': every question leads to its form', await t.ev("[...document.querySelectorAll('.asks a')].map(a => a.hash.slice(1)).join()") === forms.join(), forms.join())
    for (const id of forms) {
      await show(id); await sleep(1500)
      const full = await t.ev(`ink('${id}')`), moves = await t.ev(`drawn('${id}')`), busy = id === 'confluence' && !reduced
      check(`${name}: ${id} is drawn and ${busy ? 'keeps flowing' : 'comes to rest'}`, full > 300 && (busy ? moves > 5 : moves === 0), `${full} px of ink, ${moves} redraws in half a second`)
      const told = await t.ev(`document.querySelector('#${id} output').textContent`)
      await t.ev(`document.querySelector('#${id} [data-act=none]').click()`); await sleep(300)
      const [none, empty, words] = [await t.ev(`drawn('${id}')`), await t.ev(`ink('${id}')`), await t.ev(`document.querySelector('#${id} output').textContent`)]
      check(`${name}: ${id} stands still without data and says so`, none === 0 && empty > 20 && empty < full && words !== told && words.length > 10, `${words} ${empty} px`)
      await t.ev(`document.querySelector('#${id} [data-act=none]').click()`); await sleep(1500)
      check(`${name}: ${id} comes back`, await t.ev(`document.querySelector('#${id} output').textContent`) === told && Math.abs(await t.ev(`ink('${id}')`) / full - 1) < .2)
    }
    await show('confluence'); await sleep(300)
    const thin = await t.ev("ink('confluence')"); await t.ev("document.querySelector('[data-act=more]').click()"); await sleep(1300)
    const thick = await t.ev("ink('confluence')"); check(name + ': twice the mail is visibly more', thick > thin * 1.12, `${thin} > ${thick}`)
    await t.ev("document.querySelector('#lanes button').click()"); await sleep(300)
    check(name + ': one source steps forward', await t.ev("document.querySelector('#confluence output').textContent.startsWith('Phone: 12 of 60') && document.querySelector('#lanes button').getAttribute('aria-pressed') === 'true'") && await t.ev("ink('confluence')") < thick)
    await show('quorum'); await sleep(300)
    for (let i = 0; i < 4; i++) await t.ev(`document.querySelectorAll('.settle button')[${i}].click()`); await sleep(1800)
    check(name + ': the last answer closes the ring', await t.ev("document.querySelector('#quorum output').textContent.startsWith('Everything is settled') && document.querySelector('#quorum-count').textContent === 'Settled'") && await t.ev("drawn('quorum', 300)") === 0)
    if (!reduced) {
      await show('confluence'); await sleep(200); const on = await t.ev("drawn('confluence', 300)")
      await t.ev("scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })"); await sleep(200); const off = await t.ev("drawn('confluence', 400)")
      await show('confluence'); await sleep(200); const again = await t.ev("drawn('confluence', 300)")
      await t.ev("document.querySelector('#motion').click()"); await sleep(150); const held = await t.ev("drawn('confluence', 400)"), kept = await t.ev("ink('confluence')")
      await t.ev("document.querySelector('#motion').click()"); await sleep(150); const free = await t.ev("drawn('confluence', 300)")
      check(name + ': it runs in sight only, and one switch holds it', on > 3 && off === 0 && again > 3 && held === 0 && kept > 300 && free > 3, [on, off, again, held, kept, free].join())
    }
    await show('quorum')
    await t.ev("document.querySelector('#dress').scrollIntoView({ behavior: 'instant' })"); await sleep(300)
    const hue = () => t.ev("(() => { const c = document.querySelector('#wearer canvas'), px = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, sum = [0, 0, 0, 0]; for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 200) { for (let k = 0; k < 3; k++) sum[k] += px[i + k]; sum[3]++ } return sum.slice(0, 3).map(v => Math.round(v / sum[3])).join() })()")
    const slate = await hue(); await t.ev("(() => { const s = document.querySelector('#wear'); s.value = 'cobalt'; s.dispatchEvent(new Event('change')) })()"); await sleep(400); const cobalt = await hue()
    const round = await t.ev("ink('wearer')"); await t.ev("document.querySelector('#shape [value=square]').click()"); await sleep(400)
    check(name + ': another product brings its own ink and grain', slate !== cobalt && await t.ev("ink('wearer')") > round * 1.05 && await t.ev("document.querySelector('#dress-code').textContent.includes('--mb-grain-shape: square')"), `${slate} / ${cobalt}`)
    check(name + ': nothing is wider than the screen', await t.ev('document.documentElement.scrollWidth <= innerWidth'))
    await t.close()
  }
}

if (want('edges')) {
  // Four colors nobody could read as given. Every page has to stay readable anyway, hints and rail labels included.
  for (const code of ['777777-777777-777777-777777', 'FFFF00-FFFF66-FFEE00-EEFF00']) for (const dark of [false, true]) {
    const t = await tab(`contrast-${code.slice(0, 6)}-${dark}`, { dark, reduced: true }), fails = []
    await t.send('Page.navigate', { url: url + 'palettes/#p=' + code })
    await waitFor(() => t.ev("!!localStorage.getItem('manaburn.palette')"), 'the palette')
    let n = 0, edges = 0
    for (const path of ['palettes/', 'library/#buttons', 'library/#registers', 'library/#motion-press', 'glyphs/', 'particles/', 'laws/', 'table-behaviors/', 'atlas/', 'changelog/', 'specimens/']) {
      await t.send('Page.navigate', { url: url + path })
      await waitFor(() => t.ev("document.readyState === 'complete' && !!document.querySelector('.opening h1')?.textContent"), path)
      await sleep(350)
      const r = await t.ev(contrastScan)
      n += r.checked; edges += r.edges; fails.push(...r.fails.map((f) => `${path}: ${f}`))
      if (path !== 'palettes/') continue
      // The number in the table is the number on the paper.
      const told = await t.ev("(() => { const shown = [...document.querySelectorAll('.ratio[data-role=line-strong]')].map((td) => td.textContent); return ['light', 'dark'].map((mode, i) => { const rgb = (c) => c.match(/\\d+(\\.\\d+)?/g).slice(0, 3).map(Number), lum = (c) => rgb(c).map((v) => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((s, v, k) => s + v * [.2126, .7152, .0722][k], 0), half = document.querySelector('.half[data-mode=' + mode + ']'), field = getComputedStyle(half.querySelector('[name=name]')), edge = lum(field.boxShadow), least = Math.min(...[field.backgroundColor, getComputedStyle(half).backgroundColor].map((bg) => { const [a, b] = [edge, lum(bg)].sort((x, y) => y - x); return (a + .05) / (b + .05) })); return [shown[i], (Math.floor(least * 10) / 10).toFixed(1)] }) })()")
      check(`contrast ${dark ? 'Dark' : 'Light'} palette ${code.slice(0, 6)}: the edge ratio shown is the edge painted`, told.every(([shown, painted]) => shown === painted && Number(painted) >= 3), told.join(' / '))
    }
    check(`contrast ${dark ? 'Dark' : 'Light'} palette ${code.slice(0, 6)}: every page and field edge stays readable`, n > 300 && edges > 12 && !fails.length, `${n} text runs, ${edges} edges${fails.length ? '; ' + fails.slice(0, 6).join('; ') : ''}`)
    await t.close()
  }
}

if (want('contrast')) {
  for (const dark of [false, true]) {
    const t = await tab(`contrast-${dark ? 'dark' : 'light'}`, { dark })
    await t.open()
    await t.set('bodySize', 85)
    await t.set('metaSize', 85)
    // SHARD=1/2 checks every second accent, so two runs can split the work.
    const [part, parts] = (process.env.SHARD ?? '1/1').split('/').map(Number)
    for (const accent of ['vermilion', 'ultramarine', 'moss', 'ochre', 'plum', 'cobalt', 'teal', 'jade', 'amber', 'crimson', 'indigo', 'graphite'].filter((_, i) => i % parts === part - 1)) {
      await t.ev(`(() => { const r = document.querySelector('input[name=k-accent-preset][value=${accent}]'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })) })()`)
      const fails = []
      let n = 0
      for (const view of VIEWS) {
        await t.go(view)
        if (view === 'spellbook') await t.ev(`(() => { document.querySelector('#q').value = 'tomato'; document.querySelector('#search').requestSubmit() })()`)
        await t.send('Page.bringToFront')
        // pinFrame keeps the spring overlay paused indefinitely at its painted frame.
        await t.ev(`Promise.race([Promise.all(document.getAnimations().filter((a) => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))), new Promise((r) => setTimeout(r, 1500))])`)
        await sleep(150)
        const r = await t.ev(contrastScan)
        n += r.checked
        fails.push(...r.fails.map((f) => `${view}: ${f}`))
      }
      check(`contrast ${dark ? 'Dark' : 'Light'} ${accent} at 85% type, every view`, fails.length === 0, `${n} text runs${fails.length ? '; ' + fails.slice(0, 8).join('; ') : ''}`)
    }
    await t.close()
  }
}

check('no console, CSP or page errors', problems.length === 0, problems.join(' | '))
const failed = results.filter((r) => !r.ok).length
console.log(`\n${results.length - failed}/${results.length} browser checks passed${failed ? `, ${failed} failed` : ''}`)
ws.close()
cleanup()
process.exit(failed ? 1 : 0)
