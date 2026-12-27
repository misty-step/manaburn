/** The seed library's catalogue: real varieties, and the search over them. */
export const SEEDS = Object.freeze([
  { name: 'Brandywine', crop: 'Tomato', summary: 'large, pink and late, for slicing', depth: '6 mm', days: '80 to 100', sow: 'Indoors, March to April', detail: 'Potato-leaved and tall. Give it a stout cane and pinch out the side shoots every week. The fruit bruises, so pick it a day early.' },
  { name: 'Cherokee Purple', crop: 'Tomato', summary: 'dusky, smoky and sweet', depth: '6 mm', days: '80 to 90', sow: 'Indoors, March to April', detail: 'Shoulders stay green when it is ripe. Press near the stem instead of judging by color.' },
  { name: 'Moneymaker', crop: 'Tomato', summary: 'steady red fruit, happy under glass', depth: '6 mm', days: '75 to 85', sow: 'Indoors, February to April', detail: 'A good first tomato. Trusses hold about eight even fruit and it forgives a missed watering.' },
  { name: 'Cherry Belle', crop: 'Radish', summary: 'quick, round and mild', depth: '12 mm', days: '22 to 28', sow: 'Outdoors, March to September', detail: 'Sow a short row every two weeks. Pull them at the size of a marble, before they turn woolly.' },
  { name: 'French Breakfast', crop: 'Radish', summary: 'quick, long and white-tipped', depth: '12 mm', days: '25 to 30', sow: 'Outdoors, March to August', detail: 'Crisp and gently hot. Leave two plants to flower and eat the green pods.' },
  { name: 'Little Gem', crop: 'Lettuce', summary: 'small upright hearts, takes light shade', depth: '3 mm', days: '55 to 65', sow: 'Outdoors, March to July', detail: 'Needs light to sprout, so barely cover it. Germination stalls above 25 °C; sow in the evening in summer.' },
  { name: 'Lollo Rossa', crop: 'Lettuce', summary: 'frilled red leaves, takes light shade', depth: '3 mm', days: '50 to 60', sow: 'Outdoors, March to August', detail: 'Pick the outer leaves and it keeps going for a month. The red deepens on cool nights.' },
  { name: 'Lacinato', crop: 'Kale', summary: 'dark, blistered leaves, sweeter after frost', depth: '12 mm', days: '60 to 75', sow: 'Outdoors, April to June', detail: 'Also sold as cavolo nero. Net it against pigeons and white butterflies from the first week.' },
  { name: 'Nantes', crop: 'Carrot', summary: 'blunt, sweet and almost coreless', depth: '6 mm', days: '65 to 75', sow: 'Outdoors, April to July', detail: 'Sow where it will grow; carrots fork when they are moved. Water the drill first, not after.' },
  { name: 'Detroit Dark Red', crop: 'Beetroot', summary: 'deep red and even, stores well', depth: '15 mm', days: '55 to 65', sow: 'Outdoors, April to July', detail: 'Each knobbly seed is a cluster. Thin to one seedling, and cook the thinnings.' },
  { name: 'Scarlet Emperor', crop: 'Runner bean', summary: 'red flowers, long pods, climbs to 2 m', depth: '50 mm', days: '70 to 85', sow: 'After the last frost, May to June', detail: 'Bees set the pods, so grow it near something in flower. Pick every other day or it stops.' },
  { name: 'Blue Lake', crop: 'French bean', summary: 'stringless pods on a climbing plant', depth: '40 mm', days: '55 to 65', sow: 'After the last frost, May to July', detail: 'Rots in cold soil. Wait for 12 °C at the depth of your finger.' },
  { name: 'Sugar Snap', crop: 'Pea', summary: 'eat the pod and all, straight off the vine', depth: '30 mm', days: '60 to 70', sow: 'Outdoors, March to June', detail: 'Grows to 1.8 m and needs netting. Mice love the seed; start it in a gutter indoors if you have them.' },
  { name: 'Waltham Butternut', crop: 'Squash', summary: 'long keeper with a small seed cavity', depth: '25 mm', days: '100 to 110', sow: 'Indoors, April to May', detail: 'Cure the fruit in a warm room for ten days and it keeps until spring.' },
  { name: 'Genovese', crop: 'Basil', summary: 'broad, sweet leaves, hates the cold', depth: '6 mm', days: '60 to 75', sow: 'Indoors, March to June', detail: 'Pinch above a pair of leaves and two stems grow back. Water in the morning, never at night.' },
])

const words = (text) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []

/**
 * Every query word must start a word somewhere in a seed's entry.
 * Name and crop hits rank first. An empty query returns the whole catalogue.
 */
export function search(query, seeds = SEEDS) {
  const terms = words(query)
  if (!terms.length) return seeds.slice()
  const scored = []
  for (const seed of seeds) {
    const name = words(`${seed.name} ${seed.crop}`)
    const body = words(`${seed.summary} ${seed.sow} ${seed.detail}`)
    let score = 0
    for (const term of terms) {
      const inName = name.some((w) => w.startsWith(term))
      const inBody = body.some((w) => w.startsWith(term))
      if (!inName && !inBody) { score = -1; break }
      score += inName ? 3 : 1
    }
    if (score > 0) scored.push([score, seed])
  }
  return scored.sort((a, b) => b[0] - a[0]).map(([, seed]) => seed)
}

/** Split `text` into plain and matched runs so the UI can mark hits without markup strings. */
export function highlight(text, query) {
  const terms = words(query)
  if (!terms.length) return [{ text, hit: false }]
  const runs = []
  const pattern = /[\p{L}\p{N}]+|[^\p{L}\p{N}]+/gu
  for (const [part] of text.matchAll(pattern)) {
    const lower = part.toLowerCase()
    const term = terms.find((t) => lower.startsWith(t))
    if (term) {
      runs.push({ text: part.slice(0, term.length), hit: true })
      if (part.length > term.length) runs.push({ text: part.slice(term.length), hit: false })
    } else runs.push({ text: part, hit: false })
  }
  return runs
}
