import assert from 'node:assert/strict'
import { test } from 'node:test'
import { counts, inbox, reduceInbox, visible } from '../kit/tune/jobs.mjs'

const ids = (state) => visible(state).map((job) => job.id)

test('Needs me shows new and stopped jobs; All shows every job; switching back works', () => {
  let s = inbox()
  assert.equal(s.filter, 'mine')
  assert.deepEqual(ids(s), [1, 3, 4])
  s = reduceInbox(s, { type: 'filter', filter: 'all' })
  assert.deepEqual(ids(s), [1, 2, 3, 4, 5, 6])
  s = reduceInbox(s, { type: 'filter', filter: 'mine' })
  assert.deepEqual(ids(s), [1, 3, 4])
  assert.equal(reduceInbox(s, { type: 'filter', filter: 'bogus' }), s)
})

test('actions move jobs through their states and the counts follow', () => {
  let s = inbox()
  assert.deepEqual(counts(s), { mine: 3, all: 6 })
  s = reduceInbox(s, { type: 'act', id: 1 })
  s = reduceInbox(s, { type: 'act', id: 3 })
  assert.equal(s.jobs.find((j) => j.id === 3).status, 'bench')
  assert.equal(reduceInbox(s, { type: 'act', id: 3 }), s, 'a job on the bench has no action')
  s = reduceInbox(s, { type: 'act', id: 4 })
  assert.deepEqual(ids(s), [], 'nothing needs me')
  assert.deepEqual(counts(s), { mine: 0, all: 6 })
  s = reduceInbox(s, { type: 'filter', filter: 'all' })
  assert.equal(ids(s).length, 6, 'Show all jobs reveals everything')
  s = reduceInbox(s, { type: 'act', id: 5 })
  assert.deepEqual(counts(s), { mine: 0, all: 5 })
  assert.ok(!ids(s).includes(5), 'collected jobs leave the list')
  s = reduceInbox(s, { type: 'filter', filter: 'mine' })
  assert.deepEqual(ids(s), [])
  assert.equal(inbox().jobs[0].status, 'new', 'each inbox starts fresh')
})
