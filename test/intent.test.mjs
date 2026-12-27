import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'

const root = new URL('../', import.meta.url)
const read = path => readFileSync(new URL(path, root), 'utf8')
const files = dir => readdirSync(new URL(dir, root), { withFileTypes: true })
  .filter(entry => entry.isFile()).map(entry => entry.name)

// This repository uses the flat subset of TOML with double-quoted strings
// and single-line arrays. Reject duplicate keys instead of shadowing them.
function fields(source, keys) {
  const values = {}
  for (const line of source.trim().split('\n')) {
    const [, name, value] = /^([a-z]+) = (.+)$/.exec(line) || []
    assert.ok(keys.includes(name) && !(name in values), line)
    values[name] = JSON.parse(value)
  }
  assert.deepEqual(Object.keys(values).sort(), keys.sort())
  return values
}

test('the design contract ships separately and each project order has a trigger and evidence', () => {
  for (const path of ['context.md', 'people.md', 'DESIGN.md', 'automations.toml']) assert.ok(!existsSync(new URL(path, root)), path)
  assert.match(read('intent/design/DESIGN.md'), /^# Manaburn$/m)
  const { packs } = fields(read('automations/packs.toml'), ['packs'])
  assert.deepEqual(packs, ['foundations', 'craft'])
  const orders = files('automations').filter(name => name !== 'packs.toml')
  assert.ok(orders.length)
  for (const name of orders) {
    assert.match(name, /^[a-z0-9-]+\.toml$/)
    const order = fields(read('automations/' + name), ['trigger', 'action', 'fence', 'proof'])
    assert.match(order.trigger, /^(release|promise|error|broken|surplus|pre-stage)$/)
    for (const value of Object.values(order)) assert.ok(value.trim(), name)
  }
})

test('scheduled walks cover every numbered promise and reference only current IDs', () => {
  const promises = new Set(), walked = new Set()
  for (const file of files('intent')) {
    assert.match(file, /^[a-z0-9-]+\.md$/)
    const source = read('intent/' + file)
    assert.match(source, /^# .+\n\n1\. \S/)
    assert.doesNotMatch(source, /^## /m)
    for (const [, number] of source.matchAll(/^([1-9]\d{0,3})\. \S/gm)) {
      const id = file.slice(0, -3) + '/' + number
      assert.ok(!promises.has(id), id)
      promises.add(id)
    }
  }
  for (const file of files('automations/simulacra')) {
    assert.match(file, /^[a-z0-9-]+\.md$/)
    const walk = read('automations/simulacra/' + file)
    const [header, body] = walk.split('\n+++\n')
    assert.ok(header.startsWith('+++\n') && body, file)
    const [visitor, observer, extra] = body.split('\n## Observer\n')
    assert.match(visitor.trim(), /^# \S[^\n]*\n\s*\S/, file + ' needs a title and visitor brief')
    assert.ok(observer?.trim() && extra === undefined, file + ' needs one observer section')
    const { schedule, verifies, device } = fields(header.slice(4), ['schedule', 'device', 'verifies'])
    assert.ok(['daily', 'every-2d', 'weekly'].includes(schedule) && device.trim(), file)
    assert.ok(Array.isArray(verifies) && verifies.length && verifies.length === new Set(verifies).size, file)
    for (const id of verifies) {
      assert.ok(promises.has(id), file + ' refers to ' + id)
      walked.add(id)
    }
  }
  assert.ok(promises.size)
  assert.deepEqual([...promises].filter(id => !walked.has(id)), [])
})
