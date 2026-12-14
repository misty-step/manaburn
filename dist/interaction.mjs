// Keep the press visible through navigation, including a slow first visit.
// Leave the browser in charge of opening links and restoring history.
let pending, timer
function release() {
  clearTimeout(timer)
  pending?.removeAttribute('data-opening')
  pending = null
}
document.addEventListener('click', event => {
  const link = event.target.closest('a[href]')
  if (!link || link.hasAttribute('download') || event.defaultPrevented ||
    event.button || event.metaKey || event.altKey || event.ctrlKey || event.shiftKey) return
  release()
  pending = link
  link.dataset.opening = ''
  timer = setTimeout(release, link.target === '_blank' || link.href.startsWith(location.href.split('#')[0] + '#') ? 240 : 1600)
})
window.addEventListener('pageshow',release)
