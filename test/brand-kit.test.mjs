import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { iconRequest } from '../scripts/icon-request.mjs'
import { processes } from '@misty-step/manaburn/surfaces.mjs'

const url = new URL(import.meta.resolve('@misty-step/manaburn/brand/brand.json'))
const manifest = JSON.parse(readFileSync(url))
const kit = manifest.$extensions['io.mistystep.manaburn']
const tokens = JSON.parse(readFileSync(new URL('../src/tokens.json',url)))

test('the distributed brand resolves to canonical marks, licensed fonts and usable presets', () => {
  for (const [name, path] of Object.entries(kit.logos)) {
    const canonical = name === 'dark' ? 'mark-dark.svg' : 'mark.svg'
    assert.deepEqual(readFileSync(new URL(path,url)), readFileSync(new URL('../src/'+canonical,url)))
  }
  const editorialDisplay = tokens.registers['editorial-ink'].display.match(/'([^']+)'/)[1]
  for (const [role, paths] of Object.entries(kit.fonts)) {
    const expectedFace = role === 'display' ? editorialDisplay : tokens.typography[role].fontFamily
    assert.equal(manifest.type[role].$value[0], expectedFace)
    for (const path of paths) assert.equal(readFileSync(new URL(path,url)).toString('ascii',0,4), 'wOF2')
  }
  assert.ok(processes.includes(kit.canvas.process))
  assert.ok(tokens.spacing.inset[kit.density])
  assert.ok(statSync(new URL(kit.icons.directory,url)).isDirectory())
  assert.ok(statSync(new URL('BRAND.md',url)).size < 2048)
})

test('OKLCH colors round-trip to the existing editorial-ink sRGB palettes including alpha', () => {
  const ed = tokens.registers['editorial-ink']
  const roles = Object.keys(tokens.colors.light)
  for (const theme of ['light', 'dark']) for (const key of roles) {
    const expected = ed[key][theme]
    const { components: [L,C,H], alpha = 1, hex } = manifest.color[theme][key].$value
    const a = C*Math.cos(H*Math.PI/180), b = C*Math.sin(H*Math.PI/180)
    const l = (L+.3963377774*a+.2158037573*b)**3
    const m = (L-.1055613458*a-.0638541728*b)**3
    const s = (L-.0894841775*a-1.291485548*b)**3
    const rgb = [4.0767416621*l-3.3077115913*m+.2309699292*s,
      -1.2684380046*l+2.6097574011*m-.3413193965*s, -.0041960863*l-.7034186147*m+1.707614701*s]
    const byte = n => Math.round(255*n).toString(16).padStart(2,'0').toUpperCase()
    assert.equal('#'+rgb.map(v => byte(v <= .0031308 ? 12.92*v : 1.055*v**(1/2.4)-.055)).join(''), hex)
    assert.equal(hex + (alpha === 1 ? '' : byte(alpha)), expected)
  }
})

test('offline icon requests pin an approved style and separate exploration from normalization', () => {
  const blank = { ...kit.icons, sRef: null }
  assert.throws(() => iconRequest(blank,{ subjects:['Print'] }), /sRef/)
  assert.equal(iconRequest(blank,{ subjects:['Print'], explore:true }).body.allow_styles,true)
  const lock = { ...blank, sRef: 'test-only' }
  const generate = iconRequest(lock,{ subjects:['Print','Stop'] })
  assert.equal(generate.body.sRef,lock.sRef)
  assert.deepEqual(generate.body.subjects,[{ text:'Print' },{ text:'Stop' }])
  const edit = iconRequest(lock,{ svg:'<svg/>' })
  assert.equal(edit.body.prompt,undefined)
  assert.equal(edit.body.stroke.width,1.5)
  assert.equal(edit.body.attributes.viewBox.width,16)
  assert.equal(Buffer.from(edit.body.svg_source.base64,'base64').toString(),'<svg/>')
})
