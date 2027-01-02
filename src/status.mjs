/**
 * Universal semantic status kit for Manaburn interfaces.
 * Normalizes app and studio lifecycle verbs into five contrast-verified tones
 * paired with distinct geometric glyphs (no color-only meaning, no pulsing dots,
 * no raw snake_case leaks). Strict-CSP safe DOM helpers included.
 */

export const STATUS_TONES = Object.freeze(['live', 'good', 'warn', 'bad', 'quiet'])

export const STATUS_GLYPHS = Object.freeze({
  live: '●',
  good: '✓',
  warn: '◆',
  bad: '✕',
  quiet: '◌',
})

const TONE_META = Object.freeze({
  live: Object.freeze({
    tone: 'live',
    variant: 'live',
    badgeClass: 'mb-badge mb-badge-live',
    glyph: STATUS_GLYPHS.live,
    icon: 'status-live',
    defaultLabel: 'Live',
  }),
  good: Object.freeze({
    tone: 'good',
    variant: 'ok',
    badgeClass: 'mb-badge mb-badge-ok',
    glyph: STATUS_GLYPHS.good,
    icon: 'st-passed',
    defaultLabel: 'Done',
  }),
  warn: Object.freeze({
    tone: 'warn',
    variant: 'warn',
    badgeClass: 'mb-badge mb-badge-warn',
    glyph: STATUS_GLYPHS.warn,
    icon: 'st-review',
    defaultLabel: 'Needs review',
  }),
  bad: Object.freeze({
    tone: 'bad',
    variant: 'bad',
    badgeClass: 'mb-badge mb-badge-bad',
    glyph: STATUS_GLYPHS.bad,
    icon: 'st-failed',
    defaultLabel: 'Blocked',
  }),
  quiet: Object.freeze({
    tone: 'quiet',
    variant: 'quiet',
    badgeClass: 'mb-badge mb-badge-quiet',
    glyph: STATUS_GLYPHS.quiet,
    icon: 'clock',
    defaultLabel: 'Idle',
  }),
})

export const STATUS_VERBS = Object.freeze({
  live: Object.freeze(['live', 'running', 'active', 'streaming', 'building', 'in-progress', 'processing', 'syncing', 'deploying']),
  good: Object.freeze(['done', 'landed', 'shipped', 'passed', 'verified', 'healthy', 'merged', 'good', 'ok', 'ready', 'complete', 'completed', 'succeeded', 'success', 'approved']),
  warn: Object.freeze(['queued', 'waiting', 'review', 'needs-you', 'warn', 'at-risk', 'paused', 'warning', 'caution', 'pending-review', 'degraded', 'stale', 'held', 'proving']),
  bad: Object.freeze(['blocked', 'failed', 'bounced', 'down', 'error', 'rejected', 'bad', 'danger', 'critical', 'offline', 'crashed', 'timed-out', 'timeout']),
  quiet: Object.freeze(['draft', 'idle', 'pending', 'skipped', 'quiet', 'archived', 'cancelled', 'canceled', 'inactive', 'planned', 'muted', 'unknown']),
})

const VERB_TO_TONE = new Map()
for (const [tone, verbs] of Object.entries(STATUS_VERBS)) {
  for (const verb of verbs) VERB_TO_TONE.set(verb, tone)
}

const TONE_ALIASES = Object.freeze({
  live: 'live',
  active: 'live',
  running: 'live',
  signal: 'live',
  good: 'good',
  ok: 'good',
  positive: 'good',
  success: 'good',
  warn: 'warn',
  warning: 'warn',
  caution: 'warn',
  bad: 'bad',
  danger: 'bad',
  error: 'bad',
  fail: 'bad',
  failed: 'bad',
  quiet: 'quiet',
  neutral: 'quiet',
  muted: 'quiet',
  idle: 'quiet',
})

const normalizeKey = (value) => String(value ?? '')
  .trim()
  .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
  .toLowerCase()
  .replace(/[_\s/]+/g, '-')
  .replace(/[^a-z0-9-]+/g, '')
  .replace(/-+/g, '-')
  .replace(/^-|-$/g, '')

const formatLabel = (raw, fallback) => {
  const cleaned = String(raw ?? '').trim()
  if (!cleaned) return fallback
  // Preserve human multi-word text while stripping raw snake_case / kebab-case tokens.
  const words = /[_\-]/.test(cleaned) && !/\s/.test(cleaned)
    ? cleaned.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').toLowerCase()
    : cleaned.replace(/_/g, ' ')
  const collapsed = words.replace(/\s+/g, ' ').trim()
  if (!collapsed) return fallback
  // All-caps tokens (e.g. NEEDS_YOU or PASSED) become clean sentence case.
  const cased = collapsed === collapsed.toUpperCase() && /[A-Z]{2,}/.test(collapsed)
    ? collapsed.toLowerCase()
    : collapsed
  return cased[0].toUpperCase() + cased.slice(1)
}

function resolveTone(key, explicitTone) {
  if (explicitTone != null && String(explicitTone).trim() !== '') {
    const explicitKey = normalizeKey(explicitTone)
    const direct = TONE_ALIASES[explicitKey] ?? VERB_TO_TONE.get(explicitKey)
    if (direct) return direct
  }
  if (VERB_TO_TONE.has(key)) return VERB_TO_TONE.get(key)
  // Match multi-word phrases containing a canonical lifecycle verb token.
  for (const part of key.split('-')) {
    if (VERB_TO_TONE.has(part)) return VERB_TO_TONE.get(part)
  }
  return 'quiet'
}

/**
 * Normalize any status verb or label into a canonical Manaburn status descriptor.
 * Pair the returned `badgeClass`, `dataTone` and `glyph` so status never degrades
 * to flat grey or relies on color alone.
 */
export function semanticStatus(raw, explicitTone) {
  const trimmed = String(raw ?? '').trim()
  const key = normalizeKey(trimmed) || 'idle'
  const tone = resolveTone(key, explicitTone)
  const meta = TONE_META[tone]
  return Object.freeze({
    raw: trimmed,
    key,
    tone: meta.tone,
    variant: meta.variant,
    dataTone: meta.tone,
    badgeClass: meta.badgeClass,
    glyph: meta.glyph,
    icon: meta.icon,
    label: formatLabel(trimmed, meta.defaultLabel),
  })
}

/** Build a strict-CSP Manaburn semantic status badge element with geometric glyph. */
export function createStatusBadge(raw, { tone, label, doc = document } = {}) {
  const status = semanticStatus(raw, tone)
  const badge = doc.createElement('span')
  badge.className = status.badgeClass
  badge.dataset.tone = status.dataTone
  const mark = doc.createElement('span')
  mark.className = 'mb-badge-glyph'
  mark.setAttribute('aria-hidden', 'true')
  mark.textContent = status.glyph
  badge.append(mark, label ?? status.label)
  return badge
}

/** Build a `.mb-rule-row` with unwrapped description and right-aligned status rail. */
export function createStatusRow({
  title,
  description = '',
  status,
  tone,
  label,
  meta = '',
  tag = 'li',
  doc = document,
} = {}) {
  const row = doc.createElement(tag)
  row.className = 'mb-rule-row'
  const body = doc.createElement('div')
  body.className = 'mb-rule-row-body'
  const heading = doc.createElement('span')
  heading.className = 'mb-rule-row-title'
  heading.textContent = String(title ?? '')
  body.append(heading)
  if (description) {
    const desc = doc.createElement('p')
    desc.className = 'mb-rule-row-desc'
    desc.textContent = String(description)
    body.append(desc)
  }
  const rail = doc.createElement('div')
  rail.className = 'mb-rule-row-rail'
  if (meta) {
    const info = doc.createElement('span')
    info.className = 'mb-meta'
    info.textContent = String(meta)
    rail.append(info)
  }
  rail.append(createStatusBadge(status, { tone, label, doc }))
  row.append(body, rail)
  return row
}
