// The same 8 × 8 threshold ordering as Manaburn's field.
export function bayer(x, y) {
  const r = x ^ y
  const v = ((r & 1) << 5) | ((y & 1) << 4) | ((r & 2) << 2) | ((y & 2) << 1) | ((r & 4) >> 1) | ((y & 4) >> 2)
  return (v + 0.5) / 64
}

const clamp = n => Math.max(0, Math.min(1, n))
function smooth(t) {
  t = clamp(t)
  return t * t * (3 - 2 * t)
}

// Integrate reciprocal spacing along each ray from the subject. Dividing
// position by the local spacing directly would fold the grid back on itself.
export function phase(distance, core, falloff, fine, coarse) {
  const t = clamp((distance - core) / falloff)
  const outer = falloff * t * t * t * (1 - t / 2) + Math.max(0, distance - core - falloff)
  return (distance - outer) / fine + outer / coarse
}

// Correct for unprinted corners so a regular screen and a dither
// preserve midtones equally when switching between the two.
const dotRadius = 0.48
const coverage = Math.PI * dotRadius * dotRadius

const stock = [253, 242, 213]
const paper = [253, 250, 242]
const pigments = {
  indigo: [40, 56, 162],
  vermilion: [196, 51, 28],
  carbon: [25, 26, 32],
}
const shadow = [12, 36, 40]
const inks = {
  stars: [
    [2, 27, 62],
    [208, 233, 245],
  ],
  sea: [[66, 38, 82], stock],
  weave: [[8, 36, 37], stock],
  silver: [
    [16, 16, 16],
    [250, 250, 250],
  ],
  sun: [[16, 16, 15], stock],
}

// In one ink the dots meet in the shadows. Print the remaining *paper*
// as holes, so deep blacks close up and a white cutout stays entirely clear.
function dotAt(amount, x, y, density) {
  return smooth(0.5 + (Math.sqrt(amount / Math.PI) - Math.sqrt(x * x + y * y)) / density)
}
function impression(tone, dx, dy, density) {
  if (tone === 0 || tone === 1) return tone
  const black = dotAt(tone, dx, dy, density)
  if (tone <= 0.4) return black
  const white = dotAt(1 - tone, 0.5 - Math.abs(dx), 0.5 - Math.abs(dy), density)
  return black + (1 - white - black) * smooth((tone - 0.4) / 0.2)
}

// Keep the original tone and pigment. Transfer the contrast of each dot
// into the picture. On dark plates the open dots print the lighter ink.
export function screen(source, output, plate, { mode, adaptive, fine, coarse, ink, tint }) {
  const { data, width, height } = source
  const [fx, fy, radius] = plate.focus
  const core = radius * width
  const falloff = width * 0.32
  const [low, high] = inks[plate.mask] || [shadow, stock]
  const reverse = plate.mask === 'stars' || plate.mask === 'weave'
  const pigment = Object.hasOwn(pigments, ink) ? pigments[ink] : null
  const dither = mode === 'Dither'
  let n = 0
  for (let j = 0; j < height; j++) {
    const y = j + 0.5 - fy * height
    for (let i = 0; i < width; i++, n += 4) {
      const x = i + 0.5 - fx * width
      const d = Math.sqrt(x * x + y * y)
      const field = adaptive ? smooth((d - core) / falloff) : 1
      const density = adaptive ? (d ? phase(d, core, falloff, fine, coarse) / d : 1 / fine) : 1 / coarse
      const u = (dither ? x : x * 0.894 + y * 0.447) * density
      const v = (dither ? y : y * 0.894 - x * 0.447) * density
      const gx = Math.floor(u),
        gy = Math.floor(v)
      const dx = u - gx - 0.5,
        dy = v - gy - 0.5
      const lum = (0.25 * data[n] + 0.65 * data[n + 1] + 0.1 * data[n + 2]) / 255
      const tone = clamp(1.07 - 1.14 * lum)
      if (pigment) {
        const mark = dither ? Number(bayer(gx, gy) < tone) : impression(tone, dx, dy, density)
        const weight = tone + (0.62 + 0.38 * field) * (mark - tone)
        for (let c = 0; c < 3; c++) {
          const delta = pigment[c] - paper[c]
          output[n + c] = paper[c] + delta * weight
          if (tint) tint[n + c] = paper[c] + delta * tone
        }
        output[n + 3] = 255
        if (tint) tint[n + 3] = 255
        continue
      }
      const area = Math.sqrt(dx * dx + dy * dy)
      const amount = reverse ? 1 - tone : tone
      const size = dither ? (bayer(gx, gy) < amount ? dotRadius : -1) : dotRadius * Math.sqrt(amount)
      const dot = smooth(0.5 + (size - area) / density)
      const pressure = 0.29 + 0.71 * field
      const difference = pressure * (coverage * amount - dot) * (reverse ? -1 : 1)
      for (let c = 0; c < 3; c++) {
        output[n + c] = data[n + c] + (high[c] - low[c]) * difference
      }
      output[n + 3] = 255
    }
  }
}
