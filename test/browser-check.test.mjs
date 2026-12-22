import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { chmodSync, existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const script = fileURLToPath(new URL('../scripts/browser-check.mjs', import.meta.url))

// Runs the real script with a stand-in for Chrome, on a computer that is or is not a box.
async function run({ box, args = [], env = {} }) {
  const dir = mkdtempSync(join(tmpdir(), 'manaburn-boat-only-'))
  const opened = join(dir, 'opened'), chrome = join(dir, 'chrome')
  writeFileSync(chrome, `#!/bin/sh\ntouch '${opened}'\n`)
  chmodSync(chrome, 0o755)
  const machine = `import fs from 'node:fs'; import { syncBuiltinESMExports } from 'node:module'
    const real = fs.existsSync; fs.existsSync = (path) => path === '/etc/ascii/identity/vm' ? ${box} : real(path); syncBuiltinESMExports()`
  const child = spawn(process.execPath, ['--import', 'data:text/javascript,' + encodeURIComponent(machine), script, 'http://127.0.0.1:9/', ...args], { env: { ...process.env, ...env, CHROME: chrome, TMPDIR: dir } })
  let said = '', code
  child.stderr.on('data', (d) => { said += d })
  const closed = new Promise((r) => child.on('close', (c) => { code = c; r() }))
  try {
    for (const end = Date.now() + 15000; code === undefined && !existsSync(opened) && Date.now() < end;) await new Promise((r) => setTimeout(r, 25))
    return { opened: existsSync(opened), code, said }
  } finally {
    child.kill()
    await closed
    rmSync(dir, { recursive: true, force: true })
  }
}

test('the browser check refuses to open Chrome outside a Boat box and says how to run it on one', async () => {
  // Boat's variables on a personal computer do not make it a box.
  const { opened, code, said } = await run({ box: false, env: { BOAT_ID: 'bx_1', IS_SANDBOX: '1', HEADED: '1' } })
  assert.equal(opened, false)
  assert.equal(code, 1)
  assert.match(said, /boat run --push \. -- npm run check:browser/)
})

test('the browser check opens Chrome on a box, and elsewhere only when that one run allows it', async () => {
  const runs = await Promise.all([run({ box: true }), run({ box: false, args: ['--on-this-computer'] })])
  assert.deepEqual(runs.map((r) => r.opened), [true, true])
})
