import { useState } from 'react'
import { download } from '../../lib/narrative/client.mjs'
import { MAX_BACKUP_SIZE, privateBackup, readBackup } from '../../lib/studio/backup.mjs'

const describe = work => [work.routes.length + ' 条路线', work.pins.length + ' 个固定段落',
  Object.keys(work.sheets).length + ' 张设定草稿',
  Object.values(work.shots || {}).reduce((n, scene) => n + Object.keys(scene).length, 0) + ' 个原文镜头'].join(' · ')

export default function Backup({ workshop }) {
  const { work, update, setMessage } = workshop
  const [candidate, setCandidate] = useState(null)
  const [error, warn] = useState('')
  const [confirmed, confirm] = useState(false)
  const busy = work.jobs.length > 0
  const backup = () => {
    try {
      warn('')
      download('chestnut-studio-private.json', privateBackup(work))
    } catch (err) { warn(err.message) }
  }
  const read = async event => {
    const file = event.target.files?.[0]
    event.target.value = ''
    setCandidate(null); confirm(false); warn('')
    if (!file) return
    try {
      if (file.size > MAX_BACKUP_SIZE) throw new Error('文件过大，请选择小于 12 MB 的工作室备份。')
      setCandidate(readBackup(await file.text()))
    } catch (err) { warn(err.message) }
  }
  const restore = () => {
    if (!candidate || !confirmed || busy) return
    update(candidate)
    setCandidate(null)
    setMessage('已在本机恢复草稿。未经确认，不会改写故事资料或发送生成请求。')
  }
  return <details className="cx-paper cx-lower">
    <summary>工作室草稿备份</summary>
    <p className="cx-muted">明文备份仅供本地保管，包含私人选段、分支、镜头与表单。排队任务及模型设置不随备份转移。美术版本在审片页单独备份。</p>
    <p className="cx-muted">本机 · {describe(work)}</p>
    <button className="cx-btn" onClick={backup}>下载私人备份</button>
    <label className="cx-field">读取私人备份<input type="file" accept=".json,application/json" onChange={read} disabled={busy} /></label>
    {busy && <p className="cx-muted">请先处理生成队列中的任务。</p>}
    {error && <p className="cx-error" role="alert">{error}</p>}
    {candidate && <div className="cx-warning">
      <p>备份 · {describe(candidate)}</p>
      <label className="cx-confirm"><input type="checkbox" checked={confirmed} onChange={e => confirm(e.target.checked)} />
        已保管当前草稿，确认用备份替换此浏览器的工作室草稿。不会改动项目文件。</label>
      <div className="cx-inline">
        <button className="cx-btn" onClick={() => setCandidate(null)}>取消</button>
        <button className="cx-btn" disabled={!confirmed || busy} onClick={restore}>恢复本机草稿</button>
      </div>
    </div>}
  </details>
}
