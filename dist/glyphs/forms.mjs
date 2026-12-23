// The pure half of the glyph page: which glyph a link names, how many grains may move, and the code to copy.
import { GLYPH_FORMS } from '/src/glyphs.mjs'

/** Grains per canvas. A glance at the whole page at once stays under 8,000, the footer's flock included. */
export const GRAINS = Object.freeze({ stage: 3000, choice: 230, 24: 90, 48: 190, 96: 420 })
export const formIn = hash => { const name = String(hash ?? '').slice(1); return GLYPH_FORMS.includes(name) ? name : null }
const pack = file => `'@misty-step/manaburn/${file}'`
export const snippet = (form, energy, sound) => `import { mountGlyph } from ${pack('glyphs.mjs')}
${sound ? `import { createSound } from ${pack('sound.mjs')}\n\nconst sound = createSound({ kind: 'app' })\nsound.set(true) // once somebody asks for it\n` : ''}
const glyph = mountGlyph(document.querySelector('canvas'), {
  form: '${form}',
  energy: ${energy},${sound ? '\n  sound,' : ''}
})

glyph.set({ energy: 0.9 }) // livelier
glyph.set({ form: '${GLYPH_FORMS[(GLYPH_FORMS.indexOf(form) + 1) % GLYPH_FORMS.length]}' }) // pour into another`
