export default function DialogueArchive({ archive, onResume }) {
  const name = (id) => archive.characters.find((c) => c.id === id)?.name || id
  return <div className="dialog-inline-records">
    <h3>故事存档 · {archive.sessions.length}</h3>
    {archive.sessions.map((session) => <details key={session.id}><summary>{name(session.viewpointId)} · {session.turns.length} 段</summary>
      {session.opening.map((line, i) => <p key={i}>{line.speaker}：{line.text}</p>)}
      {session.turns.map((turn) => <article key={turn.id}><h4>{turn.title}</h4><p>玩家：{turn.action}</p>{turn.beats.map((beat, i) => <p key={i}>{beat.speaker}：{beat.text}</p>)}</article>)}
    </details>)}
    <h3>固定对话 · {archive.openings.length}</h3>
    {archive.openings.map((record, i) => <details key={i}><summary>{name(record.id.split(':')[0])} · {record.transcript.length} 句</summary>{record.transcript.map((line, j) => <p key={j}>{line.speaker}：{line.text}</p>)}</details>)}
    <h3>写作讨论 · {archive.discussions.length}</h3>
    {archive.discussions.map((discussion, i) => <details key={i}><summary>讨论 {i + 1} · {discussion.messages.length} 条</summary>{discussion.messages.map((message, j) => <article key={j}><p>{message.role === 'user' ? '你' : '作品101'}：{message.text}</p>{message.details && <details><summary>当时的候选修改</summary><p>{message.details}</p></details>}</article>)}
      {onResume && <button onClick={() => onResume(discussion)}>继续这段讨论</button>}
    </details>)}
  </div>
}
