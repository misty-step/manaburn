import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { extname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { contrast, mix } from '../src/color.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const read = (file) => readFileSync(join(root, file), 'utf8')
const tokens = JSON.parse(read('src/tokens.json'))
const css = read('src/manaburn.css')

const colors = {
  light: {
    canvas: '#F5F5F5', surface: '#FFFFFF', 'surface-inset': '#EAEAEA', float: '#FFFFFF', ink: '#171717', muted: '#4C4C4C',
    line: '#C4C4C4', 'line-strong': '#6B6B6B', accent: '#0E6E6B', 'accent-text': '#005F5D', 'accent-secondary': '#3A51A3', 'cta-bg': '#171717', 'cta-fg': '#FFFFFF',
  },
  dark: {
    canvas: '#101010', surface: '#161616', 'surface-inset': '#090909', float: '#222222', ink: '#F2F2F2', muted: '#ADADAD',
    line: '#3C3C3C', 'line-strong': '#8F8F8F', accent: '#4AC7BE', 'accent-text': '#5CD6CC', 'accent-secondary': '#94B0FF', 'cta-bg': '#F2F2F2', 'cta-fg': '#101010',
  },
}

test('the exact intent palette is represented in both JSON and CSS', () => {
  assert.deepEqual(tokens.colors, colors)
  for (const [role, dark] of Object.entries(colors.dark)) {
    const light = colors.light[role] ?? colors.light.accent
    assert.ok(css.includes(`--mb-${role}: light-dark(${light}, ${dark});`), role)
  }
  assert.match(css, /:root\s*\{\s*color-scheme: light dark;/)
  for (const mode of ['light', 'dark']) assert.ok(css.includes(`:root[data-mb-theme='${mode}'] { color-scheme: ${mode}; }`))
})

test('muted clears 4.6:1 on every shipped surface in Light and Dark', () => {
  const sheets = css + read('src/palettes.css')
  const blocks = sheets.split('}').filter(block => block.includes('--mb-muted:'))
  assert.equal(blocks.length, 13, 'neutral, six palettes and six registers')
  for (const block of blocks) {
    const name = block.split('{')[0].trim().split('\n').at(-1)
    const pairs = [...block.matchAll(/--mb-([\w-]+): light-dark\((#\w+), (#\w+)\)/g)]
    for (const [i, mode] of ['light', 'dark'].entries()) {
      const set = Object.fromEntries(pairs.map(pair => [pair[1], pair[i + 2]]))
      for (const role of ['surface-inset', 'canvas', 'surface', 'float']) {
        const ratio = contrast(set.muted, set[role])
        assert.ok(ratio >= 4.6, `${name} ${mode} muted on ${role}: ${ratio}`)
      }
    }
  }
  // Leave headroom for a faded label, not just the opaque swatch.
  const { muted, canvas } = tokens.colors.light
  assert.ok(contrast(mix(muted, canvas, .2), canvas) >= 4.6)
})

test('type, spacing, radius, motion and theme roles are complete and agree with CSS', () => {
  assert.deepEqual(tokens.typography, {
    display: { fontFamily: 'IBM Plex Sans', fontWeight: 500, lineHeight: 1.08, letterSpacing: '-0.02em' },
    body: { fontFamily: 'IBM Plex Sans', fontWeight: 400, lineHeight: 1.55 },
    mono: { fontFamily: 'IBM Plex Mono', fontWeight: 400, lineHeight: 1.45, fontVariantNumeric: 'tabular-nums' },
    scale: 1,
    roleScale: { display: 1, body: 1, meta: 1 },
    tracking: { body: '0em', meta: '0em' },
  })
  assert.deepEqual(tokens.spacing, {
    gap: { fact: '2px', label: '4px', siblings: '8px', groups: '16px', sections: '24px', regions: '40px' },
    inset: { compact: '16px', regular: '24px', roomy: '32px' },
    scale: { 1: '4px', 2: '8px', 3: '12px', 4: '16px', 5: '20px', 6: '24px', 8: '32px', 12: '48px' },
    gutter: 'clamp(20px, 3.4vw, 48px)', tap: '44px', room: '8px', rowPadX: '12px', hairline: '1px', measure: '68ch', pad: '20px', row: '44px',
  })
  assert.equal(tokens.elevation, 'none')
  assert.ok(css.includes('--mb-shadow: none;'))
  for (const role of ['measure', 'pad', 'row']) assert.ok(css.includes(`--mb-${role}: ${tokens.spacing[role]};`), role)
  for (const [role, value] of Object.entries(tokens.typography.roleScale)) assert.ok(css.includes(`--mb-${role}-scale: ${value};`), role)
  for (const [role, value] of Object.entries(tokens.typography.tracking)) assert.ok(css.includes(`--mb-${role}-tracking: ${value};`), role)
  assert.deepEqual(tokens.radii, { card: '10px', drawer: '14px', pill: '8px' })
  assert.deepEqual(tokens.motion, {
    duration: { tint: '120ms', press: '160ms', exit: '180ms', lift: '220ms', drawer: '280ms', settle: '420ms' },
    easing: { out: [0.23, 1, 0.32, 1], drawer: [0.32, 0.72, 0, 1] },
    springs: {
      press: { stiffness: 1400, ratio: .9 }, settle: { stiffness: 340, ratio: .88 }, sheet: { stiffness: 220, ratio: 1 },
      substepHz: 240, settleThreshold: .02, pointer: { k: 90, c: 17 }, presence: { k: 40, c: 12 },
      segment: { leadingK: 520, trailingK: 260, dampingRatio: .78 },
    },
    pressScale: .97,
  })
  assert.deepEqual(tokens.field, { textures: ['halftone', 'dots', 'hatch', 'off'], default: 'halftone', intensity: 0.8, cell: '12px', dot: 0.7 })
  assert.ok(css.includes(`--mb-field-cell: ${tokens.field.cell};`) && css.includes(`--mb-field-dot: ${tokens.field.dot};`))
  assert.ok(css.includes(`--mb-type-scale: ${tokens.typography.scale};`))
  assert.ok(css.includes(`--mb-press-scale: ${tokens.motion.pressScale};`))
  assert.ok(css.includes(`--mb-field-intensity: ${tokens.field.intensity};`))
  assert.deepEqual(tokens.theme, { default: 'system', supports: ['system', 'light', 'dark'], liveSystemUpdates: true, fouc: false })
  for (const [kind, type] of Object.entries(tokens.typography)) {
    if (!type.fontFamily) continue
    assert.ok(css.includes(`--mb-${kind}-weight: ${type.fontWeight};`))
    assert.ok(css.includes(`--mb-${kind}-leading: ${type.lineHeight};`))
  }
  for (const [role, value] of Object.entries(tokens.spacing.scale)) assert.ok(css.includes(`--mb-space-${role}: ${value};`))
  for (const [role, value] of Object.entries(tokens.radii)) assert.ok(css.includes(`--mb-${role}-radius: ${value};`))
  for (const [role, value] of Object.entries(tokens.motion.duration)) assert.ok(css.includes(`--mb-${role}-time: ${value};`))
  for (const [role, value] of Object.entries(tokens.motion.easing)) assert.ok(css.includes(`--mb-ease-${role}: cubic-bezier(${value.join(', ')});`))
  assert.ok(css.includes(`--mb-tap: ${tokens.spacing.tap};`))
  assert.ok(css.includes(`--mb-room: ${tokens.spacing.room};`))
  assert.ok(css.includes(`--mb-row-pad-x: ${tokens.spacing.rowPadX};`))
  assert.ok(css.includes(`--mb-stroke: ${tokens.spacing.hairline};`))
  assert.ok(css.includes('--mb-hairline: var(--mb-stroke) solid var(--mb-line);'))
})

const hashes = Object.fromEntries(read('test/source-sha256.txt').trim().split('\n').map(line => line.split(/\s+/).reverse()))
const digest = file => createHash('sha256').update(readFileSync(join(root, 'src', file))).digest('hex')

test('seven font faces and both SIL OFL files are byte-identical to source', () => {
  const fonts = Object.keys(hashes).filter(file => file.startsWith('fonts/')).sort()
  assert.equal(fonts.filter(file => file.endsWith('.woff2')).length, 7)
  const licenses = ['fonts/OFL-IBMPlex.txt', 'fonts/OFL-InstrumentSerif.txt']
  assert.deepEqual(fonts.filter(file => file.endsWith('.txt')), licenses)
  assert.deepEqual(readdirSync(join(root, 'src/fonts')).map(name => 'fonts/' + name).sort(), fonts)
  const references = [...css.matchAll(/src: url\('\.(\/fonts\/[^']+\.woff2)'\) format\('woff2'\);/g)].map(([, file]) => file.slice(1)).sort()
  assert.deepEqual(references, fonts.filter(file => file.endsWith('.woff2')))
  assert.equal([...css.matchAll(/@font-face\s*\{/g)].length, 7)
  for (const font of fonts) assert.equal(digest(font), hashes[font], font)
  for (const license of licenses) assert.match(read('src/' + license), /SIL OPEN FONT LICENSE Version 1\.1/)
})

test('the canonical M2 · C1 mark retains exact bytes, viewBox and slash geometry', () => {
  assert.equal(hashes['mark.svg'], 'f27f294cb387b23a93b1cfbb74a3ce98825a39c415c2dd64276ba5887f4663a1')
  for (const file of ['mark.svg', 'mark-dark.svg']) {
    assert.equal(digest(file), hashes[file], file)
    const mark = read('src/' + file)
    assert.match(mark, /viewBox="0 0 32 32"/)
    assert.deepEqual([...mark.matchAll(/<polygon points="([^"]+)"/g)].map(([, pts]) => pts), [
      '3.5,26 9.5,6 14.3,6 8.3,26',
      '11.3,26 17.3,6 22.1,6 16.1,26',
      '19.1,26 25.1,6 29.5,6 23.5,26',
    ])
  }
})

function* walk(dir) {
  for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
    const file = join(dir, entry.name)
    if (entry.isDirectory()) yield* walk(file)
    else yield file
  }
}
function checkLocal(file, value) {
  if (['/privacy', '/terms', '/components/copy'].includes(value)) value += '.html'
  if (value === 'mailto:hello@mistystep.io') return
  if (value.startsWith('#')) return
  value = value.split(/[?#]/)[0]
  const path = value.startsWith('/') && !value.startsWith('//') ? join(root, 'dist', value) : resolve(root, file, '..', value)
  assert.doesNotMatch(value, /^(?:[a-z][a-z\d+.-]*:|\/\/)/i, `${file}: ${value}`)
  assert.doesNotMatch(relative(root, path), /^\.\./, `${file}: ${value}`)
  assert.ok(statSync(path, { throwIfNoEntry: false }), `${file}: missing ${value}`)
}

test('all browser assets are self-contained and use no inline JS, style, handlers or markup injection', () => {
  // dist/ is the published site: kit at the root, the package under /src/.
  for (const file of walk('dist')) {
    const ext = extname(file)
    if (!['.html', '.svg', '.css', '.js', '.mjs'].includes(ext)) continue
    const code = read(file)
    const withoutXmlNamespace = code.replaceAll('xmlns="http://www.w3.org/2000/svg"', '')
    // The shared footer carries the one external destination, the studio credit.
    // All subresources remain local.
    let externalScan = withoutXmlNamespace
    const destinations = code.includes('data-shell="footer"') || /^dist\/examples\/(folio|instrument)\.html$/.test(file) ? new Set(['https://mistystep.io']) : null
    if (destinations) {
      const seenExternal = []
      externalScan = withoutXmlNamespace.replace(/<a\b([^>]*\bhref\s*=\s*["']https:\/\/[^"']+["'][^>]*)>/gi, (full, attrs) => {
        const href = /\bhref\s*=\s*["']([^"']+)["']/i.exec(attrs)?.[1] ?? ''
        assert.ok(destinations.has(href), `unverified external anchor in ${file}: ${href}`)
        assert.match(attrs, /\btarget\s*=\s*["']_blank["']/i, `external link must open safely in new tab: ${href}`)
        assert.match(attrs, /\brel\s*=\s*["']noopener noreferrer["']/i, `external link must carry rel="noopener noreferrer": ${href}`)
        assert.doesNotMatch(attrs, /\bdata-example\b/i, `external link must not simulate navigation with toast: ${href}`)
        seenExternal.push(href)
        return '<a data-verified-external>'
      })
      assert.deepEqual([...new Set(seenExternal)].sort(), [...destinations].sort(), 'all verified outbound links must be present')
    }
    assert.doesNotMatch(externalScan, /(?:\bhttps?:\/\/|(?:href|src)\s*=\s*["']\/\/)/i, file)
    assert.doesNotMatch(code, /\b(?:innerHTML|outerHTML|insertAdjacentHTML|setAttributeNS)\b|\beval\s*\(|new\s+Function\b/, file)
    assert.doesNotMatch(code, /\.style\b|\bsetAttribute\s*\(\s*['"](?:style|on\w+)['"]/i, file)
    if (ext === '.html' || ext === '.svg') {
      assert.doesNotMatch(code, /<style\b|\s(?:style|on[a-z]+|srcdoc)\s*=/i, file)
      assert.doesNotMatch(code, /\bjavascript\s*:/i, file)
      for (const [, attrs, inline] of code.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
        assert.match(attrs, /\bsrc\s*=/i, file)
        assert.equal(inline.trim(), '', file)
      }
      for (const [, value] of externalScan.matchAll(/\b(?:href|src)\s*=\s*["']([^"']+)["']/gi)) checkLocal(file, value)
    }
    if (ext === '.css') {
      assert.doesNotMatch(code, /@import\b/i, file)
      for (const [, value] of code.matchAll(/\burl\(\s*["']?([^"'\s)]+)["']?\s*\)/gi)) checkLocal(file, value)
    }
    if (ext === '.mjs') {
      for (const [, value] of code.matchAll(/\bfrom\s+["']([^"']+)["']/g)) checkLocal(file, value)
      assert.doesNotMatch(code, /\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon/, file)
    }
  }
})

test('the external theme bootstrap blocks the parser before all stylesheets', () => {
  for (const [file, tag] of [['kit/index.html', '<script src="/src/theme-init.js"></script>'], ['dist/tune/index.html', '<script src="/src/theme-init.js"></script>'], ['kit/404.html', '<script src="/src/theme-init.js"></script>']]) {
    const html = read(file)
    assert.ok(html.indexOf(tag) > html.indexOf('<head>'), file)
    assert.ok(html.indexOf(tag) < html.indexOf('rel="stylesheet"'), file)
    assert.ok(html.indexOf(tag) < html.indexOf('</head>'), file)
  }
})

test('keyboard focus uses the real segment labels and their contrasting selected colors', () => {
  const primitives = read('src/primitives.css').replace(/\/\*[\s\S]*?\*\//g, '')
  const selected = ".mb .mb-segment > button[aria-selected='true']"
  const keyboard = ':has(> button:focus-visible)'
  const spring = `.mb .mb-segment:has(> .mb-segment-ink):not(${keyboard}) > button[aria-selected='true']`
  const rules = Object.fromEntries([...primitives.matchAll(/([^{}]+)\{([^{}]+)\}/g)]
    .map(([, selector, declarations]) => [selector.trim(), declarations.trim()]))
  assert.match(rules[selected], /background: var\(--mb-cta-bg\);/)
  assert.match(rules[selected], /color: var\(--mb-cta-fg\);/)
  assert.match(rules[spring], /background: transparent;/)
  assert.match(rules[`.mb-segment${keyboard} > .mb-segment-ink`], /visibility: hidden;/)
  assert.match(rules['.mb .mb-segment > button:focus-visible'], /outline-offset: -2px;/)
  assert.equal(rules['.mb .mb-segment > button:hover'], undefined, 'selected segment button must not inherit unselected hover color')
  assert.match(rules[".mb .mb-segment > button:not([aria-selected='true'], [aria-current='page']):hover"], /color: var\(--mb-ink\);/)
})

test('the tuner loads its fonts from CSS without preloading ones a page may not use', () => {
  const html = read('dist/tune/index.html')
  assert.doesNotMatch(html.slice(0, html.indexOf('</head>')), /<link\b[^>]*rel="preload"[^>]*as="font"/i)
})

test('package exports resolve without installs, build steps or dependencies', () => {
  const pkg = JSON.parse(read('package.json'))
  for (const key of ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']) {
    assert.deepEqual(pkg[key] ?? {}, {}, key)
  }
  for (const [key, file] of Object.entries(pkg.exports)) {
    assert.ok(['./src/', './brand/', './guide/'].some(base => file.startsWith(base)), key)
    assert.ok(statSync(join(root, file.replace(/\*$/, '')), { throwIfNoEntry: false }), key)
  }
  assert.equal(pkg.name, '@misty-step/manaburn')
  assert.equal(pkg.publishConfig.access, 'public')
  assert.equal(pkg.repository.url, 'git+https://github.com/misty-step/manaburn.git')
  assert.deepEqual(pkg.files, ['src', 'scripts/chrome-audit.mjs', 'scripts/unslop-probe.mjs', 'brand', 'guide', 'intent/design/DESIGN.md', 'IDENTITY.md'], 'the kit stays out of the consumer package')
  for (const entry of ['theme.mjs', 'springs.mjs', 'field.mjs', 'manaburn.css', 'primitives.css', 'tokens.json', 'mark.svg', 'theme-init.js']) {
    assert.equal(pkg.exports['./' + entry], './src/' + entry)
  }
})

test('the browser owns page links without stage link interception or per-link allowlists', () => {
  const html = read('dist/tune/index.html')
  const kitJs = read('dist/tune/kit.mjs')
  for (const attr of ['data-external', 'data-standalone', 'data-noop']) {
    assert.ok(!html.includes(attr), `dist/tune/index.html must not carry per-link attribute ${attr}`)
    assert.ok(!kitJs.includes(attr), `dist/tune/kit.mjs must not recognize per-link attribute ${attr}`)
  }
  assert.doesNotMatch(kitJs, /dataset\.(?:external|standalone)/, 'dist/tune/kit.mjs must not whitelist individual links')
  assert.doesNotMatch(html, /<a\b[^>]*\bdata-go\s*=/i, 'anchors must use native href destinations, not data-go interception')
  assert.doesNotMatch(html, /<a\b[^>]*\bdata-example\s*=/i, 'anchors must not imitate navigation with data-example')
  assert.doesNotMatch(kitJs, /closest\([^)]*a\[href\]/, 'stage click handler must not intercept a[href]')
  assert.doesNotMatch(kitJs, /matches\(\s*['"]a\[href\]['"]\s*\)\s*\{\s*event\.preventDefault/s, 'stage must not swallow anchor clicks')
})

test('buttons and interactive links use plain labels with zero decorative arrow icons or glyphs', () => {
  for (const file of ['dist/index.html', 'dist/components/index.html', 'dist/motion/index.html', 'dist/surfaces/index.html', 'dist/docs/index.html', 'dist/tune/index.html', 'dist/404.html', 'dist/examples/folio.html', 'dist/examples/instrument.html']) {
    const html = read(file)
    assert.doesNotMatch(html, /#i-arrow|#i-out|id="i-arrow"|id="i-out"/, `${file} must not ship decorative arrow symbols`)
    for (const [, inner] of html.matchAll(/<(?:button|a)\b[^>]*>([\s\S]*?)<\/(?:button|a)>/gi)) {
      assert.doesNotMatch(inner, /[→↗»]/, `${file} button/link must not embed directional arrow glyph: ${inner}`)
    }
  }
})
