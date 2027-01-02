/** The lifecycle vocabulary shared by the badge specimens and consumers. */
export const STATUS_WORDS = Object.freeze({
  live: Object.freeze(['live', 'running', 'active', 'streaming', 'building']),
  good: Object.freeze(['good', 'ok', 'done', 'landed', 'shipped', 'passed', 'verified', 'healthy', 'merged']),
  warn: Object.freeze(['warn', 'queued', 'waiting', 'review', 'needs-you', 'at-risk', 'paused']),
  bad: Object.freeze(['bad', 'blocked', 'failed', 'bounced', 'down', 'error', 'rejected']),
  quiet: Object.freeze(['quiet', 'draft', 'idle', 'pending', 'skipped']),
})

const tones = new Map()
for (const [tone, words] of Object.entries(STATUS_WORDS)) {
  for (const word of words) tones.set(word, tone)
}
const key = value => typeof value === 'string' ? value.trim().toLowerCase().replace(/[\s_]+/g, '-') : ''

/**
 * Return a data-tone for .mb-badge. Keep the original label as visible text.
 * A known explicit tone wins; an unknown one cannot mask a known failure.
 */
export function semanticStatus(raw, explicitTone) {
  const tone = key(explicitTone)
  if (tone === 'ok') return 'good'
  return Object.hasOwn(STATUS_WORDS, tone) ? tone : tones.get(key(raw)) ?? 'quiet'
}
