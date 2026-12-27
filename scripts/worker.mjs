// Only /api/health is routed here. Bind the release at deploy time so dist/
// stays reproducible and never contains a stale, self-referential git hash.
import pkg from '../package.json' with { type: 'json' }

export function health(sha) {
  return { ok: true, version: sha, commit_sha: sha, package_version: pkg.version }
}

export default {
  fetch(request, env) {
    if (new URL(request.url).pathname !== '/api/health') return env.ASSETS.fetch(request)
    return Response.json(health(env.RELEASE), { headers: { 'Cache-Control': 'no-store' } })
  }
}
