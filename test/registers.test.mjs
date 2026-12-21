import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'
import test from 'node:test'
import { REGISTERS } from '../src/design.mjs'

const root = new URL('..', import.meta.url).pathname
const read = (file) => readFileSync(join(root, file), 'utf8')
const css = read('src/manaburn.css')
const primitives = read('src/primitives.css')
const tokens = JSON.parse(read('src/tokens.json'))
const block = (selector) => {
  const start = css.indexOf(selector + ' {')
  assert.ok(start >= 0, selector)
  return css.slice(start, css.indexOf('}', start))
}
const roles = (body) => [...body.matchAll(/--mb-([a-z-]+):/g)].map(([, role]) => role)

const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

test('two built-in registers share one contract: instrument restyles every role editorial-ink owns', () => {
  const editorial = block(":root, [data-register='editorial-ink']")
  const instrument = block("[data-register='instrument']")
  assert.deepEqual(roles(instrument).sort(), roles(editorial).sort())
  for (const role of ['canvas', 'ink', 'accent', 'display', 'pill-radius', 'press-scale', 'hairline']) assert.ok(roles(editorial).includes(role), role)
  // Structure stays universal: spacing, motion and the field never move into a register.
  for (const role of ['space-4', 'gutter', 'row', 'tap', 'measure', 'press-time', 'ease-out', 'field-cell', 'page-fold']) {
    assert.ok(!roles(editorial).includes(role), role)
  }
  assert.ok(css.indexOf(":root, [data-register='editorial-ink']") < css.indexOf("[data-register='instrument']"), 'instrument wins on the root')
  assert.deepEqual(Object.keys(REGISTERS), ['editorial-ink', 'instrument'])
  assert.equal(tokens.registers.default, 'editorial-ink')
  assert.equal(tokens.registers.attribute, 'data-register')
  for (const [name, body] of [['editorial-ink', editorial], ['instrument', instrument]]) {
    for (const [role, value] of Object.entries(tokens.registers[name])) {
      const written = typeof value === 'string' ? value : `light-dark(${value.light}, ${value.dark})`
      assert.ok(body.includes(`--mb-${role}: ${written};`), `${name} ${role}`)
    }
  }
})

test('the instrument register is vivid and high contrast in Light and Dark', () => {
  const r = tokens.registers.instrument
  for (const mode of ['light', 'dark']) {
    for (const ground of ['canvas', 'surface']) {
      assert.ok(contrast(r.ink[mode], r[ground][mode]) >= 12, `${mode} ink on ${ground}`)
      assert.ok(contrast(r.muted[mode], r[ground][mode]) >= 4.5, `${mode} muted on ${ground}`)
      assert.ok(contrast(r['accent-text'][mode], r[ground][mode]) >= 4.5, `${mode} accent text on ${ground}`)
      assert.ok(contrast(r.ink[mode], r[ground][mode]) > contrast(tokens.registers['editorial-ink'].ink[mode], tokens.registers['editorial-ink'][ground][mode]), `${mode} ${ground} is higher contrast than editorial ink`)
    }
    assert.ok(contrast(r['cta-fg'][mode], r['cta-bg'][mode]) >= 4.5, `${mode} call to action`)
  }
  assert.notEqual(r.display, tokens.registers['editorial-ink'].display)
})

test('the page shell keeps the Misty Step footer below the fold, even on a short page', () => {
  assert.match(css, /:root \{\s*color-scheme: light dark;[^}]*--mb-page-fold: 100dvh;/)
  const shell = primitives.slice(primitives.indexOf('.mb-page {'), primitives.indexOf('}', primitives.indexOf('.mb-page {')))
  assert.match(shell, /display: flex;/)
  assert.match(shell, /flex-direction: column;/)
  assert.match(shell, /min-block-size: 100dvh;/)
  assert.match(primitives, /\.mb-page > \.mb-page-main \{\s*flex: 1 0 auto;\s*min-block-size: var\(--mb-page-fold, 100dvh\);/)
  for (const file of ['kit/404.html', 'kit/library/index.html']) {
    const html = read(file)
    assert.match(html, /<body class="[^"]*\bmb-page\b/, file)
    const main = html.indexOf('mb-page-main'), foot = html.indexOf('<footer class="mb-studio-footer">')
    assert.ok(main > 0 && foot > main, file + ' puts the footer after the fold-filling content')
    assert.match(html.slice(foot), /<a class="mb-studio-credit" href="https:\/\/mistystep\.io" target="_blank" rel="noopener noreferrer">/, file)
  }
})

// Showcase art (the rider, the atlas and print studies, example products) is a
// docs-site specimen. Nothing in the published package may carry or point at it.
test('the published package ships no showcase illustrations or photography', () => {
  const pkg = JSON.parse(read('package.json'))
  const walk = (path) => statSync(join(root, path)).isDirectory()
    ? readdirSync(join(root, path)).flatMap((name) => walk(join(path, name)))
    : [path]
  const files = pkg.files.flatMap(walk)
  const images = files.filter((file) => ['.webp', '.png', '.jpg', '.jpeg', '.avif', '.gif', '.mp4', '.webm'].includes(extname(file)))
  assert.deepEqual(images, [])
  assert.deepEqual(files.filter((file) => extname(file) === '.svg').sort(), ['src/manaburn.svg', 'src/mark-dark.svg', 'src/mark.svg'])
  for (const file of files.filter((f) => ['.css', '.mjs', '.js', '.json', '.md'].includes(extname(f)))) {
    assert.doesNotMatch(read(file), /atlas\/art|rider-(day|night)|folio(-night)?\.webp|instrument\.webp|press\/plates|\.webp\b/, file)
  }
  for (const target of Object.values(pkg.exports)) assert.doesNotMatch(target, /kit|atlas|press|examples|library|dist/, target)
})

test('each illustrated plate pairs reading ink with its own high-contrast field in both themes', () => {
  for (const name of ['alpine', 'grove', 'orchid']) {
    const pair = block(`[data-mb-pair="${name}"]`)
    const [field, figure, spot] = [...pair.matchAll(/light-dark\((#[\da-f]{6}), (#[\da-f]{6})\)/gi)]
    for (const theme of [1,2]) {
      assert.ok(contrast(figure[theme], field[theme]) >= 7, name)
      assert.notEqual(spot[theme], figure[theme])
    }
  }
})
