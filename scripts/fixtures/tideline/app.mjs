import { mountKit } from '/manaburn/kit.mjs'
import { SailingRow, TideGauge } from './design/components.mjs'

mountKit()
const sailings = [
  { time: '09:10', island: 'Skerra', berth: 2, status: 'boarding', places: 14 },
  { time: '09:45', island: 'Little Brannock', berth: 1, status: 'delayed', note: 'Now 10:05', places: 31 },
  { time: '11:20', island: 'Fulmar Sound', berth: 2, status: 'on-time', places: 0 },
]
const board = document.querySelector('#board'), search = document.querySelector('#island')
function draw() {
  const wanted = search.value.trim().toLowerCase(), found = sailings.filter(({ island }) => island.toLowerCase().includes(wanted))
  board.replaceChildren(...found.map(SailingRow))
  if (!found.length) board.textContent = 'No sailing goes there today.'
}
search.addEventListener('input', draw)
draw()
document.querySelector('#tide').append(TideGauge({ hour: 9, high: 4.6, low: 0.8, highAt: 12 }))
