// node scripts/check-actions.mjs on a Boat box. Serve a throwaway form on loopback.
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { optimisticActionScript } from '@misty-step/manaburn/optimistic-action.mjs'
import { startChrome, VIEWPORTS, waitFor } from './chrome-audit.mjs'

const posts = []
const server = createServer(async (req, res) => {
  if (req.method === 'POST') {
    let body = ''
    for await (const chunk of req) body += chunk
    posts.push([req.url, body, req.headers['sec-fetch-dest']])
    if (req.url === '/fail') return res.writeHead(500).end()
    return res.writeHead(303, { Location: '/done' }).end()
  }
  if (req.url === '/done') return res.end('Saved')
  if (req.url === '/actions.js') return res.writeHead(200, { 'Content-Type': 'text/javascript' }).end(optimisticActionScript)
  if (req.url !== '/') return res.writeHead(404).end()
  res.writeHead(200, { 'Content-Type': 'text/html', 'Content-Security-Policy': "default-src 'self'" })
  res.end(`<!doctype html>
    <meta name="viewport" content="width=device-width, initial-scale=1, minimum-scale=1">
    <div inert>${'<br>'.repeat(90)}</div>
    <form method="post" action="/save">
      <input type="hidden" name="action" value="vote">
      <button id="save" aria-pressed="false" name="id" value="4">Save</button>
      <button id="fail" aria-pressed="true" formaction="/fail">Remove</button>
    </form>
    <canvas width="1700" height="1800"></canvas>
    <script defer src="/actions.js"></script>`)
})

const chrome = await startChrome({ command: 'node scripts/check-actions.mjs' })
try {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const url = 'http://127.0.0.1:' + server.address().port
  for (const viewport of VIEWPORTS) {
    const page = await chrome.openPage(viewport)
    await page.goto(url, { waitMs: 0 })
    await page.evaluate('(scrollTo(25, 1200), window.original = true)')
    const position = () => page.evaluate('[scrollX, scrollY, window.original]')
    const before = await position()
    assert.deepEqual(before, [25, 1200, true])
    assert.deepEqual(await page.evaluate('(save.click(), save.click(), [save.ariaPressed, save.ariaBusy])'), ['true', 'true'])
    await waitFor(() => page.evaluate('!save.ariaBusy'), '303 completion')
    assert.deepEqual(await position(), before)
    assert.equal(await page.evaluate('save.ariaPressed'), 'true')
    assert.equal(await page.evaluate('(fail.click(), fail.ariaPressed)'), 'false')
    await waitFor(() => page.evaluate('!!document.querySelector("[role=alert]:popover-open")'), '500 alert')
    assert.deepEqual(await position(), before)
    assert.equal(await page.evaluate('fail.ariaPressed'), 'true')
    assert.deepEqual(posts.splice(0), [['/save', 'action=vote&id=4', 'empty'], ['/fail', 'action=vote', 'empty']])
    assert.deepEqual(page.pageErrors, [])
    await page.close()
    console.log(viewport.key, 'kept the document and both scroll coordinates')
  }

  const page = await chrome.openPage(VIEWPORTS[0])
  await page.send('Emulation.setScriptExecutionDisabled', { value: true })
  const loaded = page.once('Page.loadEventFired')
  await page.send('Page.navigate', { url })
  assert.ok(await loaded)
  const { root } = await page.send('DOM.getDocument')
  const { nodeId } = await page.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#save' })
  await page.send('DOM.focus', { nodeId })
  await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' })
  await waitFor(() => posts.length, 'native keyboard submission')
  assert.deepEqual(posts, [['/save', 'action=vote&id=4', 'document']])
  await page.close()
  console.log('JavaScript disabled, keyboard POST submitted natively')
} finally {
  server.close()
  server.closeAllConnections()
  chrome.cleanup()
}
