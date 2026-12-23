/** The freight desk's ledger: a dense table of consignments, filtered and sorted. Pure. */
const ROUTES = ['Holm to Skerry', 'Skerry to Holm', 'Holm to Eastness', 'Skerry to Vane', 'Eastness to Holm', 'Vane to Skerry']
export const VESSELS = Object.freeze({ marram: 'Marram', fulmar: 'Fulmar', longreach: 'Long Reach', nightjar: 'Nightjar' })
export const STATUSES = Object.freeze({ delivered: 'Delivered', transit: 'On the way', papers: 'Needs papers', held: 'Held' })
const STATES = ['delivered', 'transit', 'held', 'delivered', 'papers', 'delivered', 'transit']
// What was shipped, and how many tonnes of it.
const GOODS = [
  ['Seed potatoes, 40 sacks', 1], ['Wind turbine bearing', 3.8], ['School library books', .3], ['Ewes, 60 head', 4.2],
  ['Bottled gas, 24 cylinders', 1.1], ['Kitchen units for the inn', .9], ['Vaccines, chilled', .1], ['Roof slates, 12 crates', 7.4],
  ['Smoked haddock, iced', .6], ['Community hall piano', .4], ['Fence posts and wire', 2.7], ['Post and parcels', .5],
  ['Outboard motors, two', .2], ['Barley for the distillery', 12], ['Empty casks, 80', 3.6], ['Hospital linen', .4],
  ['Diesel, 4 tanks', 8], ['Wool bales, 32', 4.8], ['Solar panels, 18', .4], ['Bread flour and yeast', 1.3],
  ['Lobster creels, 200', 2.4], ['Tractor gearbox', .7], ['Exam papers, sealed', .1], ['Garden compost, 6 pallets', 5.1],
]
const vessels = Object.values(VESSELS)
// Deterministic so every visitor sees the same ledger.
export const LEDGER = Object.freeze(GOODS.map(([goods, weight], i) => Object.freeze({
  id: `KF-${4180 - i * 7}`,
  goods,
  route: ROUTES[(i * 5) % ROUTES.length],
  vessel: vessels[(i * 3) % vessels.length],
  status: STATES[i % STATES.length],
  weight,
  charge: 18 + weight * 65,
  booked: `${String(12 - Math.floor(i / 4)).padStart(2, '0')} Dec ${String(17 - (i % 4) * 3).padStart(2, '0')}:${String((i * 17) % 60).padStart(2, '0')}`,
})))
export const COLUMNS = Object.freeze([
  { key: 'id', label: 'No.', numeric: false },
  { key: 'goods', label: 'Goods', numeric: false },
  { key: 'route', label: 'Route', numeric: false },
  { key: 'vessel', label: 'Vessel', numeric: false },
  { key: 'status', label: 'Status', numeric: false },
  { key: 'weight', label: 'Tonnes', numeric: true },
  { key: 'charge', label: 'Charge', numeric: true },
  { key: 'booked', label: 'Booked', numeric: true },
])
export const table = () => ({ query: '', status: 'all', sort: 'booked', dir: 'desc' })

export function reduceTable(state, action) {
  switch (action.type) {
    case 'query': return { ...state, query: String(action.value ?? '') }
    case 'status': return { ...state, status: action.value === 'all' || Object.hasOwn(STATUSES, action.value) ? action.value : state.status }
    case 'sort': {
      const column = COLUMNS.find((c) => c.key === action.key)
      if (!column) return state
      if (state.sort === action.key) return { ...state, dir: state.dir === 'asc' ? 'desc' : 'asc' }
      return { ...state, sort: action.key, dir: column.numeric ? 'desc' : 'asc' }
    }
    case 'clear': return { ...state, query: '', status: 'all' }
    default: return state
  }
}
export function rows(state, all = LEDGER) {
  const words = state.query.toLowerCase().split(/\s+/).filter(Boolean)
  const out = all.filter((r) => (state.status === 'all' || r.status === state.status)
    && words.every((w) => `${r.id} ${r.goods} ${r.route} ${r.vessel}`.toLowerCase().includes(w)))
  const sign = state.dir === 'asc' ? 1 : -1
  return out.sort((a, b) => {
    const x = a[state.sort]
    const y = b[state.sort]
    return sign * (typeof x === 'number' ? x - y : String(x).localeCompare(String(y))) || a.id.localeCompare(b.id)
  })
}
export const totals = (list) => ({
  count: list.length,
  weight: Math.round(list.reduce((n, r) => n + r.weight, 0) * 10) / 10,
  charge: list.reduce((n, r) => n + r.charge, 0),
})
