// The letters' backdrops, from the slate-prism study: one shader, five print
// processes. A single WebGL canvas prints each palette in turn and the letters
// copy it, so eight moving pictures cost one small drawing per frame.
export const PROCESSES = ['volt', 'claret', 'moss', 'signal', 'cobalt']
// Six palettes on five printers: Slate shares the stipple in its own colors.
export const SHEETS = [...PROCESSES, 'slate']
const PACE = [1.15, .35, .22, .9, .5, .16]
const VERTEX = `#version 300 es
in vec2 a; void main(){ gl_Position=vec4(a,0.,1.); }`
const FRAGMENT = `#version 300 es
precision highp float;
out vec4 o;
uniform vec2 R,C; uniform float D,T,G,S,K; uniform vec3 cB,cI,cA; uniform float W[5]; uniform vec3 P; uniform vec4 Q;
float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ return ns(p)*.6+ns(p*2.03+7.1)*.28+ns(p*4.1+3.3)*.12; }
float quiet(vec2 p){ if(Q.z<1.) return 1.; vec2 c=Q.xy+Q.zw*.5,d=abs(p-c)-Q.zw*.5; return smoothstep(-6.,110.,length(max(d,0.))); }
float poke(vec2 p,float w){ return P.z*exp(-length(p-P.xy)/w); }

float burst(vec2 q){ vec2 d=q-C; float r=length(d),a=atan(d.y,d.x); vec2 u=d/max(r,1.);
  float s=.5+.5*sin(a*11.+sin(r*.011-T*2.1)*1.5+ns(u*2.2+T*.35)*5.);
  float g=.55+.45*sin(r*.026-T*4.2);
  return clamp((s*s*1.25*g*smoothstep(10.,210.,r)+poke(q,90.)*1.1)*G,0.,1.)*quiet(q); }
float dots(vec2 p,float cell,float an,vec2 off,float k){ float c=cos(an),s=sin(an); mat2 m=mat2(c,-s,s,c); vec2 g=m*(p+off)/cell,id=floor(g)+.5; vec2 q=transpose(m)*(id*cell)-off;
  float t=burst(q)*k,rad=sqrt(t)*.74,aa=.9/(cell*D); return t<.02?0.:1.-smoothstep(rad-aa,rad+aa,length(fract(g)-.5)); }
vec2 burstDots(vec2 p){ return vec2(dots(p,11.,.785,vec2(0.),1.),dots(p,11.,.26,vec2(7.,-5.),.8)); }

vec2 engrave(vec2 p){ float dr=30.*sin(p.x*.0062+T*.5)+15.*sin(p.x*.017-T*.35+p.y*.008);
  float t=(.12+.62*smoothstep(.28,.8,fb(vec2(p.x*.0034+T*.05,p.y*.0052))))*G*quiet(p)+poke(p,120.)*.5;
  float y=(p.y+dr)/6.5,d=abs(fract(y)-.5)*2.,aa=2.2/(6.5*D); float ink=t<.03?0.:(1.-smoothstep(t-aa,t+aa,d))*.62;
  vec2 v=p-C; float r=length(v),a=atan(v.y,v.x),ac=0.;
  for(int i=0;i<4;i++){ float f=float(i)*1.5708; float u1=a*9.+f+T*.3,u2=a*22.-f*2.-T*.22,ro=118.+34.*sin(u1)+17.*sin(u2),g1=(306.*cos(u1)+374.*cos(u2))/max(r,40.); ac=max(ac,1.-smoothstep(.45,1.35,abs(r-ro)/sqrt(1.+g1*g1)));
    float u3=a*14.+f-T*.25,r2=62.+20.*sin(u3),g2=280.*cos(u3)/max(r,30.); ac=max(ac,1.-smoothstep(.45,1.3,abs(r-r2)/sqrt(1.+g2*g2))); }
  float clear=smoothstep(148.,186.,r); return vec2(ink*clear,ac*quiet(p)); }

// Stipple: matte planes and one slow light, printed as stipple with hard edges.
vec2 stipple(vec2 p){ float u=clamp(min(R.x*.5,R.y)/520.,.5,1.3),li=.5+.5*sin(T*1.1); vec2 q=(p-C)/u; float t=.012,s=0.;
  vec2 a=q-vec2(-30.,-8.); if(abs(a.x)<150.&&abs(a.y)<196.) t=mix(.03,.56,clamp((a.y+196.)/392.*.8+(a.x+150.)/300.*mix(-.1,.42,li),0.,1.));
  vec2 b=q-vec2(142.,70.); if(abs(b.x)<118.&&abs(b.y)<118.) t=mix(.92,.10,clamp((b.x+118.)/236.*.72+(b.y+118.)/236.*mix(.42,-.06,li),0.,1.));
  vec2 c=q-vec2(-222.,126.); if(abs(c.x)<42.&&abs(c.y)<62.){ t=mix(.95,.55,li); s=1.; }
  float g0=step(188.,q.y); t=max(t,g0*.17*(1.-clamp((q.y-188.)/260.,0.,1.)));
  float w=max(abs(p.x-P.x),abs(p.y-P.y)); t+=P.z*.6*(.5+.5*cos(w*.13-T*20.))*exp(-w/120.);
  t*=quiet(p)*G; vec2 g=p/2.7,id=floor(g); vec2 j=vec2(h1(id),h1(id+17.3))-.5; float dd=length(fract(g)-.5-j*.42),on=step(h1(id+5.1),t);
  float cov=on*(1.-smoothstep(.31,.31+1.1/(2.7*D),dd)); return vec2(cov*(1.-s),cov*s); }

vec2 meter(vec2 p){ float cl=12.; vec2 g=p/cl,id=floor(g); vec2 sq=abs(fract(g)-.5); float d=max(sq.x,sq.y),aa=.9/(cl*D);
  float n=floor(R.x/cl),mid=floor(C.y/cl),x=id.x; float env=pow(max(sin(3.14159*(x+.5)/n),0.),.7);
  float am=(ns(vec2(x*.17,T*1.7))*.8+ns(vec2(x*.61,T*3.6))*.42)*env*G+P.z*exp(-abs(p.x-P.x)*.016)*.9;
  float row=abs(id.y-mid),mx=min(R.y/cl*.46,13.); float lit=step(row,floor(am*mx)); float q=quiet(vec2(id.x+.5,id.y+.5)*cl); lit*=step(.55,q);
  float off=(1.-smoothstep(.09-aa,.09+aa,d))*.42*(1.-lit); float on=(1.-smoothstep(.37-aa,.37+aa,d))*lit; float top=step(floor(am*mx)-.5,row)*lit;
  return vec2(max(off,on*top),on*(1.-top)); }

// Plot: facets hatched by a plotter, every edge straight, redrawn six times a second.
vec2 plot(vec2 p){ float b=floor(T*6.); vec2 q=p+1.5*vec2(ns(p*.05+b*1.7)-.5,ns(p*.05+9.+b*2.3)-.5); vec2 g=q/168.,ig=floor(g),r1=vec2(9.),id=vec2(0.); float d1=99.,d2=99.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 o=vec2(float(x),float(y)),c=ig+o; vec2 r=o+.5+.40*sin(T*.22+6.2832*vec2(h1(c),h1(c+31.7)))-fract(g); float d=dot(r,r); if(d<d1){ d1=d; r1=r; id=c; } }
  for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){ vec2 o=vec2(float(x),float(y)),c=ig+o; vec2 r=o+.5+.40*sin(T*.22+6.2832*vec2(h1(c),h1(c+31.7)))-fract(g); vec2 e=r-r1; if(dot(e,e)>.0004) d2=min(d2,dot(.5*(r1+r),normalize(e))); }
  float bd=d2*168.,k=h1(id+3.7),an=floor(h1(id+8.1)*6.)*.5236+.2618,sp=mix(6.,13.,h1(id+1.3)); vec2 dr=vec2(cos(an),sin(an)); float near=P.z*exp(-length(p-P.xy)/140.); sp*=1.-near*.35;
  float ha=abs(fract(dot(q,dr)/sp)-.5)*sp,aa=1./D; float line=1.-smoothstep(.62,.62+aa,ha); float inset=smoothstep(3.,4.5,bd);
  float edge=1.-smoothstep(.9,.9+aa,bd); float full=step(.40,k),hot=step(.86,k); float qz=quiet(p);
  float ink=max(edge*.85,line*inset*full*(1.-hot)*.62)*qz*G; return vec2(ink,line*inset*hot*qz*G); }

void main(){ vec2 p=vec2(gl_FragCoord.x,R.y*D-gl_FragCoord.y)/D; vec2 m=vec2(0.);
  if(W[0]>.004) m+=burstDots(p)*W[0]; if(W[1]>.004) m+=engrave(p)*W[1]; if(W[2]>.004) m+=stipple(p)*W[2]; if(W[3]>.004) m+=meter(p)*W[3]; if(W[4]>.004) m+=plot(p)*W[4];
  m=clamp(m,0.,1.)*S; vec3 c=mix(cB,cA,m.y); c=mix(c,cI,m.x*(1.-m.y*K)); o=vec4(c,1.); }`

/**
 * inks(id) gives [paper, key, second] as [r, g, b] from 0 to 1. cells() lists
 * { id, canvas, mirror }. Returns redraw() for theme and size changes.
 */
export function mountPress(host, { inks, cells }) {
  const plate = document.createElement('canvas'), gl = plate.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power', preserveDrawingBuffer: true })
  if (!gl) return () => {} // plain paper is a fine backdrop
  const program = gl.createProgram()
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) { const shader = gl.createShader(type); gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(program, shader) }
  gl.linkProgram(program); if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return () => {}
  gl.useProgram(program); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const slot = gl.getAttribLocation(program, 'a'); gl.enableVertexAttribArray(slot); gl.vertexAttribPointer(slot, 2, gl.FLOAT, false, 0, 0)
  const u = Object.fromEntries(['R', 'C', 'D', 'T', 'G', 'S', 'K', 'cB', 'cI', 'cA', 'W', 'P', 'Q'].map(name => [name, gl.getUniformLocation(program, name)]))
  const reduced = matchMedia('(prefers-reduced-motion: reduce)'); let turn = 0, owed = 12, raf = 0, near = false, last = 0, clock = 21
  function print(at) {
    const id = SHEETS[at], printer = id === 'slate' ? 'moss' : id, targets = cells().filter(cell => cell.id === id); if (!targets.length) return
    const W = targets[0].canvas.clientWidth, H = targets[0].canvas.clientHeight, D = Math.min(devicePixelRatio || 1, 2), low = H < 210; if (!W || !H) return
    const wide = Math.round(W * D), high = Math.round(H * D); if (plate.width !== wide || plate.height !== high) { plate.width = wide; plate.height = high }
    // Small cells print a larger sheet scaled down, so the pattern still reads.
    const k = low ? 1.5 : 1, [paper, key, second] = inks(id)
    gl.viewport(0, 0, wide, high); gl.uniform2f(u.R, W * k, H * k); gl.uniform2f(u.C, W * k * .5, H * k * (low ? .26 : .2)); gl.uniform1f(u.D, D / k); gl.uniform1f(u.T, clock * PACE[at]); gl.uniform1f(u.G, 1); gl.uniform1f(u.S, 1)
    gl.uniform1f(u.K, key[0] + key[1] + key[2] > 1.6 ? 0 : .35); gl.uniform3fv(u.cB, paper); gl.uniform3fv(u.cI, key); gl.uniform3fv(u.cA, second); gl.uniform1fv(u.W, PROCESSES.map(name => Number(name === printer))); gl.uniform3f(u.P, 0, 0, 0)
    // Keep the middle calm, where the letter sits.
    gl.uniform4f(u.Q, 0, H * k * (low ? .5 : .47), W * k, H * k * (low ? .26 : .33)); gl.drawArrays(gl.TRIANGLES, 0, 3)
    for (const { canvas, mirror } of targets) {
      if (canvas.width !== wide || canvas.height !== high) { canvas.width = wide; canvas.height = high }
      const g = canvas.getContext('2d'); g.setTransform(mirror ? -1 : 1, 0, 0, 1, mirror ? wide : 0, 0); g.drawImage(plate, 0, 0)
    }
  }
  function frame(now) {
    raf = 0; clock += reduced.matches ? 0 : Math.min(.1, (now - last) / 1000); last = now
    print(turn); turn = (turn + 1) % SHEETS.length; if (owed) owed--
    if (near && !gl.isContextLost() && (!reduced.matches || owed)) raf = requestAnimationFrame(frame)
  }
  const go = () => { if (!raf && near) { last = performance.now(); raf = requestAnimationFrame(frame) } }, redraw = () => { owed = 12; go() }
  new IntersectionObserver(([entry]) => { near = entry.isIntersecting; redraw() }).observe(host); new ResizeObserver(redraw).observe(host); reduced.addEventListener('change', redraw)
  return redraw
}
