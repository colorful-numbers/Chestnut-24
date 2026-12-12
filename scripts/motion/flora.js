function paint(t,[ink,paper,accent,sky],opts) {
  const rand = seeded(304)
  fill(paper)
  const cx = .74*w, cy = .49*h, radius = Math.min(w*.39,h*.63)
  ctx.save()
  frame(w*.04,h*.095,w*.92,h*.81)
  fill(gradient(.46*w,.3*h,.96*w,h,[paper,'#cce7eb',sky]))
  haze(.72*w,.66*h,radius*.98,'#fff6ce')
  fill(grain)
  ctx.restore()
  // Offset etching plates with longitudinal veins along the curved petals.
  ctx.save()
  ctx.translate(cx,cy)
  ctx.rotate(t*.45)
  for(let layer=0;layer<3;layer++) {
    const count = 10 - 2*layer
    for(let i=0;i<count;i++) {
      const theta = (i+.42*layer)*pi*2 / count
      const growth = ramp(-.42+i*.014,.46+i*.025,t)
      const r = radius * (.8+rand()*.22) * (1-layer*.21) * (.45+.55*growth)
      ctx.save()
      ctx.rotate(theta)
      ctx.scale(r/250,r/250)
      const petal = new Path2D('M0 0 C-25 -49 -83 -172 -44 -224 Q-24 -255 3 -237 C24 -263 71 -209 61 -177 Q52 -73 0 0')
      ctx.fillStyle = gradient(0,0,10,-234,[ink+'ed',sky+'bc',layer===2?accent+'84':'#fffef6d9','#ffffffed'])
      ctx.fill(petal)
      ctx.strokeStyle = '#fff'
      ctx.lineWidth = .95
      ctx.stroke(petal)
      ctx.clip(petal)
      ctx.strokeStyle='#fff8'
      ctx.lineWidth=.65
      for(let j=-14;j<=14;j++){
        ctx.beginPath()
        ctx.moveTo(0,0)
        ctx.bezierCurveTo(j*2,-95,j*6,-147,j*3,-249)
        ctx.stroke()
      }
      ctx.restore()
    }
  }
  ellipse(0,0,42,42,ink)
  for(let i=0;i<300;i++){
    const a=i*2.39996, r=Math.sqrt(i)*3.6
    ellipse(r*Math.cos(a),r*Math.sin(a),.6+rand()*2,1+rand()*4,i%3?accent:paper,null,a)
  }
  ctx.restore()
  const y=.53*h, x=.066*w
  const n=Array.from(opts.title)
  const size = Math.min(156,.54*w/n.length)
  for(let i=-2;i<=2;i++){
    const span = .88*w*(.18+.82*ramp(i*.03,.72+i*.03,t))
    line(ink+'50',x,y+18*i,x+span,y+18*i,.9)
    if(i===0)ellipse(x+span,y,6,6,accent)
  }
  for(const [i,c] of n.entries()){
    const q=ramp(.03+i*.045,.45+i*.045,t)
    ctx.save()
    frame(x+i*size,y-size*.62,size+1,size*1.13)
    type(c,x+i*size,y+size*(.33+.92*(1-q)),size*.93,ink,serif,'left',size*.99)
    ctx.restore()
  }
  type('I     /     C H E S T N U T',x,y-size*.80,19,ink)
  type('24',x+size*n.length*.84,y+size*.79,58,ink,serif)
  if(opts.marks){
    cross(.035*w,.05*h,10,ink)
    cross(.96*w,.96*h,10,ink)
    ellipse(cx,cy,radius*.7,radius*.7,null,'#fff9')
    flecks(t,35)
  }
}
