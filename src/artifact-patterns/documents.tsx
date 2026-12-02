import { Textarea } from '../ui/textarea'
import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { saveFile, wordDocument } from './files'
import { Artifact } from './surface'
import { PdfDownload } from './pdf-download'
import { AssistantDraft } from './assistant-draft'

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
      {kind === 'Word' ? <Button variant="outline" size="sm" onClick={() => saveFile('briefing.docx', wordDocument(preview.title, preview.body))}>Download DOCX</Button>
        : <PdfDownload filename="briefing.pdf" title={preview.title} sections={[{ text: preview.body }]} />}
    </> : <p>Build a document to see the preview.</p>}</section>
  </div><AssistantDraft instruction={'Draft the body of a concise ' + kind + ' document using plain paragraphs. Respond only with document text.'} apply={value => setBody(value.slice(0, 7000))} /></Artifact>
}

export function WordArtifact() { return <DocumentBuilder kind="Word" /> }
export function PdfArtifact() { return <DocumentBuilder kind="PDF" /> }

export { DocumentEditor } from './document-editor'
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
