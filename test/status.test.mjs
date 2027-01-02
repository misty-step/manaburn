import assert from 'node:assert/strict'
import { test } from 'node:test'
import { semanticStatus, ICONS } from '@misty-step/manaburn'
import { semanticStatus as direct } from '@misty-step/manaburn/status.mjs'

test('lifecycle words map to one canonical tone at both entry points', () => {
  assert.equal(semanticStatus, direct)
  const words = {
    live: 'live running active streaming building',
    good: 'done landed shipped passed verified healthy merged ok good',
    warn: 'queued waiting review needs-you warn at-risk paused',
    bad: 'blocked failed bounced down error rejected bad',
    quiet: 'draft idle pending skipped quiet',
  }
  for (const [expected, list] of Object.entries(words)) {
    for (const word of list.split(' ')) assert.equal(semanticStatus(word), expected, word)
  }
  assert.equal(semanticStatus(' Needs YOU '), 'warn')
  assert.equal(semanticStatus('AT_RISK'), 'warn')
  assert.equal(semanticStatus('pending', ' LIVE '), 'live')
  assert.equal(semanticStatus('blocked', 'ok'), 'good')
  assert.equal(semanticStatus('failed', 'constructor'), 'bad')
  assert.equal(semanticStatus('done', 'quiet'), 'quiet')
  for (const unknown of [null, undefined, '', 0, {}, 'inactive', '__proto__']) {
    assert.equal(semanticStatus(unknown), 'quiet')
  }
})

test('the cockpit vocabulary is drawn, and every stroked icon uses the same grid weight', () => {
  for (const name of ['fleet', 'trace', 'status-live', 'scry', 'capture', 'eval', 'shield', 'radar-off', 'grid']) {
    assert.ok(ICONS[name]?.length, name)
  }
  for (const [name, parts] of Object.entries(ICONS)) {
    for (const [, attrs] of parts) {
      if (attrs.stroke === 'currentColor') assert.equal(attrs['stroke-width'], '1.5', name)
    }
  }
})
