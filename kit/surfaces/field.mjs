// The same grains and camera feed both renderers. Blend weights follow the
// current selection, so reversing a change never jumps back to a keyframe.
import { createGrains, createPaper, TAU } from '/src/stage.mjs'

const count = 25000
const { sin, cos, sqrt } = Math
function cloud() {
  const seeds = createGrains(count, 47)
  const weights = [0, 0, 0]
  let first = true
  return ({ width, height, time, dt, data, pointer, still, css }, plot) => {
    pointer ??= data.contact
    const unit = Math.min(width, height)
    const scheme = css.font.colorScheme
    const dark = scheme === 'dark' || (scheme === 'light dark' && matchMedia('(prefers-color-scheme: dark)').matches)
    for (let i = 0; i < 3; i++) {
      weights[i] += (Number(i === data.shape) - weights[i]) * (still || first ? 1 : 1 - Math.exp(-7 * dt))
    }
    first = false
    const [ring, wave, orb] = weights
    const scale = Math.min(1, unit / 460)
    for (let i = 0; i < count * data.density; i++) {
      const [a, b, c, d, e, k] = seeds[i]
      const u = a * TAU + time * .24
      const dust = (e - .5) * (.006 + .26 * k ** 9)
      const strand = Math.floor(b * 13) / 13 + (c - .5) * .028
      const v = strand * TAU + 2 * u + .55 * sin(u * 3 - time * .52)
      const filament = .78 + .25 * sin(v * 4 + u * 2)
      const r = .305 + .114 * filament * cos(v) + .028 * sin(3 * u + time * .4) + dust
      const z = .15 * filament * sin(v) + .085 * sin(u * 2 - time * .32)
      let x = ring * r * cos(u)
      let y = ring * (.84 * r * sin(u) + .5 * z)
      if (wave > .001) {
        const phase = a * 8 + time * .8
        x += wave * (a - .5) * .94 * width / unit
        y += wave * (sin(phase + b * 3) * .16 + .085 * sin(phase * 2 + b) + dust)
      }
      if (orb > .001) {
        const radius = (.37 + dust) * sqrt(1 - (2 * b - 1) ** 2)
        x += orb * radius * cos(u)
        y += orb * ((b - .5) * .68 + .4 * radius * sin(u))
      }
      if (pointer) {
        const dx = x - (pointer.x - .5) * width / unit, dy = y - (pointer.y - .5) * height / unit
        const push = (pointer.down ? 2 : .85) * Math.exp(-55 * (dx * dx + dy * dy))
        x += dx * push
        y += dy * push
      }
      const heat = .5 + .32 * sin(v + u) + .18 * sin(3 * u)
      const ink = heat < .28 ? 0 : heat < .78 ? 1 : 2
      const size = (.75 + d ** 5 * 1.24) * scale
      plot(width / 2 + x * unit, height / 2 + y * unit, size, ink, (.28 + c * .72) * (1 - k ** 6 * .68), dark)
    }
  }
}

const inks = [
  [[152, 28, 12, 255], [238, 60, 14, 255], [255, 141, 12, 255]],
  [[235, 47, 21, 255], [255, 96, 29, 255], [255, 204, 74, 255]],
]
export function fallback(ctx, canvas) {
  const paper = createPaper(canvas), draw = cloud()
  return {
    resize({ width, height, dpr }) { paper.size(width, height, dpr) },
    draw(frame) {
      paper.start()
      draw(frame, (x, y, r, ink, opacity, dark) => paper.dot(x, y, r, inks[+dark][ink], opacity))
      paper.show()
    },
  }
}

const vertex = `#version 300 es
layout(location=0) in vec3 point;
layout(location=1) in vec4 tint;
out vec4 color;
void main(){
  gl_Position = vec4(point.xy,0.,1.);
  gl_PointSize = point.z;
  color = tint;
}`
const fragment = `#version 300 es
precision highp float;
in vec4 color;
out vec4 pixel;
void main(){
  float a = color.a * (1. - smoothstep(.22,.5,length(gl_PointCoord-.5)));
  pixel = vec4(color.rgb * a,a);
}`

export function webgl2(gl) {
  const program = gl.createProgram()
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const error = gl.getProgramInfoLog(program)
    gl.deleteProgram(program)
    throw new Error(error)
  }
  gl.useProgram(program)
  const draw = cloud(), points = new Float32Array(count * 7), buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.enableVertexAttribArray(0)
  gl.enableVertexAttribArray(1)
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0)
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  return {
    resize({ pixelWidth, pixelHeight }) { gl.viewport(0, 0, pixelWidth, pixelHeight) },
    draw(frame) {
      let i = 0
      draw(frame, (x, y, r, ink, opacity, dark) => {
        const rgb = inks[+dark][ink]
        points[i++] = 2 * x / frame.width - 1
        points[i++] = 1 - 2 * y / frame.height
        points[i++] = 2.5 * r * frame.dpr
        points[i++] = rgb[0] / 255
        points[i++] = rgb[1] / 255
        points[i++] = rgb[2] / 255
        points[i++] = opacity
      })
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.bufferData(gl.ARRAY_BUFFER, points, gl.DYNAMIC_DRAW, 0, i)
      gl.drawArrays(gl.POINTS, 0, i / 7)
    },
    destroy() { gl.deleteBuffer(buffer); gl.deleteProgram(program) },
  }
}
