import { studies } from '../atlas/studies.mjs'

export const plates = [
  {
    id: 'halftone-product',
    title: 'Switchyard',
    name: 'The train',
    medium: 'Halftone',
    note: 'Follow the red train across the junction. Each carriage turns as its wheels reach the bend.',
    question: 'Can you follow one route across a crowded page at a glance?',
    prompt:
      'An aerial railway junction printed in carbon black and vermilion on warm, fibrous paper. The frame is all rails. Five black ribbons split, cross and braid together, cream gaps between them. A single long vermilion passenger train cuts across the junction from lower left to upper right. The last carriage ends cleanly against the tracks. Railway sleepers become halftone as they recede. A spare, forceful transport poster, seen straight down. No horizon',
    mask: 'rail',
    focus: [0.5, 0.5, 0.115],
    spacing: 10,
    ink: 66,
    alt: 'A red train on a diagonal across black railway lines.',
  },
  {
    id: 'woodblock-product',
    title: 'The cliff library',
    name: 'The library',
    medium: 'Woodblock',
    note: 'Cut the shelves in fine lines. Print the mist in dots. The red staircase needs to hold its shape even from across the room.',
    question: 'Does the staircase lead your eye all the way to one lit window?',
    prompt:
      'A library built into the sheer right face of a mountain. Seen across a ravine, one vermilion stair climbs five tiers of dark wooden shelves to a single lamp. A loose page escapes into the pale valley at left. Japanese woodblock print on unbleached mulberry paper, indigo key lines, bottle-green pine boughs. The cuts in the far ridge taper off into a screen of tiny round blue-black dots where the mist erases the mountain. The foreground woodwork stays sharply carved. Great depth, wide empty sky',
    mask: 'fog',
    focus: [0.704, 0.48, 0.14],
    spacing: 12,
    ink: 73,
    alt: 'A flight of red stairs connects a library in a cliff to a lamp above a valley.',
  },
  {
    id: 'cyanotype-product',
    title: 'Listening station',
    name: 'The dish',
    medium: 'Cyanotype',
    note: 'Keep the wire as thin as a scratch in the emulsion. Let stars gather into a bright screen across the open sky.',
    question: 'Does the light feel like a transmission before you notice the dots?',
    prompt:
      'A single radio telescope at the edge of a night sea. Its delicate skeletal parabola fills the lower right corner. A narrow tide of white stars arcs from the upper left into the bowl. Where it approaches the rim, the stars fall into a regular grid of round pinholes. A Prussian blue cyanotype contact print, deep ultramarine washing into cobalt, chalk-white wire lattice, a faint bloom at the edges of the brightest marks, salt marks at the waterline. Vast dark silence around the signal',
    mask: 'stars',
    focus: [0.725, 0.5, 0.116],
    spacing: 11,
    ink: 86,
    alt: 'White lines trace a radio telescope under an arc of stars on blue paper.',
  },
  {
    id: 'gouache-product',
    title: 'Air mail',
    name: 'The coast',
    medium: 'Gouache',
    note: 'Try the tint in the haze over the water. The closer roofs should still have the blunt edge of a loaded brush.',
    question: 'Do the brush marks and warm light survive when the town is small?',
    prompt:
      'A small white envelope lifted by a crosswind above a fishing village on the right of a wide peach bay. For a second it looks like one of the gulls. The village sits almost vertically against a green headland, a few terracotta roofs catching first light. Opaque gouache on toothy paper. Broad loaded strokes of dusty apricot and violet, with just the far reflection in the sea breaking into a fine violet halftone. The left half is quiet morning water',
    mask: 'sea',
    focus: [0.736, 0.655, 0.14],
    spacing: 11,
    ink: 63,
    alt: 'Soft sunlight across a bay with white cottages at the foot of a hill.',
  },
  {
    id: 'tapestry-product',
    title: 'The keeper',
    name: 'The hound',
    medium: 'Tapestry',
    note: 'The hound and key already tell a fable. Keep their outlines sharp. Let the woven flowers merge into the screen.',
    question: 'Could you remember this emblem well enough to draw it tomorrow?',
    prompt:
      'A white greyhound in a madder collar guards an enormous brass key lying in an orchard at midnight. The key is as long as a fallen oak. A single red thread runs from its bow to the collar. A late medieval millefleurs tapestry seen straight on, aged wool, dull gold silk, dark teal ground, tiny quince blossoms. The flowers nearest the key are little stars. Farther away they simplify into the precise dot screen of an old printed playbill. Flat heraldic silhouettes, theatrical stillness, no border',
    mask: 'weave',
    focus: [0.62, 0.5, 0.174],
    spacing: 9,
    ink: 52,
    alt: 'A white hound watches over an immense gold key among flowers.',
  },
  {
    id: 'silver-scene',
    title: 'The high pass',
    name: 'The pass',
    medium: 'Silver print',
    note: 'Hold the walker in focus. Let the screen open up in the mist beneath the arch.',
    question: 'Can you still find the walker in one glance?',
    prompt:
      'A tiny solitary figure atop a thin stone arch across a chasm. Hard black cliff on the right. A diagonal of light comes through cloud at upper left and finds the walker. Low mist below the arch. A silver gelatin landscape print with dense blacks and luminous grey. Only the shadows in the mist resolve into the small black dots of newsprint on close inspection. Long quiet midtones. A distant human moment, utterly still',
    mask: 'silver',
    focus: [0.5, 0.46, 0.065],
    spacing: 10,
    ink: 70,
    alt: 'A walker on a bridge in a monochrome mountain pass under shafts of light.',
  },
  {
    id: 'lantern-wake',
    title: 'Lantern wake',
    name: 'The ferry',
    medium: 'Woodblock',
    note: 'This is the ferry from the field guide. Its wake already contains a halftone. Watch how quickly a second screen can crowd it.',
    question: 'Is the lantern still the first thing you see?',
    prompt:
      'A very small black ferry carrying one glowing vermilion lantern across a slate river, seen from high overhead. Most of the image is water. A long curved wake sweeps to the lower left, carved lines of pale foam gradually separating into regular blue halftone dots. Just three red strokes for the reflection. Far bank lost in untouched paper at the top. Indigo and blue-green woodblock inks on warm mulberry paper. Put the finest cuts at the hull. A still, immense distance',
    mask: 'wake',
    focus: [0.58, 0.42, 0.065],
    spacing: 10,
    ink: 63,
    alt: 'A lantern glows above a long curving wake in blue-green water.',
  },
  {
    id: 'halftone-scene',
    title: 'Transit',
    name: 'The bridge',
    medium: 'Halftone',
    note: 'The walker holds the center of the sun. Try the original wording in Midjourney to compare the two interpretations.',
    question: 'How small can the walker be and still dominate the print?',
    prompt:
      'Two nearly touching black cliffs and an enormous vermilion sun. A hairline bridge between them. One tiny black walker pinned exactly to the centre of the sun. As the eye travels down into the abyss, the sun comes apart in widening rings of red screen dots. A bold two-ink print, deep black and vermilion on warm bone stock. Let empty paper carve the canyon. Straight-on, severe, monumental',
    mask: 'sun',
    focus: [0.5, 0.405, 0.045],
    spacing: 10,
    ink: 74,
    alt: 'A black figure crosses a narrow bridge above a gorge in front of a red sun.',
  },
]

// Reconstruct the text-only runs from their original atlas briefs.
for (const plate of plates) {
  const [medium, subject] = plate.id.split('-')
  if (subject === 'scene') {
    const study = studies.find(entry => entry.id === medium)
    plate.match = study.medium + ' ' + study.plates.scene.prompt + ' --ar 16:9'
  }
  plate.art = '../atlas/art/' + plate.id + '.webp'
  plate.thumb = medium === 'lantern' ? plate.art : '../atlas/thumbs/' + plate.id + '.webp'
  plate.mj = plate.prompt + ' --ar 16:9 --no text, lettering, logo, watermark'
}
