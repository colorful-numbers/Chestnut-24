import { deformPoint, smooth } from './motion.mjs'

function triangle(ctx, image, source, target) {
  const [s0,s1,s2] = source, [p0,p1,p2] = target
  const ux = s1[0]-s0[0], uy = s1[1]-s0[1], vx = s2[0]-s0[0], vy = s2[1]-s0[1]
  const det = ux*vy-uy*vx
  if (Math.abs(det) < 0.0001) return
  const a = ((p1[0]-p0[0])*vy-(p2[0]-p0[0])*uy)/det
  const c = ((p2[0]-p0[0])*ux-(p1[0]-p0[0])*vx)/det
  const b = ((p1[1]-p0[1])*vy-(p2[1]-p0[1])*uy)/det
  const d = ((p2[1]-p0[1])*ux-(p1[1]-p0[1])*vx)/det
  ctx.save()
  ctx.beginPath()
  // Subpixel overlap prevents antialiasing cracks between adjacent cells.
  const orientation = Math.sign((p1[0]-p0[0])*(p2[1]-p0[1])-(p1[1]-p0[1])*(p2[0]-p0[0]))
  const normals = target.map((p,i) => {
    const next = target[(i+1)%3]
    const length = Math.hypot(next[0]-p[0],next[1]-p[1]) || 1
    return [orientation*(next[1]-p[1])/length,-orientation*(next[0]-p[0])/length]
  })
  target.forEach((p, i) => {
    const n = normals[i], prev = normals[(i+2)%3]
    const amount = 1.25/Math.max(0.05,1+n[0]*prev[0]+n[1]*prev[1])
    const point = [p[0]+(n[0]+prev[0])*amount,p[1]+(n[1]+prev[1])*amount]
    if (i === 0) ctx.moveTo(...point)
    else ctx.lineTo(...point)
  })
  ctx.closePath()
  ctx.clip()
  ctx.transform(a,b,c,d,p0[0]-a*s0[0]-c*s0[1],p0[1]-b*s0[0]-d*s0[1])
  const xs = source.map(p => p[0]), ys = source.map(p => p[1])
  const x = Math.max(0, Math.min(...xs)-1), y = Math.max(0, Math.min(...ys)-1)
  const w = Math.min(image.width-x, Math.max(...xs)-x+1)
  const h = Math.min(image.height-y, Math.max(...ys)-y+1)
  ctx.drawImage(image,x,y,w,h,x,y,w,h)
  ctx.restore()
}

function mesh(ctx, image, part, map, columns, rows) {
  const [ax,ay,w,h] = part.atlas
  const [x,y] = part.bounds
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < columns; col += 1) {
      const uv = [[col/columns,row/rows],[(col+1)/columns,row/rows],
        [(col+1)/columns,(row+1)/rows],[col/columns,(row+1)/rows]]
      const source = uv.map(([u,v]) => [ax+u*w,ay+v*h])
      const points = uv.map(([u,v]) => map(x+u*w,y+v*h))
      triangle(ctx,image,[source[0],source[1],source[2]],[points[0],points[1],points[2]])
      triangle(ctx,image,[source[0],source[2],source[3]],[points[0],points[2],points[3]])
    }
  }
}

export function drawPuppet(ctx, image, rig, state, characterId) {
  const map = (x,y) => deformPoint(x,y,rig,state)
  mesh(ctx,image,rig.parts.body,map,3,24)
  for (const name of ['hair-left','hair-right']) {
    const part = rig.parts[name]
    if (!part) continue
    const [px,py] = part.pivot
    const length = part.bounds[1]+part.bounds[3]-py
    const side = name === 'hair-left' ? -1 : 1
    mesh(ctx,image,part,(x,y) => {
      const weight = smooth((y-py-28)/Math.max(1,length-28))
      const swing = (state.hair*side+Math.sin(state.time*1.9+side)*2)*weight
      return map(x+swing, y+Math.abs(x-px)*swing*0.0008)
    },2,12)
  }
  for (const name of ['eye-0','eye-1','mouth']) {
    const part = rig.parts[name]
    if (!part) continue
    const [px,py] = part.pivot
    const eye = name.startsWith('eye')
    const openness = eye ? Math.max(0.07,state.eyeOpen) : 1+state.mouth*0.55
    const slope = eye && characterId === 'qi' ? -0.3 : 0
    ctx.globalAlpha = eye ? smooth((state.eyeOpen-0.08)/0.3) : 1
    mesh(ctx,image,part,(x,y) => {
      const line = py + (x-px)*slope
      return map(x,line+(y-line)*openness)
    },2,2)
    if (eye) {
      ctx.globalAlpha = 1-ctx.globalAlpha
      const lid = rig.parts[name.replace('eye','lid')]
      if (lid) mesh(ctx,image,lid,map,2,1)
    }
    ctx.globalAlpha = 1
  }
}
