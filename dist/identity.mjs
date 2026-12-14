// Studies live in the playground. None of these choices replace a package mark.
export const marks = ['Ridge','Pass','Ember','Sun','Flight','Seal','Knot']
export const faces = ['Book','Cut','Italic','Capitals','Plex']
const pairings = ['Book','Cut','Italic','Book','Capitals','Plex','Cut']
export const pairing = mark => pairings[marks.indexOf(mark)]
export const markURL = mark => new URL(mark === 'Ridge' ? 'src/manaburn.svg' : 'marks/' + mark.toLowerCase() + '.svg',import.meta.url).href

export function imprint(el,mark,face) {
  const image = document.createElement('img')
  image.alt = ''
  image.src = markURL(mark)
  const text = document.createElement('span')
  text.textContent = 'Manaburn'
  el.classList.add('imprint')
  el.dataset.face = face
  el.replaceChildren(image,text)
}

export function previewCover(measure) {
  const url = new URL(location.href)
  let mark = url.searchParams.get('mark')
  if (!marks.includes(mark)) return
  const cover = document.querySelector('.cover')
  const tool = document.createElement('div')
  tool.className = 'mark-picker'
  const library = document.createElement('a')
  const arrows = [-1,1].map(step => {
    const button = document.createElement('button')
    button.type = 'button'
    button.setAttribute('aria-label',step < 0 ? 'Previous mark' : 'Next mark')
    button.onclick = () => {
      mark = marks[(marks.indexOf(mark) + step + marks.length) % marks.length]
      const address = new URL(location.href)
      address.searchParams.set('mark',mark)
      history.replaceState(null,'',address)
      show()
    }
    return button
  })
  tool.append(arrows[0],library,arrows[1])
  cover.prepend(tool)
  function show() {
    const face = url.searchParams.get('type')
    const chosen = faces.includes(face) ? face : pairing(mark)
    imprint(cover.querySelector('h1'),mark,chosen)
    document.querySelector('link[rel=icon]').href = markURL(mark)
    library.href = 'library/#identity?mark=' + mark + (faces.includes(face) ? '&type=' + face : '')
    library.textContent = mark
    library.setAttribute('aria-label','Edit ' + mark + ' in the identity library')
    measure()
    document.fonts.ready.then(measure)
  }
  show()
}
