// The three painted views share one posed skeleton. Blending textures whose
// finger landmarks stay in different places produces detached double fingers.
const fingerName=name=>name[0].toUpperCase()+name.slice(1)
const rotate=(p,a)=>[p[0]*Math.cos(a)-p[1]*Math.sin(a),p[0]*Math.sin(a)+p[1]*Math.cos(a)]
function affine(source,target) {
  const [a,b,c]=source,[p,q,r]=target
  const ux=b[0]-a[0],uy=b[1]-a[1],vx=c[0]-a[0],vy=c[1]-a[1]
  const det=ux*vy-uy*vx
  const m=[((q[0]-p[0])*vy-(r[0]-p[0])*uy)/det,((q[1]-p[1])*vy-(r[1]-p[1])*uy)/det,
    ((r[0]-p[0])*ux-(q[0]-p[0])*vx)/det,((r[1]-p[1])*ux-(q[1]-p[1])*vx)/det,0,0]
  m[4]=p[0]-m[0]*a[0]-m[2]*a[1];m[5]=p[1]-m[1]*a[0]-m[3]*a[1]
  return m
}
function phalanx(a,b,p,q,width) {
  const normal=point=>{const length=Math.hypot(...point) || 1;return [-point[1]/length,point[0]/length]}
  const n=normal([b[0]-a[0],b[1]-a[1]]),m=normal([q[0]-p[0],q[1]-p[1]])
  return affine([a,b,[a[0]+n[0],a[1]+n[1]]],[p,q,[p[0]+m[0]*width,p[1]+m[1]*width]])
}

export function poseHands(model,state) {
  const result={}
  if(!model.handViews)return result
  for(const side of ['left','right']) {
    const views=model.handViews[side],yaw=state[`${side}HandYaw`]
    const weights={front:Math.max(0,yaw),back:Math.max(0,-yaw),side:1-Math.abs(yaw)}
    const scale=state[`${side}HandScale`],angle=state[`${side}HandAngle`]
    const wrist=[state[`${side}WristX`],state[`${side}WristY`]]
    const world=point=>rotate(point.map(v=>v*scale),angle).map((v,i)=>v+wrist[i])
    const posed={}
    for(const finger of Object.keys(views.front.fingers)) {
      const points=Array.from({length:4},()=>[0,0]),fold=[0,0,0]
      let rest=0
      for(const [view,weight] of Object.entries(weights)) {
        const surface=views[view],digit=surface.fingers[finger]
        for(let j=0;j<4;j++)for(let axis=0;axis<2;axis++)points[j][axis]+=weight*(digit.joints[j][axis]-surface.wrist[axis])/surface.scale
        rest+=weight*digit.rest
        for(let j=0;j<3;j++)fold[j]+=weight*digit.fold[j]
      }
      const curl=state[`${side}${fingerName(finger)}Curl`]-rest
      const joints=[points[0]];let turn=0
      for(let j=0;j<3;j++) {
        turn+=curl*fold[j]
        const delta=rotate(points[j+1].map((v,i)=>v-points[j][i]),turn)
        joints.push(delta.map((v,i)=>v+joints[j][i]))
      }
      posed[finger]=joints.map(world)
    }
    for(const surface of Object.values(views)) {
      result[surface.palm]=affine([surface.wrist,surface.fingers.index.joints[0],surface.fingers.pinky.joints[0]],
        [wrist,posed.index[0],posed.pinky[0]])
      for(const [finger,digit] of Object.entries(surface.fingers))for(let j=0;j<digit.bones.length;j++)
        result[digit.bones[j]]=phalanx(digit.joints[j],digit.joints[j+1],posed[finger][j],posed[finger][j+1],scale/surface.scale)
    }
  }
  return result
}
