// Screen-left/right follow the source canvas, not the character's anatomy.
// Landmarks reference the existing public Artifact101 static portraits.
const arm=(elbow,wrist,angle,scale,fingers)=>({elbow,wrist,angle,scale,fingers})
export const FINGERS=['thumb','index','middle','ring','pinky']
export const BODY_POSES={
  neutral:{
    left:arm([284,1130],[232,1480],3.0,0.72,[0.5,0.7,1,1,0.85]),
    right:arm([824,1122],[754,732],0.08,0.75,[0.4,0.65,1,1,0.9]),
  },
  happy:{
    left:arm([225,1190],[243,898],0,1,[0,0,1,1,0]),
    right:arm([843,1190],[800,916],0,1,[0,0,1,1,0]),
  },
  open:{
    left:arm([305,1142],[476,907],0.32,0.7,[0.6,0.82,1,1,0.9]),
    right:arm([739,1148],[553,906],-0.35,0.7,[0.65,0.8,1,1,0.95]),
  },
  focused:{
    left:arm([282,1179],[654,1191],1.45,0.67,[0.55,0.85,1,1,0.95]),
    right:arm([718,1087],[557,746],0,0.8,[0.5,0.65,1,1,0.95]),
  },
  tired:{
    left:arm([459,1091],[442,716],-0.12,0.74,[0.6,0.05,0.2,0.25,0.4]),
    right:arm([749,1180],[424,1196],-1.4,0.72,[0.65,0.85,1,1,0.9]),
  },
  uncertain:{
    left:arm([326,1110],[442,1430],2.8,0.73,[0.3,0.45,0.75,0.85,0.55]),
    right:arm([749,1115],[638,1428],-2.8,0.73,[0.4,0.55,0.8,0.9,0.6]),
  },
  reserved:{
    left:arm([302,1180],[650,1200],1.65,0.66,[0.6,0.85,1,1,0.95]),
    right:arm([736,1089],[644,752],-0.1,0.75,[0.6,0.55,1,1,1]),
  },
}
const VIEWS={neutral:[-1,-1],happy:[1,1],open:[-1,-1],focused:[-1,-1],tired:[0,-1],uncertain:[-1,-1],reserved:[-1,0]}
BODY_POSES.tired.left.wrist=[490,646]
BODY_POSES.tired.left.angle=0
BODY_POSES.tired.left.scale=0.75
BODY_POSES.reserved.right.wrist=[609,664]
BODY_POSES.reserved.right.angle=0
BODY_POSES.neutral.right.angle=0
BODY_POSES.focused.right.angle=-0.08
export const GESTURE_TARGETS=Object.fromEntries(Object.entries(BODY_POSES).map(([mood,arms])=>[
  mood,Object.fromEntries(Object.entries(arms).flatMap(([side,pose])=>[
    [`${side}ElbowX`,pose.elbow[0]],[`${side}ElbowY`,pose.elbow[1]],
    [`${side}WristX`,pose.wrist[0]],[`${side}WristY`,pose.wrist[1]],
    [`${side}HandAngle`,pose.angle],[`${side}HandScale`,pose.scale],
    [`${side}HandYaw`,VIEWS[mood][side==='left' ? 0 : 1]],
    ...FINGERS.map((finger,i)=>[`${side}${finger[0].toUpperCase()}${finger.slice(1)}Curl`,pose.fingers[i]]),
  ])),
]))

// Route opposing gestures around one another (e.g. tired -> focused). A direct
// interpolation makes the rising and lowering hands collide at the sternum.
export function stepGesture(state,dt,mood,handYaw) {
  const pose=GESTURE_TARGETS[mood] || GESTURE_TARGETS.neutral
  const inspect=Number.isFinite(handYaw)
  const target=inspect ? {...pose,leftHandYaw:handYaw,rightHandYaw:handYaw} : pose
  const id=Object.values(GESTURE_TARGETS).indexOf(pose)*4+(inspect ? handYaw+2 : 0)
  const keys=Object.keys(target)
  if(state.gestureTarget!==id) {
    state.gestureTarget=id;state.gesturePhase=0
    for(const key of keys)state[`gestureFrom:${key}`]=state[key]
    const dx=state.leftWristX-state.rightWristX,dy=state.leftWristY-state.rightWristY
    const vx=target.leftWristX-target.rightWristX-dx,vy=target.leftWristY-target.rightWristY-dy
    const t=Math.max(0,Math.min(1,-(dx*vx+dy*vy)/(vx*vx+vy*vy || 1)))
    state.gestureClearance=t>0.05 && t<0.95 && Math.hypot(dx+vx*t,dy+vy*t)<180 ? 160 : 0
  }
  state.gesturePhase=Math.min(1,(state.gesturePhase || 0)+dt/1.05)
  const t=state.gesturePhase,u=t*t*(3-2*t)
  for(const key of keys)state[key]=state[`gestureFrom:${key}`]+(target[key]-state[`gestureFrom:${key}`])*u
  const arc=Math.sin(Math.PI*t)**2*state.gestureClearance
  state.leftWristX-=arc;state.rightWristX+=arc
}
