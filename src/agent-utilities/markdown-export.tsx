import { useMemo, useState } from 'react'
import { unified } from 'unified'
import remarkParse from 'remark-parse'
import remarkStringify from 'remark-stringify'
import remarkHtml from 'remark-html'
import { toString } from 'mdast-util-to-string'
import type { Root, RootContent } from 'mdast'
import { serializeTable } from '../artifacts/data'
import { Button } from '../ui/button'
import { Card } from '../ui/card'
import { Input } from '../ui/input'
import { Textarea } from '../ui/textarea'
import { Panel, download } from './shared'

const processor = unified().use(remarkParse).use(remarkStringify)
const html = unified().use(remarkParse).use(remarkHtml)
const formats = ['JSON', 'CSV', 'MD (parsed)', 'MD (source)', 'HTML', 'PDF', 'Text'] as const
type Format = typeof formats[number]
const example = '# Edition notes\nA paper review for the winter edition.\n\n# Materials\nIvory stock and linen covers.\n\n# Approval\nSign the **first** folded proof.'
function parseSections(raw: string) {
  const sections: { title: string, children: RootContent[] }[] = []
  for (const node of processor.parse(raw).children) {
    if (node.type === 'heading' && node.depth === 1) {
      sections.push({ title: toString(node), children: [] })
    } else {
      if (!sections.length) sections.push({ title: 'Introduction', children: [] })
      sections.at(-1)!.children.push(node)
    }
  }
  return sections.map(section => {
    const body: Root = { type: 'root', children: section.children }
    return { title: section.title, text: section.children.map(node => toString(node)).join('\n\n'), markdown: processor.stringify(body).trim() }
  })
}

export default function MarkdownExport() {
  const [raw, setRaw] = useState(example)
  const [source, setSource] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [sort, setSort] = useState<{ key: 'title' | 'text', ascending: boolean }>()
  const sections = useMemo(() => parseSections(raw), [raw])
  const shown = sort ? [...sections].sort((a,b) => a[sort.key].localeCompare(b[sort.key]) * (sort.ascending ? 1 : -1)) : sections

  async function save(format: Format) {
    setBusy(true); setNotice('')
    try {
      const parsed = sections.map(s => '# ' + s.title + '\n\n' + s.markdown).join('\n\n') + '\n'
      switch (format) {
        case 'JSON': download('edition.json', JSON.stringify({ ...(source.trim() && {sourceUrl:source.trim()}), sections: sections.map(({title,text}) => ({ title, content:text })) }, null, 2), 'application/json'); break
        case 'CSV': download('edition.csv', serializeTable([['Section','Content'], ...sections.map(s => [s.title,s.text])], 'csv'), 'text/csv;charset=utf-8'); break
        case 'MD (parsed)': download('edition.md', parsed, 'text/markdown'); break
        case 'MD (source)': download('edition-source.md', raw, 'text/markdown'); break
        case 'Text': download('edition.txt', sections.map(s => s.title+'\n'+s.text).join('\n\n')); break
        case 'HTML': download('edition.html', '<!doctype html><html lang="en"><meta charset="utf-8"><title>Edition notes</title><main>'+String(html.processSync(raw))+'</main></html>', 'text/html'); break
        case 'PDF': {
          const {typesetPdf} = await import('../artifact-patterns/unicode-pdf')
          download('edition.pdf', await typesetPdf('Edition notes',sections.map(s => ({heading:s.title,text:s.text})), 'A4'))
          break
        }
      }
      setNotice(format + ' downloaded.')
    } catch(error) {
      setNotice(error instanceof Error ? error.message : 'The document could not be exported.')
    } finally { setBusy(false) }
  }

  function sortBy(key: 'title' | 'text') {
    setSort(previous => ({key, ascending: previous?.key !== key || !previous.ascending}))
  }
  return <Panel title="Markdown multi-format export" subtitle="Split a document at its first-level headings and download the sections.">
    <div className="au-pair au-export-pair">
      <Card className="au-export-card"><h4>Input</h4>
        <label>Source URL <Input type="url" value={source} placeholder="https://example.org/notes" onChange={e => setSource(e.target.value)}/></label>
        <label>Markdown input<Textarea rows={12} value={raw} onChange={e=>setRaw(e.target.value)}/></label>
      </Card>
      <Card className="au-export-card"><h4>Output</h4>
        <fieldset><legend>Download as</legend><div className="au-presets">{formats.map(format => <Button key={format} type="button" variant="outline" size="sm" disabled={!raw.trim() || busy} onClick={()=>void save(format)}>{format}</Button>)}</div></fieldset>
        <div className="au-export-table"><table><caption>{sections.length} parsed sections</caption>
          <thead><tr>{(['title','text'] as const).map(key=><th key={key} scope="col" aria-sort={sort?.key===key?(sort.ascending?'ascending':'descending'):'none'}><Button variant="ghost" onClick={()=>sortBy(key)}>{key==='title'?'Section':'Content'} ↕</Button></th>)}</tr></thead>
          <tbody>{shown.map((row,i)=><tr key={i}><th scope="row">{row.title}</th><td>{row.text}</td></tr>)}</tbody>
        </table></div><small role="status">{notice}</small>
      </Card>
    </div>
  </Panel>
}
