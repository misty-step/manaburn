import { assert, choice, expect, host, test, type Choice } from '@anomaly/tear/mbt'
import { DEFAULT_SPRING, FLOW_STATUSES, createFlowMachine, createSegmentState } from '../src/motion.mjs'

type Act =
  | { op: 'segSelect'; idx: number; reduced: boolean }
  | { op: 'segStep'; dt: number }
  | { op: 'segSettle' }
  | { op: 'segResize'; widths: number[] }
  | { op: 'segSpring'; k: number; zeta: number }
  | { op: 'flowBegin'; label: string }
  | { op: 'flowSucceed'; stale: boolean }
  | { op: 'flowFail'; stale: boolean }
  | { op: 'flowEmpty'; direct: boolean }
  | { op: 'flowCancel' }
  | { op: 'flowRecover' }
  | { op: 'flowReset' }

interface MotionApp {
  seg: ReturnType<typeof createSegmentState>
  flow: ReturnType<typeof createFlowMachine>
  staleGens: number[]
  lastCommittedGen: number
}

interface Snap {
  seg: ReturnType<ReturnType<typeof createSegmentState>['inspect']>
  flow: ReturnType<ReturnType<typeof createFlowMachine>['snapshot']>
}

interface Reply {
  op: Act['op']
  committed?: boolean
  gen?: number
  stale?: boolean
  statusBefore?: string
}

interface State {
  lastSegIdx: number
  lastGen: number
}

const makeBounds = (widths: number[]) => {
  let left = 0
  return widths.map((width) => {
    const item = { left, width }
    left += width
    return item
  })
}

const motionHost = host<MotionApp, Act, Reply, Snap>({
  open: () => ({
    seg: createSegmentState(makeBounds([88, 92, 96]), DEFAULT_SPRING, 0),
    flow: createFlowMachine(),
    staleGens: [],
    lastCommittedGen: 0,
  }),
  act(app, a) {
    const statusBefore = app.flow.snapshot().status
    switch (a.op) {
      case 'segSelect':
        app.seg.select(a.idx, { reduced: a.reduced })
        return { op: a.op }
      case 'segStep':
        app.seg.step(a.dt)
        return { op: a.op }
      case 'segSettle':
        for (let i = 0; i < 240 && !app.seg.inspect().settled; i++) app.seg.step(1 / 60)
        return { op: a.op }
      case 'segResize':
        app.seg.resize(makeBounds(a.widths))
        return { op: a.op }
      case 'segSpring':
        app.seg.setSpring({ leadingK: a.k, trailingK: Math.round(a.k / 2), dampingRatio: a.zeta })
        return { op: a.op }
      case 'flowBegin': {
        const prev = app.flow.snapshot().gen
        if (prev > 0) app.staleGens.push(prev)
        const { gen } = app.flow.begin(a.label)
        app.lastCommittedGen = gen
        return { op: a.op, gen }
      }
      case 'flowSucceed': {
        const cur = app.flow.snapshot().gen
        const token = a.stale ? (app.staleGens[0] ?? Math.max(0, cur - 1)) : cur
        const isStale = token !== cur
        const committed = app.flow.succeed(token, 'ok')
        return { op: a.op, committed, stale: isStale, statusBefore }
      }
      case 'flowFail': {
        const cur = app.flow.snapshot().gen
        const token = a.stale ? (app.staleGens[0] ?? Math.max(0, cur - 1)) : cur
        const isStale = token !== cur
        const committed = app.flow.fail(token, 'timeout')
        return { op: a.op, committed, stale: isStale, statusBefore }
      }
      case 'flowEmpty': {
        const cur = app.flow.snapshot().gen
        const token = a.direct ? null : cur
        const committed = app.flow.empty(token, 'empty')
        return { op: a.op, committed, statusBefore }
      }
      case 'flowCancel': {
        const cur = app.flow.snapshot().gen
        if (cur > 0) app.staleGens.push(cur)
        const committed = app.flow.cancel('cancelled')
        return { op: a.op, committed, statusBefore }
      }
      case 'flowRecover': {
        const cur = app.flow.snapshot().gen
        if (cur > 0) app.staleGens.push(cur)
        app.flow.recover('idle')
        return { op: a.op, statusBefore }
      }
      case 'flowReset': {
        const cur = app.flow.snapshot().gen
        if (cur > 0) app.staleGens.push(cur)
        app.flow.reset()
        return { op: a.op, statusBefore }
      }
    }
  },
  observe: (app) => ({
    seg: app.seg.inspect(),
    flow: app.flow.snapshot(),
  }),
})

export default test<Act, State, { motion: typeof motionHost }>({
  id: 'motion-interruptible',
  maxSteps: 20,
  concurrency: 2,
  hosts: { motion: motionHost },
  state: () => ({ lastSegIdx: 0, lastGen: 0 }),
  choices(): Choice<Act>[] {
    return [
      choice<Act>({ op: 'segSelect', idx: 0, reduced: false }, 2),
      choice<Act>({ op: 'segSelect', idx: 1, reduced: false }, 2),
      choice<Act>({ op: 'segSelect', idx: 2, reduced: false }, 2),
      choice<Act>({ op: 'segSelect', idx: 2, reduced: true }, 1),
      choice<Act>({ op: 'segStep', dt: 1 / 60 }, 3),
      choice<Act>({ op: 'segSettle' }, 2),
      choice<Act>({ op: 'segResize', widths: [72, 84, 96] }, 1),
      choice<Act>({ op: 'segSpring', k: 720, zeta: 0.54 }, 1),
      choice<Act>({ op: 'segSpring', k: 180, zeta: 1.0 }, 1),
      choice<Act>({ op: 'flowBegin', label: 'sync' }, 3),
      choice<Act>({ op: 'flowSucceed', stale: false }, 2),
      choice<Act>({ op: 'flowSucceed', stale: true }, 2),
      choice<Act>({ op: 'flowFail', stale: false }, 2),
      choice<Act>({ op: 'flowFail', stale: true }, 2),
      choice<Act>({ op: 'flowEmpty', direct: true }, 1),
      choice<Act>({ op: 'flowEmpty', direct: false }, 1),
      choice<Act>({ op: 'flowCancel' }, 2),
      choice<Act>({ op: 'flowRecover' }, 1),
      choice<Act>({ op: 'flowReset' }, 1),
    ]
  },
  act(w, a) {
    if (a.op === 'segSelect') w.state.lastSegIdx = a.idx
    w.hosts.motion.send(a)
  },
  reply(w, _sent, reply) {
    if (typeof reply.gen === 'number') {
      assert(reply.gen >= w.state.lastGen, 'flow-gen-monotonic-reply', `${reply.gen} < ${w.state.lastGen}`)
      w.state.lastGen = reply.gen
    }
    if ((reply.op === 'flowSucceed' || reply.op === 'flowFail') && reply.stale) {
      expect(reply.committed, 'flow-no-stale-commit').toEqual(false)
    }
    if ((reply.op === 'flowSucceed' || reply.op === 'flowFail') && reply.statusBefore !== 'waiting') {
      expect(reply.committed, 'flow-commit-requires-waiting').toEqual(false)
    }
  },
  check(w) {
    const { seg, flow } = w.snapshots.motion
    assert(Number.isFinite(seg.left) && Number.isFinite(seg.right) && Number.isFinite(seg.velLeft) && Number.isFinite(seg.velRight), 'segment-bounds-finite', JSON.stringify(seg))
    assert(seg.left >= 0 && seg.right >= 0 && seg.left + seg.right <= seg.trackWidth + 1e-6, 'segment-clip-ordered', JSON.stringify(seg))
    if (seg.settled) {
      assert(Math.abs(seg.left - seg.targetLeft) < 0.05 && Math.abs(seg.right - seg.targetRight) < 0.05, 'segment-settled-at-target', JSON.stringify(seg))
      expect(seg.velLeft, 'segment-settled-zero-velL').toEqual(0)
      expect(seg.velRight, 'segment-settled-zero-velR').toEqual(0)
    }
    assert(FLOW_STATUSES.includes(flow.status as (typeof FLOW_STATUSES)[number]), 'flow-valid-status', flow.status)
    expect(flow.busy, 'flow-busy-matches-waiting').toEqual(flow.status === 'waiting')
    assert(flow.gen >= w.state.lastGen, 'flow-gen-monotonic', `${flow.gen} < ${w.state.lastGen}`)
    if (flow.status === 'done') {
      const expectedFirstPass = flow.attempt === 1 && flow.failures === 0 && flow.interrupted === 0
      expect(flow.firstPass, 'flow-first-pass-honest').toEqual(expectedFirstPass)
    } else {
      expect(flow.firstPass, 'flow-first-pass-only-when-done').toEqual(false)
    }
    if (flow.status === 'error') {
      assert(flow.lastError.length > 0, 'flow-error-preserves-message', JSON.stringify(flow))
    }
  },
})
