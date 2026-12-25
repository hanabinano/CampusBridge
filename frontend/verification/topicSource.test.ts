import assert from 'node:assert/strict'
import { it } from 'node:test'
import { topicSource } from '@/composables/topicSource'

it('话题摘编保留正文段落，只为指定来源生成原帖链接', () => {
  const text = '取快递\n\n请以到件信息为准。'
  const url = 'https://tieba.baidu.com/p/8575480674'
  const body = text + '\n\n话题来源：河北工程大学吧 ' + url
  assert.deepEqual(topicSource(body, ['贴吧话题']), { text, url })
  assert.deepEqual(topicSource(body), { text: body, url: undefined })
  for (const value of ['javascript:alert(1)', url + '?redirect=1', url + '\n后续内容',
    url.replace('.com/', '.com.example.org/'), url.replace('https:', 'http:')]) {
    const untrusted = body.replace(url, value)
    assert.deepEqual(topicSource(untrusted, ['贴吧话题']), { text: untrusted, url: undefined })
  }
})
