function paint(t,[ink,paper,accent,sky],opts) {
  fill(paper)
  const spread = (1-ramp(.05,.88,t))*opts.spread
  const tw = w*.79, th = h*.86
  for (const i of [-1,1,0]) {
    ctx.save()
    ctx.translate(w*(.5+i*(.62+spread*.18)), h*(.5 + i*.04 - i*.14*spread))
    ctx.rotate((i*.19-.09)*spread)
    ctx.translate(-tw/2,-th/2)
    ctx.shadowColor='#152f5340'
    ctx.shadowBlur=28*scale
    ctx.shadowOffsetY=15*scale
    fill('#fff',-14,-14,tw+28,th+28)
    ctx.shadowColor='transparent'
    frame(0,0,tw,th)
    sea(tw,th,t,ink,i?ink:sky,i?'#f8e3a8':accent,i!==0)
    const x = tw*(.32+t*.07)
    const y = th*.54
    line('#fff9',x,0,x,y+75)
    ctx.save()
    ctx.translate(x,y-30)
    ctx.rotate(-.24-t*.6)
    ellipse(0,0,95,95,gradient(-65,-58,56,91,['#fff','#99d5ed',sky,ink]),'#fff')
    ellipse(0,0,188,14,null,'#fff')
    ellipse(0,-4,183,16,null,'#ffffff9f')
    ctx.restore()
    for(let j=0;j<6;j++){
      const px=x+(j-2)*13
      const py=y+90+(j*31)%124
      line('#ffffffe8',px,y-22,px,py,j%2===0?1:3)
      ellipse(px,py,3,3,'#fff')
    }
    if(i===0){
      const chars = Array.from(opts.title)
      type('02',36,65,48,'#fff',serif)
      if(opts.marks){
        line('#fff',38,84,38,123)
        cross(tw-55,46,8,'#fff')
      }
      const gap = Math.min(60,(th*.54-82)/chars.length)
      chars.forEach((c,j)=>type(c,tw-60,87+gap*(j+.54),gap*.83,ink,serif,'center'))
      type('C H E S T N U T     /     2 4',38,th-36,17,'#fff')
    }
    ctx.restore()
  }
  for(const [x,y,r] of [[.49,.22,.18],[.57,.28,.45],[.72,.68,-.38]]) {
    swallow(w*(x+t*.14),h*y,53,r,ink,t*6+y*30)
  }
}
