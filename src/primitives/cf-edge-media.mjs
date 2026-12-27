// Pass bearer(env.MEDIA_TOKEN) or an async (request, env) => boolean verifier.
export function bearer(token) {
  return async request => {
    const supplied = /^Bearer +([^\s,]+)$/i.exec(request.headers.get('Authorization'))?.[1]
    if (!supplied || typeof token !== 'string' || !token.trim()) return false

    // Workers' timingSafeEqual requires equal-length inputs.
    const digest = value => crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
    const [a, b] = await Promise.all([digest(supplied), digest(token)])
    return crypto.subtle.timingSafeEqual(a, b)
  }
}

export async function edgeMedia(request, env, authorize, prefix = 'media/') {
  const match = /^\/media\/([a-f0-9]{64})$/.exec(new URL(request.url).pathname)
  if (!match) return new Response(null, { status: 404 })

  let allowed = false
  try {
    allowed = await authorize(request, env) === true
  } catch {
    // A missing verifier or an unavailable identity provider grants no access.
  }
  if (!allowed) return new Response(null, {
    status: 401, headers: { 'Cache-Control': 'no-store', 'WWW-Authenticate': 'Bearer' },
  })

  const head = request.method === 'HEAD'
  if (!head && request.method !== 'GET') {
    return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } })
  }

  const key = prefix + match[1]
  const condition = request.headers.get('If-None-Match')
  // Let R2 skip the body on a normal revalidation. Never forward unrelated preconditions.
  const tag = /^(?:W\/)?"([^"]+)"$/.exec(condition)?.[1]
  const object = head || condition === '*'
    ? await env.BUCKET.head(key)
    : await env.BUCKET.get(key, tag ? { onlyIf: { etagDoesNotMatch: tag } } : undefined)
  if (!object) return new Response(null, { status: 404 })

  const headers = {
    'Cache-Control': 'private, max-age=31536000, immutable',
    'ETag': object.httpEtag,
    'Vary': 'Authorization, Cookie, Cf-Access-Jwt-Assertion',
    'Content-Type': object.httpMetadata?.contentType || 'application/octet-stream',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; sandbox",
  }
  // GET and HEAD use weak comparison, including in lists of validators.
  if (condition === '*' || condition?.match(/"[^"]*"/g)?.includes(object.httpEtag)) {
    await object.body?.cancel()
    return new Response(null, { status: 304, headers })
  }
  return new Response(head ? null : object.body, { headers })
}
