// Serve dist/ exactly as a static host would, with the headers from its _headers
// and the redirects from its _redirects.
import { createServer } from 'node:http'
import { createReadStream } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { execFileSync } from 'node:child_process'
import { health } from './worker.mjs'
import { build } from './build.mjs'

const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
}
const out = await build()
const rules = []
for (const line of (await readFile(resolve(out, '_headers'), 'utf8')).split('\n')) {
  if (!line.trim()) continue
  if (!line.startsWith(' ')) rules.push({ path: line.trim(), headers: {} })
  else if (line.trim().startsWith('! ')) continue // replaced by the following declaration
  else {
    const [name, ...value] = line.trim().split(':')
    rules.at(-1).headers[name] = value.join(':').trim()
  }
}
const redirects = (await readFile(resolve(out, '_redirects'), 'utf8').catch(() => '')).split('\n')
  .map((line) => line.trim().split(/\s+/)).filter(([from, to]) => from?.startsWith('/') && to)
const redirectFor = (pathname) => redirects.find(([from]) => from === pathname || (from.endsWith('/*') && pathname.startsWith(from.slice(0, -1))))
const headersFor = (pathname) => Object.assign({}, ...rules
  .filter(({ path }) => path === pathname || (path.includes('*') && pathname.startsWith(path.split('*')[0]) && pathname.endsWith(path.split('*')[1])))
  .map(({ headers }) => headers))

async function send(res, file, status, pathname, head) {
  const info = await stat(file)
  res.writeHead(status, {
    'Content-Type': types[extname(file)],
    'Content-Length': info.size,
    'Cache-Control': 'no-cache',
    ...headersFor(pathname),
  })
  if (head) res.end()
  else createReadStream(file).on('error', () => res.destroy()).pipe(res)
}

const port = Number(process.env.PORT ?? 4173)
createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return
  }
  const head = req.method === 'HEAD'
  let pathname = '/'
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://preview.invalid').pathname)
    if (pathname === '/api/health') {
      const sha = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      res.end(head ? undefined : JSON.stringify(health(sha)))
      return
    }
    if (['/privacy', '/terms', '/components/copy', '/examples/instrument', '/examples/folio', '/atlas/guide'].includes(pathname)) pathname += '.html'
    if (!redirectFor(pathname) && ['/components', '/motion', '/surfaces', '/docs', '/canvas-viz', '/changelog', '/tune', '/palettes', '/glyphs', '/particles', '/specimens', '/craft', '/table-behaviors', '/library', '/laws', '/atlas', '/press'].includes(pathname)) {
      res.writeHead(301, { Location: pathname + '/', ...headersFor(pathname) }).end()
      return
    }
    const redirect = redirectFor(pathname)
    if (redirect) {
      res.writeHead(Number(redirect[2] ?? 302), { Location: redirect[1], ...headersFor(pathname) }).end()
      return
    }
    const file = resolve(out, '.' + (pathname.endsWith('/') ? pathname + 'index.html' : pathname))
    if (!file.startsWith(out + sep) || !types[extname(file)] || file.endsWith(`${sep}_headers`)) throw new Error('Not found')
    if (!(await stat(file)).isFile()) throw new Error('Not found')
    await send(res, file, 200, pathname, head)
  } catch {
    await send(res, resolve(out, '404.html'), 404, pathname, head).catch(() => res.writeHead(404).end())
  }
}).listen(port, '0.0.0.0', () => console.log(`Manaburn kit serving dist/ on port ${port}`))
