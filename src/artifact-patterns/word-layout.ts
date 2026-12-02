export type WordBlock =
  | { kind: 'text' | 'heading' | 'bullet'; text: string }
  | { kind: 'page' }
  | { kind: 'table'; rows: string[][] }

function cells(line: string) {
  return line.trim().replace(/^\||\|$/g,'').split('|').map(cell => cell.trim())
}
export function wordBlocks(body: string): WordBlock[] {
  const lines = body.replace(/\r\n?/g,'\n').split('\n')
  const blocks: WordBlock[] = []
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (line.includes('|') && i + 1 < lines.length && lines[i + 1].includes('|') && cells(lines[i + 1]).every(value => /^:?-{3,}:?$/.test(value))) {
      const rows = [cells(line)]
      i++
      while (i + 1 < lines.length && lines[i+1].includes('|')) rows.push(cells(lines[++i]))
      blocks.push({kind:'table', rows})
    } else if (line.trim() === '---page---') blocks.push({kind:'page'})
    else if (/^#{1,3}\s/.test(line)) blocks.push({kind:'heading',text:line.replace(/^#{1,3}\s+/,'')})
    else if (/^[-*] /.test(line)) blocks.push({kind:'bullet',text:line.slice(2)})
    else blocks.push({kind:'text',text:line})
  }
  return blocks
}
export function wordRuns(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/).filter(Boolean).map(part => {
    const bold = part.length > 4 && part.startsWith('**') && part.endsWith('**')
    return {text:bold ? part.slice(2,-2) : part,bold}
  })
}
export interface WordImage { bytes: Uint8Array; width: number; height: number; caption: string }
