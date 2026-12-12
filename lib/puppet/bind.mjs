import { clamp, smooth } from './motion.mjs'
import { poseHands } from './hands.mjs'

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
function segment(from,to,start,end) {
  const rest=Math.atan2(to[1]-from[1],to[0]-from[0])
  const angle=Math.atan2(end[1]-start[1],end[0]-start[0])
  const scale=Math.hypot(end[0]-start[0],end[1]-start[1])/Math.hypot(to[0]-from[0],to[1]-from[1])
  const a=Math.cos(angle)*scale,b=Math.sin(angle)*scale,c=-Math.sin(angle),d=Math.cos(angle)
  const co=Math.cos(rest),si=Math.sin(rest)
  const m=[a*co-c*si,b*co-d*si,a*si+c*co,b*si+d*co,0,0]
  m[4]=start[0]-m[0]*from[0]-m[2]*from[1];m[5]=start[1]-m[1]*from[0]-m[3]*from[1]
  return m
}
export function boneMatrices(model,state) {
  const result={},hands=poseHands(model,state)
  for (const [name,bone] of Object.entries(model.bones)) {
    if(hands[name]) {result[name]=multiply(result.torso,hands[name]);continue}
    if(bone.segment) {
      const side=bone.armSide,elbow=[state[`${side}ElbowX`],state[`${side}ElbowY`]],wrist=[state[`${side}WristX`],state[`${side}WristY`]]
      let matrix
      if(bone.segment==='palm' || bone.segment==='palm-view') {
        const angle=state[`${side}HandAngle`],scale=state[`${side}HandScale`]/(bone.nominalScale || 1),c=Math.cos(angle)*scale,s=Math.sin(angle)*scale
        matrix=[c,s,-s,c,wrist[0]-c*bone.pivot[0]+s*bone.pivot[1],wrist[1]-s*bone.pivot[0]-c*bone.pivot[1]]
      } else matrix=segment(bone.pivot,bone.tip,bone.segment==='upper' ? bone.pivot : elbow,bone.segment==='upper' ? elbow : wrist)
      // Solve world-space attachment points without inheriting a parent's length
      // scale: changing forearm length must not stretch the palm or fingers.
      result[name]=multiply(result.torso,matrix)
      continue
    }
    let angle=0,dy=0
    if(bone.finger) {
      const finger=bone.finger[0].toUpperCase()+bone.finger.slice(1)
      angle=(state[`${bone.armSide}${finger}Curl`]-bone.restCurl)*bone.foldAngle
    }
    if (name==='torso') dy=-Math.sin(state.time*1.15)*1.6*state.energy
    if (name==='head') { angle=clamp(state.tilt+state.headLookX*0.016,-0.045,0.045);dy=state.drop+state.headLookY*2 }
    if (name==='arm-left') angle=Math.sin(state.time*0.95)*0.003*state.energy
    if (name==='arm-right') angle=Math.sin(state.time*0.95+0.7)*0.002*state.energy
    if (name.startsWith('hair-')) angle=state.hair*(name.endsWith('left') ? 0.0005 : -0.0006)
    if(bone.physics)angle=state[`secondary:${name}`] || 0
    result[name]=multiply(bone.parent ? result[bone.parent] : identity,rotate(bone.pivot,angle,dy))
  }
  return result
}

export function bindVertex(point,weights,matrices,part,state) {
  let [x,y]=point
  const [px,py]=part.pivot || [0,0]
  if (part.kind==='eye' || part.kind==='iris' || part.kind==='pupil') {
    if (part.kind==='iris' || part.kind==='pupil') {
      const scale=part.kind==='pupil' ? state.pupilScale : state.irisScale
      const center=part.pupilCenter || part.pivot
      x=center[0]+(x-center[0])*scale;y=center[1]+(y-center[1])*scale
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
    const closed=py+(x-px)*(part.slope || 0)+(3-13*Math.max(0,state.smile))*(1-u*u)
    y=closed+(rest-closed)*open+(y-rest)*(0.7+0.3*open)
  } else if (part.kind==='brow') {
    const side=part.side===0 ? 1 : -1
    y+=state.browLift+(x-px)*state.browAngle*side
  } else if (part.kind==='mouth-cavity') {
    x=px+(x-px)*(0.75+state.mouthOpen*0.25)
    y=py+(y-py)*Math.max(0.005,state.mouthOpen)
  } else if (part.kind==='mouth' || part.kind==='upper-lip') {
    const half=part.bounds[2]/2
    x=px+(x-px)*(1+Math.abs(state.smile)*0.12)
    const u=clamp((x-px)/half,-1,1)
    y=py+(y-py)-state.smile*4*u*u+(part.kind==='upper-lip' ? -1 : 1)*state.mouthOpen*13*Math.sqrt(Math.max(0,1-u*u))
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
