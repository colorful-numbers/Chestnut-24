import http from 'node:http'

// An explicit, local-only UI fixture; never imported by production code.
const port = Number(process.argv[2] || 4317)
const server = http.createServer(async (req, res) => {
  if (req.url === '/health') { res.end('Local narrative test provider'); return }
  if (req.method !== 'POST' || req.url !== '/v1/chat/completions') { res.writeHead(404); res.end(); return }
  let raw = ''
  for await (const chunk of req) raw += chunk
  try {
    const body = JSON.parse(raw)
    const context = JSON.parse(body.messages[1].content)
    const role = body.messages[0].content
    let result
    if (role.startsWith('# A')) {
      result = { title: '本地测试场景', topicChanged:true, elapsedMinutes: 2, beats: Array.from({ length: 3 }, (_, i) => ({ text: `这是第${i + 1}段本地测试文字，不属于正式剧情。` + '角色停下来听完了这句话，随后回应眼前的问题。这一段用于检查表情、背景、音乐和逐句播放是否能够延续。'.repeat(4), speaker: context.character.name, expression: context.media.expressions[(i+1) % context.media.expressions.length], background: context.media.backgrounds[i % context.media.backgrounds.length], bgm: ['main', 'silent', 'none'][i] })) }
    } else if (role.includes('写作伴侣')) {
      const target = context.documents.find((d) => d.path === 'preferences.md')
      result = { reply: '本地测试：我已读取全局资料。以下建议仍需要作者审阅。', questions: ['这一事件发生前，人物已经知道哪些信息？'], suggestions: target ? [{ path: target.path, content: target.content + '\n\n测试建议，尚未保存。\n', reason: '验证建议审阅流程，不改变现有资料。' }] : [], preferenceSuggestion: '保留人物尚未说出口的想法。' }
      if (context.message.includes('[save-noop]') && target) result = { reply: '本地测试：已准备与原文完全相同的内容，用于验证保存按钮。', questions: [], suggestions: [{ path: target.path, content: target.content, reason: '保存流程测试：原文保持一致。' }], preferenceSuggestion: '' }
      const utility = context.message.includes('下载') ? 'download' : context.message.includes('上传') ? 'upload' : context.message.includes('设置') ? 'settings' : context.message.includes('记录') ? 'history' : context.message.includes('新对话') ? 'new_discussion' : context.message.includes('开场') ? 'opening' : null
      if (utility) result = { reply: '本地测试：已提供你需要的操作，当前修改仍保留。', questions: [], suggestions: [], preserveDraft: true, actions: [utility, 'back'], preferenceSuggestion: '' }
      else result.actions = ['preview', 'save']
      if (context.opening) {
        if (!context.inspiration?.text || context.inspiration.text.length<200) throw new Error('Missing inspiration')
        result={reply:'本地开场测试：'+ '这段故事中，人物停顿的地方似乎留着尚未说出口的想法。你愿意从这个细节开始谈谈吗？'.repeat(12),questions:[],actions:['preview','save'],preserveDraft:true,suggestions:[],preferenceSuggestion:''}
      }
      result.topicChanged=!context.opening && context.message.includes('话题B')
      result.sectionTitle=result.topicChanged ? '话题B的转折' : context.sectionTitle
      result.placeholder=result.topicChanged ? '话题B中她最在意什么？' : '这个细节为什么让她停下来？'
      result.emotion=context.opening ? 'sincerely' : 'happy'
    } else {
      result = { approved: true, reason: 'Internal fixture check', placeholder:'还想询问哪个细节？', choices: ['继续询问', '停下来想一想', '谈谈眼前的事情'].map((label) => ({ label, action: label })), occurredEvents: context.dueEvents.map((e) => e.id) }
    }
    if (body.stream) {
      res.setHeader('Content-Type','text/event-stream');res.flushHeaders()
      const content=JSON.stringify(result)
      for (let i=0;i<content.length;i+=160) {
        if (res.destroyed) return
        res.write(`data: ${JSON.stringify({choices:[{delta:{content:content.slice(i,i+160)}}]})}\n\n`)
        await new Promise(resolve=>setTimeout(resolve,80))
      }
      res.end(`data: ${JSON.stringify({choices:[{delta:{},finish_reason:'stop'}]})}\n\ndata: [DONE]\n\n`)
    } else {
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(result) } }] }))
    }
  } catch { res.writeHead(400); res.end('Fixture request invalid') }
})
server.listen(port, '127.0.0.1', () => process.stdout.write(`Narrative test provider listening on 127.0.0.1:${port}; output is fixture data, not story canon.\n`))
