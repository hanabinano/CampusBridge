// 普通帖子一律按纯文本展示。摘编帖仅把文末规范的贴吧来源行转成链接。
const sourceLine = /\r?\n\r?\n话题来源：河北工程大学吧 (https:\/\/tieba\.baidu\.com\/p\/[1-9][0-9]{5,17})$/u

export function topicSource(content?: string | null, tags?: readonly string[] | null) {
  const text = content ?? ''
  const match = tags?.includes('贴吧话题') && sourceLine.exec(text)
  return match ? { text: text.slice(0, match.index), url: match[1] } : { text, url: undefined }
}
