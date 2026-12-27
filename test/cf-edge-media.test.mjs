import assert from 'node:assert/strict'
import { timingSafeEqual } from 'node:crypto'
import { test } from 'node:test'
import { bearer, edgeMedia } from '@misty-step/manaburn/cf-edge-media.mjs'

const sha = '0123456789abcdef'.repeat(4)
const path = '/media/' + sha
const request = (headers = {}, method = 'GET', route = path) =>
  new Request('https://studio.test' + route, { headers, method })
const allow = () => true
const meta = { httpEtag: '"r2-tag"', httpMetadata: { contentType: 'image/webp' } }
const cache = 'private, max-age=31536000, immutable'

test('independent R2 reads overlap and return the original, unread streams', async () => {
  const reads = new Map()
  const env = { BUCKET: {
    get(key) {
      const { promise, resolve } = Promise.withResolvers()
      reads.set(key, resolve)
      return promise
    },
  } }
  const first = edgeMedia(request(), env, allow)
  const second = edgeMedia(request({}, 'GET', '/media/' + 'a'.repeat(64)), env, allow)
  await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual([...reads.keys()], [path.slice(1), 'media/' + 'a'.repeat(64)])

  // The second response arrives before the first lookup or even one byte is ready.
  const stream = new TransformStream()
  reads.get('media/' + 'a'.repeat(64))({ ...meta, body: stream.readable })
  const response = await second
  assert.equal(response.status, 200)
  assert.equal(response.body, stream.readable)
  assert.equal(response.bodyUsed, false)
  assert.equal(response.headers.get('Content-Type'), 'image/webp')
  assert.equal(response.headers.get('Cache-Control'), cache)
  assert.equal(response.headers.get('ETag'), meta.httpEtag)
  assert.match(response.headers.get('Vary'), /Authorization/)
  const writer = stream.writable.getWriter()
  const bytes = response.bytes()
  await writer.write(Uint8Array.of(0, 255))
  await writer.close()
  assert.deepEqual(await bytes, Uint8Array.of(0, 255))

  reads.get(path.slice(1))({ httpEtag: '"another"', body: new Response('one').body })
  const other = await first
  assert.equal(other.headers.get('Content-Type'), 'application/octet-stream')
  assert.equal(await other.text(), 'one')
})

test('revalidation uses one conditional read, ignores unrelated preconditions and returns no bytes', async () => {
  const calls = []
  const env = { BUCKET: { get(...args) { calls.push(args); return meta } } }
  for (const tag of ['"r2-tag"', 'W/"r2-tag"']) {
    const response = await edgeMedia(request({ 'If-None-Match': tag, 'If-Match': '"unrelated"' }), env, allow)
    assert.equal(response.status, 304)
    assert.equal(response.body, null)
    assert.equal(response.headers.get('ETag'), meta.httpEtag)
    assert.equal(response.headers.get('Cache-Control'), cache)
    assert.deepEqual(calls.shift(), [path.slice(1), { onlyIf: { etagDoesNotMatch: 'r2-tag' } }])
    assert.equal(calls.length, 0)
  }
})

test('lists match weakly, stale validators stream, and HEAD and * read metadata only', async () => {
  let cancelled = 0, heads = 0
  const env = { BUCKET: {
    get: () => ({ ...meta, body: new ReadableStream({ cancel() { cancelled++ } }) }),
    head() { heads++; return meta },
  } }
  const check = (tag, method) => edgeMedia(request({ 'If-None-Match': tag }, method), env, allow)
  assert.equal((await check('"old", W/"r2-tag"')).status, 304)
  assert.equal(cancelled, 1)
  const stale = await check('"old"')
  assert.equal(stale.status, 200)
  assert.ok(stale.body)
  await stale.body.cancel()
  const head = await check('"old"', 'HEAD')
  assert.equal(head.status, 200)
  assert.equal(head.body, null)
  assert.equal(head.headers.get('Content-Type'), 'image/webp')
  assert.equal((await check('*')).status, 304)
  assert.equal(heads, 2)
  env.BUCKET.head = () => null
  assert.equal((await check('*')).status, 404)
})

test('missing, false, non-boolean and failed verification deny even matching validators before R2', async () => {
  let reads = 0
  const env = { get BUCKET() { reads++ } }
  const req = request({ 'If-None-Match': meta.httpEtag, 'Cf-Access-Jwt-Assertion': 'unverified' })
  for (const verify of [undefined, null, () => false, () => 'true', async () => ({}),
    async () => { throw Error('offline') }, bearer(''), bearer(undefined)]) {
    const result = await edgeMedia(req, env, verify)
    assert.equal(result.status, 401)
    assert.equal(result.headers.get('Cache-Control'), 'no-store')
    assert.equal(result.headers.has('ETag'), false)
  }
  assert.equal(reads, 0)
})

test('bearer uses the Workers comparator with equal-length bytes and rejects bad credentials', async t => {
  const compare = t.mock.fn(timingSafeEqual)
  Object.defineProperty(crypto.subtle, 'timingSafeEqual', { value: compare, configurable: true })
  t.after(() => { delete crypto.subtle.timingSafeEqual })
  const env = { BUCKET: { get: t.mock.fn(() => ({ ...meta, body: new Response('ok').body })) } }
  const verify = bearer('example-credential')
  for (const authorization of ['', 'Basic example-credential', 'Bearer wrong', 'Bearer example-credentialx']) {
    assert.equal((await edgeMedia(request({ authorization }), env, verify)).status, 401)
  }
  const valid = request({ authorization: 'Bearer example-credential' })
  assert.equal((await edgeMedia(valid, env, bearer(''))).status, 401)
  assert.equal((await edgeMedia(valid, env, verify)).status, 200)
  assert.equal(env.BUCKET.get.mock.callCount(), 1)
  assert.equal(compare.mock.callCount(), 3)
  for (const { arguments: [a, b] } of compare.mock.calls) assert.equal(a.byteLength, b.byteLength)
})

test('only exact hash paths and read methods reach storage, with optional key prefix', async t => {
  const get = t.mock.fn(() => null)
  const env = { BUCKET: { get } }
  for (const route of ['/other/' + sha, path + '/', path + 'a', path.slice(0, -1), path.slice(0, -1) + 'z']) {
    assert.equal((await edgeMedia(request({}, 'GET', route), env, allow)).status, 404)
  }
  const post = await edgeMedia(request({}, 'POST'), env, allow)
  assert.equal(post.status, 405)
  assert.equal(post.headers.get('Allow'), 'GET, HEAD')
  assert.equal(get.mock.callCount(), 0)
  const req = request({}, 'GET', path + '?v=1')
  const verify = async (input, bindings) => input === req && bindings === env
  assert.equal((await edgeMedia(req, env, verify, '')).status, 404)
  assert.equal(get.mock.callCount(), 1)
  assert.equal(get.mock.calls[0].arguments[0], sha)
})
