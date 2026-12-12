// Keep URLs out of the editable review record. Even imported choices resolve
// through this catalog and can only load approved local resource paths.
export const PALETTES = [
  { id: 'sky-cyan', title: '晴空青蓝', note: '偏明亮的蓝色与琥珀光。新增了云团，构图仍需修正。' },
  { id: 'golden-hour', title: '金色时分', note: '暖金色光线与蓝色阴影。保留了部分前景，但建筑细节发生变化。' },
  { id: 'ocean-dusk', title: '海蓝暮色', note: '深蓝与淡紫色玻璃光。整体偏饱和，需要进一步收敛。' },
].map(item => ({ ...item, url: '/api/studio/palette?id=' + item.id }))

export const STUDIES = [
  { id: 'scene', title: '原分镜', url: '' },
  ...PALETTES,
  { id: 'none', title: '都不选', note: '保留原分镜，等待下一轮色彩草图。', url: '' },
]
export const LOCAL_BACKGROUNDS = [
  ['hero', '色稿底图', '/story-media/hero-sylph.png'],
  ['qi-ruins', '废墟', '/characters/qi/bg-ruins.png'],
  ['qi-blade', '长刀', '/characters/qi/bg-blade.png'],
  ['qi-street', '街道', '/characters/qi/bg-street.png'],
  ['qi-tower', '塔', '/characters/qi/bg-tower.png'],
  ['artifact101-library', '图书馆', '/characters/artifact101/bg-library.png'],
  ['artifact101-park', '公园', '/characters/artifact101/bg-park.png'],
].map(([id, title, url]) => ({ id, title, url }))
export const BACKGROUNDS = [...STUDIES, ...LOCAL_BACKGROUNDS]

export const EXPRESSIONS = {
  neutral: '平静', happy: '开心', sincerely: '真诚', focused: '专注',
  tired: '疲倦', uncertain: '疑惑', indifference: '淡然',
}
export const CAST = [
  { id: '', title: '空镜', expressions: ['neutral'] },
  { id: 'qi', title: '器', expressions: ['neutral', 'uncertain'] },
  { id: 'artifact101', title: '作品101', expressions: Object.keys(EXPRESSIONS) },
]

export const MOTION = { still: '静帧', idle: '待机', speaking: '说话' }
export const GAZE = { camera: '正视', left: '望向左侧', right: '望向右侧', pointer: '跟随指针' }
export function directedGaze(gaze) {
  if (gaze === 'pointer') return undefined
  if (gaze === 'left') return { x: -0.82, y: 0.04 }
  if (gaze === 'right') return { x: 0.82, y: 0.04 }
  return { x: 0, y: 0 }
}
export const PLACEMENT = { left: '偏左', center: '居中', right: '偏右' }
export const FRAMING = { wide: '全景', medium: '中景', close: '近景' }

export const TRACKS = [
  { id: 'background', title: '场景背景', steps: ['构图', '光色', '分层'], fields: ['background'], requires: [] },
  { id: 'cg', title: '角色 CG', steps: ['草图', '设计', '上色'], fields: ['characterId'], requires: [] },
  { id: 'expression', title: '表情', steps: ['参考', '绑定', '过渡'], fields: ['expression'], requires: ['cg'] },
  { id: 'animation', title: '动作', steps: ['关键姿势', '节奏', '精修'], fields: ['motion', 'gaze'], requires: ['cg', 'expression'] },
  { id: 'assembly', title: '镜头合成', steps: ['布局', '试映', '终审'], fields: ['placement', 'framing'], requires: ['background', 'cg', 'expression', 'animation'] },
]

export const DEFAULT_ASSETS = {
  background: 'scene', characterId: '', expression: 'neutral',
  motion: 'still', gaze: 'camera', placement: 'center', framing: 'wide',
}
export const backgroundFor = id => BACKGROUNDS.find(item => item.id === id)
export const castFor = id => CAST.find(item => item.id === id)
export const trackFor = id => TRACKS.find(item => item.id === id)
export const paletteFor = id => id === 'none' || PALETTES.some(item => item.id === id) ? id : ''

export function portraitFor(characterId, expression) {
  if (!characterId || !castFor(characterId)?.expressions.includes(expression)) return ''
  return '/characters/' + characterId + '/expression-' + expression + '.png'
}

export function describeTrack(track, assets) {
  const actor = castFor(assets.characterId)
  switch (track) {
    case 'background': return backgroundFor(assets.background).title
    case 'cg': return actor.title
    case 'expression': return actor.id ? EXPRESSIONS[assets.expression] : '空镜'
    case 'animation': return actor.id && assets.motion !== 'still'
      ? MOTION[assets.motion] + ' · ' + GAZE[assets.gaze] : '静帧'
    case 'assembly': return actor.id ? FRAMING[assets.framing] + ' · ' + PLACEMENT[assets.placement] : '空镜'
  }
}

export function provenance(track, assets, scene) {
  const { background, characterId, expression, motion } = assets
  switch (track) {
    case 'background':
      if (background === 'none') return '未选色稿，等待下一轮'
      if (paletteFor(background)) return 'KALEIDOSCAPE · 2026.11.27 · ' + background + ' · Seed 20261127'
      return backgroundFor(background).url || scene.media
    case 'cg':
      return characterId ? '/characters/' + characterId + '/' + characterId + '-main-cg.png' : '无角色立绘'
    case 'expression': return portraitFor(characterId, expression) || '空镜无表情'
    case 'animation':
      return characterId && motion !== 'still' ? '/characters/models/' + characterId + '/model.json' : '静帧无动作'
    case 'assembly': return scene.id + ' · 16:9'
  }
}
