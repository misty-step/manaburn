import { assert, choice, expect, host, test, type Choice } from '@anomaly/tear/mbt'
import { FIELD_DEFAULTS, FIELD_FORMS, mountField } from '../src/field.mjs'

type Act =
  | { op: 'setForm'; form: string; origin: boolean }
  | { op: 'setTheme'; theme: 'light' | 'dark'; origin: boolean }
  | { op: 'tune'; cell: number; dot: number; count: number; speed: number; balance: number }
  | { op: 'pointer'; x: number; y: number }
  | { op: 'poke'; x: number; y: number }
  | { op: 'leave' }
  | { op: 'pause'; on: boolean }
  | { op: 'reduced'; on: boolean }
  | { op: 'viewport'; phone: boolean }
  | { op: 'tick'; ms: number }
  | { op: 'settle' }

interface Snap {
  form: string
  formIndex: number
  targetForm: string
  palette: 'light' | 'dark'
  targetPalette: 'light' | 'dark'
  formFollows: boolean
  waves: number
  ripples: number
  energy: number
  reduced: boolean
  paused: boolean
  width: number
  height: number
  sub: number
  pendingRafs: number
  uBase: number[] | null
  uCount: number | null
  uDot: number | null
  uSub: number | null
  uE: number | null
  uCalm: number[] | null
  phone: boolean
}

interface Harness {
  field: ReturnType<typeof mountField>
  motion: EventTarget & { matches: boolean }
  uniforms: Map<string, unknown>
  pending: Map<number, (t: number) => void>
  box: { clientWidth: number; clientHeight: number }
  phone: boolean
  triggerResize: () => void
  now: number
  step: (ms: number) => void
  destroy: () => void
}

interface State {
  everSetForm: boolean
  roundForms: string[]
  roundPals: ('light' | 'dark')[]
  lastCommittedForm: string
  lastCommittedPal: 'light' | 'dark'
}

function createHarness(): Harness {
  const doc = new EventTarget() as EventTarget & { hidden: boolean }
  doc.hidden = false
  const motion = Object.assign(new EventTarget(), { matches: false })
  const win = { devicePixelRatio: 1, matchMedia: () => motion }
  let resizeCb = () => {}
  class FakeResizeObserver {
    constructor(fn: () => void) { resizeCb = fn }
    observe() {}
    disconnect() {}
  }
  let id = 0
  let now = 100
  const pending = new Map<number, (t: number) => void>()
  const orig = {
    document: globalThis.document,
    window: globalThis.window,
    ResizeObserver: globalThis.ResizeObserver,
    requestAnimationFrame: globalThis.requestAnimationFrame,
    cancelAnimationFrame: globalThis.cancelAnimationFrame,
    perfNow: performance.now,
  }
  Object.defineProperty(globalThis, 'document', { configurable: true, value: doc })
  Object.defineProperty(globalThis, 'window', { configurable: true, value: win })
  Object.defineProperty(globalThis, 'ResizeObserver', { configurable: true, value: FakeResizeObserver })
  Object.defineProperty(globalThis, 'requestAnimationFrame', {
    configurable: true,
    value: (fn: (t: number) => void) => { pending.set(++id, fn); return id },
  })
  Object.defineProperty(globalThis, 'cancelAnimationFrame', {
    configurable: true,
    value: (k: number) => { pending.delete(k) },
  })
  performance.now = () => now

  const uniforms = new Map<string, unknown>()
  const gl = new Proxy({
    getShaderParameter: () => true,
    getProgramParameter: () => true,
    getUniformLocation: (_: unknown, name: string) => name,
    uniform1f: (name: string, v: number) => uniforms.set(name, v),
    uniform2f: (name: string, a: number, b: number) => uniforms.set(name, [a, b]),
    uniform2fv: (name: string, v: number[]) => uniforms.set(name, [...v]),
    uniform3fv: (name: string, v: number[]) => uniforms.set(name, [...v]),
    uniform4fv: (name: string, v: number[]) => uniforms.set(name, [...v]),
  }, { get: (target, prop) => (target as Record<string | symbol, unknown>)[prop] ?? (() => {}) })

  const classes = new Set<string>()
  const canvas = Object.assign(new EventTarget(), {
    width: 0,
    height: 0,
    getContext: () => gl,
    classList: {
      add: (v: string) => classes.add(v),
      contains: (v: string) => classes.has(v),
      remove: (v: string) => classes.delete(v),
    },
  })
  const box = { clientWidth: 960, clientHeight: 720 }
  let phone = false
  const calmEl = {
    getBoundingClientRect: () => (phone
      ? { left: 22, right: 368, top: 225, bottom: 485 }
      : { left: 260, right: 700, top: 140, bottom: 380 }),
  }
  const field = mountField(box, canvas, 'light', () => calmEl)

  const step = (ms: number) => {
    now += ms
    const frames = [...pending.values()]
    pending.clear()
    for (const fn of frames) fn(now)
  }
  step(16)

  return {
    field,
    motion,
    uniforms,
    pending,
    box,
    get phone() { return phone },
    set phone(v: boolean) { phone = v },
    triggerResize: () => resizeCb(),
    get now() { return now },
    step,
    destroy() {
      field.destroy()
      performance.now = orig.perfNow
      for (const [k, v] of Object.entries(orig)) {
        if (k === 'perfNow') continue
        if (v === undefined) delete (globalThis as Record<string, unknown>)[k]
        else Object.defineProperty(globalThis, k, { configurable: true, value: v })
      }
    },
  }
}

const fieldHost = host<Harness, Act, Snap, Snap>({
  open: () => createHarness(),
  act(h, a) {
    switch (a.op) {
      case 'setForm':
        h.field.setForm(a.form, a.origin ? [300, 200] : null)
        break
      case 'setTheme':
        h.field.setTheme(a.theme, a.origin ? [600, 100] : null)
        break
      case 'tune':
        h.field.tune({ cell: a.cell, dot: a.dot, count: a.count, speed: a.speed, balance: a.balance })
        break
      case 'pointer':
        h.field.pointer(a.x, a.y)
        break
      case 'poke':
        h.field.poke(a.x, a.y)
        break
      case 'leave':
        h.field.leave()
        break
      case 'pause':
        h.field.pause(a.on)
        break
      case 'reduced':
        h.motion.matches = a.on
        h.motion.dispatchEvent(Object.assign(new Event('change'), { matches: a.on }))
        break
      case 'viewport':
        h.phone = a.phone
        h.box.clientWidth = a.phone ? 390 : 960
        h.box.clientHeight = a.phone ? 844 : 720
        h.triggerResize()
        break
      case 'tick':
        h.step(a.ms)
        break
      case 'settle':
        for (let i = 0; i < 40; i++) h.step(40)
        break
    }
    if (a.op !== 'tick' && a.op !== 'settle') h.step(16)
    return observeHarness(h)
  },
  observe: (h) => observeHarness(h),
  close: (h) => h.destroy(),
})

function observeHarness(h: Harness): Snap {
  const s = h.field.inspect()
  return {
    form: s.form,
    formIndex: s.formIndex,
    targetForm: s.targetForm,
    palette: s.palette,
    targetPalette: s.targetPalette,
    formFollows: s.formFollows,
    waves: s.waves,
    ripples: s.ripples,
    energy: s.energy,
    reduced: s.reduced,
    paused: s.paused,
    width: s.width,
    height: s.height,
    sub: s.sub,
    pendingRafs: h.pending.size,
    uBase: (h.uniforms.get('uBase') as number[] | undefined) ?? null,
    uCount: (h.uniforms.get('uCount') as number | undefined) ?? null,
    uDot: (h.uniforms.get('uDot') as number | undefined) ?? null,
    uSub: (h.uniforms.get('uSub') as number | undefined) ?? null,
    uE: (h.uniforms.get('uE') as number | undefined) ?? null,
    uCalm: (h.uniforms.get('uCalm') as number[] | undefined) ?? null,
    phone: h.phone,
  }
}

export default test<Act, State, { field: typeof fieldHost }>({
  id: 'field-state',
  maxSteps: 18,
  concurrency: 2,
  hosts: { field: fieldHost },
  state: () => ({
    everSetForm: false,
    roundForms: [],
    roundPals: [],
    lastCommittedForm: 'organic',
    lastCommittedPal: 'light',
  }),
  choices(): Choice<Act>[] {
    return [
      choice<Act>({ op: 'setForm', form: 'organic', origin: true }, 3),
      choice<Act>({ op: 'setForm', form: 'currents', origin: true }, 3),
      choice<Act>({ op: 'setForm', form: 'caustics', origin: true }, 3),
      choice<Act>({ op: 'setForm', form: 'currents', origin: false }, 1),
      choice<Act>({ op: 'setTheme', theme: 'dark', origin: true }, 2),
      choice<Act>({ op: 'setTheme', theme: 'light', origin: true }, 2),
      choice<Act>({ op: 'tune', cell: 2.5, dot: 0.65, count: 8, speed: 1.4, balance: 0.4 }, 1),
      choice<Act>({ op: 'tune', cell: 3, dot: FIELD_DEFAULTS.dot, count: FIELD_DEFAULTS.count, speed: FIELD_DEFAULTS.speed, balance: 0 }, 1),
      choice<Act>({ op: 'tune', cell: 6, dot: 1, count: 3, speed: 0, balance: -0.5 }, 1),
      choice<Act>({ op: 'pointer', x: 240, y: 180 }, 2),
      choice<Act>({ op: 'pointer', x: 540, y: 310 }, 2),
      choice<Act>({ op: 'poke', x: 420, y: 260 }, 2),
      choice<Act>({ op: 'leave' }, 1),
      choice<Act>({ op: 'pause', on: true }, 1),
      choice<Act>({ op: 'pause', on: false }, 1),
      choice<Act>({ op: 'reduced', on: true }, 1),
      choice<Act>({ op: 'reduced', on: false }, 2),
      choice<Act>({ op: 'viewport', phone: true }, 2),
      choice<Act>({ op: 'viewport', phone: false }, 1),
      choice<Act>({ op: 'tick', ms: 250 }, 3),
      choice<Act>({ op: 'settle' }, 2),
    ]
  },
  act(w, a) {
    if (a.op === 'setForm') {
      w.state.everSetForm = true
      w.state.roundForms.push(a.form)
    } else if (a.op === 'setTheme') {
      w.state.roundPals.push(a.theme)
    }
    w.hosts.field.send(a)
  },
  reply(w, sent, reply) {
    w.state.lastCommittedForm = reply.targetForm
    w.state.lastCommittedPal = reply.targetPalette
    if (sent.action.op === 'settle') {
      expect(reply.waves, 'settle-clears-waves').toEqual(0)
      expect(reply.form, 'settle-matches-target-form').toEqual(reply.targetForm)
      expect(reply.palette, 'settle-matches-target-palette').toEqual(reply.targetPalette)
    }
    if (sent.action.op === 'setForm' && w.state.roundForms.length === 1) {
      expect(reply.targetForm, 'single-form-intent').toEqual(sent.action.form)
    }
    w.state.roundForms = []
    w.state.roundPals = []
  },
  check(w) {
    const s = w.snapshots.field
    expect(FIELD_FORMS.length, 'three-living-fields').toEqual(3)
    assert(FIELD_FORMS.includes(s.form as (typeof FIELD_FORMS)[number]), 'valid-form', `unexpected form ${s.form}`)
    assert(FIELD_FORMS.includes(s.targetForm as (typeof FIELD_FORMS)[number]), 'valid-target-form', `unexpected targetForm ${s.targetForm}`)
    assert(s.palette === 'light' || s.palette === 'dark', 'valid-palette', `unexpected palette ${s.palette}`)
    assert(s.waves >= 0 && s.waves <= 2, 'bounded-waves', `waves=${s.waves}`)
    assert(s.ripples >= 0 && s.ripples <= 4, 'bounded-ripples', `ripples=${s.ripples}`)
    assert(Number.isFinite(s.energy) && s.energy >= 0 && s.energy <= 1, 'bounded-energy', `energy=${s.energy}`)
    expect(s.targetForm, 'latest-form-intent').toEqual(w.state.lastCommittedForm)
    expect(s.targetPalette, 'latest-palette-intent').toEqual(w.state.lastCommittedPal)
    if (w.state.everSetForm) {
      expect(s.formFollows, 'form-independent-after-setForm').toEqual(false)
    } else {
      expect(s.targetForm, 'default-form-follows-palette').toEqual(s.targetPalette === 'dark' ? 'caustics' : 'organic')
    }
    if (s.waves === 0) {
      expect(s.form, 'settled-form-matches-target').toEqual(s.targetForm)
      expect(s.palette, 'settled-palette-matches-target').toEqual(s.targetPalette)
      expect(s.uBase, 'uniform-base-matches-settled').toEqual([s.formIndex, s.palette === 'dark' ? 1 : 0])
    }
    if (s.reduced) {
      expect(s.waves, 'reduced-motion-no-waves').toEqual(0)
      expect(s.ripples, 'reduced-motion-no-ripples').toEqual(0)
      expect(s.pendingRafs, 'reduced-motion-no-raf').toEqual(0)
      expect(s.uE, 'reduced-motion-zero-energy').toEqual(0)
    }
    assert(s.sub >= 1 && s.width > 0 && s.width % s.sub === 0, 'subcell-alignment', `w=${s.width} sub=${s.sub}`)
    if (s.phone && s.uCalm) {
      assert(s.uCalm[0] > 0, 'phone-calm-leaves-left-margin', JSON.stringify(s.uCalm))
      assert(s.uCalm[1] > 0.35 && s.uCalm[3] < 0.76, 'phone-calm-leaves-top-and-bottom-field', JSON.stringify(s.uCalm))
    }
    if (s.uCount !== null) assert(s.uCount >= 0 && s.uCount <= 10, 'count-clamped', `uCount=${s.uCount}`)
    if (s.uDot !== null) assert(s.uDot >= 0.2 && s.uDot <= 1, 'dot-clamped', `uDot=${s.uDot}`)
  },
})
