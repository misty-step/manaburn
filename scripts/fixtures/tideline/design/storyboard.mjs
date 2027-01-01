import * as design from './components.mjs'

const skerra = { time: '09:10', island: 'Skerra', berth: 2, places: 14 }

export const SailingRow = {
  why: 'Puts the time first and the one action last, so a passenger can decide without reading the whole board.',
  states: {
    'On time': () => design.SailingRow({ ...skerra, status: 'on-time' }),
    Boarding: () => design.SailingRow({ ...skerra, status: 'boarding' }),
    Delayed: () => design.SailingRow({ time: '09:45', island: 'Little Brannock and the Outer Holms', berth: 1, status: 'delayed', note: 'Now 10:05', places: 31 }),
    Cancelled: () => design.SailingRow({ ...skerra, status: 'cancelled', note: 'Wind over 40 knots' }),
  },
}

export const PlaceButton = {
  why: 'Holding a place can be undone, so the button keeps its width and answers in words.',
  states: {
    Free: () => design.PlaceButton({ places: 14 }),
    Held: () => design.PlaceButton({ places: 14, held: true }),
    Full: () => design.PlaceButton({ places: 0 }),
  },
}

export const TideGauge = {
  why: 'Small boats can only land near high water. The wall shows how much is left.',
  states: {
    Rising: () => design.TideGauge({ hour: 9, high: 4.6, low: 0.8, highAt: 12 }),
    'Low water': () => design.TideGauge({ hour: 6, high: 4.6, low: 0.8, highAt: 12 }),
  },
}
