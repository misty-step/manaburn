import { mountDialog, mountToast } from '/src/controls.mjs'
import { createIcon } from '/src/icons.mjs'
import { choose } from '/home/tools.mjs'

const sample = document.querySelector('#sample')
const confirm = document.querySelector('#confirm')
const icon = document.querySelector('#symbol')
const disable = document.querySelector('#disable')
const variant = document.querySelector('#variant')
const toast = mountToast(document.querySelector('#toast'))
const modal = mountDialog(document.querySelector('#open'), document.querySelector('dialog'))
const treatments = ['mb-pill', 'mb-pill mb-pill-secondary', 'mb-pill mb-pill-ghost']
const settings = new URLSearchParams(location.search)
let selected = 0

function render() {
  for (const button of [sample, confirm]) {
    button.className = treatments[selected]
    button.disabled = disable.checked
    button.textContent = 'Copy link'
    if (icon.checked) button.prepend(createIcon('copy'))
  }
  const svg = icon.checked ? new XMLSerializer().serializeToString(sample.querySelector('svg')) : ''
  const disabled = sample.disabled ? ' disabled' : ''
  document.querySelector('#code').textContent =
    `<button type="button" class="${sample.className}"${disabled}>${svg}Copy link</button>`
}
choose(variant, index => { selected = index; render() })
icon.addEventListener('change', render)
disable.addEventListener('change', render)
icon.checked = settings.has('icon')
variant.querySelectorAll('button')[['outline','quiet'].indexOf(settings.get('look')) + 1].click()

async function share() {
  const link = new URL('/components/copy', location.origin)
  if (selected) link.searchParams.set('look', ['solid', 'outline', 'quiet'][selected])
  if (icon.checked) link.searchParams.set('icon', '1')
  modal.close()
  try {
    await navigator.clipboard.writeText(link.href)
    toast.show('Link copied')
  } catch {
    window.prompt('Copy this link', link.href)
  }
}
sample.addEventListener('click', share)
confirm.addEventListener('click', share)
