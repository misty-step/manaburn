// The night watch • a silver-gelatin seascape. Render at 1200 × 675.
// t is the fraction of one eight-second revolution. Use t = 0 for a still.
const W = 1200, H = 675, sea = 454
const lx = 380, ly = 212
const tau = 2 * Math.PI
const { abs, sin, cos, exp, min, max } = Math
const ramp = x => min(1, max(0, x))
let plate

function expose() {
  const surface = document.createElement('canvas')
  surface.width = W
  surface.height = H
  const paint = surface.getContext('2d')
  const image = paint.createImageData(W, H)
  const pixels = new Uint32Array(image.data.buffer)
  const base = new Float32Array(W * H)
  const mist = new Float32Array(W * sea)
  const waves = new Int8Array(W * (H - sea) * 4)
  const shades = new Uint32Array(512)
  // A trace of selenium in the shadows, warm paper in the highlights.
  for (let i = 0; i < shades.length; i++) {
    const a = min(255, i)
    shades[i] = (255 << 24) | (min(255, a * .96 + 5) << 16) | (a << 8) | (a * .99)
  }
  let seed = 1907
  const rand = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296
  const lattice = Float32Array.from({ length: 65536 }, () => rand() - .5)
  function noise(u, v) {
    const x = Math.floor(u), y = Math.floor(v)
    let a = u - x, b = v - y
    a *= a * (3 - 2 * a)
    b *= b * (3 - 2 * b)
    const k = x + y * 256
    const p = lattice[k & 65535] * (1-a) + lattice[(k+1) & 65535] * a
    const q = lattice[(k+256) & 65535] * (1-a) + lattice[(k+257) & 65535] * a
    return p * (1-b) + q * b
  }
  function cloud(u, v) {
    return noise(u, v) + .53 * noise(2*u, 2*v) + .3 * noise(4*u, 4*v) +
      .15 * noise(8*u, 8*v) + .08 * noise(16*u, 16*v) + .04 * noise(32*u, 32*v)
  }

  // The keeper's house, conical tower, lantern room and wrought iron gallery.
  function buildings(x, y) {
    const d = abs(x), side = 13 + (y - 16) * .078
    if (y >= 16 && d < side) {
      if (abs(x+3) < 1.9 && (abs(y-41) < 3.5 || abs(y-82) < 3.5)) return 7
      if (y < 22) return 8
      if (y > 116 && x > -5 && x < 3) return 9
      return 9 + 101 * ramp(.1 + .79 * x/side) ** .8 + (y % 10 === 0 ? -3 : 0)
    }
    if (y >= 12 && y < 18 && d < 24 - (y-12)*1.6) return 6
    if (y >= 4 && y < 12 && d <= 23 && (y === 4 || y === 8 || d % 6 === 5)) return 11
    if (y >= -9 && y < 12 && d < 12) {
      if (y >= 7 || d === 11) return 7
      return d % 5 === 4 ? 83 : 222
    }
    if (y >= -20 && y < -9 && d < (y+21) * 1.4) return 6
    if (d === 0 && y >= -31 && y < -17) return 9
    if (x > -106 && x < -35 && y >= 97 && y < 147) {
      if (y < 110 && (x < -100 || x > -96)) return null
      if (y < 122 && abs(x+72) <= 23 + (y-110)*1.2) return 5
      if (y >= 122 && abs(x+72) <= 31) {
        if (y >= 126 && y < 132 && (x+110) % 13 < 4) return 138
        return x < -57 ? 14 : 29
      }
    }
    return null
  }

  for (let x = 0; x < W; x++) {
    const ridge = 349 - 19 * cos(x/51) + max(0, x - 424) * .53 +
      (13 * noise(x/33, 96) + 5 * noise(x/5, 50) + 3 * noise(x, 77)) *
      (x > 419 ? 2 : 1)
    const far = 442 - 37 * sin(x*.005+2) + 29 * cloud(x/114, 11)
    for (let y = 0; y < H; y++) {
      const k = y*W+x
      const grain = (rand() + rand() + rand() - 1.5)
      const dx = x-lx, dy = y-ly
      if (y < sea) {
        const f = cloud(x*.0053, y*.011 + x*.0015)
        const haze = exp(-(((x-790)/425) ** 2 + ((y-390)/194) ** 2))
        const glow = 1 / (1 + (dx*dx + dy*dy)/490)
        let tone = 5 + y*.093 + 82*haze + (38 + 34*haze)*f +
          39 * ramp((y-392)/62) + 158*glow
        if (y > far) tone *= .6 + .26 * ramp((y-far)/37)
        mist[k] = max(.13, 1.03 + f*.94 + noise(x*.02, y*.04)*.28)
        if (abs(dx) < 110 && dy >= -31 && dy < 147) {
          const ink = buildings(dx, dy)
          if (ink !== null) tone = ink + 130*glow
        }
        base[k] = max(3, tone) + grain * (7 + min(9, tone*.09))
      } else {
        // Slope changes projected onto progressively wider facets in the foreground.
        const z = y - sea
        const u = (x-600)/(5 + z*.2), v = Math.log(1 + z/14)*32
        const j = (k-sea*W)*4
        waves[j] = 96*noise(u, v)
        waves[j+1] = 96*noise(u+70, v)
        waves[j+2] = 58*noise(u*3, v*2.8)
        waves[j+3] = 58*noise(u*3+79, v*2.8)
        base[k] = grain * 12 + 7 * noise(u * 9, v * 10)
      }
      if (y >= ridge && y < sea + 38 - x*.04 + 8*noise(x/34, 17) && x < 667) {
        const rock = cloud((x-y*.63)/24, y/13)
        base[k] = 3 + 42*max(0, rock-.13) * (x > 390 ? 1 : .44) + grain*5
        if (y >= sea) base[k] -= 100
        else mist[k] = 0
      }
    }
  }
  return { surface, paint, pixels, image, shades, base, mist, waves }
}

export function draw(ctx, t) {
  plate ??= expose()
  const { surface, paint, pixels, image, shades, base, mist, waves } = plate
  const phase = tau * t
  const angle = phase + .47
  const across = cos(angle), depth = sin(angle)
  const lift = -.19 * depth
  const len = Math.hypot(across, lift)
  const nx = across/len, ny = lift/len
  const strength = 125 + 52 * depth
  const back = 58 - 35 * depth
  const flare = 1 / (1 + 48 * across * across)
  for (let y = 0, k = 0; y < sea; y++) {
    const dy = y-ly
    for (let x = 0; x < W; x++, k++) {
      const dx = x-lx
      const path = dx*nx + dy*ny
      const distance = abs(path)/len
      const offset = (dy*nx - dx*ny)/(5 + distance*.094)
      const q = offset * offset
      const shaft = (.79 / (1 + q*q*q) + .21 / (1 + .34*q)) /
        (1 + distance*.0017 + distance*distance*.0000009)
      const halo = flare * 205 / (1 + (dx*dx+dy*dy)*.00052)
      const light = (path > 0 ? strength : back) * shaft + halo
      pixels[k] = shades[max(0, min(511, base[k] + mist[k]*light)) | 0]
    }
  }

  // Two wave trains precess at different frequencies. The beacon's reflection
  // flickers where a passing facet tips its normal towards the lantern room.
  const a = cos(phase*3), b = sin(phase*3)
  const c = cos(phase*7), d = sin(phase*7)
  for (let y = sea, k = sea*W, j = 0; y < H; y++) {
    const z = y-sea
    const horizon = 51 / (1 + z*.018)
    const spread = 18 + z*.49
    for (let x = 0; x < W; x++, k++, j+=4) {
      const ground = base[k]
      if (ground < -50) {
        pixels[k] = shades[max(0, ground+100) | 0]
        continue
      }
      const slope = waves[j]*a + waves[j+1]*b + waves[j+2]*c + waves[j+3]*d
      const sparkle = max(0, (slope - 10)/45)
      const range = (x-lx)/spread
      const reflection = (112 + flare * 168) / (1 + range*range)
      const sheen = (max(0, slope) + 26) * horizon * .019
      const tone = ground + sheen + 4 + sparkle*sparkle*(reflection + 12)
      pixels[k] = shades[max(0, min(511, tone)) | 0]
    }
  }
  paint.putImageData(image, 0, 0)
  ctx.drawImage(surface, 0, 0)
}
