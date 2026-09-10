import { clamp, smooth } from './motion.mjs'

const identity = [1,0,0,1,0,0]
function curveAt(curve,x) {
  const right=curve.findIndex(p=>p[0]>=x)
  if (right===0) return curve[0][1]
  if (right<0) return curve.at(-1)[1]
  const a=curve[right-1],b=curve[right],t=(x-a[0])/(b[0]-a[0])
  return a[1]+(b[1]-a[1])*t
}
const apply = (m,[x,y]) => [m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]]
function multiply(a,b) {
  return [a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],
    a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]]
}
function rotate([x,y],angle,dy=0) {
  const c=Math.cos(angle),s=Math.sin(angle)
  return [c,s,-s,c,x-c*x+s*y,y-s*x-c*y+dy]
}
export function boneMatrices(model,state) {
  const result={}
  for (const [name,bone] of Object.entries(model.bones)) {
    let angle=0,dy=0
    if (name==='torso') dy=-Math.sin(state.time*1.15)*1.6*state.energy
    if (name==='head') { angle=clamp(state.tilt+state.lookX*0.016,-0.045,0.045);dy=state.drop+state.lookY*2 }
    if (name==='arm-left') angle=Math.sin(state.time*0.95)*0.003*state.energy
    if (name==='arm-right') angle=Math.sin(state.time*0.95+0.7)*0.002*state.energy
    if (name==='arm-right' && model.bones['wrist-right']) angle=clamp((state.armReach || 0)*0.45,-0.45,0.18)
    if (name==='wrist-right') angle=(state.wristTurn || 0)*0.12
    if (name==='index-right') angle=(state.fingerCurl || 0)*0.1
    if (name==='fingers-right') angle=(state.fingerCurl || 0)*0.08
    if (name.startsWith('hair-')) angle=state.hair*(name.endsWith('left') ? 0.0005 : -0.0006)
    result[name]=multiply(bone.parent ? result[bone.parent] : identity,rotate(bone.pivot,angle,dy))
  }
  return result
}

export function bindVertex(point,weights,matrices,part,state) {
  let [x,y]=point
  const [px,py]=part.pivot || [0,0]
  if (part.kind==='eye' || part.kind==='iris') {
    if (part.kind==='iris') {
      x+=state.lookX*part.gazeRange[0]
      y+=state.lookY*part.gazeRange[1]
    }
    const open=Math.max(0.018,state.eyeOpen*state.lid)
    const axis=py+(x-px)*(part.slope || 0)
    y=axis+(y-axis)*open
    x=px+(x-px)*(1+state.smile*0.015)
  } else if (part.kind==='lash') {
    const open=clamp(state.eyeOpen*state.lid,0,1.15)
    const rest=curveAt(part.restCurve,x)
    const u=clamp((x-px)/(part.bounds[2]/2),-1,1)
    const closed=py+(x-px)*(part.slope || 0)+3*(1-u*u)
    y=closed+(rest-closed)*open+(y-rest)*(0.7+0.3*open)
  } else if (part.kind==='brow') {
    const side=part.side===0 ? 1 : -1
    y+=state.browLift+(x-px)*state.browAngle*side
  } else if (part.kind==='mouth') {
    const half=part.bounds[2]/2
    x=px+(x-px)*(1+Math.abs(state.smile)*0.12)
    y=py+(y-py)*(1+state.mouth*0.55)-state.smile*3*((x-px)/half)**2
  } else if (part.kind==='hair') {
    const [left,top,width,height]=part.bounds
    const root=smooth((y-top)/Math.max(height,1))
    x+=state.hair*root*0.32
    y+=Math.sin(state.time*1.3+(x-left)/width)*root*0.7
  }
  const result=[0,0]
  for (const [bone,weight] of weights) {
    const p=apply(matrices[bone],[x,y])
    result[0]+=p[0]*weight;result[1]+=p[1]*weight
  }
  return result
}
