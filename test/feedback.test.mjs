import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

test('native feedback is opt-in and never changes the reduced-motion baseline', () => {
  const css = readFileSync(new URL('../src/feedback.css', import.meta.url), 'utf8')
  const media = css.indexOf('@media (prefers-reduced-motion: no-preference)')
  assert.ok(media > 0)
  assert.doesNotMatch(css.slice(0, media), /transition:|animation:|scale:|translate:/)
  assert.match(css, /\.mb-feedback/)
  assert.match(css, /@supports .*selector\(details::details-content\)/)
  assert.doesNotMatch(css, /transition: all|pointer-events: none/)
  assert.equal(readFileSync(new URL(import.meta.resolve('@misty-step/umber-gable/feedback.css')), 'utf8'), css)
})
