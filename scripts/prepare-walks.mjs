// Rehearse the host's project entry without connecting a driver or using live state.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const [catalogPath] = process.argv.slice(2)
if (!catalogPath || catalogPath === '-') {
  console.error('Supply the trusted Supercortex Git checkout containing packs/foundations/automations/.')
  process.exit(1)
}
const repo = realpathSync(fileURLToPath(new URL('../', import.meta.url)))
const catalog = realpathSync(catalogPath)
const project = 'manaburn'
const hands = (args, input) => execFileSync('hands', args, { encoding: 'utf8', input })
const plan = JSON.parse(hands(['inspect', repo, catalog]))
assert.ok(plan.packs.includes('foundations'), 'Manaburn must select Foundations')
assert.deepEqual(plan.unwalked, [], 'Unassigned promises')
const walks = plan.rules.filter(rule => rule.id.startsWith('walk-'))
assert.ok(walks.length, 'No scheduled walks')

const dir = mkdtempSync(join(tmpdir(), 'manaburn-walks-'))
try {
  const state = join(dir, 'state')
  const read = () => JSON.parse(readFileSync(state, 'utf8'))
  const sync = () => hands(['sync', state, repo, project, catalog])
  sync()
  const original = read().orders
  sync()
  let snapshot = read()
  assert.deepEqual(snapshot.orders, original, 'Repeat sync changed standing orders')
  assert.deepEqual(snapshot.orders.map(order => order.rule), plan.rules, 'Synced rules differ from inspection')

  // Two weeks cover whole periods for all three schedules. Replay each tick
  // at the same civil time to catch duplicate work after a restart.
  const start = snapshot.now
  const civil = original.find(order => order.rule.id === walks[0].id).through
  for (let day = 1; day <= 14; day++) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const tick = { op: 'tick', seq: snapshot.seq + 1, now: start + day * 86400, civil: civil + day * 1440 }
      hands(['step', state], JSON.stringify(tick))
      snapshot = read()
    }
  }
  let visits = 0
  for (const walk of walks) {
    const jobs = snapshot.fleet.jobs.filter(job => job.project === project && job.order === walk.id)
    const days = { daily: 1, 'every-2d': 2, weekly: 7 }[walk.trigger]
    assert.equal(jobs.length, 14 / days, `Wrong visit count for ${walk.id}`)
    visits += jobs.length
    assert.ok(walk.observer.trim(), walk.id)
    for (const [i, job] of jobs.entries()) {
      if (i) assert.equal(job.since - jobs[i - 1].since, days * 86400, `Wrong interval for ${walk.id}`)
      assert.ok(!job.cancelled && job.brief.includes(walk.says), `Missing visitor task for ${walk.id}`)
      assert.ok(!job.brief.includes(walk.observer.trim()), `Observer notes in ${walk.id} visitor task`)
    }
  }
  console.error(`Rehearsed ${visits} visits across ${walks.length} walks covering ${plan.promises.length} promises. No live changes.`)
} finally {
  rmSync(dir, { recursive: true, force: true })
}

console.log(JSON.stringify({ project, repo, catalog, paying: false }))
