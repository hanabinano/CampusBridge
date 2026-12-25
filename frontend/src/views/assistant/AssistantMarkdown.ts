import { defineComponent, h, type VNodeChild } from 'vue'
import { Lexer, type Token } from 'marked'

// Only create local Vue nodes. HTML, remote images and links stay inert, even while streaming.
function nodes(tokens: Token[], level = 0): VNodeChild[] {
  if (level > 14) return tokens.map(item => item.raw)
  return tokens.map((item): VNodeChild => {
    const children = () => 'tokens' in item && item.tokens
      ? nodes(item.tokens, level + 1) : 'text' in item ? String(item.text) : item.raw
    switch (item.type) {
      case 'space': return null
      case 'strong': return h('strong', children())
      case 'em': return h('em', children())
      case 'del': return h('del', children())
      case 'codespan': return h('code', item.text)
      case 'code': return h('pre', [h('code', item.text)])
      case 'heading': return h(item.depth <= 2 ? 'h3' : 'h4', children())
      case 'paragraph': return h('p', children())
      case 'blockquote': return h('blockquote', children())
      case 'br': return h('br')
      case 'hr': return h('hr')
      case 'list': return h(item.ordered ? 'ol' : 'ul',
        item.items.map((entry: { tokens: Token[] }) => h('li', nodes(entry.tokens, level + 1))))
      case 'table': {
        const row = (cells: { tokens: Token[] }[], tag: string) =>
          h('tr', cells.map(cell => h(tag, nodes(cell.tokens, level + 1))))
        return h('div', { class: 'table-scroll' }, [
          h('table', [h('thead', [row(item.header, 'th')]),
            h('tbody', item.rows.map((cells: { tokens: Token[] }[]) => row(cells, 'td')))])
        ])
      }
      case 'text': case 'link': return children()
      case 'image': case 'escape': return item.text
      default: return item.raw
    }
  })
}

export default defineComponent({
  name: 'AssistantMarkdown',
  props: { content: { type: String, required: true } },
  setup(props) {
    return () => {
      try {
        return h('div', { class: 'assistant-markdown' }, nodes(Lexer.lex(props.content, { gfm: true, breaks: true })))
      } catch {
        return h('div', { class: 'plain' }, props.content)
      }
    }
  }
})
