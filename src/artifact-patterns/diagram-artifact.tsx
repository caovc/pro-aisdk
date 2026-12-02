import { Textarea } from '../ui/textarea'
import { Button } from '../ui/button'
import { useEffect, useRef, useState } from 'react'
import mermaidUrl from 'mermaid/dist/mermaid.min.js?url'
import notices from './mermaid-notices.txt?url'
import diagramWorker from './diagram-worker.js?raw'
import { saveFile } from './files'
import { Artifact } from './surface'

const graphSeed = `flowchart TD
  A[Receive packet] --> B{Label readable?}
  B -->|Yes| C[Sort by seed type]
  B -->|No| D[Ask for details]
  D --> E[Update the label]
  C --> F[Display for exchange]
  E --> F`

const examples = {
  'Flowchart': graphSeed,
  'Grouped workflow': `flowchart LR
  subgraph Intake
    A([Receive packet]) --> B{Legible?}
  end
  B -->|Yes| C[(Exchange log)]
  B -.->|No| A
  classDef ledger fill:#edf7ee,stroke:#678c6c
  class C ledger`,
  'Sequence diagram': `sequenceDiagram
  participant Reader
  participant Desk
  participant Archive
  Reader->>Desk: Request a packet
  Desk->>Archive: Check the exchange log
  Archive-->>Desk: Packet available
  Desk-->>Reader: Ready to collect`,
}
function sandboxDocument() {
  const scriptUrl = new URL(mermaidUrl, window.location.href)
  return `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-fieldwork-render' ${scriptUrl.origin}; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'"><main></main><script nonce="fieldwork-render" src="${scriptUrl.href}"></script><script nonce="fieldwork-render">if (!window.mermaid) {parent.postMessage({type:'load-error'},'*')} else {${diagramWorker}}</script>`
}

type Direction = 'source' | 'horizontal' | 'vertical'
type Rendered = { type: 'rendered'; id: number; svg: string; width: number; height: number; diagramType: string; flow: boolean; nodes: number; edges: number }
type Reply = Rendered | { type: 'ready' | 'load-error' } | { type: 'error'; id: number; message: string }

export function DiagramArtifact() {
  const [frameDocument] = useState(sandboxDocument)
  const [source, setSource] = useState(graphSeed)
  const [tab, setTab] = useState('Diagram')
  const [direction, setDirection] = useState<Direction>('source')
  const [zoom, setZoom] = useState('Fit')
  const [rendered, setRendered] = useState<Rendered | null>(null)
  const [image, setImage] = useState('')
  const [error, setError] = useState('')
  const [ready, setReady] = useState(false)
  const frame = useRef<HTMLIFrameElement>(null)
  const id = useRef(0)

  useEffect(() => {
    function receive(event: MessageEvent<Reply>) {
      if (event.source !== frame.current?.contentWindow) return
      const data = event.data
      if (data?.type === 'ready') setReady(true)
      else if (data?.type === 'load-error') setError('Could not load the diagram engine. Reload to try again.')
      else if (data?.type === 'rendered' && data.id === id.current) setRendered(data)
      else if (data?.type === 'error' && data.id === id.current) setError(data.message)
    }
    window.addEventListener('message', receive)
    return () => window.removeEventListener('message', receive)
  }, [])

  useEffect(() => {
    if (!ready) return
    const request = ++id.current
    setError('')
    setRendered(null)
    const timer = window.setTimeout(() => frame.current?.contentWindow?.postMessage({ type: 'render', id: request, source, direction }, '*'), 90)
    return () => window.clearTimeout(timer)
  }, [ready, source, direction])

  useEffect(() => {
    if (!rendered) { setImage(''); return }
    const url = URL.createObjectURL(new Blob([rendered.svg], { type: 'image/svg+xml' }))
    setImage(url)
    return () => URL.revokeObjectURL(url)
  }, [rendered])

  return <Artifact title="Flow diagram" workspace>
    <iframe ref={frame} className="fwt-diagram-engine" title="Diagram rendering engine" tabIndex={-1} aria-hidden="true" sandbox="allow-scripts" srcDoc={frameDocument} />
    <div className="fwt-actions">
      {['Diagram', 'Source'].map(option => <Button variant="outline" size="sm" type="button" key={option} aria-pressed={option === tab} onClick={() => setTab(option)}>{option}</Button>)}
      <Button variant="outline" size="sm" className="fwt-export" type="button" disabled={!rendered} onClick={() => saveFile('workflow.mmd', source)}>Download Mermaid source</Button>
      {tab === 'Diagram' ? <Button variant="outline" size="sm" type="button" disabled={!rendered} onClick={() => rendered && saveFile('workflow.svg', rendered.svg, 'image/svg+xml')}>Download SVG</Button> : null}
    </div>
    {tab === 'Source' ? <>
      <label>Mermaid source<Textarea rows={11} maxLength={16000} spellCheck={false} value={source} onChange={event => setSource(event.target.value)} /></label>
      <div className="fwt-actions" role="group" aria-label="Diagram examples">{Object.entries(examples).map(([name, example]) =>
        <Button variant="outline" size="sm" type="button" key={name} onClick={() => { setSource(example); setDirection('source') }}>{name}</Button>)}</div>
      <small><a href={notices} download="Mermaid-notices.txt">Mermaid license and notices</a></small>
    </> : <>
      <div className="fwt-actions fwt-diagram-options">
        <label>Layout<select value={direction} disabled={!/^\s*(?:flowchart|graph)\s/m.test(source)} onChange={event => setDirection(event.target.value as Direction)}>
          <option value="source">From source</option><option value="vertical">Top to bottom</option><option value="horizontal">Left to right</option>
        </select></label>
        <label>Zoom<select value={zoom} onChange={event => setZoom(event.target.value)}>
          <option value="Fit">Fit diagram</option>
          {['100%', '125%', '150%'].map(size => <option key={size}>{size}</option>)}
        </select></label>
        {rendered ? <small>{rendered.flow ? `${rendered.nodes} nodes · ${rendered.edges} connections` : rendered.diagramType}</small> : null}
      </div>
      <div className="fwt-diagram-scroll" role="region" aria-label="Diagram canvas" tabIndex={0}>
        {rendered && image ? <img className="fwt-diagram-image" src={image} alt={rendered.flow ? 'Mermaid flowchart' : 'Mermaid ' + rendered.diagramType + ' diagram'}
          width={Math.ceil(rendered.width)} height={Math.ceil(rendered.height)}
          style={{ width: zoom === 'Fit' ? `min(100%, ${rendered.width}px, calc(min(66vh, 35rem) * ${rendered.width / rendered.height}))` : rendered.width * parseInt(zoom, 10) / 100 }} /> : null}
        {!rendered && !error ? <p role="status">Rendering diagram…</p> : null}
      </div>
    </>}
    {error ? <p role="alert">{error}</p> : null}
  </Artifact>
}
