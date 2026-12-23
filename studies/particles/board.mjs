const previews = {
  '6c2328a7': './plates/preview-6c2328a7.webp',
  14785026: './plates/preview-14785026.webp',
  cd301ad0: './plates/preview-cd301ad0.webp',
}
// Display original analytical sketches where the capture supplies no rights to the media.
const x = (slug) => 'https://x.com/' + slug.replace('/', '/status/')
const library = 'https://devault.design/ascii-art-generator/library/'
const terms = [
  'Devault terms · project use with no collection resale or implied endorsement',
  'https://devault.design/ascii-art-generator/terms/',
]
const ref =
  'https://github.com/misty-step/supercortex/blob/d36156b87a5f3f8b0acdd97a84fe3e8e0b1840be/taste/references/'
const image = ref + 'assets/figure-and-field/originals/'
const movie = ref + 'assets/manaburn-motion/originals/'
const ascii = 'https://github.com/kailashsr38/ascii-magic-art/blob/main/'
const mit = ['MIT · ASCII Magic', ascii + 'LICENSE']
const unlicensed = ['No licence found · reference only']
const privateArt = ['Studio study · underlying artwork uncleared']
const skills = 'https://github.com/MengTo/Skills/blob/main/'
const film = 'Film',
  picture = 'Picture',
  code = 'Library & code'
const sources = [
  [
    film,
    'Migration',
    '@stoicdesignn',
    x('stoicdesignn/2134911039988973806'),
    'A green stream joins two version numbers. Confluence keeps the endpoints and drops the database cylinders.',
    'transfer',
    unlicensed,
    ['Saved film', 'https://drive.google.com/file/d/193laa0p9aeU3EwH6Rxa24etBc9m_tr3T/view'],
  ],
  [
    film,
    'One day per dot',
    '@UXzadriel',
    x('UXzadriel/2134318527167525234'),
    'Brushing a pile returns both the range and the number of days inside it. Distribution makes a slow response equally countable.',
    'days',
  ],
  [
    film,
    'Drag to filter',
    '@UXzadriel',
    x('UXzadriel/2132864395357442438'),
    'The filter lives on the particle chart itself. Keep the finger beside the values it changes. The capture gives no timing.',
    'brush',
  ],
  [
    film,
    'Thinking aloud',
    '@AadiChowdhury7',
    x('AadiChowdhury7/2130505215350849861'),
    'A waveform shares a line with elapsed time. The text can carry the status even if the wave stops.',
    'signal',
  ],
  [
    film,
    'Etching',
    'Manaburn · frames 0–118',
    ref + 'manaburn-motion.md#etching',
    'At frame 47 the red tip has lifted. By 72 the loose end reaches away from a fixed knot. Fracture holds each endpoint in the same way.',
    'etch',
    privateArt,
    ['Desktop film', movie + 'prints-desktop.mp4'],
    ['Phone film', movie + 'prints-phone.mp4'],
  ],
  [
    film,
    'Undertow',
    'Manaburn · frames 217–338',
    ref + 'manaburn-motion.md#undertow',
    'The landing disturbs the reflection while the horizon holds. Resolve the count immediately and let the last grains settle behind it.',
    'wake',
    privateArt,
    ['Timing study', movie + 'timing.mp4'],
  ],
  [
    picture,
    'Particle profile',
    'Figure and field · 08',
    image + '08-particle-profile.jpg',
    'The lip stays sharp while grains leave the back of the head. Preserve the edge that tells us what we’re reading.',
    'profile',
  ],
  [
    picture,
    'Star veil',
    'Figure and field · 11',
    image + '11-star-veil.jpg',
    'A denser patch of the same specks turns shadow into depth. Quorum uses density to mark the remaining work.',
    'veil',
  ],
  [
    picture,
    'Dissolving mane',
    '@praveenisomer · plate 1 of 13',
    x('praveenisomer/2132075562583646598'),
    'In this shader example the nose is solid blue. Only the trailing edge unravels. Keep that asymmetry when a connection breaks.',
    'mane',
    unlicensed,
    ['Plate 1', 'https://x-media.raznikov.com/2026/12/2132075562583646598-1.png'],
  ],
  [
    picture,
    'Vanishing shoulder',
    '@adrien_ninet · plate 4',
    x('adrien_ninet/2132481421302452392'),
    'The lowest dots stretch into empty paper, leaving room above for a title. Imprint keeps the heading clear.',
    'plate',
    unlicensed,
    ['Plate 4', 'https://x-media.raznikov.com/2026/12/2132481421302452392-4.jpg'],
    ['Generator post', x('adrien_ninet/2132481424825667748')],
  ],
  [
    film,
    'Planet',
    'Devault · 5 seconds',
    library + '#u-2rcyvsz6',
    'A bright rim carries the curve while the interior rotates slowly. A few concentrated marks can keep a boundary readable.',
    '6c2328a7',
    terms,
    [
      'MP4',
      'https://devault-ascii-auth.rk360ironjr.workers.dev/api/library/file/lib/u-2rcyvsz6/full-6c2328a7.mp4',
    ],
  ],
  [
    picture,
    'Split light',
    'Devault · Particle',
    library + '#u-c9uls5rr',
    'Warm and cool points separate parallel streaks. Give each route an identity that survives a crossing.',
    'cd301ad0',
    terms,
  ],
  [
    picture,
    'Silver traces',
    'Devault · Particle',
    library + '#u-in7o3a3s',
    'The same diagonal gesture still reads with a single ink. Compare the house palette on Confluence.',
    '14785026',
    terms,
  ],
  [
    code,
    'Devault ASCII',
    'Saved by @Skirook',
    library,
    'Apply the same particle treatment to a still or a clip. Compare the three library examples here before choosing a density.',
    'rays',
    terms,
    ['Bookmark', x('Skirook/2134901606370156578')],
    ['Four ASCII clips · rights unknown', x('Skirook/2132553055224922372')],
  ],
  [
    code,
    'ASCII Magic',
    '@kail_designs',
    ascii + 'README.md',
    'A scene and its rendering alphabet can change independently. Keep the motion, let a product choose its marks.',
    'ascii',
    ['MIT · two photo exceptions in NOTICE', ascii + 'NOTICE'],
    ['Bookmark', x('kail_designs/2112181119760376066')],
    ['Demo', x('kail_designs/2113322781513592958')],
  ],
  [
    code,
    'Flow field',
    'ASCII Magic · source',
    ascii + 'pieces/flow-field.js',
    'A slowly changing direction field makes many separate samples read as a current. Useful where a route bends.',
    'field',
    mit,
  ],
  [
    code,
    'Constellation word',
    'ASCII Magic · source',
    ascii + 'pieces/constellation-word.js',
    'A small stroke alphabet makes the final word legible even with very few points. A low-density option for page numbers.',
    'type',
    mit,
  ],
  [
    code,
    'Particle rain word',
    'ASCII Magic · source',
    ascii + 'pieces/particle-rain-word.js',
    'Grains have a definite destination inside the letter. Imprint keeps the destination and removes the rain.',
    'number',
    mit,
  ],
  [
    code,
    'Flock',
    'ASCII Magic · source',
    ascii + 'pieces/boids-flock.js',
    'Local spacing and alignment hold a group together even as it splits. A possible model for several agents taking separate tasks.',
    'flock',
    mit,
  ],
  [
    code,
    'Surface dissolve',
    'Meng To · linked skills repository',
    skills + 'agent-skills/3d/hover-particle-dissolve/demo/index.html',
    'The brush dislodges points at the hit location. Keeping a home for every point makes an interruption reversible.',
    'tear',
    ['MIT · skills repository', skills + 'LICENSE'],
    ['Bookmark', x('MengTo/2134258391199690925')],
    ['Technique', skills + 'agent-skills/3d/hover-particle-dissolve/SKILL.md'],
  ],
  [
    code,
    'Points in depth',
    'Three.js · rain demo context',
    'https://github.com/mrdoob/three.js/blob/dev/examples/webgl_points_sprites.html',
    'The saved rain demo separates depth planes. The engine’s sprite example shows how to share a texture across many points.',
    'depth',
    ['MIT · engine only', 'https://github.com/mrdoob/three.js/blob/dev/LICENSE'],
    ['Rain film', x('ai_for_success/2123467103110078747')],
  ],
  [
    film,
    'Seeded reveal',
    '@jh3yy · related technique',
    x('jh3yy/2112661742488830197'),
    'A staggered mask can introduce a dialog in pieces. Reuse a seed to keep the edge stable if the action reverses.',
    'mask',
  ],
  [
    film,
    'Loading',
    '@jakubkrehel · related technique',
    x('jakubkrehel/2134680753569243398'),
    'A grid of small indicators puts their visual weight side by side. Judge waiting at actual label size.',
    'grid',
  ],
  [
    film,
    'Dither waves',
    '@_crisjav via Inspora · texture',
    x('insporadesign/2128715951101350241'),
    'A short loop suggests a continuous contour. Signal keeps the contour but ties its resting point to a timestamp.',
    'waves',
    unlicensed,
    ['Second save', x('handsher_NGU/2129632267538735256')],
  ],
  [
    code,
    'Ditther',
    '@blurrhaus · texture tool',
    'https://ditther.com',
    'Test the same surface in halftone and moving pixels. A useful comparison when a grain starts looking like a screen grid.',
    'grid2',
    unlicensed,
    ['Demo', x('blurrhaus/2128946725180293475')],
    ['Tool post', x('blurrhaus/2129238993074356615')],
  ],
  [
    code,
    'Migration components',
    '@stoicdesignn · follow-up',
    'https://skecher-ui.com',
    'An example of pairing a component with its timeline. The linked Tenon UI repository has an MIT licence, but I couldn’t verify the migration effect there.',
    'track',
    unlicensed,
    ['Author’s link', x('stoicdesignn/2135038340848337310')],
    ['Tenon UI licence', 'https://github.com/CoDesign-Spa27/tenonui/blob/main/LICENSE'],
  ],
]

function node(parent, tag, text, cls) {
  const el = document.createElement(tag)
  if (text) el.textContent = text
  if (cls) el.className = cls
  parent.append(el)
  return el
}
function link(parent, [label, url]) {
  if (!url) return node(parent, 'span', label)
  const a = node(parent, 'a', label + ' ↗')
  a.href = url
  a.target = '_blank'
  a.rel = 'noopener noreferrer'
  return a
}

// Analytical marks, drawn from the observation, never traced source artwork.
function sketch(parent, seeds, kind) {
  if (/^[0-9a-f]{8}$/.test(kind)) {
    const img = node(parent, 'img')
    img.src = previews[kind]
    img.alt = 'Devault library preview'
    return
  }
  const canvas = node(parent, 'canvas')
  canvas.setAttribute('aria-hidden', 'true')
  canvas.width = 720
  canvas.height = 272
  const g = canvas.getContext('2d')
  g.scale(2, 2)
  const { sin, cos, PI } = Math
  const dark = [
    'veil',
    'signal',
    'transfer',
    'rays',
    'field',
    'depth',
    'type',
    'ascii',
    'flock',
    'track',
  ].includes(kind)
  g.fillStyle = dark ? '#111826' : '#e9dfcd'
  g.fillRect(0, 0, 360, 136)
  for (let i = 0; i < 1300; i++) {
    const [u, v, a, b, c, k] = seeds[i],
      t = u * 2 * PI,
      noise = a + b + c - 1.5
    let x = 30 + 300 * u,
      y = 68 + noise * 36,
      size = 0.64 + v,
      hot = v < 0.32
    switch (kind) {
      case 'transfer':
        x = i % 3 ? 70 + 220 * u : (k > 0.5 ? 64 : 296) + noise * 28
        y = 68 + noise * (i % 3 ? 15 : 55)
        hot = i % 3 !== 0
        break
      case 'days':
      case 'brush':
        x = 18 + 7 * (i % 47)
        y = 120 - 7 * Math.floor(i / 47)
        size = 2.5
        hot = kind === 'days' ? x > 219 : x > 88 && x < 154
        if (y < 110 - 95 * Math.exp(-((x - 170) ** 2) / 5600) - v * 16) continue
        break
      case 'signal':
        y = 68 + sin(19 * u + 2 * a) * sin(PI * u) * 47 + noise * 11
        break
      case 'etch':
        y = 68 + u * 30 * sin(9 * u + 3 * (i % 2)) + noise * u * 25
        hot = true
        break
      case 'wake':
        y = 85 + 20 * cos(12 * t) * Math.exp(-20 * (u - 0.5) ** 2) + noise * 7
        hot = false
        break
      case 'profile':
        x = 240 - 130 * u ** 3 + 11 * sin(v * 12)
        y = 15 + 106 * v
        hot = false
        break
      case 'veil':
        x = 180 + cos(t) * (42 + noise * 18)
        y = 68 + sin(t) * (44 + noise * 20)
        size = v ** 3 * 1.7 + 0.3
        break
      case 'mane':
        x = 230 - u * 170
        y = 66 + sin(5 * u) * 18 + noise * (12 + u * 39)
        hot = false
        break
      case 'plate':
        y = 113 - v ** 3 * 85 * (1 - u) ** 3
        hot = true
        break
      case 'rays':
        y = 135 - 130 * u + noise * 21 + 12 * sin(i)
        break
      case 'ascii':
      case 'grid2':
        x = 27 + 7 * (i % 45)
        y = 10 + 7 * Math.floor(i / 45)
        if (y > 128) continue
        size = 1.6 + 1.35 * sin(x * 0.05 + y * 0.1)
        hot = kind === 'ascii'
        break
      case 'field':
        y = 68 + 34 * sin(7 * u + v * 3) + noise * 10
        hot = v > 0.6
        break
      case 'type':
      case 'number':
        x = (i % 2 ? 217 : 145) + 29 * sin(t) + noise * (kind === 'type' ? 2 : 12)
        y = 68 + 44 * cos(t) + noise * 9
        hot = i % 2
        break
      case 'flock':
        x = 180 + 100 * cos(t) + noise * 42
        y = 68 + 40 * sin(2 * t) + noise * 20
        break
      case 'tear':
        x += Math.sign(x - 180) * 12
        y += noise * 70 * Math.exp(-((x - 180) ** 2) / 2500)
        hot = Math.abs(x - 180) < 60
        break
      case 'depth':
        y = v * 136
        size = a ** 3 * 2 + 0.4
        x += (13 * (y % 20)) / 20
        hot = false
        break
      case 'mask':
        y = 12 + 110 * v
        if (u > c) continue
        hot = u > 0.54
        break
      case 'grid':
        x = 115 + (i % 3) * 65 + cos(t) * 16
        y = 28 + (Math.floor(i / 3) % 3) * 40 + sin(t) * 16
        hot = u > 0.6
        break
      case 'waves':
        y = 68 + 26 * cos(u * 8 + v) + noise * 26
        hot = false
        break
      case 'track':
        y = 28 + 40 * (i % 3) + noise * 6
        hot = i % 3 === 0
        break
    }
    g.globalAlpha = 0.38 + 0.62 * k
    g.fillStyle = hot ? (dark ? '#80e6ca' : '#ce4117') : dark ? '#b4d7ff' : '#163b84'
    g.beginPath()
    g.arc(x, y, size, 0, 2 * PI)
    g.fill()
  }
}
export function makeBoard(seeds) {
  const board = document.getElementById('board')
  if (board.childElementCount) return
  node(board, 'h2', 'Source board')
  node(
    board,
    'p',
    'From 748 X bookmarks, the wider Supercortex archive and the libraries they led to. The drawings are my sketches of the useful idea. Devault’s three previews are originals. Open a title for its source.',
  )
  node(
    board,
    'p',
    'I inspected the stills, studio film frames, Devault clip and linked code. X video notes rely on saved descriptions. An accompanying code licence covers only the named code.',
  )
  const filters = node(board, 'div', null, 'filters')
  const grid = node(board, 'div', null, 'sources')
  for (const [type, title, by, url, observation, shape, rights = unlicensed, ...more] of sources) {
    const card = node(grid, 'div', null, 'source')
    card.dataset.type = type
    sketch(card, seeds, shape)
    node(card, 'div', type + ' · ' + by, 'kicker')
    link(node(card, 'h3'), [title, url])
    node(card, 'p', observation)
    if (more.length) {
      const links = node(card, 'div', null, 'links')
      for (const pair of more) link(links, pair)
    }
    link(node(card, 'small'), rights)
  }
  for (const type of ['All', film, picture, code]) {
    const b = node(
      filters,
      'button',
      type + ' ' + sources.filter((row) => type === 'All' || row[0] === type).length,
    )
    b.setAttribute('aria-pressed', type === 'All')
    b.onclick = () => {
      for (const item of filters.children) item.setAttribute('aria-pressed', item === b)
      for (const card of grid.children) card.hidden = type !== 'All' && card.dataset.type !== type
    }
  }
}

const readings = [
  [
    'Confluence',
    28,
    24,
    'Double traffic. The only continuous animation.',
    'Arrows point to Kaylee. Selecting a source isolates its rate.',
  ],
  [
    'Quorum',
    26,
    28,
    'Resolve one. Rests after 0.92 s.',
    'One arc per open decision. Zero leaves a fine boundary and “All clear”.',
  ],
  [
    'Signal',
    29,
    29,
    'Find the phrase. Rests after 1.15 s.',
    'The trace narrows to a marker at 0:18. The timestamp appears beside the phrase.',
  ],
  [
    'Distribution',
    31,
    31,
    'Move the threshold. Rests after 0.36 s.',
    'The matching dots sit higher. The count and cutoff update immediately.',
  ],
  [
    'Fracture',
    30,
    30,
    'Reconnect. Rests after 0.82 s.',
    'A visible gap and text identify a broken connection. The line rejoins on repair.',
  ],
  ['Imprint', 30, 30, 'Turn one page. Rests after 0.86 s.', 'The new issue number and title appear together.'],
]

export function notes() {
  document.getElementById('method').textContent =
    'Chrome redraws per second during each action, aiming for 30. The iPhone estimate uses a 390 × 844 touch viewport at 3×. The weak computer uses 1440 × 900 with 4× CPU slowdown and four reported cores. Neither test measures Safari, physical hardware or battery drain.'
  const results = document.getElementById('results')
  for (const [name, phone, desktop, action, rest] of readings) {
    const row = node(results, 'div')
    const left = node(row, 'div')
    node(left, 'h3', name)
    node(left, 'p', action)
    const list = node(row, 'dl')
    for (const [profile, text] of [
      ['iPhone estimate', phone],
      ['Weak computer', desktop],
      ['Without motion', rest],
    ]) {
      const pair = node(list, 'div')
      node(pair, 'dt', profile)
      node(
        pair,
        'dd',
        typeof text === 'number'
          ? '≈ ' +
              text +
              ' fps · ' +
              (text < 25 ? 'uneven at peak load' : text < 28 ? 'occasional skips' : 'near target')
          : text,
      )
    }
  }
  node(
    results,
    'p',
    'The routes do the most sustained work. They run only in view. Everything else settles, including the waiting count after a brief pulse. Hidden pages and the source board stop the animation loop. Small screens draw 56% of moving grains and the slower setting draws 36%. All 240 observations remain in the plot.',
  )
}
