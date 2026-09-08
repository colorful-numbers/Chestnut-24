export const EDITOR_ACTIONS = {
  preview: '预览', save: '保存', download: '下载', upload: '上传', settings: '模型设置',
  history: '编辑对话', new_discussion: '新对话', opening: '阅读开场', stories: '带入剧情', detach: '移除剧情', back: '返回',
}
export const DEFAULT_EDITOR_ACTIONS = ['preview', 'save']

export function editorActions(value) {
  if (value === undefined) return [...DEFAULT_EDITOR_ACTIONS]
  if (!Array.isArray(value) || value.length !== 2 || new Set(value).size !== 2 || value.some((id) => typeof id !== 'string' || !Object.hasOwn(EDITOR_ACTIONS, id))) {
    const error = new Error('选项未生成：narrative/editor-actions — 作品101需选择两个有效且不同的操作，自定义对话由界面固定保留。')
    error.status = 422
    throw error
  }
  return [...value]
}
