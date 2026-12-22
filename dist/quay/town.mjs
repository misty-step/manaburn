// One late boat, nine places. Everything on the quay follows from when the ferry docks.
// Times are minutes after midnight. No randomness and no clock: the same delay always gives the same evening.
export const DUE = 18 * 60 + 10, NOW = 17 * 60 + 50, LATEST = 90
export const clock = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.round(m) % 60).padStart(2, '0')}`
const next5 = m => Math.ceil(m / 5) * 5
const DRAUGHT = 3.6, HIGH = 17 * 60 + 10
/** Water over berth 1. High at 17:10, then falling for six hours. */
export const depth = m => 2.9 + 1.5 * Math.cos(2 * Math.PI * (m - HIGH) / 745)
const SLOTS = [1110, 1130, 1150, 1170, 1190, 1210], CLOSES = 20 * 60
const SONGS = [['Salt on the Radio', 4], ['Marguerite, Slowly', 6], ['Two Lamps', 3], ['The Long Way to Skerry', 7], ['Kelp Waltz', 5], ['Harbour Dog', 4], ['Rain, Then Brass', 8], ['Ninety Fathoms', 9], ['Paper Oars', 6], ['Goodnight, Capstan', 7], ['A Lantern for Ines', 6], ['Slack Water', 8], ['The Gull’s Opinion', 4], ['Last Bus to Holm', 7], ['Low Water Theme', 9]]
const BUSES = [1105, 1135, 1165, 1195, 1225]

export function town(late = 0, lamps = 70) {
  late = Math.min(LATEST, Math.max(0, Math.round(late)))
  const docks = DUE + late, water = depth(docks), deep = water >= DRAUGHT, berth = deep ? 1 : 2
  const turn = Math.max(19 * 60, docks + 35), tern = 18 * 60 + 45

  const ada = SLOTS.find(slot => slot >= docks + 15) ?? SLOTS.at(-1), open = SLOTS.filter(slot => slot !== ada)
  const list = [{ who: 'Ada Moreno', why: 'Stitches out', at: ada, boat: true }, { who: 'Jonas Pell', why: 'Knee', at: open[0] }, { who: 'Rosa Lind', why: 'Flu jab', at: open[1] }].sort((a, b) => a.at - b.at)

  const songs = []; let filled = 0
  for (const [name, length] of SONGS) { if (filled >= late) break; songs.push({ name, length, at: DUE + 2 + filled }); filled += length }

  const deskOpen = next5(docks + 10), dropBox = deskOpen > 19 * 60
  const hours = (docks + 20 - (17 * 60 + 55)) / 60, energy = 24 * .06 * hours * lamps / 100
  const bus = BUSES.find(m => m >= docks + 8)
  const waiting = 8 + Math.round(late * .4)
  return {
    late, docks, status: late < 5 ? 'On time' : `${late} min late`,
    office: { berth, water, note: deep ? `Berth 1 has ${water.toFixed(1)} m` : `Berth 1 is too shallow, ${water.toFixed(1)} m`, rows: [
      { boat: 'Marrow', from: 'Skerry', due: DUE, now: docks, berth }, { boat: 'Tern', from: 'Holm', due: tern, now: tern, berth: deep ? 2 : 1 }, { boat: 'Marrow', from: 'out to Skerry', due: 19 * 60, now: turn, berth }] },
    bakery: { ovenAt: docks - 17, wait: docks - 17 - NOW, rolls: 40 + waiting, waiting },
    clinic: { list, stays: ada >= CLOSES, moved: ada > 18 * 60 + 30 },
    radio: { songs, filled, report: docks + 2 },
    tide: { water, deep, high: HIGH },
    library: { closes: dropBox ? 18 * 60 + 30 : Math.max(18 * 60 + 30, deskOpen), dropBox },
    inn: { soup: docks + 25, box: docks > 19 * 60 + 15 },
    power: { off: docks + 20, energy, cost: energy * .31 },
    ticket: { docks, sailed: Math.min(1, Math.max(.05, 1 - (docks - NOW) / 115)), bus, spare: bus - docks },
  }
}
