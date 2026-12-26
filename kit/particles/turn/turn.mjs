// Integer tenths from the start of a simulated turn. Parallel spans share
// a start, so summing durations would overstate the time on the clock.
export const end = 428
const epoch = Date.parse('2026-12-26T14:08:32.000Z')
export const seconds = tick => (tick / 10).toFixed(1) + 's'
export const stamp = tick => new Date(epoch + tick * 100).toISOString().slice(11, 21)
export const steps = [
  [0, 56, 'Thinking', 'Plan', 'Identify the version and the public pages to check.', 'Compare the release tag with the live site and its assets.'],
  [56, 120, 'Search context', 'Search', 'Searching the release notes and deployment history.', 'Found Manaburn v0.16.0 and its deployment record.'],
  [120, 196, 'Read tag', 'Tag', 'Reading the commit behind the Git tag.', 'The v0.16.0 tag points to d657b36.'],
  [120, 235, 'Check assets', 'Assets', 'Fetching the particle module and the font files.', 'The module and all seven font files returned HTTP 200.'],
  [120, 220, 'Fetch page', 'Page', 'Requesting the public particles page.', 'GET /particles/ returned HTTP 503. The service was temporarily unavailable.'],
  [235, 316, 'Retry page', 'Retry', 'Requesting the same page again after a short wait.', 'GET /particles/ returned HTTP 200 on the second attempt.'],
  [316, 385, 'Verify release', 'Verify', 'Comparing the deployed version with the release tag.', 'The page reports v0.16.0 and loads the checked assets.'],
  [385, end, 'Send result', 'Send', 'Preparing the result with links to the checks.', 'Sent the verified release report with the recovered request included.'],
].map(([start, stop, name, short, working, result], id) => ({ start, stop, name, short, working, result, id }))

export const beats = [
  [0, 'Thinking', 'I’ll check which release should be live.'],
  [56, 'Searching context', 'I’m looking up the release notes and deployment record.'],
  [120, '3 parallel calls', 'I’m checking the tag, assets and live page together.'],
  [196, '2 calls running', 'The tag matches. I’m still waiting on the assets and page.'],
  [220, 'Page unavailable', 'The page returned 503. I’ll retry once the assets finish.'],
  [235, 'Retrying the page', 'The assets loaded. I’m repeating just the failed request.'],
  [316, 'Verifying', 'The page is back. I’ll compare its version with the tag.'],
  [385, 'Sending result', 'The version matches. I’ll send the checks with the report.'],
  [end, 'Verified and sent', 'Manaburn v0.16.0 is live. The page and all eight assets passed.'],
]

export function frame(tick) {
  const t = Number.isFinite(tick) ? Math.max(0, Math.min(end, Math.floor(tick))) : 0
  const rows = steps.map(step => {
    const elapsed = Math.max(0, Math.min(step.stop, t) - step.start)
    const status = t < step.start ? 'waiting' : t < step.stop ? step.id === 5 ? 'retry' : 'running'
      : step.id === 4 ? 'error' : 'success'
    return { ...step, elapsed, status }
  })
  const [, title, note] = beats.findLast(([at]) => t >= at)
  const active = rows.filter(r => r.status === 'running' || r.status === 'retry')
  return { t, title, note, rows, active, done: t === end }
}
