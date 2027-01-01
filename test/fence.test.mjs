import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fence } from '../src/lint-fence.mjs'

test('feature layout composes kit controls; new skins and controls require design/', () => {
  assert.deepEqual(fence('.row { display: flex; padding: 0 var(--mb-space-2); gap: var(--mb-gap-groups) }', 'app.css'), [])
  assert.deepEqual(fence('// <button>\n<Button/><button className="mb-pill mb-icon" onClick={() => save()}/>', 'app.tsx'), [])
  assert.deepEqual(fence('document.createElement("button")', 'kit.mjs', { design: true }), [])
  assert.ok(fence('el.style.padding = "1px"', 'kit.mjs', { design: true }).length)
  for (const rule of ['font-family: serif', 'gap: 8px', '--mb-brand: #abc', 'box-shadow: none', 'background: red', 'width: var(--x, rgb(1 2 3))']) {
    assert.equal(fence(`.row {\n  ${rule}\n}`, 'app.css')[0]?.line, 2, rule)
  }
  for (const source of [
    '<div class="rounded shadow border"/>', 'path.setAttribute("fill", "red")',
    '<a onClick={go}>', '<svg fill="red"/>', '<div className={clsx("p-7")}/>', 'el.classList.add("bg-red-500")',
    '<button class="mb-made-up">', '<input/>', '<span role="button">', 'document.createElement("button")',
    '<View style={{ padding: 2 }}/>', 'el.style.color="red"', 'const ink = "hsl(20 30% 40%)"', 'return "#ff00ff"',
  ]) assert.ok(fence(source, 'feature.tsx').length, source)
})
