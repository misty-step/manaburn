import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

test('native feedback is opt-in, deduplicates option focus, and preserves the reduced-motion baseline', () => {
  const css = readFileSync(new URL('../src/feedback.css', import.meta.url), 'utf8')
  const media = css.indexOf('@media (prefers-reduced-motion: no-preference)')
  assert.ok(media > 0)
  const baseline = css.slice(0, media)
  assert.doesNotMatch(baseline, /transition:|animation:|scale:|translate:/)
  assert.match(baseline, /\.mb-option.*\.ug-option.*:has\(:focus-visible\)\s+input:focus-visible/)
  assert.match(css, /\.mb-feedback/)
  assert.match(css, /:not\(\.mb-pill, \.mb-lift, \.ug-pill, \.ug-lift, \[role="tab"\]\)/)
  assert.match(css, /dialog:not\(\.mb-dialog, \.ug-dialog\)/)
  assert.match(css, /@supports .*selector\(details::details-content\)/)
  assert.doesNotMatch(css, /transition: all|pointer-events: none/)
  assert.equal(readFileSync(new URL(import.meta.resolve('@misty-step/manaburn/feedback.css')), 'utf8'), css)

  const studioHtml = readFileSync(new URL('../kit/index.html', import.meta.url), 'utf8')
  assert.doesNotMatch(studioHtml, /feedback\.css|mb-feedback/, 'Studio must not load opt-in feedback.css')
})
