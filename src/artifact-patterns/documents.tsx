import { useState } from 'react'
import type { FormEvent } from 'react'
import { pdf, saveFile, wordDocument, xml } from './files'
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
      <label>Document title<input value={title} maxLength={85} onChange={event => setTitle(event.target.value)} /></label>
      <label>Draft notes<textarea rows={7} value={body} maxLength={7000} onChange={event => setBody(event.target.value)} /></label>
      <button type="submit" className="fwt-primary" disabled={!title.trim() || !body.trim()}>Build document</button>
    </form>
    <section className="fwt-paper" aria-label={kind + ' preview'}>{preview ? <>
      <h4>{preview.title}</h4><p className="fwt-prose">{preview.body}</p>
      <button type="button" onClick={() => saveFile(kind === 'Word' ? 'briefing.docx' : 'briefing.pdf',
        kind === 'Word' ? wordDocument(preview.title, preview.body) : pdf(preview.title, preview.body))}>Download {kind === 'Word' ? 'DOCX' : 'PDF'}</button>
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
    <label>Title<input value={title} onChange={event => setTitle(event.target.value)} /></label>
    <label>Document text<textarea rows={8} value={body} onChange={event => setBody(event.target.value)} /></label>
    <form className="fwt-split" onSubmit={event => {
      event.preventDefault()
      if (!find) return
      const count = body.split(find).length - 1
      setBody(body.replaceAll(find, () => replacement))
      setMessage(`Replaced ${count} ${count === 1 ? 'match' : 'matches'}.`)
    }}>
      <label>Find text<input value={find} onChange={event => setFind(event.target.value)} /></label>
      <label>Replace with<input value={replacement} onChange={event => setReplacement(event.target.value)} /></label>
      <button type="submit" disabled={!find}>Replace in document</button>
    </form>
    <div className="fwt-actions">
      <button type="button" disabled={!changed} onClick={() => { setHistory(items => [...items, { title, body }]); setMessage('Revision saved.') }}>Save revision</button>
      <button type="button" onClick={() => saveFile('workshop-notes.md', `# ${title}\n\n${body}`, 'text/markdown')}>Download Markdown</button>
    </div>
    <details className="fwt-box"><summary>History · {history.length} {history.length === 1 ? 'revision' : 'revisions'}</summary>
      <ol>{history.map((item, index) => <li key={index}><button type="button" onClick={() => {
        setTitle(item.title); setBody(item.body); setMessage(`Restored revision ${index + 1}.`)
      }}>Restore revision {index + 1}</button></li>)}</ol>
    </details>
    <p role="status">{message}</p>
  </Artifact>
}

interface Slide { title: string; notes: string }
const deck: Slide[] = [
  { title: 'The purpose', notes: 'Share locally saved seeds.\nHelp new growers exchange knowledge.' },
  { title: 'The setup', notes: 'Prepare the sorting table.\nMark collection and exchange stations.' },
  { title: 'The invitation', notes: 'Bring a labeled seed packet.\nSign in with the coordinator.' },
]

export function SlidesArtifact() {
  const [slides, setSlides] = useState(deck)
  const [selected, setSelected] = useState(0)
  const slide = slides[selected]
  function change(field: keyof Slide, value: string) {
    setSlides(items => items.map((item, index) => index === selected ? { ...item, [field]: value } : item))
  }
  function exportDeck() {
    const sections = slides.map(item =>
      `<section><h1>${xml(item.title)}</h1><ul>${item.notes.split('\n').filter(Boolean).map(line => `<li>${xml(line)}</li>`).join('')}</ul></section>`,
    ).join('')
    saveFile('seed-exchange-slides.html', `<!doctype html><html lang="en"><meta charset="utf-8"><title>Seed exchange deck</title><style>body{margin:0;font:24px system-ui;background:#f1edf7;color:#2b2044}section{padding:8vw;min-height:70vh;border-bottom:8px solid #a89cc5;break-after:page}</style><body>${sections}</body></html>`, 'text/html')
  }
  return <Artifact title="Slide deck"><div className="fwt-split fwt-slide-layout">
    <nav className="fwt-actions fwt-vertical" aria-label="Slides">{slides.map((item, index) =>
      <button type="button" key={index} aria-current={index === selected ? 'page' : undefined} onClick={() => setSelected(index)}>{index + 1} · {item.title || 'Untitled'}</button>)}</nav>
    <div className="fwt-form">
      <div className="fwt-slide"><h4>{slide.title}</h4><ul>{slide.notes.split('\n').filter(Boolean).map((note, index) => <li key={index}>{note}</li>)}</ul></div>
      <label>Slide title<input value={slide.title} onChange={event => change('title', event.target.value)} /></label>
      <label>Slide bullets<textarea rows={3} value={slide.notes} onChange={event => change('notes', event.target.value)} /></label>
      <div className="fwt-actions">
        <button type="button" disabled={selected === 0} onClick={() => setSelected(selected - 1)}>Previous slide</button>
        <button type="button" disabled={selected + 1 === slides.length} onClick={() => setSelected(selected + 1)}>Next slide</button>
        <button type="button" onClick={() => { setSlides(items => [...items, { title: 'New slide', notes: '' }]); setSelected(slides.length) }}>Add slide</button>
      </div>
    </div>
  </div><button type="button" onClick={exportDeck}>Download HTML deck</button></Artifact>
}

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
      <label>Source code<textarea rows={7} spellCheck={false} value={code} onChange={event => setCode(event.target.value)} /></label>
      <pre className="fwt-code" aria-label="Numbered source"><code>{code.split('\n').map((line, index) => <span key={index}><small>{index + 1}</small>{line || ' '}{'\n'}</span>)}</code></pre>
    </div>
    <div className="fwt-actions"><button type="button" onClick={() => saveFile('notebook.' + snippets[language].ext, code)}>Download source</button>
      <button type="button" onClick={async () => {
        try { await navigator.clipboard.writeText(code); setCopied('Source copied.') } catch { setCopied('Clipboard unavailable.') }
      }}>Copy source</button><p role="status">{copied}</p></div>
  </Artifact>
}
