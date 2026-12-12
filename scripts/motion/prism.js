function paint(t,[ink,paper,accent,sky],opts) {
  const rand = seeded(351)
  const open = ramp(.04,.72,t)
  const bw = w*(.6+.34*open), bh = h*(.73+.16*open)
  const x = (w-bw)/2, y = (h-bh)/2
  const cx = w*.61, cy = h*.495, r = Math.min(h*.325,w*.32)
  fill(paper)
  ctx.save()
  frame(x,y,bw,bh,78-70*open)
  fill(gradient(0,0,w,h,[ink,'#263e69',sky,ink]))
  haze(cx,cy,r*2,'#fff6c994')
  // The objective has two independently rotating sets of facets around the pupil.
  for(let ring=0;ring<2;ring++){
    ctx.save()
    ctx.translate(cx,cy)
    ctx.rotate((ring?1:-1) * t * .56)
    const n = 12 + 4*ring
    for(let j=0;j<n;j++){
      ctx.rotate(2*pi/n)
      ctx.beginPath()
      ctx.moveTo(0,0)
      ctx.lineTo(r*1.16,0)
      ctx.lineTo(.84*r,.46*r)
      ctx.closePath()
      const petal = gradient(0,0,r,0,[ink,ring?sky:accent,ring?'#70d8ed9e':'#fdf7d991','#fff5'])
      ctx.fillStyle = petal
      ctx.globalAlpha = .45+rand()*.48
      ctx.fill()
      ctx.strokeStyle='#fff8'
      ctx.lineWidth=.86
      ctx.stroke()
    }
    ctx.restore()
  }
  const a = r*(.14+.38*open)
  ellipse(cx,cy,a,a,gradient(cx-a,cy-a,cx+a,cy+a,[ink,sky,accent]),'#fff')
  for(let j=0;j<3;j++)ellipse(cx,cy,r*(1.03+j*.07),r*(1.03+j*.07),null,'#fffc')
  for(let j=0;j<120;j++){
    const theta = 2*pi*(j/120+t*.24)
    const l = r*1.21
    const m = l+(j%5===0?15:6)
    line('#fff9',cx+l*Math.cos(theta),cy+l*Math.sin(theta),cx+m*Math.cos(theta),cy+m*Math.sin(theta))
  }
  ctx.save()
  ctx.translate(w*(t*1.72-.33),h*.5)
  ctx.rotate(-.42)
  ctx.globalCompositeOperation='screen'
  ctx.globalAlpha=opts.light
  const leak = gradient(-220,0,240,0,['#e687b600','#5361d486','#4fb9fcad','#86ffe68e','#fffdd6bf','#ffb03d92','#f6726a70','#ff98a400'])
  fill(leak,-220,-h,460,h*2)
  fill('#fffa',60,-h,2,2*h)
  haze(0,120,r*.84,'#ffffff99')
  ctx.restore()
  fill(grain)
  flecks(t,94)
  ctx.restore()
  if (opts.marks) {
    const d=27, l=45
    for(const i of [-1,1])for(const j of [-1,1]){
      const px = w*.5 + i*(bw/2-d), py=h*.5+j*(bh/2-d)
      line('#fff',px,py,px-i*l,py,2)
      line('#fff',px,py,px,py-j*l,2)
    }
    cross(cx,cy,23,'#fff')
    line(ink,cx,cy+r*.64,w*.92,h*.87)
    ellipse(w*.92,h*.87,4,4,accent)
  }
  const labelX=x+28, labelY=h*.6
  fill(paper,x-12,labelY-96,w*.34,118)
  type(opts.title,labelX,labelY-19,57,ink,serif,'left',w*.27)
  type('P R I S M     /     0 3',labelX,labelY+7,16,ink)
}
