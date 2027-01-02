import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { contrast, mix } from '../src/color.mjs'
import { ICONS, ICON_NAMES, createIcon } from '../src/icons.mjs'
import { PAIR_MIX, STATUS } from '../src/palette.mjs'
import {
  STATUS_GLYPHS,
  STATUS_TONES,
  createStatusBadge,
  createStatusRow,
  semanticStatus,
} from '../src/status.mjs'
import * as kit from '@misty-step/manaburn'

const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8')
const tokens = JSON.parse(read('src/tokens.json'))

test('semanticStatus normalizes all canonical studio and app lifecycle verbs cleanly', () => {
  assert.deepEqual(STATUS_TONES, ['live', 'good', 'warn', 'bad', 'quiet'])
  assert.equal(kit.semanticStatus, semanticStatus)
  assert.equal(kit.createStatusBadge, createStatusBadge)
  assert.equal(kit.createStatusRow, createStatusRow)

  const cases = [
    ['live', ['live', 'running', 'active', 'streaming', 'building'], 'mb-badge mb-badge-live', '●'],
    ['good', ['done', 'landed', 'shipped', 'passed', 'verified', 'healthy', 'merged'], 'mb-badge mb-badge-ok', '✓'],
    ['warn', ['queued', 'waiting', 'review', 'needs-you', 'warn', 'at-risk', 'paused'], 'mb-badge mb-badge-warn', '◆'],
    ['bad', ['blocked', 'failed', 'bounced', 'down', 'error', 'rejected'], 'mb-badge mb-badge-bad', '✕'],
    ['quiet', ['draft', 'idle', 'pending', 'skipped'], 'mb-badge mb-badge-quiet', '◌'],
  ]
  for (const [tone, verbs, badgeClass, glyph] of cases) {
    assert.equal(STATUS_GLYPHS[tone], glyph)
    for (const verb of verbs) {
      const res = semanticStatus(verb)
      assert.equal(res.tone, tone, verb)
      assert.equal(res.dataTone, tone, verb)
      assert.equal(res.badgeClass, badgeClass, verb)
      assert.equal(res.glyph, glyph, verb)
      assert.doesNotMatch(res.label, /_/, `no raw snake_case leak for ${verb}`)
    }
  }

  // Separator normalization & no snake_case leak
  assert.equal(semanticStatus('NEEDS_YOU').tone, 'warn')
  assert.equal(semanticStatus('NEEDS_YOU').label, 'Needs you')
  assert.equal(semanticStatus('at_risk').tone, 'warn')
  assert.equal(semanticStatus('at_risk').label, 'At risk')

  // Explicit tone overrides inferred verb tone (including ok -> good alias)
  assert.equal(semanticStatus('queued', 'bad').tone, 'bad')
  assert.equal(semanticStatus('queued', 'bad').glyph, '✕')
  assert.equal(semanticStatus('custom check', 'ok').tone, 'good')
  assert.equal(semanticStatus('custom check', 'ok').badgeClass, 'mb-badge mb-badge-ok')

  // Unknown and empty values fall back calmly to quiet
  assert.equal(semanticStatus('unmapped-label').tone, 'quiet')
  assert.equal(semanticStatus('unmapped-label').label, 'Unmapped label')
  assert.equal(semanticStatus('').tone, 'quiet')
  assert.equal(semanticStatus('').label, 'Idle')
})

test('createStatusBadge and createStatusRow build strict-CSP semantic markup with geometric glyphs', () => {
  const doc = {
    createElement(tag) {
      return {
        tag,
        className: '',
        dataset: {},
        attrs: {},
        children: [],
        textContent: '',
        setAttribute(k, v) { this.attrs[k] = String(v) },
        append(...items) { this.children.push(...items) },
      }
    },
  }
  const badge = createStatusBadge('needs-you', { doc })
  assert.equal(badge.className, 'mb-badge mb-badge-warn')
  assert.equal(badge.dataset.tone, 'warn')
  assert.equal(badge.children[0].className, 'mb-badge-glyph')
  assert.equal(badge.children[0].attrs['aria-hidden'], 'true')
  assert.equal(badge.children[0].textContent, '◆')
  assert.equal(badge.children[1], 'Needs you')

  const row = createStatusRow({
    title: 'Deck sensor stream',
    description: 'Live probe telemetry streaming every ten seconds with zero truncation.',
    status: 'streaming',
    meta: '10s',
    doc,
  })
  assert.equal(row.className, 'mb-rule-row')
  assert.equal(row.children[0].className, 'mb-rule-row-body')
  assert.equal(row.children[0].children[1].className, 'mb-rule-row-desc')
  assert.equal(row.children[1].className, 'mb-rule-row-rail')
  assert.equal(row.children[1].children[1].className, 'mb-badge mb-badge-live')
})

test('all five semantic status badge tones clear 4.5:1 contrast in every built-in theme (Light and Dark)', () => {
  const themes = { neutral: tokens.colors, ...tokens.palettes }
  for (const [name, register] of Object.entries(tokens.registers)) {
    if (!register?.canvas) continue
    themes[name] = { light: {}, dark: {} }
    for (const [role, value] of Object.entries(register)) {
      if (value.light) for (const mode of ['light', 'dark']) themes[name][mode][role] = value[mode]
    }
  }
  const viz = (set, name, mode) => set['viz-' + name] ?? STATUS[name][mode === 'dark' ? 1 : 0]
  for (const [name, modes] of Object.entries(themes)) {
    for (const mode of ['light', 'dark']) {
      const set = modes[mode]
      const pairs = [
        ['live', mix(set.surface, set.accent, PAIR_MIX.bg), mix(set.ink, set['accent-text'], PAIR_MIX.fg)],
        ['good', mix(set.surface, viz(set, 'positive', mode), PAIR_MIX.bg), mix(set.ink, viz(set, 'positive', mode), PAIR_MIX.fg)],
        ['warn', mix(set.surface, viz(set, 'caution', mode), PAIR_MIX.bg), mix(set.ink, viz(set, 'caution', mode), PAIR_MIX.fg)],
        ['bad', mix(set.surface, viz(set, 'danger', mode), PAIR_MIX.bg), mix(set.ink, viz(set, 'danger', mode), PAIR_MIX.fg)],
        ['quiet', set['surface-inset'], set.muted],
      ]
      for (const [tone, bg, fg] of pairs) {
        const ratio = contrast(fg, bg)
        assert.ok(ratio >= 4.5, `${name} ${mode} ${tone} badge contrast ${ratio.toFixed(2)} < 4.5`)
      }
    }
  }
})

test('primitives.css defines tinted semantic badge classes, [data-tone] glyphs and .mb-rule-row rail', () => {
  const css = read('src/primitives.css')
  for (const token of [
    '.mb-badge:is(.mb-badge-live',
    '.mb-badge:is(.mb-badge-ok',
    '.mb-badge:is(.mb-badge-warn',
    '.mb-badge:is(.mb-badge-bad',
    '.mb-badge:is(.mb-badge-quiet',
    "content: '●';",
    "content: '✓';",
    "content: '◆';",
    "content: '✕';",
    "content: '◌';",
    '.mb-rule-row {',
    'grid-template-columns: minmax(0, 1fr) auto;',
    '.mb-rule-row-desc {',
    'white-space: normal;',
  ]) {
    assert.ok(css.includes(token), `missing ${token} in src/primitives.css`)
  }
  const descRule = css.slice(css.indexOf('.mb-rule-row-desc {'), css.indexOf('}', css.indexOf('.mb-rule-row-desc {')))
  assert.doesNotMatch(descRule, /text-overflow:\s*ellipsis/, 'descriptions must never truncate with ellipsis')
})

test('audited cockpit icons exist with crisp 1.5px architectural strokes and no sparkle cliché', () => {
  const doc = { createElementNS: () => ({ setAttribute(k, v) { this[k] = v }, append() {} }) }
  for (const name of ['fleet', 'trace', 'status-live', 'scry', 'capture', 'eval', 'shield', 'radar-off', 'grid', 'model']) {
    assert.ok(ICON_NAMES.includes(name), `missing icon ${name}`)
    assert.equal(createIcon(name, { doc })['data-manaburn-icon'], name)
  }
  // model must use crisp isometric prism geometry, not a 4-point sparkle quadratic curve.
  const modelPaths = ICONS.model.map(([, attrs]) => attrs.d).join(' ')
  assert.doesNotMatch(modelPaths, /Q7 8 1\.5/, 'model icon must not use 4-point sparkle cliché')
  for (const [name, parts] of Object.entries(ICONS)) {
    for (const [, attrs] of parts) {
      if (attrs['stroke-width']) {
        const w = Number(attrs['stroke-width'])
        assert.ok(w >= 1.35 && w <= 1.6, `${name} stroke-width ${w} out of architectural range`)
      }
    }
  }
})

test('tactile press and responsive accessibility invariants hold across all package stylesheets', () => {
  const primitives = read('src/primitives.css')
  const navigation = read('src/navigation.css')
  const flipbook = read('src/flipbook.css')
  const controls = read('src/controls.css')
  const table = read('src/table.css')

  // Universal tactile press across buttons, pills, tabs, triggers and reduced-motion gating
  assert.match(primitives, /\.mb-tabs :is\(a, button:enabled\):active \{ transform: scale\(var\(--mb-press-scale\)\); \}/)
  assert.match(primitives, /\.mb-select-trigger:enabled:active \{ transform: scale\(var\(--mb-press-scale\)\); \}/)
  assert.match(primitives, /\.mb-tray-item:active \{ scale: var\(--mb-press-scale\); \}/)
  assert.match(navigation, /\.mb-rail :is\(\.mb-rail-item, \.mb-rail-toggle\):not\(:disabled, \[aria-disabled='true'\]\):active \{\s+transform: scale\(var\(--mb-press-scale\)\);/)
  assert.match(navigation, /\.mb-view-tabs > button:enabled:active \{ transform: scale\(var\(--mb-press-scale\)\); \}/)
  assert.match(controls, /\.mb-toast > button\.mb-icon:enabled:active \{ transform: scale\(var\(--mb-press-scale\)\); \}/)
  assert.match(table, /\.mb-table-sort:enabled:active \{ transform: scale\(var\(--mb-press-scale\)\); \}/)
  assert.match(flipbook, /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\.mb \.mb-flipbook-turn:active \{ transform: none; \}/)

  // Collapsed rail tooltips support keyboard :focus-visible, touch/hover-none, and explicit disclosure
  assert.match(navigation, /:is\(\.mb-rail-item, \.mb-rail-toggle\):is\(:focus-visible, :active, \[data-rail-disclose='true'\]\)/)
  assert.match(navigation, /@media \(hover: none\), \(pointer: coarse\)/)

  // Every fluid typography clamp() across all src/*.css sheets includes a rem intercept (WCAG 1.4.4 200% zoom)
  for (const sheet of ['manaburn.css', 'primitives.css', 'navigation.css', 'instruments.css', 'flipbook.css', 'cockpit.css']) {
    const css = read('src/' + sheet)
    for (const match of css.matchAll(/(?:--mb-text-display|font-size|font):[^;]*clamp\(([^)]+)\)/g)) {
      const middle = match[1].split(',')[1]?.trim() ?? ''
      assert.match(middle, /\drem\b/, `${sheet} fluid clamp() must include a rem intercept: ${match[0]}`)
    }
  }
})
