function paint(t,[ink,paper,accent,sky],opts) {
  const y0 = h*(.34-.31*t), x0 = w*(.12-.1*t)
  const cx = .71*w, cy = .44*h
  fill(paper)
  ctx.save()
  frame(x0,y0,w-x0*2,h-y0*2,60*(1-t))
  fill(gradient(0,0,0,h,[sky,'#8fd5ee','#fff4d1']))
  haze(cx,cy,360,'#fffaf4')
  ellipse(cx,cy,147,147,gradient(cx,cy-140,cx,cy+180,[accent,'#fff8da']))
  const rand = seeded(24)
  for(let j=0;j<3;j++) {
    const points = []
    for(let x=-100;x<w+200;x+=30) {
      const y = h*(.63+j*.116)+55*Math.sin(x*.012+j+t*.46*j)+rand()*43
      points.push([x-50*j*t,y])
    }
    ctx.beginPath()
    ctx.moveTo(-400,h)
    for(const [x,y] of points) ctx.lineTo(x,y)
    ctx.lineTo(w,h)
    ctx.closePath()
    ctx.fillStyle = ['#a8d5d6ac','#4098bdad',ink][j]
    ctx.fill()
  }
  fill(grain)
  if(opts.marks){
    ellipse(cx,cy,198,198,null,'#fff8')
    ellipse(cx,cy,313,45,null,'#fff',-.27)
    const angle = t*2*pi
    ellipse(cx+198*Math.cos(angle),cy+198*Math.sin(angle),6,6,ink)
  }
  ctx.restore()
  const y=h*(.245+.21*t)
  const x=w*.053
  type(opts.title,x,y,98,ink,serif,'left',w*.48)
  type('0 4    /    C H E S T N U T',x,y+40,20,ink)
  if(opts.marks){
    line(ink,x,h*.77,x+w*.22,h*.77)
    cross(x+w*.22,h*.77,8,ink)
    ellipse(x+w*.22*t,h*.77,9,9,accent)
  }
  flock(t,ink,13)
}
