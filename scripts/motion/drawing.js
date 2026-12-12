const canvas = document.querySelector('canvas')
const ctx = canvas.getContext('2d')
const pi = Math.PI
const serif = 'Georgia, "Times New Roman", "Songti SC", "Noto Serif CJK SC", SimSun, serif'
const mono = 'Consolas, monospace'
let scale, w, h

function seeded(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
}
function fill(color, x = 0, y = 0, width = w, height = h) {
  ctx.fillStyle = color
  ctx.fillRect(x, y, width, height)
}
function line(color, x, y, ex, ey, width = 1) {
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(ex, ey)
  ctx.lineWidth = width
  ctx.strokeStyle = color
  ctx.stroke()
}
function ellipse(x, y, rx, ry, color, stroke, rotation = 0) {
  ctx.beginPath()
  ctx.ellipse(x,y,rx,ry,rotation,0,2 * pi)
  if (color) { ctx.fillStyle = color; ctx.fill() }
  if (stroke) { ctx.lineWidth = 1.2; ctx.strokeStyle = stroke; ctx.stroke() }
}
function type(text, x, y, size, color, face = mono, align = 'left', limit = w) {
  ctx.font = size + 'px ' + face
  ctx.textAlign = align
  ctx.fillStyle = color
  ctx.fillText(text, x, y, limit)
}
function gradient(x1,y1,x2,y2,colors) {
  const grad = ctx.createLinearGradient(x1,y1,x2,y2)
  colors.forEach((color,i) => grad.addColorStop(i / (colors.length - 1),color))
  return grad
}
function haze(x,y,r,color) {
  const grad = ctx.createRadialGradient(x,y,0,x,y,r)
  grad.addColorStop(0,color)
  grad.addColorStop(1,color.slice(0,7)+'00')
  fill(grad,x-r,y-r,2*r,2*r)
}
function frame(x,y,width,height,radius=0) {
  ctx.beginPath()
  ctx.roundRect(x,y,width,height,radius)
  ctx.clip()
}
function cross(x,y,r,color) {
  line(color,x-r,y,x+r,y,1.4)
  line(color,x,y-r,x,y+r,1.4)
}
const grain = (() => {
  const rand = seeded(24)
  const surface = document.createElement('canvas')
  surface.width = surface.height = 240
  const g = surface.getContext('2d')
  const pixels = g.createImageData(240,240)
  for (let i = 0; i < pixels.data.length; i+=4) {
    pixels.data[i] = pixels.data[i+1] = pixels.data[i+2] = rand() > .48 ? 255 : 0
    pixels.data[i+3] = Math.floor(25 * rand())
  }
  g.putImageData(pixels,0,0)
  return ctx.createPattern(surface,'repeat')
})()
function flecks(progress,num) {
  const rand = seeded(531)
  ctx.save()
  for (let i = 0; i < num; i++) {
    const x = rand() * w + 120 * (progress - .5), y = (rand() + progress * .11) % 1 * h
    const size = 1.1 + rand() ** 4 * 9
    ctx.globalAlpha = .35 + .6 * rand()
    ellipse(x,y,size,size * .42,'#fff',null,rand() * pi + progress * 2)
  }
  ctx.restore()
}
function swallow(x,y,size,angle,color,phase) {
  ctx.save()
  ctx.translate(x,y)
  ctx.rotate(angle)
  ctx.scale(size/110,size/110)
  ctx.fillStyle = color
  ctx.fill(new Path2D('M42 0 Q33 -1 30 -5 Q18 -10 -10 -3 L-55 -14 L-31 0 L-56 12 L-12 4 Q23 9 32 2Z'))
  ctx.scale(1,.68 + .34 * Math.sin(phase))
  ctx.fill(new Path2D('M-18 -3 Q-16 -19 -47 -48 Q8 -32 18 -6 L16 4 Q-13 47 -40 48 Q-18 25 -20 2Z'))
  ctx.fillStyle = '#e38359'
  ctx.fill(new Path2D('M26 0 Q27 6 11 5 L22 0Z'))
  ctx.restore()
}
function flock(t,color,count=8) {
  const rand = seeded(3814)
  for (let i=0;i<count;i++) {
    const a = (i + .3 + rand()*.55) / count
    const size = 26 + rand() ** 3 * 55
    const x = (a + (t-.5) * size/220) * w
    const lift = .51 - .28 * Math.cos(x/w * pi * 1.9) + .3 * (rand() - .5)
    const y = h * (x < w*.51 ? Math.max(.4+t*.145+(i%3)*.068,lift-.08) : lift)
    swallow(x,y,size,Math.sin(x/w * pi*1.9)*.76-.08,color,a*9+t*8)
  }
}
// A notional sea made entirely of short, independent strokes.
function sea(width,height,t,ink,sky,sun,night=false) {
  const rand = seeded(783)
  const horizon = height*.54
  fill(gradient(0,0,0,horizon,[sky,night?'#397093':'#d1e9ee',night?'#eda37b':'#fff3dd']),0,0,width,height)
  const sx = width * (.63 - .055*t)
  haze(sx,horizon-72,260,'#ffda936b')
  ellipse(sx,horizon-72,60,60,sun)
  fill(gradient(0,horizon,0,height,[night?'#293a66':'#729abc',sky,ink]),0,horizon,width,height-horizon)
  for(let i=0;i<1350;i++) {
    const k = rand()
    const x = width * rand() + Math.sin(i + t*4) * (3+k*8)
    const y = horizon + k*k*(height-horizon)
    const hot = Math.abs(x - sx) < (22 + 75 * k + rand() * 42)
    const color = hot ? rand() < .6 ? '#fffcc9d9' : '#ffbd7bba' : rand() < .42 ? '#ffffff42' : '#0d265129'
    fill(color,x,y, (3 + rand()*28)*(k+.25), .6+rand()*2*k)
  }
  fill(grain,0,0,width,height)
}
