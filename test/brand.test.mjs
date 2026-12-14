import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createFieldGlyph } from '../src/brand.mjs'
import { FIELD_FORMS } from '../src/field.mjs'

test('every field has a distinct silhouette with round and square glyphs', () => {
  const doc = {
    createElementNS(ns, tag) {
      assert.equal(ns, 'http://www.w3.org/2000/svg')
      return {
        tag, attrs: {}, children: [],
        setAttribute(key, value) { this.attrs[key] = value },
        append(child) { this.children.push(child) },
      }
    },
  }
  for (const sharp of [false, true]) {
    const patterns = new Set()
    for (const form of FIELD_FORMS) {
      const { children } = createFieldGlyph(form, { doc, sharp })
      assert.ok(children.length && children.every(el => el.tag === (sharp ? 'rect' : 'circle')))
      const points = children.map(({ attrs: a }) => sharp ? [a.x, a.y] : [a.cx, a.cy])
      const pattern = JSON.stringify(points.sort())
      assert.ok(!patterns.has(pattern), form)
      patterns.add(pattern)
    }
  }
})
