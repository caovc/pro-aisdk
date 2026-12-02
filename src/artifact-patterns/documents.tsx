import { useId, useState } from 'react'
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

const graphSeed = 'flowchart LR\n  A[Receive packet] --> B[Check the label]\n  B --> C[Sort by seed type]\n  C --> D[Display for exchange]'

function readGraph(value: string) {
  const lines = value.trim().split('\n').map(line => line.trim()).filter(Boolean)
  if (!/^flowchart (LR|TD)$/.test(lines[0] ?? '')) throw new Error('Start with flowchart LR or flowchart TD.')
  const names = new Map<string, string>()
  const edges = lines.slice(1).map(line => {
    const edge = /^([A-Za-z0-9_]+)(?:\[([^\]]+)\])?\s*-->\s*([A-Za-z0-9_]+)(?:\[([^\]]+)\])?$/.exec(line)
    if (!edge) throw new Error('Use node IDs joined by -->, with optional labels in brackets.')
    const [, from, first, to, second] = edge
    if (first || !names.has(from)) names.set(from, first || from)
    if (second || !names.has(to)) names.set(to, second || to)
    return [from, to]
  })
  if (!edges.length) throw new Error('Add at least one connection.')
  return { edges, names, horizontal: lines[0] === 'flowchart LR' }
}

function FlowDiagram({ diagram }: { diagram: ReturnType<typeof readGraph> }) {
  const marker = useId()
  const ranks = new Map([...diagram.names.keys()].map(id => [id, 0]))
  const incoming = new Map([...ranks.keys()].map(id => [id, 0]))
  for (const [, to] of diagram.edges) incoming.set(to, incoming.get(to)! + 1)
  const ready = [...ranks.keys()].filter(id => !incoming.get(id))
  const placed = new Set<string>()
  for (let pointer = 0; pointer < ready.length; pointer++) {
    const from = ready[pointer]
    placed.add(from)
    for (const [start, to] of diagram.edges) {
      if (start !== from) continue
      ranks.set(to, Math.max(ranks.get(to)!, ranks.get(from)! + 1))
      const waiting = incoming.get(to)! - 1
      incoming.set(to, waiting)
      if (!waiting) ready.push(to)
    }
  }
  let nextRank = Math.max(0, ...ranks.values()) + 1
  for (const id of ranks.keys()) if (!placed.has(id)) ranks.set(id, nextRank++)

  const bands = new Map<number, string[]>()
  for (const [id, rank] of ranks) bands.set(rank, [...(bands.get(rank) ?? []), id])
  const depth = Math.max(...bands.keys()) + 1
  const breadth = Math.max(...[...bands.values()].map(ids => ids.length))
  const width = diagram.horizontal ? Math.max(440, depth * 160) : Math.max(340, breadth * 154)
  const height = diagram.horizontal ? Math.max(175, breadth * 68) : Math.max(180, depth * 72)
  const positions = new Map<string, { x: number; y: number }>()
  for (const [rank, ids] of bands) {
    ids.forEach((id, offset) => positions.set(id, diagram.horizontal
      ? { x: (rank + .5) * width / depth, y: (offset + .5) * height / ids.length }
      : { x: (offset + .5) * width / ids.length, y: (rank + .5) * height / depth }))
  }
  return <div className="fwt-diagram-scroll" tabIndex={0}>
    <svg className="fwt-diagram-map" width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Mermaid flowchart">
      <desc>{diagram.edges.map(([from, to]) => `${diagram.names.get(from)} to ${diagram.names.get(to)}`).join('. ')}</desc>
      <defs><marker id={marker} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto">
        <path d="M 0 0 L 10 5 L 0 10 z" fill="currentColor" />
      </marker></defs>
      {diagram.edges.map(([from, to], index) => {
        const a = positions.get(from)!
        const b = positions.get(to)!
        const sign = Math.sign(diagram.horizontal ? b.x - a.x : b.y - a.y) || 1
        const path = from === to ? `M ${a.x - 22} ${a.y - 17} C ${a.x - 34} ${a.y - 43}, ${a.x + 34} ${a.y - 43}, ${a.x + 22} ${a.y - 18}`
          : diagram.horizontal
            ? `M ${a.x + sign * 65} ${a.y} C ${(a.x + b.x) / 2} ${a.y}, ${(a.x + b.x) / 2} ${b.y}, ${b.x - sign * 68} ${b.y}`
            : `M ${a.x} ${a.y + sign * 17} C ${a.x} ${(a.y + b.y) / 2}, ${b.x} ${(a.y + b.y) / 2}, ${b.x} ${b.y - sign * 20}`
        return <path className="fwt-diagram-edge" key={index} d={path} markerEnd={`url(#${marker})`} />
      })}
      {[...positions].map(([id, point]) => {
        const label = diagram.names.get(id)!
        return <g key={id}>
          {label.length > 22 ? <title>{label}</title> : null}
          <rect x={point.x - 65} y={point.y - 17} width="130" height="34" rx="5" />
          <text x={point.x} y={point.y + 4} textAnchor="middle">{label.length > 22 ? label.slice(0, 20) + '…' : label}</text>
        </g>
      })}
    </svg>
  </div>
}

export function DiagramArtifact() {
  const [source, setSource] = useState(graphSeed)
  const [tab, setTab] = useState('Diagram')
  let diagram
  let error = ''
  try { diagram = readGraph(source) } catch (failure) { error = failure instanceof Error ? failure.message : 'Check diagram syntax.' }
  return <Artifact title="Flow diagram">
    <div className="fwt-actions">{['Diagram', 'Source'].map(option => <button type="button" key={option} aria-pressed={option === tab} onClick={() => setTab(option)}>{option}</button>)}</div>
    {tab === 'Source' ? <label>Mermaid source<textarea rows={7} value={source} onChange={event => setSource(event.target.value)} /></label>
      : diagram ? <FlowDiagram diagram={diagram} /> : null}
    {error ? <p role="alert">{error}</p> : null}
    <button type="button" disabled={!!error} onClick={() => saveFile('workflow.mmd', source)}>Download Mermaid source</button>
  </Artifact>
}
