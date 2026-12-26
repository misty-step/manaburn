import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  ACCENTS, DEFAULTS, FACES, IDENTITIES, KEYS, SCHEMA, STORE_KEY, THEMES, V2_DEFAULTS, VIEWS, accentText, baseFor, contrast, css, cssLines, decode, dressFor, encode, exportJSON,
  fieldFor, hashFor, isKitHash, keysIn, load, navigateHash, normalize, open, rebase, reduce, routeView, save, session, shown,
  exportConsumerCode, exportDesign, springFor, viewHash,
} from '../kit/tune/design.mjs'
import { FIELD_FORMS, fieldName } from '../src/field.mjs'
import { mix } from '../src/color.mjs'
import { createPalette, surfaceLadder } from '../src/palette.mjs'
import { THEME_KEY, createTheme } from '../src/theme.mjs'

const variation = {
  ...DEFAULTS, canvasL: '#F4F0FF', accentL: '#2F4FC4', accentD: '#7EA2FF', textD: '#FFFFFF', lineAlphaL: 30,
  displayFace: 'serif', displayWeight: 400, displaySize: 120, bodyLeading: 170, metaTracking: 40,
  measure: 56, gap: 150, radius: 4, stroke: 2, elevation: 2, button: 0, size: 52, press: 8, timing: 300,
  stiffness: 200, damping: 30, texture: 'dots', form: 'caustics', cell: 5.5, dot: 60, count: 9, speed: 250,
  balance: -40, intensity: 70, calm: 48, lens: 180, lensReach: 200, ripple: 0, rippleReach: 60,
}
const memory = (initial = {}) => {
  const data = new Map(Object.entries(initial))
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)), removeItem: (k) => data.delete(k) }
}
// A real link copied from the first preview at https://manaburn.misty-step.workers.dev/#kit
const OLD_LINK = '#kit?accent=moss&type=120&density=compact&shape=square&press=deep&spring=bouncy&texture=hatch&pointer=ripple&intensity=40'

test('a share link reproduces the view and every setting, and nothing else', () => {
  const hash = encode(variation, 'ledger')
  assert.match(hash, /^#kit\?v=3&view=ledger&/)
  assert.deepEqual(decode(hash), { design: normalize(variation), view: 'ledger', theme: null })
  for (const key of KEYS) {
    const rule = SCHEMA[key]
    const values = rule.kind === 'choice' ? rule.values : rule.kind === 'color' ? ['#000000', '#ABCDEF'] : [rule.min, rule.max]
    for (const value of values) {
      const design = normalize({ ...DEFAULTS, [key]: value })
      assert.deepEqual(decode(encode(design)).design ?? DEFAULTS, design, `${key}=${value}`)
    }
  }
  assert.equal(encode(DEFAULTS), '#kit', 'the defaults on the front page need no parameters')
  assert.equal(encode(DEFAULTS, 'inbox'), '#kit?v=3&view=inbox')
  assert.deepEqual(decode('#kit?v=3&view=inbox'), { design: null, view: 'inbox', theme: null })
  assert.deepEqual(decode('#kit?v=2&view=inbox'), { design: null, view: 'inbox', theme: null })
  assert.deepEqual(decode('#kit'), { design: null, view: null, theme: null })
  assert.deepEqual(decode(''), { design: null, view: null, theme: null })
  for (const mode of THEMES) {
    const withTheme = encode(variation, 'ledger', mode)
    assert.deepEqual(decode(withTheme), { design: normalize(variation), view: 'ledger', theme: mode })
    const defaultStudio = encode(DEFAULTS, 'studio', mode)
    assert.equal(defaultStudio, `#kit?v=3&theme=${mode}`, `newly shared default Studio + ${mode} stays distinct from bare #kit`)
    assert.deepEqual(decode(defaultStudio), { design: null, view: null, theme: mode })
    const defaultAdvisory = encode(DEFAULTS, 'advisory', mode)
    assert.equal(defaultAdvisory, `#kit?v=3&view=advisory&theme=${mode}`)
    assert.deepEqual(decode(defaultAdvisory), { design: null, view: 'advisory', theme: mode })
  }
  assert.equal(encode(DEFAULTS, '__proto__', 'sepia'), '#kit')
  const leaked = encode({ ...variation, q: 'secret search', email: 'me@example.com' })
  assert.doesNotMatch(leaked, /secret|example\.com|q=|email/)
  for (const key of new URLSearchParams(leaked.slice(5)).keys()) assert.ok(key === 'v' || key in SCHEMA, key)
  const leakedWithTheme = encode({ ...variation, q: 'secret search', email: 'me@example.com' }, 'advisory', 'dark')
  assert.doesNotMatch(leakedWithTheme, /secret|example\.com|q=|email/)
  for (const key of new URLSearchParams(leakedWithTheme.slice(5)).keys()) assert.ok(key === 'v' || key === 'view' || key === 'theme' || key in SCHEMA, key)
})

test('a first-preview link still opens its design, translated setting by setting', () => {
  const { design, view } = decode(OLD_LINK)
  assert.equal(view, null)
  assert.equal(design.accentL, ACCENTS.moss.light)
  assert.equal(design.accentD, ACCENTS.moss.dark)
  assert.deepEqual([design.displaySize, design.bodySize, design.metaSize], [120, 120, 120])
  assert.deepEqual([design.gap, design.pad], [75, 15])
  assert.deepEqual([design.button, design.radius], [4, 6])
  assert.equal(design.press, 7)
  assert.deepEqual(springFor(design), { leadingK: 300, trailingK: 150, dampingRatio: 0.3 })
  assert.equal(design.texture, 'hatch')
  assert.deepEqual([design.lens, design.ripple], [100, 100])
  assert.equal(design.intensity, 40)
  assert.ok(css(design).includes(`--mb-accent: light-dark(${ACCENTS.moss.light}, ${ACCENTS.moss.dark});`))
  assert.ok(css(design).includes(`--mb-accent-text: light-dark(${ACCENTS.moss.text[0]}, ${ACCENTS.moss.text[1]});`))
  assert.deepEqual(decode('#kit?pointer=still').design, normalize({ lens: 0, ripple: 0 }))
  assert.deepEqual(decode('#kit?spring=calm&shape=soft').design, normalize({ stiffness: 90, damping: 100, button: 12, radius: 12 }))
  // Opening an old link starts a variation from it, on Studio.
  const opened = open(OLD_LINK, memory())
  assert.deepEqual(opened.start, design)
  assert.equal(opened.view, 'studio')
  // Re-sharing it produces a v2 link that reopens the same design.
  assert.deepEqual(decode(encode(design)).design, design)
})

test('decoding a hostile or stale link keeps only valid settings', () => {
  assert.deepEqual(decode('#kit?accent=%3Cscript%3E&type=999&intensity=-4&shape=pill&q=hello&density=airy').design, normalize({ gap: 130, pad: 26, button: 25, radius: 16, displaySize: 160, bodySize: 160, metaSize: 160, intensity: 0 }))
  assert.equal(decode('#kit?q=only-form-input').design, null)
  assert.deepEqual(decode('#kit?v=3&canvasL=zzzzzz&cell=3.7&count=99&view=__proto__&displayFace=constructor').design, normalize({ cell: 3.5, count: 10 }))
  assert.deepEqual(decode('#kit?v=2&canvasL=zzzzzz&cell=3.7&count=99&view=__proto__&displayFace=constructor').design, normalize({ ...V2_DEFAULTS, cell: 3.5, count: 10 }))
  assert.equal(decode('#kit?v=3&view=__proto__').view, null)
  assert.equal(decode('#kit?v=2&view=__proto__').view, null)
  assert.deepEqual(normalize({ texture: '__proto__', form: 'toString' }), DEFAULTS)
  assert.equal(decode('#kit?v=3&form=retired').design, null)
  assert.equal(decode('#kit?v=2&form=retired').design, null)
  assert.equal(normalize({ form: 'retired' }).form, 'auto')
  // A weight the face does not ship snaps to one it does.
  assert.equal(normalize({ displayFace: 'serif', displayWeight: 600 }).displayWeight, 400)
  assert.equal(normalize({ metaFace: 'mono', metaWeight: 600 }).metaWeight, 500)
})

test('the applied and exported CSS carries exactly the changed settings', () => {
  assert.deepEqual(cssLines(DEFAULTS), [])
  assert.match(css(DEFAULTS), /nothing to override/)
  const out = css(variation, '.app')
  assert.ok(out.startsWith('.app {\n'))
  for (const line of [
    '--mb-canvas: light-dark(#F4F0FF, #101010);', '--mb-ink: light-dark(#171717, #FFFFFF);',
    '--mb-accent: light-dark(#2F4FC4, #7EA2FF);', '--mb-line: light-dark(#1717174D, #F2F2F233);',
    "--mb-display: 'Instrument Serif', serif;", '--mb-display-weight: 400;', '--mb-display-scale: 1.2;',
    '--mb-body-leading: 1.7;', '--mb-meta-tracking: 0.04em;', '--mb-measure: 56ch;', '--mb-space-4: 24px;',
    '--mb-card-radius: 4px;', '--mb-stroke: 2px;', '--mb-hairline: var(--mb-stroke) solid var(--mb-line);',
    '--mb-pill-radius: 0px;', '--mb-tap: 52px;', '--mb-press-scale: 0.92;', '--mb-press-time: 300ms;',
    '--mb-field-intensity: 0.7;', '--mb-field-cell: 22px;', '--mb-field-dot: 0.6;',
  ]) assert.ok(out.includes(line), line)
  assert.ok(css({ ...DEFAULTS, button: 8 }).includes('nothing to override'))
  assert.ok(css({ ...DEFAULTS, button: 25 }).includes('--mb-pill-radius: 9999px;'))
  const json = JSON.parse(exportJSON(variation))
  assert.deepEqual(Object.keys(json.manaburn).sort(), Object.keys(variation).filter((k) => variation[k] !== DEFAULTS[k]).sort())
  assert.deepEqual(json.springs.segment, { leadingK: 200, trailingK: 100, dampingRatio: 0.3 })
  assert.equal(json.field.texture, 'dots')
  assert.equal(json.field.lensReach, 2)
  assert.deepEqual(json.css, cssLines(variation))
})

test('standalone exports pin the visible field while links keep following the page', () => {
  for (const [view, { form }] of Object.entries(VIEWS)) {
    const portable = exportDesign(DEFAULTS, view)
    const json = JSON.parse(exportJSON(portable))
    assert.equal(json.field.form, form)
    assert.equal(json.manaburn.form, form)
    assert.ok(exportConsumerCode(portable).includes(`"form": "${form}"`))
    assert.deepEqual(exportDesign(variation, view), variation)
    assert.doesNotMatch(encode(DEFAULTS, view), /form=/)
  }
})

test('accent text keeps 4.5:1 across all four surfaces and 8%/14% washes for presets, identities and custom colors', () => {
  const lightSurfaces = ['#EAEAEA', '#F5F5F5', '#FFFFFF', '#FFFFFF']
  const darkSurfaces = ['#090909', '#101010', '#161616', '#222222']
  const lightAll = [...lightSurfaces, ...lightSurfaces.slice(1).flatMap((b) => [mix(b, DEFAULTS.textL, 0.08), mix(b, DEFAULTS.textL, 0.14)])]
  const darkAll = [...darkSurfaces, ...darkSurfaces.slice(1).flatMap((b) => [mix(b, DEFAULTS.textD, 0.08), mix(b, DEFAULTS.textD, 0.14)])]
  for (const [id, { light, dark, text }] of Object.entries(ACCENTS)) {
    for (const back of lightSurfaces) assert.ok(contrast(light, back) >= 3, `${id} light mark on ${back}`)
    for (const back of darkSurfaces) assert.ok(contrast(dark, back) >= 3, `${id} dark mark on ${back}`)
    for (const back of lightAll) assert.ok(contrast(text[0], back) >= 4.5, `${id} light text ${text[0]} on ${back}: ${contrast(text[0], back).toFixed(2)}`)
    for (const back of darkAll) assert.ok(contrast(text[1], back) >= 4.5, `${id} dark text ${text[1]} on ${back}: ${contrast(text[1], back).toFixed(2)}`)
    assert.deepEqual(accentText({ ...DEFAULTS, accentL: light, accentD: dark }), text)
  }
  const backsFor = (canvas, surface, ink, isDefault, side) => {
    const lad = isDefault ? null : surfaceLadder(canvas)
    const inset = isDefault ? (side === 'light' ? '#EAEAEA' : '#090909') : lad['surface-inset']
    const flt = isDefault ? (side === 'light' ? '#FFFFFF' : '#222222') : lad.float
    return [inset, canvas, surface, flt, ...[canvas, surface, flt].flatMap((b) => [mix(b, ink, 0.08), mix(b, ink, 0.14)])]
  }
  for (const [accentL, canvasL] of [['#FFD000', '#FFFFFF'], ['#FF8A00', '#F4E1C1'], ['#00FFAA', '#ECE7DB']]) {
    const d = normalize({ accentL, canvasL })
    const [t] = accentText(d)
    for (const back of backsFor(d.canvasL, d.surfaceL, d.textL, d.canvasL === DEFAULTS.canvasL, 'light')) {
      assert.ok(contrast(t, back) >= 4.5, `${accentL} on ${canvasL} (${back}): ${t}`)
    }
  }
  for (const [id, ident] of Object.entries(IDENTITIES)) {
    const d = normalize(ident.values)
    const [tl, td] = accentText(d)
    for (const back of backsFor(d.canvasL, d.surfaceL, d.textL, false, 'light')) assert.ok(contrast(tl, back) >= 4.5, `${id} light ${tl} on ${back}`)
    for (const back of backsFor(d.canvasD, d.surfaceD, d.textD, false, 'dark')) assert.ok(contrast(td, back) >= 4.5, `${id} dark ${td} on ${back}`)
  }
})

test('field parameters follow the page unless a form is chosen', () => {
  assert.equal(fieldFor(DEFAULTS, 'studio').form, 'organic')
  assert.equal(fieldFor(DEFAULTS, 'advisory').form, 'caustics')
  assert.equal(fieldFor(DEFAULTS, 'inbox').form, 'currents')
  assert.equal(fieldFor({ ...DEFAULTS, form: 'organic' }, 'advisory').form, 'organic')
  assert.equal(fieldFor({ ...DEFAULTS, form: 'caustics' }, 'studio').form, 'caustics')
  assert.equal(fieldFor(DEFAULTS, 'studio').colors.accent, null, 'the source field colors stay until the accent changes')
  assert.deepEqual(fieldFor(variation, 'studio').colors.accent, ['#2F4FC4', '#7EA2FF'])
  const f = fieldFor(variation, 'inbox')
  assert.deepEqual([f.cell, f.dot, f.count, f.speed, f.balance, f.calm, f.lens, f.ripple], [5.5, 0.6, 9, 2.5, -0.4, 48, 1.8, 0])
  for (const view of Object.keys(VIEWS)) assert.ok(FIELD_FORMS.includes(fieldFor(DEFAULTS, view).form))
  for (const face of Object.values(FACES)) assert.ok(face.weights.length >= 1)
})

test('comparing shows the starting point without losing edits', () => {
  let s = session()
  s = reduce(s, { type: 'edit', key: 'accentL', value: '#8A3A78' })
  s = reduce(s, { type: 'edit', key: 'bodySize', value: 115 })
  const edits = s.edits
  s = reduce(s, { type: 'compare' })
  assert.deepEqual(shown(s), DEFAULTS)
  assert.equal(reduce(s, { type: 'edit', key: 'accentL', value: '#4A6A26' }), s, 'edits are frozen while comparing')
  s = reduce(s, { type: 'view', view: 'inbox' })
  assert.equal(s.view, 'inbox', 'changing the page keeps the comparison and the edits')
  s = reduce(s, { type: 'compare' })
  assert.deepEqual(shown(s), edits)
  s = reduce(s, { type: 'edit', key: 'accentL', value: 'not-a-colour' })
  assert.equal(s.edits.accentL, '#8A3A78')
  assert.equal(reduce(s, { type: 'view', view: 'nowhere' }), s)
})

test('reset one setting, one group or everything; bulk resets can be undone', () => {
  let s = session(variation)
  s = reduce(s, { type: 'reset', key: 'radius' })
  assert.equal(s.edits.radius, DEFAULTS.radius)
  assert.equal(s.edits.stroke, variation.stroke)
  assert.equal(s.undo, null, 'a single reset is its own undo')
  s = reduce(s, { type: 'reset', group: 'field' })
  for (const k of keysIn('field')) assert.equal(s.edits[k], DEFAULTS[k], k)
  assert.equal(s.edits.measure, variation.measure)
  s = reduce(s, { type: 'undo' })
  assert.equal(s.edits.texture, 'dots')
  assert.equal(s.edits.radius, DEFAULTS.radius)
  s = reduce(s, { type: 'reset' })
  assert.deepEqual(s.edits, DEFAULTS)
  assert.deepEqual(s.start, normalize(variation), 'the starting point survives reset')
  s = reduce(s, { type: 'undo' })
  assert.equal(s.edits.texture, 'dots')
  assert.equal(reduce(s, { type: 'reset', key: 'nope' }), s)
})

test('edits, the starting point and the view persist; a shared link wins over saved edits', () => {
  const storage = memory()
  let s = reduce(session(), { type: 'edit', key: 'radius', value: 6 })
  s = reduce(s, { type: 'view', view: 'settings' })
  s = reduce(s, { type: 'compare', on: true })
  save(storage, s)
  const raw = storage.data.get(STORE_KEY)
  assert.doesNotMatch(raw, /comparing|undo/)
  const reloaded = load(storage)
  assert.deepEqual(reloaded.edits, normalize({ radius: 6 }))
  assert.deepEqual(reloaded.start, DEFAULTS)
  assert.equal(reloaded.view, 'settings')
  assert.equal(reloaded.comparing, false)
  assert.deepEqual(open('#kit', storage).edits, normalize({ radius: 6 }))
  assert.equal(open('#kit?v=3&view=guide', storage).view, 'guide', 'a view-only link keeps saved edits')
  assert.deepEqual(open('#kit?v=3&view=guide', storage).edits, normalize({ radius: 6 }))
  assert.equal(open('#kit?v=2&view=guide', storage).view, 'guide', 'a v2 view-only link also keeps saved edits')
  assert.deepEqual(open('#kit?v=2&view=guide', storage).edits, normalize({ radius: 6 }))
  assert.deepEqual(open('#kit?v=3&radius=20', storage).edits, normalize({ radius: 20 }))
  assert.deepEqual(open('#kit?v=2&radius=20', storage).edits, normalize({ ...V2_DEFAULTS, radius: 20 }))
})

test('a session saved by the first preview migrates instead of being dropped', () => {
  const storage = memory({ [STORE_KEY]: JSON.stringify({ start: { accent: 'vermilion', type: 100 }, edits: { accent: 'plum', type: 110, texture: 'dots', pointer: 'still' } }) })
  const s = load(storage)
  assert.equal(s.edits.accentL, ACCENTS.plum.light)
  assert.deepEqual([s.edits.bodySize, s.edits.texture, s.edits.lens, s.edits.ripple], [110, 'dots', 0, 0])
  assert.deepEqual(s.start, normalize({ accentL: ACCENTS.vermilion.light, accentD: ACCENTS.vermilion.dark }))
})

test('corrupt, hostile or blocked storage falls back to defaults', () => {
  for (const raw of ['{', 'null', '42', '"x"', '[]', JSON.stringify({ edits: { accentL: 'nope', radius: 'x' } })]) {
    assert.deepEqual(load(memory({ [STORE_KEY]: raw })).edits, DEFAULTS, raw)
  }
  const blocked = { getItem() { throw new DOMException('no', 'SecurityError') }, setItem() { throw new DOMException('no', 'QuotaExceededError') } }
  assert.deepEqual(load(blocked), session())
  assert.doesNotThrow(() => save(blocked, session()))
  assert.deepEqual(load(undefined), session())
})

function mockBrowser({ dark = false, savedTheme = null, savedKit = null } = {}) {
  const store = memory({
    ...(savedTheme !== null ? { [THEME_KEY]: savedTheme } : {}),
    ...(savedKit !== null ? { [STORE_KEY]: savedKit } : {}),
  })
  const media = new EventTarget()
  media.matches = dark
  const meta = { content: 'light dark' }
  const root = { dataset: {} }
  const env = Object.assign(new EventTarget(), {
    localStorage: store,
    document: {
      documentElement: root,
      querySelector: (s) => (s === 'meta[name="color-scheme"]' ? meta : null),
    },
    matchMedia: () => media,
  })
  const setOS = (nextDark) => {
    media.matches = nextDark
    media.dispatchEvent(new Event('change'))
  }
  return { env, store, root, meta, setOS }
}

test('shared themes travel (including default Studio/view + System), follow live OS, and leave saved usual theme alone', () => {
  const savedKit = JSON.stringify({ v: 2, view: 'settings', start: DEFAULTS, edits: normalize({ radius: 6 }) })
  // Newly shared default Studio + System and view + System never pick up unrelated saved edits or saved explicit theme.
  const studioSystem = encode(DEFAULTS, 'studio', 'system')
  assert.equal(studioSystem, '#kit?v=3&theme=system')
  const { env, store, root, meta, setOS } = mockBrowser({ dark: false, savedTheme: 'dark', savedKit })

  const openedDefault = open(studioSystem, store)
  assert.equal(openedDefault.view, 'studio')
  assert.deepEqual(openedDefault.edits, DEFAULTS)
  assert.equal(openedDefault.theme, 'system')

  const linkTheme = createTheme(env)
  linkTheme.borrow(openedDefault.theme)
  assert.equal(linkTheme.preference, 'system')
  assert.equal(linkTheme.resolved, 'light', 'System follows receiving device OS, not saved dark')
  assert.equal(root.dataset.mbTheme, undefined)
  assert.equal(meta.content, 'light dark')
  setOS(true)
  assert.equal(linkTheme.resolved, 'dark', 'System reacts live to OS change')
  setOS(false)
  assert.equal(linkTheme.resolved, 'light')
  assert.equal(store.getItem(THEME_KEY), 'dark', 'saved usual theme is untouched')

  // View + System with no edits also starts clean from defaults without unrelated saved edits.
  const advisorySystem = encode(DEFAULTS, 'advisory', 'system')
  const openedViewSystem = open(advisorySystem, store)
  assert.equal(openedViewSystem.view, 'advisory')
  assert.deepEqual(openedViewSystem.edits, DEFAULTS)
  assert.equal(openedViewSystem.theme, 'system')

  // Explicit Light or Dark travels, ignores OS flips, and leaves saved usual theme untouched even if toggled in-link.
  linkTheme.destroy()
  const darkLink = encode(normalize({ accentD: '#66FFCC' }), 'advisory', 'dark')
  const openedDark = open(darkLink, store)
  const { env: lightEnv, store: lightStore, root: lightRoot, setOS: setLightOS } = mockBrowser({ dark: false, savedTheme: 'light', savedKit })
  const darkLinkTheme = createTheme(lightEnv)
  darkLinkTheme.borrow(openedDark.theme)
  assert.equal(darkLinkTheme.preference, 'dark')
  assert.equal(darkLinkTheme.resolved, 'dark')
  assert.equal(lightRoot.dataset.mbTheme, 'dark')
  setLightOS(true)
  setLightOS(false)
  assert.equal(darkLinkTheme.resolved, 'dark')
  // Round trip back after changing view on phone.
  const changedView = reduce(openedDark, { type: 'view', view: 'ledger' })
  const returnLink = encode(changedView.edits, changedView.view, darkLinkTheme.preference)
  assert.match(returnLink, /^#kit\?v=3&view=ledger&theme=dark&accentD=66FFCC$/)
  // Changing theme inside a shared link mutates only the link-scoped preference, never manaburn.theme.
  darkLinkTheme.set('light')
  assert.equal(darkLinkTheme.preference, 'light')
  assert.equal(lightStore.getItem(THEME_KEY), 'light')
  // Cross-tab storage events on manaburn.theme do not disturb an open shared link.
  lightEnv.dispatchEvent(Object.assign(new Event('storage'), { key: THEME_KEY, newValue: 'dark', storageArea: lightStore }))
  assert.equal(darkLinkTheme.preference, 'light')
  assert.equal(lightRoot.dataset.mbTheme, 'light')

  // Bare #kit resume restores saved usual theme and saved personal design.
  const resumed = open('#kit', lightStore)
  assert.equal(resumed.theme, null)
  assert.equal(resumed.view, 'settings')
  assert.deepEqual(resumed.edits, normalize({ radius: 6 }))
  lightStore.setItem(THEME_KEY, 'dark')
  darkLinkTheme.borrow(resumed.theme)
  assert.equal(darkLinkTheme.preference, 'dark', 'the saved choice is back')
  assert.equal(lightRoot.dataset.mbTheme, 'dark')
  darkLinkTheme.destroy()

  // Old first-preview link opens in System without modifying saved usual theme.
  const oldOpened = open(OLD_LINK, store)
  assert.equal(oldOpened.theme, 'system')
  assert.equal(oldOpened.view, 'studio')
  assert.equal(store.getItem(THEME_KEY), 'dark')

  // Hostile/private-only hash stays bare resume; non-kit anchors are ignored.
  assert.equal(open('#kit?v=2&theme=sepia&view=__proto__&canvasL=zzzzzz&q=secret', store).theme, null)
  assert.equal(isKitHash('#kit'), true)
  assert.equal(isKitHash('#kit?v=2&theme=dark'), true)
  assert.equal(isKitHash(''), true)
  assert.equal(isKitHash('#stage'), false)
  assert.equal(isKitHash('#studio-h'), false)
})

test('native #kit/<view> routes preserve design, theme scope and return cleanly across personal and shared sessions', () => {
  assert.equal(routeView('#kit/advisory'), 'advisory')
  assert.equal(routeView('#kit/studio'), 'studio')
  assert.equal(routeView('#kit/brand'), 'brand')
  assert.equal(routeView('#kit'), null)
  assert.equal(routeView('#kit?v=2&view=advisory'), null)
  assert.equal(routeView('#kit/notaview'), null)
  assert.equal(routeView('#stage'), null)
  assert.equal(viewHash('studio'), '#kit')
  assert.equal(viewHash('advisory'), '#kit/advisory')
  assert.equal(viewHash('__proto__'), '#kit')

  // Opening a pure native #kit/<view> route fresh (e.g. middle-click / new tab / reload)
  // resumes saved personal edits and keeps personal theme scope (theme: null).
  const savedKit = JSON.stringify({ v: 2, view: 'studio', start: DEFAULTS, edits: normalize({ radius: 4, accentL: '#167048', form: 'caustics' }) })
  const { store } = mockBrowser({ dark: false, savedTheme: 'dark', savedKit })
  const openedTab = open('#kit/brand', store)
  assert.equal(openedTab.view, 'brand')
  assert.equal(openedTab.theme, null, 'native view route stays in personal theme scope')
  assert.equal(openedTab.edits.radius, 4)
  assert.equal(openedTab.edits.accentL, '#167048')
  assert.equal(openedTab.edits.form, 'caustics')
  assert.equal(hashFor(openedTab, 'dark'), '#kit/brand')

  // Same-tab native navigation (#kit/<view> and Browser Back to #kit) in a personal session
  // never discards edits, comparing state, undo history, or usual theme.
  let personal = reduce(openedTab, { type: 'set', values: { button: 2 }, undoable: true })
  personal = reduce(personal, { type: 'compare', on: true })
  const toAdv = navigateHash(personal, '#kit/advisory', store)
  assert.equal(toAdv.changed, true)
  assert.equal(toAdv.swapTheme, false)
  assert.equal(toAdv.state.view, 'advisory')
  assert.equal(toAdv.state.comparing, true)
  assert.equal(toAdv.state.edits.button, 2)
  assert.ok(toAdv.state.undo)
  assert.equal(hashFor(toAdv.state, 'dark'), '#kit/advisory')

  const backStudio = navigateHash(toAdv.state, '#kit', store)
  assert.equal(backStudio.changed, true)
  assert.equal(backStudio.swapTheme, false)
  assert.equal(backStudio.state.view, 'studio')
  assert.equal(backStudio.state.edits.button, 2)
  assert.equal(backStudio.state.theme, null)
  assert.equal(hashFor(backStudio.state, 'dark'), '#kit')

  // Navigating to the already-active view is idempotent; non-kit fragments are ignored.
  assert.equal(reduce(backStudio.state, { type: 'view', view: 'studio' }), backStudio.state)
  const skipAnchor = navigateHash(backStudio.state, '#stage', store)
  assert.deepEqual(skipAnchor, { state: backStudio.state, swapTheme: false, changed: false })

  // Inside a link-scoped shared session, native #kit/<view> links switch view while
  // keeping link-scoped edits, theme scope and share hash without touching saved storage.
  const sharedHash = encode(normalize({ accentD: '#66FFCC', radius: 6 }), 'advisory', 'dark')
  const shared = open(sharedHash, store)
  assert.equal(shared.theme, 'dark')
  const sharedToBrand = navigateHash(shared, '#kit/brand', store)
  assert.equal(sharedToBrand.changed, true)
  assert.equal(sharedToBrand.swapTheme, false)
  assert.equal(sharedToBrand.state.view, 'brand')
  assert.equal(sharedToBrand.state.theme, 'dark')
  assert.equal(sharedToBrand.state.edits.accentD, '#66FFCC')
  assert.equal(sharedToBrand.state.edits.radius, 6)
  assert.equal(hashFor(sharedToBrand.state, 'dark'), '#kit?v=3&view=brand&theme=dark&accentD=66FFCC&radius=6')

  const sharedToStudio = navigateHash(sharedToBrand.state, '#kit/studio', store)
  assert.equal(sharedToStudio.changed, true)
  assert.equal(sharedToStudio.swapTheme, false)
  assert.equal(sharedToStudio.state.view, 'studio')
  assert.equal(sharedToStudio.state.edits.accentD, '#66FFCC')
  assert.equal(hashFor(sharedToStudio.state, 'dark'), '#kit?v=3&theme=dark&accentD=66FFCC&radius=6')

  // Explicitly navigating to bare #kit from a shared link exits link scope and resumes personal session.
  const backPersonal = navigateHash(sharedToStudio.state, '#kit', store)
  assert.equal(backPersonal.changed, true)
  assert.equal(backPersonal.swapTheme, true)
  assert.equal(backPersonal.state.theme, null)
  assert.equal(backPersonal.state.edits.accentL, '#167048')
  assert.equal(store.getItem(THEME_KEY), 'dark')
})

test('a visit without a hash opens the first page, and links to the retired cover still open', () => {
  const storage = memory({})
  const edits = normalize({ ...variation, form: 'currents' })
  save(storage, session(DEFAULTS, edits, 'inbox'))
  for (const hash of ['', '#']) {
    const first = open(hash, storage)
    assert.equal(first.view, 'studio')
    assert.deepEqual(first.edits, edits, 'saved edits come along')
    assert.equal(hashFor(first, 'system'), '#kit')
  }
  assert.equal(open('#kit', storage).view, 'inbox')
  assert.equal(routeView('#kit/cover'), null)
  assert.deepEqual(open('#kit/cover', storage).edits, edits)
  const shared = open('#kit?v=3&view=cover&theme=dark&radius=6', storage)
  assert.equal(shared.view, 'studio')
  assert.equal(shared.theme, 'dark')
  assert.deepEqual(shared.edits, normalize({ radius: 6 }))
  const sharedV2 = open('#kit?v=2&view=cover&theme=dark&radius=6', storage)
  assert.equal(sharedV2.view, 'studio')
  assert.equal(sharedV2.theme, 'dark')
  assert.deepEqual(sharedV2.edits, normalize({ ...V2_DEFAULTS, radius: 6 }))
})

test('links to retired fields open the closest one left and keep the other controls', () => {
  for (const [old, form] of [['orbits', 'caustics'], ['bloom', 'caustics'], ['cinders', 'currents']]) {
    const { design } = decode(`#kit?v=2&form=${old}&cell=8`)
    assert.equal(design.form, form)
    assert.equal(design.cell, 8)
  }
})

const NIGHT = createPalette({ paper: '#F6E7C8', ink: '#2B1A3D', accent: '#E0457B', second: '#1F7A6B' })
const MOSS = createPalette({ paper: '#E6EDE4', ink: '#14231A', accent: '#3B6E3A', second: '#7A3B6E' })

test('the tuner starts from the site palette, and every reset returns to it', () => {
  const dyed = baseFor(NIGHT)
  assert.equal(baseFor(null), DEFAULTS)
  assert.deepEqual([dyed.canvasL, dyed.canvasD, dyed.textL, dyed.accentL, dyed.accentD], [NIGHT.light.canvas, NIGHT.dark.canvas, NIGHT.light.ink, NIGHT.light.accent, NIGHT.dark.accent])
  for (const key of KEYS.filter((k) => !keysIn('color').includes(k))) assert.equal(dyed[key], DEFAULTS[key], key)
  let s = open('#kit', memory(), NIGHT)
  assert.deepEqual(s.edits, dyed)
  assert.equal(dressFor(s, NIGHT), 'palette')
  assert.equal(dressFor(open('#kit', memory()), null), 'house')
  s = reduce(s, { type: 'set', values: { accentL: '#167048', radius: 4 } })
  assert.equal(reduce(s, { type: 'reset', key: 'accentL' }).edits.accentL, dyed.accentL)
  assert.deepEqual(reduce(s, { type: 'reset' }).edits, dyed)
})

test('a new site palette moves only the colors nobody changed, also after a reload', () => {
  const storage = memory()
  const s = reduce(open('#kit', storage, NIGHT), { type: 'set', values: { accentL: '#167048', radius: 4 }, undoable: true })
  save(storage, s)
  for (const next of [rebase(s, baseFor(MOSS)), open('#kit', storage, MOSS)]) {
    assert.equal(next.edits.accentL, '#167048')
    assert.equal(next.edits.radius, 4)
    assert.equal(next.edits.canvasL, MOSS.light.canvas)
    assert.equal(next.edits.accentD, MOSS.dark.accent)
  }
  assert.equal(open('#kit', storage).edits.canvasL, DEFAULTS.canvasL, 'without a palette the page returns to the house colors')
  assert.equal(rebase(s, s.base), s)
})

test('a shared link keeps its own colors on a site with another palette', () => {
  for (const hash of [encode(normalize({ radius: 6 }), 'studio', 'light'), encode(variation, 'ledger', 'dark'), OLD_LINK, '#kit?v=2&theme=dark', '#kit?v=3&theme=dark']) {
    const opened = open(hash, memory(), NIGHT)
    assert.deepEqual(opened.edits, open(hash, memory()).edits, hash)
    assert.equal(dressFor(opened, NIGHT), 'own', hash)
  }
  // Sharing dyed colors carries them to a visitor who has no palette at all.
  const mine = open('#kit', memory(), NIGHT)
  assert.deepEqual(open(encode(mine.edits, 'studio', 'light'), memory()).edits, baseFor(NIGHT))
})

test('links to a renamed field still open and keep the other controls', () => {
  const { design } = decode('#kit?v=2&form=orbits&cell=8')
  assert.equal(design.form, FIELD_FORMS.includes(fieldName('orbits')) ? fieldName('orbits') : 'auto')
  assert.equal(design.cell, 8)
})

test('design controls default to neutral :root without cream paper and both Folio exports preserve serif headings and pill buttons', () => {
  assert.equal(DEFAULTS.canvasL, '#F5F5F5')
  assert.equal(DEFAULTS.canvasD, '#101010')
  assert.equal(DEFAULTS.surfaceL, '#FFFFFF')
  assert.equal(DEFAULTS.surfaceD, '#161616')
  assert.equal(DEFAULTS.displayFace, 'sans')
  assert.equal(DEFAULTS.displayWeight, 500)
  assert.equal(DEFAULTS.radius, 10)
  assert.equal(DEFAULTS.button, 8)
  assert.deepEqual(fieldFor(DEFAULTS, 'studio').colors.canvas, ['#F5F5F5', '#101010'])
  assert.doesNotMatch(css({ accentL: '#0B63B8' }), /#ECE7DB|#F3EFE5|Instrument Serif/i)
  assert.doesNotMatch(css({ canvasD: '#000000' }), /#ECE7DB/i)
  assert.ok(css({ canvasD: '#000000' }).includes('--mb-canvas: light-dark(#F5F5F5, #000000);'))

  // Both Folio exports must stand alone on a fresh neutral :root page without data-register="editorial-ink".
  const folioPortable = exportDesign(IDENTITIES.folio.values, 'studio')
  const folioCss = css(folioPortable)
  const folioCode = exportConsumerCode(folioPortable)
  const folioJson = JSON.parse(exportJSON(folioPortable))
  assert.ok(folioCss.includes("--mb-display: 'Instrument Serif', serif;"), 'Folio CSS export carries Instrument Serif')
  assert.ok(folioCss.includes('--mb-display-weight: 400;'), 'Folio CSS export carries display weight 400')
  assert.ok(folioCss.includes('--mb-pill-radius: 9999px;'), 'Folio CSS export carries pill buttons')
  assert.ok(folioCss.includes('--mb-canvas: light-dark(#F4EFE3, #0D1411);'), 'Folio CSS export carries Light/Dark canvas')
  assert.ok(folioCode.includes('"displayFace": "serif"'), 'Folio module export carries displayFace serif')
  assert.ok(folioCode.includes('"displayWeight": 400'), 'Folio module export carries displayWeight 400')
  assert.ok(folioCode.includes('"button": 25'), 'Folio module export carries pill button radius')
  assert.equal(folioJson.manaburn.displayFace, 'serif')
  assert.equal(folioJson.manaburn.button, 25)
  assert.ok(folioJson.css.includes("--mb-display: 'Instrument Serif', serif;"))
  assert.ok(folioJson.css.includes('--mb-pill-radius: 9999px;'))

  // Instrument exports likewise preserve display weight 600 and 2px corners on a neutral :root page.
  const instPortable = exportDesign(IDENTITIES.instrument.values, 'studio')
  const instCss = css(instPortable)
  const instCode = exportConsumerCode(instPortable)
  assert.ok(instCss.includes('--mb-display-weight: 600;'))
  assert.ok(instCss.includes('--mb-card-radius: 2px;'))
  assert.ok(instCss.includes('--mb-pill-radius: 2px;'))
  assert.ok(instCode.includes('"displayWeight": 600'))
  assert.ok(instCode.includes('"button": 2'))
})

test('previously shared v2 Folio, Instrument, and default links keep their original serif headings, pill buttons, and colors', () => {
  // Exact Folio share links copied before the neutral :root change (omitting displayFace, displayWeight, and button).
  const oldFolioParams = 'canvasL=F4EFE3&canvasD=0D1411&surfaceL=FAF7F0&surfaceD=131D19&textL=1E1B16&textD=EAE7DD&accentL=167048&accentD=54CF95&lineL=1E1B16&lineD=EAE7DD&lineAlphaL=13&lineAlphaD=14&displaySize=110&displayLeading=94&displayTracking=-18&bodySize=105&bodyLeading=164&metaSize=95&metaTracking=10&measure=62&margin=110&gap=115&pad=24&row=48&radius=22&elevation=1&size=46&press=2.5&timing=220&stiffness=250&damping=88&form=currents&cell=2.5&dot=65&count=6&speed=55&balance=20&intensity=85&calm=24&lens=130&lensReach=120&ripple=120&rippleReach=120'
  const expectedFolio = normalize(IDENTITIES.folio.values)
  for (const mode of THEMES) {
    const oldLink = `#kit?v=2&theme=${mode}&${oldFolioParams}`
    const decoded = decode(oldLink)
    assert.equal(decoded.theme, mode)
    assert.deepEqual(decoded.design, expectedFolio, `v2 Folio link (${mode}) reproduces Folio verbatim`)
    assert.equal(decoded.design.displayFace, 'serif')
    assert.equal(decoded.design.displayWeight, 400)
    assert.equal(decoded.design.button, 25)
    const opened = open(oldLink, memory())
    assert.deepEqual(opened.edits, expectedFolio)
    assert.equal(opened.theme, mode)
    const outCss = css(opened.edits)
    assert.ok(outCss.includes("--mb-display: 'Instrument Serif', serif;"))
    assert.ok(outCss.includes('--mb-display-weight: 400;'))
    assert.ok(outCss.includes('--mb-pill-radius: 9999px;'))
    // Re-sharing produces a v3 link with explicit serif/pill deltas that reopens identically.
    const reencoded = encode(opened.edits, opened.view, mode)
    assert.match(reencoded, /^#kit\?v=3&/)
    assert.match(reencoded, /displayFace=serif/)
    assert.match(reencoded, /displayWeight=400/)
    assert.match(reencoded, /button=25/)
    assert.deepEqual(decode(reencoded), { design: expectedFolio, view: null, theme: mode })
  }

  // Exact Instrument share link copied before the neutral :root change also reproduces verbatim.
  const oldInstrument = '#kit?v=2&theme=dark&canvasL=E8ECF0&canvasD=0A0D12&surfaceL=F4F6F9&surfaceD=111620&textL=11161D&textD=E6ECF5&accentL=0B63B8&accentD=5EB5FF&lineL=11161D&lineD=E6ECF5&lineAlphaL=22&lineAlphaD=18&displayFace=sans&displaySize=95&displayWeight=600&displayLeading=100&displayTracking=-24&bodySize=95&bodyLeading=145&metaWeight=500&metaLeading=140&metaTracking=20&measure=76&margin=85&gap=80&pad=14&row=40&radius=2&stroke=1.5&button=2&press=6&timing=120&stiffness=720&damping=54&form=caustics&cell=4.5&dot=55&speed=85&balance=-10&intensity=90&lens=140&lensReach=110&ripple=150&rippleReach=110'
  assert.deepEqual(decode(oldInstrument), { design: normalize(IDENTITIES.instrument.values), view: null, theme: 'dark' })

  // A shared v2 default + theme link preserves the v2 base it was copied from, while v3 default + theme stays neutral.
  assert.deepEqual(open('#kit?v=2&theme=dark', memory()).edits, V2_DEFAULTS)
  assert.deepEqual(open('#kit?v=3&theme=dark', memory()).edits, DEFAULTS)

  // A pre-neutral v2 localStorage session with untouched house colors rebases onto neutral DEFAULTS while keeping Folio colors intact.
  const untouchedV2 = memory({ [STORE_KEY]: JSON.stringify({ v: 2, view: 'studio', start: V2_DEFAULTS, edits: { ...V2_DEFAULTS, radius: 6 }, base: {} }) })
  const rebased = open('#kit', untouchedV2)
  assert.equal(rebased.edits.canvasL, DEFAULTS.canvasL)
  assert.equal(rebased.edits.radius, 6)
  const savedFolioV2 = memory({ [STORE_KEY]: JSON.stringify({ v: 2, view: 'studio', start: V2_DEFAULTS, edits: expectedFolio, base: {} }) })
  assert.deepEqual(open('#kit', savedFolioV2).edits, expectedFolio)
})
