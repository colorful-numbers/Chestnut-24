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

const sources=new WeakMap(),buffers=new WeakMap(),rigidBones=new WeakMap()
function drawPart(ctx,image,model,state,matrices,part) {
    if(['eye','iris','pupil'].includes(part.kind) && state.eyeOpen*state.lid<0.035)return
    if(part.kind==='mouth-cavity' && state.mouthOpen<0.02)return
    if(!rigidBones.has(part))rigidBones.set(part,
      ['part','palm'].includes(part.kind) && part.mesh.weights.every(weights=>weights.length===1 && weights[0][0]===part.bone)
        ? part.bone : null)
    const rigid=rigidBones.get(part)
    if(rigid) {
      ctx.save();ctx.transform(...matrices[rigid])
      ctx.drawImage(image,...part.atlas,...part.bounds)
      ctx.restore();return
    }
    const [ax,ay]=part.atlas, [x,y]=part.bounds
    if(!sources.has(part))sources.set(part,part.mesh.vertices.map(([vx,vy])=>[ax+vx-x,ay+vy-y]))
    const source=sources.get(part)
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

export function drawPuppet(ctx, image, model, state) {
  const matrices=boneMatrices(model,state)
  const parts=model.drawOrder.map(name=>model.parts[name])
  for(const part of parts)if(!part.handView)drawPart(ctx,image,model,state,matrices,part)
  for(const side of ['left','right']) {
    const hand=parts.filter(part=>part.handView && part.armSide===side)
    if(!hand.length)continue
    const yaw=state[`${side}HandYaw`],weights={front:Math.max(0,yaw),back:Math.max(0,-yaw),side:1-Math.abs(yaw)}
    const active=Object.entries(weights).filter(([,weight])=>weight>0.001)
    if(active.length===1) {
      for(const part of hand)if(part.handView===active[0][0])drawPart(ctx,image,model,state,matrices,part)
      continue
    }
    // Blend completed hand surfaces, not individual triangles. Triangle overlap
    // otherwise leaves a dark mesh pattern while the hand turns edge-on.
    if(!buffers.has(ctx))buffers.set(ctx,[document.createElement('canvas'),document.createElement('canvas')])
    const [surface,blend]=buffers.get(ctx)
    for(const canvas of [surface,blend]) {
      if(canvas.width!==ctx.canvas.width)canvas.width=ctx.canvas.width
      if(canvas.height!==ctx.canvas.height)canvas.height=ctx.canvas.height
    }
    const paint=surface.getContext('2d'),mix=blend.getContext('2d')
    mix.clearRect(0,0,blend.width,blend.height)
    for(const [view,weight] of active) {
      paint.setTransform(1,0,0,1,0,0);paint.clearRect(0,0,surface.width,surface.height)
      paint.setTransform(ctx.getTransform())
      for(const part of hand)if(part.handView===view)drawPart(paint,image,model,state,matrices,part)
      mix.globalCompositeOperation='lighter';mix.globalAlpha=weight;mix.drawImage(surface,0,0)
    }
    ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(blend,0,0);ctx.restore()
  }
}
