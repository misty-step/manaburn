// The identity study opens the illustrated cover only on explicit preview links.
import { marks, faces, pairing, imprint, markURL } from '/tune/identity.mjs'
import { mountField } from '/src/field.mjs'
import { theme } from '/shell/shell.mjs'
import { followSite } from '/shell/water.mjs'

export function preview(heading, query) {
  let index = marks.indexOf(query.get('mark'))
  if (index < 0) return false
  const face = query.get('type')
  const intro = heading.parentElement
  const row = document.createElement('div')
  row.className = 'marks'
  const label = document.createElement('output')
  function show() {
    const mark = marks[index]
    imprint(heading, mark, faces.includes(face) ? face : pairing(mark))
    document.querySelector('link[rel=icon]').href = markURL(mark)
    label.textContent = mark
  }
  function arrow(step, name, symbol) {
    const button = document.createElement('button')
    button.className = 'mb-pill mb-pill-secondary'
    button.setAttribute('aria-label', name)
    button.textContent = symbol
    button.addEventListener('click', () => {
      index = (index + step + marks.length) % marks.length
      query.set('mark', marks[index])
      history.replaceState(null, '', '?' + query)
      show()
    })
    return button
  }
  row.append(arrow(-1, 'Previous mark', '←'), label, arrow(1, 'Next mark', '→'))
  intro.append(row)
  show()

  const box = document.createElement('div')
  box.className = 'mb-field'
  box.setAttribute('aria-hidden', 'true')
  box.append(document.createElement('canvas'))
  intro.before(box)
  const sky = mountField(box, box.firstChild, theme.resolved, () => intro)
  followSite(sky)
  addEventListener('pointermove', event => sky.pointer(event.clientX, event.clientY), { passive: true })
  document.documentElement.addEventListener('pointerleave', () => sky.leave())
  addEventListener('pointerdown', event => {
    if (!event.target.closest('a,button')) sky.poke(event.clientX, event.clientY)
  })
  return true
}
