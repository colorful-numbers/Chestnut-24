const clamp=(value,low,high)=>Math.max(low,Math.min(high,value))

// Each material retains its own spring state. Hand/head velocity excites the
// springs; pausing the motion loop freezes these states as well.
export function stepSecondary(state,dt,model,velocity) {
  if(!model || !dt)return
  for(const [name,bone] of Object.entries(model.bones)) {
    if(!bone.physics)continue
    const {stiffness,damping,gain}=bone.physics
    const key=`secondary:${name}`,speedKey=`secondarySpeed:${name}`
    let angle=state[key] || 0,speed=state[speedKey] || 0
    const drive=name.includes('sleeve') ? velocity[name.endsWith('left') ? 'left' : 'right'] : velocity.head+(velocity.left+velocity.right)*0.16
    const wind=Math.sin(state.time*(name.includes('tie') ? 1.1 : 1.6))*state.energy*0.12
    const target=clamp(-drive*gain+wind*gain*20,-0.08,0.08)
    for(let remaining=dt;remaining>0;remaining-=1/120) {
      const h=Math.min(remaining,1/120)
      speed+=((target-angle)*stiffness-speed*damping)*h
      angle+=speed*h
    }
    state[key]=angle;state[speedKey]=speed
  }
}
