import { mountSelect, mountMultiSelect, mountSegmentedTabs, mountDialog, mountToast, mountDrawer, mountRail } from '../src/controls.mjs'
import { createIcon } from '../src/icons.mjs'

const $ = selector => document.querySelector(selector)
mountSegmentedTabs($('#flavors'))

// Fixed study, not a game. Place stones on the intersections, not in squares.
const board = [
  '.........',
  '..w..b...',
  '.wb..bww.',
  '..b.wbbwb',
  '...wbwbw.',
  '..w.wbb..',
  '..w.bwwb.',
  '...b..bb.',
  '.........',
]
for (const point of board.join('')) {
  const stone = document.createElement('span')
  stone.className = point === '.' ? 'empty' : point
  $('.board').append(stone)
}

for (const item of document.querySelectorAll('[data-icon]')) item.prepend(createIcon(item.dataset.icon))
mountRail($('#rail'), $('.mb-rail-toggle'), { name: 'rail' })
mountDrawer($('#open'), $('#drawer'))

const prints = [
  'After the rain', 'Birch grove', 'Cliff library', 'Dawn ferry', 'East wind', 'Fjord',
  'Glass orchard', 'Harbor', 'Ink garden', 'Juniper', 'Kingfisher', 'Lantern wake',
  'Moonrise', 'Night watch', 'Observatory', 'Paper valley', 'Quarry', 'River crossing',
  'Switchyard', 'Tea house', 'Under the bridge', 'Violet sky', 'Winter light', 'Zenith',
]
const cover = $('#cover'), inside = $('#inside')
prints.forEach((name, i) => {
  cover.add(new Option(name))
  inside.add(new Option(name, name, false, i === 2 || i === 11))
})
mountSelect(cover)
mountMultiSelect(inside, { placeholder: 'Choose prints' })
const toast = mountToast($('#receipt'))
function update() {
  const pages = Array.from(inside.selectedOptions, option => option.label)
  $('#selection').textContent = 'Cover: ' + cover.value
  $('#pages').replaceChildren(...(pages.length ? pages : ['Cover only']).map(name => {
    const row = document.createElement('li')
    row.textContent = name
    return row
  }))
  $('#count').textContent = pages.length + (pages.length === 1 ? ' page' : ' pages')
}
update()
for (const field of [cover, inside]) field.addEventListener('change', update)
mountDialog($('#review'), $('#proof'))
$('#confirm').addEventListener('click', () => {
  $('#count').textContent = 'Confirmed'
  requestAnimationFrame(() => toast.show('Print selection confirmed for this example.'))
})
