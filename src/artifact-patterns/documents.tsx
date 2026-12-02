import { Textarea } from '../ui/textarea'
import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { pdf, saveFile, wordDocument } from './files'
import { Artifact } from './surface'

const titleSeed = 'Seed exchange briefing'
const bodySeed = 'Purpose: share seeds and help new gardeners get started.\n\nSet up the sorting table and sign-in desk by 10 am.\nLabel all packets with the seed name and collection date.'

function DocumentBuilder({ kind }: { kind: 'Word' | 'PDF' }) {
  const [title, setTitle] = useState(titleSeed)
  const [body, setBody] = useState(bodySeed)
  const [preview, setPreview] = useState<{ title: string; body: string }>()
  function build(event: FormEvent) {
    event.preventDefault()
    if (title.trim() && body.trim()) setPreview({ title: title.trim(), body: body.trim() })
  }
  return <Artifact title={kind + ' document builder'}><div className="fwt-split">
    <form className="fwt-form" onSubmit={build}>
      <label>Document title<Input value={title} maxLength={85} onChange={event => setTitle(event.target.value)} /></label>
      <label>Draft notes<Textarea rows={7} value={body} maxLength={7000} onChange={event => setBody(event.target.value)} /></label>
      <Button size="sm" type="submit" className="fwt-primary" disabled={!title.trim() || !body.trim()}>Build document</Button>
    </form>
    <section className="fwt-paper" aria-label={kind + ' preview'}>{preview ? <>
      <h4>{preview.title}</h4><p className="fwt-prose">{preview.body}</p>
      <Button variant="outline" size="sm" type="button" onClick={() => saveFile(kind === 'Word' ? 'briefing.docx' : 'briefing.pdf',
        kind === 'Word' ? wordDocument(preview.title, preview.body) : pdf(preview.title, preview.body))}>Download {kind === 'Word' ? 'DOCX' : 'PDF'}</Button>
    </> : <p>Build a document to see the preview.</p>}</section>
  </div></Artifact>
}

export function WordArtifact() { return <DocumentBuilder kind="Word" /> }
export function PdfArtifact() { return <DocumentBuilder kind="PDF" /> }

export function DocumentEditor() {
  const [title, setTitle] = useState(titleSeed)
  const [body, setBody] = useState(bodySeed)
  const [history, setHistory] = useState([{ title: titleSeed, body: bodySeed }])
  const [find, setFind] = useState('')
  const [replacement, setReplacement] = useState('')
  const [message, setMessage] = useState('')
  const last = history.at(-1)
  const changed = title !== last?.title || body !== last.body
  return <Artifact title="Document revision desk">
    <label>Title<Input value={title} onChange={event => setTitle(event.target.value)} /></label>
    <label>Document text<Textarea rows={8} value={body} onChange={event => setBody(event.target.value)} /></label>
    <form className="fwt-split" onSubmit={event => {
      event.preventDefault()
      if (!find) return
      const count = body.split(find).length - 1
      setBody(body.replaceAll(find, () => replacement))
      setMessage(`Replaced ${count} ${count === 1 ? 'match' : 'matches'}.`)
    }}>
      <label>Find text<Input value={find} onChange={event => setFind(event.target.value)} /></label>
      <label>Replace with<Input value={replacement} onChange={event => setReplacement(event.target.value)} /></label>
      <Button variant="outline" size="sm" type="submit" disabled={!find}>Replace in document</Button>
    </form>
    <div className="fwt-actions">
      <Button variant="outline" size="sm" type="button" disabled={!changed} onClick={() => { setHistory(items => [...items, { title, body }]); setMessage('Revision saved.') }}>Save revision</Button>
      <Button variant="outline" size="sm" type="button" onClick={() => saveFile('workshop-notes.md', `# ${title}\n\n${body}`, 'text/markdown')}>Download Markdown</Button>
    </div>
    <details className="fwt-box"><summary>History · {history.length} {history.length === 1 ? 'revision' : 'revisions'}</summary>
      <ol>{history.map((item, index) => <li key={index}><Button variant="outline" size="sm" type="button" onClick={() => {
        setTitle(item.title); setBody(item.body); setMessage(`Restored revision ${index + 1}.`)
      }}>Restore revision {index + 1}</Button></li>)}</ol>
    </details>
    <p role="status">{message}</p>
  </Artifact>
}

export { SlidesArtifact } from './slides'

const snippets = {
  TypeScript: { ext: 'ts', source: 'export function total(entries: number[]) {\n  return entries.reduce((sum, value) => sum + value, 0)\n}' },
  Python: { ext: 'py', source: 'def total(entries):\n    return sum(entries)\n' },
}

export function CodeArtifact() {
  const [language, setLanguage] = useState<keyof typeof snippets>('TypeScript')
  const [code, setCode] = useState(snippets.TypeScript.source)
  const [copied, setCopied] = useState('')
  return <Artifact title="Code notebook">
    <label>Language<select value={language} onChange={event => {
      const selected = event.target.value as keyof typeof snippets
      setLanguage(selected); setCode(snippets[selected].source)
    }}><option>TypeScript</option><option>Python</option></select></label>
    <div className="fwt-split">
      <label>Source code<Textarea rows={7} spellCheck={false} value={code} onChange={event => setCode(event.target.value)} /></label>
      <pre className="fwt-code" aria-label="Numbered source"><code>{code.split('\n').map((line, index) => <span key={index}><small>{index + 1}</small>{line || ' '}{'\n'}</span>)}</code></pre>
    </div>
    <div className="fwt-actions"><Button variant="outline" size="sm" type="button" onClick={() => saveFile('notebook.' + snippets[language].ext, code)}>Download source</Button>
      <Button variant="outline" size="sm" type="button" onClick={async () => {
        try { await navigator.clipboard.writeText(code); setCopied('Source copied.') } catch { setCopied('Clipboard unavailable.') }
      }}>Copy source</Button><p role="status">{copied}</p></div>
  </Artifact>
}
