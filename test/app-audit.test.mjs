import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { audit } from '../bin/manaburn-audit.mjs'

test('the design fence checks unloaded features and undocumented kit additions before launching a browser', async t => {
  const app = mkdtempSync(join(tmpdir(), 'mb-app-'))
  t.after(() => rmSync(app, { recursive: true, force: true }))
  cpSync(new URL('../guide/app/', import.meta.url), app, { recursive: true })
  cpSync(new URL('../src/', import.meta.url), join(app, 'manaburn'), { recursive: true })
  const put = (file, source) => writeFileSync(join(app, file), source)
  put('layout.css', 'main { display: grid; gap: var(--mb-space-2) }')
  put('search.tsx', '<Button /><input className="mb-input" />')
  assert.deepEqual((await audit(app, { source: true })).findings, [])

  put('design/components.mjs', 'export function FieldNote() {}\nexport function Surprise() {}')
  put('design/components.css', '.app-FieldNote .NewThing { color: red }')
  put('lazy.js', 'el.className = "rounded"; el.setAttribute("role", "button"); el.setAttribute("fill", "red")')
  const rejected = await audit(app, { source: true })
  assert.deepEqual(new Set(rejected.findings.map(f => f.rule)), new Set(['design/contract', 'design/control', 'design/style', 'design/color']))
  assert.ok(rejected.findings.some(f => f.message.includes('Surprise')))
  cpSync(new URL('../guide/app/design/', import.meta.url), join(app, 'design'), { recursive: true })

  put('feature.css', [
    '.a { --mb-brand: #abc } /* manaburn-allow-hex */',
    '.a { color: rgb(1 2 3); background: hsl(15 5% 90%) }',
    '.a { font-family: Comic; padding: 9px; border-radius: var(--mb-space-2) }',
  ].join('\n'))
  put('search.tsx', '<input className="mb-fake" /><button onClick={() => go()}>Go</button>')
  put('widgets.tsx', '<div role={"button"} className="rounded-xl shadow-lg"><svg fill="red" /></div>')
  put('lazy.js', 'document.createElement("button")')
  put('design/Secret.mjs', 'export function Secret() {}')
  const { findings, pass, checks } = await audit(app)
  assert.equal(pass, false)
  assert.equal(checks, 0)
  const lines = rule => findings.filter(f => f.rule === rule).map(f => f.line).sort()
  assert.deepEqual(lines('design/style'), [1, 1, 2, 2, 3, 3, 3])
  assert.equal(lines('design/control').length, 4)
  assert.equal(lines('design/color').length, 1)
  assert.equal(lines('design/contract').length, 1)
})
