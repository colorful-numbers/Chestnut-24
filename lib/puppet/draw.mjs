import { boneMatrices, bindVertex } from './bind.mjs'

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

export function drawPuppet(ctx, image, model, state) {
  const matrices=boneMatrices(model,state)
  for (const name of model.drawOrder) {
    const part=model.parts[name]
    const [ax,ay]=part.atlas, [x,y]=part.bounds
    const source=part.mesh.vertices.map(([vx,vy])=>[ax+vx-x,ay+vy-y])
    const target=part.mesh.vertices.map((point,i)=>bindVertex(point,part.mesh.weights[i],matrices,part,state))
    if (part.clipTo) {
      const aperture=model.parts[part.clipTo]
      ctx.save()
      ctx.beginPath()
      aperture.aperture.forEach((point,i)=>{
        const bound=bindVertex(point,[[aperture.bone,1]],matrices,aperture,state)
        if (i===0) ctx.moveTo(...bound)
        else ctx.lineTo(...bound)
      })
      ctx.closePath()
      ctx.clip()
    }
    for (const indices of part.mesh.triangles) triangle(ctx,image,indices.map(i=>source[i]),indices.map(i=>target[i]))
    if (part.clipTo) ctx.restore()
  }
}
