import { createIcon } from '/src/icons.mjs'

export const editKey = 'manaburn.library.edits.1'
const catalog = document.querySelector('#catalog')
const mobile = document.querySelector('#mobile-catalog')
const browse = document.querySelector('#browse')
const find = document.querySelector('#find')
const narrow = matchMedia('(max-width: 820px)')
const links = [...catalog.querySelectorAll('a')]
const groups = [...catalog.querySelectorAll('.rail-group')]
for (const el of document.querySelectorAll('#catalog [data-rail-icon],#browse [data-rail-icon]')) el.append(createIcon(el.dataset.railIcon))

// Match labels before incidental words in descriptions when pressing Enter.
const labels = new Map(links.map(a => [a, a.textContent.replace(/New$/, '').toLowerCase()]))
const query = () => find.value.trim().toLowerCase()
export function filter() {
  const term = query()
  for (const group of groups) {
    const heading = group.querySelector('h2').textContent
    for (const link of group.querySelectorAll('a')) {
      const text = labels.get(link)
      link.hidden = !text.includes(term) && text + 's' !== term &&
        !heading.toLowerCase().includes(term) && !link.dataset.search.toLowerCase().includes(term)
    }
    group.hidden = !group.querySelector('a:not([hidden])')
  }
  document.querySelector('#no-results').hidden = groups.some(group => !group.hidden)
}
function open() {
  mobile.append(catalog)
  mobile.hidden = false
  browse.setAttribute('aria-expanded','true')
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
    mobile.animate([{opacity:0,translate:'0 -6px'},{opacity:1,translate:'0 0'}],{duration:180})
  if (!matchMedia('(pointer: coarse)').matches) find.focus({preventScroll:true})
}
export function closeCatalog({focus = false} = {}) {
  find.value = ''
  filter()
  if (mobile.hidden) return
  mobile.hidden = true
  browse.setAttribute('aria-expanded','false')
  document.querySelector('#shelf').append(catalog)
  if (focus) browse.focus({preventScroll:true})
}
export function reveal(link) {
  if (!link || narrow.matches) return
  const list = catalog.querySelector('.rail-scroll')
  const row = link.getBoundingClientRect(), box = list.getBoundingClientRect()
  if (row.bottom > box.bottom || row.top < box.top) list.scrollTop += row.top - box.top - box.height / 2
}
browse.onclick = () => mobile.hidden ? open() : closeCatalog()
find.oninput = filter
find.onkeydown = e => {
  if (e.key === 'Enter' && !e.isComposing) {
    e.preventDefault()
    const term = query()
    const matches = links.filter(a => !a.hidden)
    const best = matches.find(a => labels.get(a) === term) ??
      matches.find(a => labels.get(a).includes(term)) ?? matches[0]
    best?.click()
  }
}
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && catalog.contains(e.target)) {
    closeCatalog({focus:true})
    reveal(catalog.querySelector('[aria-current]'))
  }
  if (e.key !== '/' || e.ctrlKey || e.altKey || e.metaKey || e.target.isContentEditable ||
      e.target.closest('input,textarea,select,dialog') || document.querySelector(':modal')) return
  e.preventDefault()
  if (narrow.matches && mobile.hidden) open()
  find.focus()
})
narrow.addEventListener('change', () => { if (!narrow.matches) closeCatalog() })
if (!document.querySelector('#library-panel')) {
  // Keep the example's enumerated variations when following a rail link
  // from another tool. The library validates every option on arrival.
  function restoreLinks() {
    try {
      const edits = new URLSearchParams(sessionStorage.getItem(editKey) || '')
      for (const link of links) {
        const id = link.dataset.entry
        if (!id) continue
        link.hash = id + (edits.has(id) ? '?' + edits.get(id) : '')
      }
    } catch { /* a private window can still follow the default links */ }
  }
  window.addEventListener('pageshow',restoreLinks)
  restoreLinks()
  const update = () => {
    const here = links.find(a => a.pathname === location.pathname && a.hash === location.hash) ??
      links.find(a => a.pathname === location.pathname && !a.hash) ??
      (location.pathname === '/table-behaviors/' && catalog.querySelector('[data-entry="table"]'))
    for (const a of links) {
      if (a === here) a.setAttribute('aria-current','page')
      else a.removeAttribute('aria-current')
    }
    reveal(here)
  }
  catalog.addEventListener('click', e => { if (e.target.closest('a')) closeCatalog() })
  window.addEventListener('hashchange',update)
  update()
}
