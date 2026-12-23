// Studies live in the playground. None of these choices replace a package mark.
export const marks = ['Ridge','Pass','Ember','Sun','Flight','Seal','Knot']
export const faces = ['Book','Cut','Italic','Capitals','Plex']
const pairings = ['Book','Cut','Italic','Book','Capitals','Plex','Cut']
export const pairing = mark => pairings[marks.indexOf(mark)]
export const markURL = mark => new URL(mark === 'Ridge' ? '../src/manaburn.svg' : '../marks/' + mark.toLowerCase() + '.svg',import.meta.url).href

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
