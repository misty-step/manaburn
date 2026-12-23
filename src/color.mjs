/** Color math shared by the design controls and the palette engine. */
const HEX = /^#?([0-9a-f]{6})$/i
export const hex = (value) => {
  const m = HEX.exec(String(value ?? '').trim())
  return m ? `#${m[1].toUpperCase()}` : undefined
}
const channels = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const toHex = (rgb) => `#${rgb.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('').toUpperCase()}`

export function luminance(h) {
  const c = channels(h).map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
}
export function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m)
  return (x + 0.05) / (y + 0.05)
}
/** `a` mixed toward `b` by `t` (0-1), in sRGB like CSS color-mix. */
export function mix(a, b, t) {
  const [p, q] = [channels(a), channels(b)]
  return toHex(p.map((v, i) => v + (q[i] - v) * t))
}
