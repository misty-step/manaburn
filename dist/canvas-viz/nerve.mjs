import { sequence, TAU } from '../../src/stage.mjs'

// Grow the anatomy once per size. The two renderers share every branch and synapse.
function tissue(canvas) {
  const plate = canvas.ownerDocument.createElement('canvas')
  plate.width = canvas.width
  plate.height = canvas.height
  const g = plate.getContext('2d', { willReadFrequently: true }), random = sequence(311)
  const { width, height } = plate, unit = Math.min(width, height) / 600
  g.fillStyle = '#09060f'
  g.fillRect(0, 0, width, height)
  g.translate(width / 2, height / 2)
  g.scale(unit, unit)
  g.globalCompositeOperation = 'lighter'
  const ember = '255,58,26', orchid = '146,70,223', gold = '255,165,73'
  function light(x, y, radius, color, strength) {
    const ink = g.createRadialGradient(x, y, 0, x, y, radius)
    ink.addColorStop(0, `rgba(${color},${strength})`)
    ink.addColorStop(.28, `rgba(${color},${strength * .38})`)
    ink.addColorStop(1, `rgba(${color},0)`)
    g.fillStyle = ink
    g.fillRect(x - radius, y - radius, radius * 2, radius * 2)
  }
  light(0, 0, 350, ember, .32)
  light(-380, 100, 430, orchid, .14)
  light(440, -60, 410, orchid, .16)

  // Each bundle splits as it leaves the eye. Nearby fibres share a curve,
  // then peel away into fine swept fans and knot together again.
  for (let i = 0; i < 38; i++) {
    const a = i * TAU / 38 + random() * .11, phase = random() * TAU
    const violet = i % 3 === 0, color = violet ? orchid : ember
    const strength = i % 4 === 1 ? 1 : .35 + random() * .4
    const nodes = []
    for (let j = 0; j < 17; j++) {
      const split = (random() - .5) * .52, twist = random() * TAU
      g.beginPath()
      for (let r = 48; r < 1000; r += 4) {
        const angle = a + .17 * Math.sin(r * .008 + phase) + .085 * Math.sin(r * .014 + phase * .7)
          + split * Math.pow(Math.sin(r * .009 + phase), 4) + .018 * Math.sin(r * .045 + twist)
        const x = Math.cos(angle) * r * 1.26, y = Math.sin(angle) * r * .88
        g.lineTo(x, y)
        if (random() < .014) nodes.push([x, y, random() ** 5 * 2.4 + .35])
      }
      g.strokeStyle = `rgba(${color},${strength * (.06 + random() * .19)})`
      g.lineWidth = j === 0 ? 4 : .3 + random() * 1.1
      g.stroke()
    }
    for (const [x, y, k] of nodes) {
      if (Math.abs(x * unit) > width / 2 || Math.abs(y * unit) > height / 2) continue
      light(x, y, k * 7, color, strength * .44)
      light(x, y, k * 1.7, violet ? '185,155,255' : gold, strength)
    }
  }
  for (let i = 0; i < 2300; i++) {
    const x = (random() - .5) * width / unit, y = (random() - .5) * height / unit
    light(x, y, random() ** 5 * 6 + .6, random() < .6 ? gold : orchid, random() * .52)
  }
  g.globalCompositeOperation = 'source-over'
  light(0, 0, 115, '12,2,14', 1)
  return plate
}

const vertex = `#version 300 es
out vec2 uv;
void main(){
  vec2 p = vec2(gl_VertexID == 1 ? 2. : 0., gl_VertexID == 2 ? 2. : 0.);
  gl_Position = vec4(p*2.-1.,0.,1.);
  uv = vec2(p.x,1.-p.y);
}`
const fragment = `#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D fibres;
uniform vec2 size, origin;
uniform float time, impulse;
out vec4 outColor;
void main(){
  vec2 scale = size/min(size.x,size.y);
  vec2 p = (uv-.5)*scale;
  vec2 q = (uv-origin)*scale;
  float d = length(q);
  float r = length(p*vec2(.8,1.16));
  float wave = sin(27.*r - time*3.4 + 2.*sin(p.y*8.+p.x*5.));
  float spark = exp(-110.*abs(d-impulse*.65)) * 3.5;
  float charge = exp(-12.*d);
  vec2 drift = p*.009*wave + q*(charge*.45 + .009*spark);
  vec3 cell = texture(fibres, uv + drift/scale).rgb;
  float pulse = pow(.5+.5*wave, 5.);
  cell *= .84 + pulse*.85 + spark + charge*1.6;
  cell += vec3(1.,.33,.08)*(.21*charge + .1*spark);
  cell += vec3(.23,.015,.006)*exp(-9.*r);
  outColor = vec4(cell*(1.-.52*smoothstep(.22,.77,length(uv-.5))),1.);
}`

function signal({ pointer, time, data, still }) {
  const age = time - data.start
  const origin = data.keyboard ? data.origin : pointer || data.origin
  return [origin.x, origin.y, still ? .12 + (data.step || 0) * .16 : age]
}

export function webgl2(gl, canvas) {
  const program = gl.createProgram()
  for (const [kind, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(kind)
    gl.shaderSource(shader, code)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const message = gl.getProgramInfoLog(program)
    gl.deleteProgram(program)
    throw new Error(message)
  }
  gl.useProgram(program)
  const uniform = name => gl.getUniformLocation(program, name)
  const size = uniform('size'), time = uniform('time'), origin = uniform('origin'), impulse = uniform('impulse')
  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, axis, gl.CLAMP_TO_EDGE)
  return {
    resize({ pixelWidth: w, pixelHeight: h }) {
      gl.viewport(0, 0, w, h)
      gl.uniform2f(size, w, h)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tissue(canvas))
    },
    draw(frame) {
      const [x, y, age] = signal(frame)
      gl.uniform2f(origin, x, y)
      gl.uniform1f(time, frame.time)
      gl.uniform1f(impulse, age)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    destroy() { gl.deleteTexture(texture); gl.deleteProgram(program) },
  }
}

export function fallback(ctx, canvas) {
  let plate
  return {
    resize() { plate = tissue(canvas) },
    draw(frame) {
      const [x, y, age] = signal(frame), { width, height } = canvas
      ctx.drawImage(plate, 0, 0)
      const glow = ctx.createRadialGradient(x * width, y * height, 0, x * width, y * height, Math.min(width, height) * 2)
      glow.addColorStop(0, 'rgba(255,97,26,.36)')
      glow.addColorStop(.12, 'transparent')
      const ring = ((age * .325) % .8) + .15
      glow.addColorStop(ring - .025, 'transparent')
      glow.addColorStop(ring, 'rgba(255,91,36,.23)')
      glow.addColorStop(ring + .025, 'transparent')
      ctx.fillStyle = glow
      ctx.fillRect(0, 0, width, height)
    },
  }
}
