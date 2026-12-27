// A seeded two-ink landscape. Keep the same contours when switching inks.
export function ridge(canvas, spot) {
  const box = canvas.parentElement
  const w = box.clientWidth, h = box.clientHeight
  const scale = Math.min(2, devicePixelRatio)
  canvas.width = w*scale
  canvas.height = h*scale
  // Prefer a CPU-backed canvas for this static print. Hundreds of thousands
  // of single-pixel strokes can otherwise stall the next interactive frame.
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.scale(scale,scale)
  const {color: ink, backgroundColor: paper} = getComputedStyle(box)
  let seed = 49
  const random = () => (seed = seed*16807%2147483647)/2147483647
  function line(color, weight, ...points) {
    ctx.beginPath()
    for (let i=0; i<points.length; i+=2) ctx.lineTo(points[i],points[i+1])
    ctx.lineWidth = weight
    ctx.strokeStyle = color
    ctx.stroke()
  }
  const phone = matchMedia('(width < 700px)').matches
  const height = phone ? 220 : h
  ctx.translate(0,h-height)
  const sunX = w*(phone ? .46 : .68), sunY = height*.32, radius = height*.216
  ctx.fillStyle = spot
  ctx.beginPath()
  ctx.arc(sunX,sunY,radius,0,2*Math.PI)
  ctx.fill()
  for (let i=0;i<42;i++) {
    const x = sunX + (random()-.5)*radius*2.7
    const y = sunY + (random()-.38)*radius*1.65
    line(paper,random()*.95,x,y,x+random()*radius*.7,y)
  }
  for (let i=0;i<9;i++) {
    const x = sunX + (random()-.8)*radius*2.1, y = sunY - radius*(.45+random()*.76), s = 2+random()*4
    line(ink,1.3,x-s,y,x,y+s*.42,x+s*.84,y-s*.45)
  }
  // Triangular noise at five scales cuts crags along each ridgeline.
  function ridgeLine(knots, roughness) {
    const noise = Array.from({length: 1300}, () => random()-.5)
    let index = 1
    return Array.from({length:w}, (_,x) => {
      const t = x/w
      while (t>knots[index][0]) index++
      const [a,b] = knots[index-1], [c,d] = knots[index]
      let y = b+(d-b)*(t-a)/(c-a)
      for (let p = 2;p<=32;p*=2) {
        const part = x/p%1, i = Math.floor(x/p)
        y += roughness*Math.sqrt(p)*(noise[i]*(1-part)+noise[i+1]*part)/height
      }
      return y*height
    })
  }
  const distant = ridgeLine([[0,.91],[.36,.77],[.52,.59],[.59,.41],[.7,.62],[.77,.52],[.87,.32],[1,.49]],2.3)
  const peak = ridgeLine([[0,.98],[.34,.9],[.51,.71],[.63,.55],[.71,.42],[.78,.56],[.86,.24],[.91,.51],[1,.36]],2.4)
  const near = ridgeLine([[0,.94],[.12,.84],[.3,.96],[.67,.76],[.88,.62],[1,.5]],1)
  for (let x=0;x<w;x++) {
    ctx.fillStyle = paper
    ctx.fillRect(x,distant[x],1,height)
    ctx.fillStyle = ink
    for (let y=Math.floor(distant[x]); y<peak[x]; y+=2) {
      if (random()>.32+(y-distant[x])*.003) ctx.fillRect(x,y,1,1.5)
    }
    ctx.fillRect(x,peak[x],1,height)
  }
  // Snow cuts, talus and diagonal hatch marks.
  for (let i=0;i<w*3;i++) {
    const x = Math.floor(random()*w), y = peak[x]
    const facing = (peak[Math.max(0,x-14)]-y)/14
    if (random()>.29+facing*.42) continue
    const len = random()*height*.35
    for (let j=0;j<len;j+=3) {
      const u = x-j*.73 + Math.sin(j*.13)*2
      if (y+j < peak[Math.round(u)] || random()<j/len) continue
      line(paper,random()*2+.4,u,y+j,u-3,y+j+4)
    }
  }
  function pine(x,y,size) {
    line(ink,Math.max(1,size*.035),x,y,x,y-size)
    for (let i=1;i<30;i++) {
      const v = y-size+i*size/32
      for (const sign of [-1,1]) {
        const reach = size*(.025+i*.004)*(.5+random()*.7)*sign
        line(ink, Math.max(.85,size*.021),x,v,x+reach,v+size*random()*.12)
      }
    }
  }
  for (let x=0;x<w;x++) {
    ctx.fillStyle = ink
    ctx.fillRect(x,near[x],1,height)
    if (random()<.45) pine(x,near[x]+3,random()*height*.08)
  }
  for (let i=0;i<20;i++) {
    const x = Math.floor(w*(i<14 ? .86+random()*.14 : random()*.16))
    pine(x,near[x]+5, height*(.12+random()*.23)*(i<14?1:.45))
  }
  // Lookout cabin and trestle.
  const x = Math.round(w*.775)
  ctx.translate(x,near[x]+10)
  const unit = height/295
  ctx.scale(unit,unit)
  ctx.fillStyle = ink
  ctx.fillRect(-28,-83,56,5)
  ctx.fillRect(-20,-105,40,22)
  ctx.beginPath()
  ctx.moveTo(-26,-104); ctx.lineTo(1,-116); ctx.lineTo(26,-104); ctx.fill()
  line(ink,1.3,1,-115,1,-137)
  for (const sign of [-1,1]) {
    line(ink,4,sign*15,-79,sign*24,3)
    line(ink,2,sign*15,-79,-sign*18,-41,sign*23,0)
  }
  line(ink,3,-20,-42,20,-42)
  for (let i=0;i<5;i++) {
    ctx.fillStyle = i<3 ? spot : paper
    ctx.fillRect(-18+7.5*i,-102,6,10)
  }
  ctx.resetTransform()
  ctx.globalAlpha = .15
  for (let i=0;i<w*h*.38;i++) {
    ctx.fillStyle = random()<.5 ? ink : paper
    ctx.fillRect(random()*canvas.width,random()*canvas.height,scale,scale)
  }
}
