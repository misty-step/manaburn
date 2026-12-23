// Bundle a private, offline copy for the Overmind viewer. The source page uses external modules and styles.
import { readFileSync, mkdirSync, writeFileSync, copyFileSync } from 'node:fs'
import { join } from 'node:path'
const out = process.argv[2]
if (!out) throw Error('Pass a fresh output directory')
mkdirSync(out, { recursive: true })
const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
const uri = (path, type) =>
  'data:' + type + ';base64,' + readFileSync(new URL(path, import.meta.url)).toString('base64')
const css =
  read('../../src/manaburn.css').replaceAll(/\.\/fonts\/[\w.-]+\.woff2/g, (path) =>
    uri('../../src/' + path, 'font/woff2'),
  ) +
  read('tokens.css') +
  read('paper.css')
const bundle = (path, names) =>
  'const {' + names + '}=(()=>{\n' + read(path).replaceAll(/^export /gm, '') + '\nreturn {' + names + '}})()\n'
const js =
  bundle('../../src/glyphs.mjs', 'createGrains, placeGrain') +
  bundle('board.mjs', 'makeBoard, notes').replaceAll(/\.\/plates\/preview-\w+\.webp/g, (path) =>
    uri(path, 'image/webp'),
  ) +
  read('study.mjs')
    .replaceAll(/^import .*$/gm, '')
    .replaceAll(/\.\.\/\.\.\/src\/mark(-dark)?\.svg/g, (path) => uri(path, 'image/svg+xml'))
const html = read('index.html')
  .replace(/<link rel="stylesheet"[\s\S]*?<\/script>/, () => '<style>' + css + '</style>')
  .replace('../../src/mark.svg', uri('../../src/mark.svg', 'image/svg+xml'))
  .replace('</body>', () => '<script>\n"use strict"\n' + js + '\n</script></body>')
writeFileSync(join(out, 'index.html'), html)
for (const name of ['OFL-InstrumentSerif.txt', 'OFL-IBMPlex.txt'])
  copyFileSync(new URL('../../src/fonts/' + name, import.meta.url), join(out, name))
copyFileSync(new URL('../../LICENSE', import.meta.url), join(out, 'LICENSE.txt'))
