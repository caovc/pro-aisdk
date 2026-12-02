import { Fragment } from 'react'

function inline(text: string) {
  return text.split(/(\*\*[^*\n]+\*\*|_[^_\n]+_|`[^`\n]+`)/g).map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) return <strong key={i}>{part.slice(2, -2)}</strong>
    if (part.startsWith('_') && part.endsWith('_') && part.length > 2) return <em key={i}>{part.slice(1, -1)}</em>
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) return <code key={i}>{part.slice(1, -1)}</code>
    return <Fragment key={i}>{part}</Fragment>
  })
}

export function FormattedProse({ text }: { text: string }) {
  const blocks = text.split(/\n\s*\n/)
  return <div className="writing-formatted">{blocks.map((block, i) => {
    const lines = block.split('\n')
    if (lines.every(line => /^[-*] /.test(line))) return <ul key={i}>{lines.map((line, j) => <li key={j}>{inline(line.slice(2))}</li>)}</ul>
    if (lines.length === 1 && /^#{1,3} /.test(block)) return <h4 key={i}>{inline(block.replace(/^#{1,3} /, ''))}</h4>
    return <p key={i}>{inline(block)}</p>
  })}</div>
}
