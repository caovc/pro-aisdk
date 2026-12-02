import './portable-controls.css'
import { useEffect, useRef, useState } from 'react'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { downloadText } from './common'
import { type PassageIndex, type Source } from './knowledge-model'
import { maxIndexBytes, openIndex, packIndex, portableKey, type OpenIndex } from './portable-index'

export function ExportPassages({ name, sources, index }: { name: string; sources: Source[]; index?: PassageIndex }) {
  const [error, setError] = useState('')
  function download() {
    if (!index) return
    const text = JSON.stringify(packIndex(name, sources, index))
    if (new Blob([text]).size > maxIndexBytes) {
      setError('The index exceeds 4 MiB. Enable fewer sources before exporting.')
      return
    }
    setError('')
    downloadText('passage-index.json', text, 'application/json')
  }
  return <details className="fwb-evidence">
    <summary>Portable passage index</summary>
    <p>Include the enabled source text, passage locations and calculated vectors for offline search.</p>
    <div className="fwb-actions">
      <Button variant="outline" disabled={!index} onClick={download}>Download calculated index</Button>
      <a href="#retrieval-notebook">Open retrieval notebook</a>
    </div>
    {error && <p role="alert">{error}</p>}
  </details>
}

const samples = [
  { label:'Load harbor sample', name:'Harbor field guide', detail:'Port operations · 1 source', load:()=>import('./harbor-index.json') },
  { label:'Load print studio sample', name:'Print studio handbook', detail:'Workshop access · 3 sources', load:()=>import('./print-index.json') },
  { label:'Load survey sample', name:'Survey field manual', detail:'Field operations · 3 sources', load:()=>import('./field-index.json') },
]

export function ImportPassages({ loaded, select }: { loaded: OpenIndex | null; select: (index: OpenIndex | null) => void }) {
  const [notice, setNotice] = useState(''), [error, setError] = useState('')
  const serial = useRef(0)
  useEffect(() => () => { serial.current++ }, [])
  async function read(input: File | typeof samples[number]) {
    const attempt = ++serial.current
    setError(''); setNotice('')
    try {
      if (input instanceof File && input.size > maxIndexBytes) throw new Error('Choose an index of 4 MiB or less.')
      const value: unknown = input instanceof File ? JSON.parse(await input.text()) : (await input.load()).default
      const next = openIndex(value)
      if (attempt !== serial.current) return
      let message = next.rebuilt ? 'Rebuilt the legacy source snapshot.' : 'Loaded stored passage vectors.'
      try { localStorage.setItem(portableKey, JSON.stringify(next.archive)) }
      catch { message += ' Storage is full or unavailable. This copy is open in this tab.' }
      select(next); setNotice(message)
    } catch (failure) {
      if (attempt === serial.current) setError(failure instanceof SyntaxError ? 'Choose a valid index JSON file.' :
        failure instanceof Error ? failure.message : 'Could not load the index.')
    }
  }
  return <details className="fwb-evidence fwb-portable">
    <summary>Load a passage index</summary>
    <div className="fwb-index-samples" aria-label="Sample passage indexes">{samples.map(sample=>
      <Button key={sample.label} variant="ghost" onClick={()=>void read(sample)} aria-label={sample.label}>
        <span><strong>{sample.name}</strong><small>{sample.detail}</small></span><span aria-hidden="true">Use →</span>
      </Button>)}</div>
    <div className="fwb-actions">
      <label>Open index file<Input type="file" accept=".json,application/json" aria-label="Open passage index" onChange={e => {
        const file = e.currentTarget.files?.[0]
        e.currentTarget.value = ''
        if (file) void read(file)
      }}/></label>
      {loaded && <Button variant="ghost" onClick={() => {
        serial.current++
        try { localStorage.removeItem(portableKey) } catch { /* The session can still switch corpora. */ }
        select(null); setError(''); setNotice('Switched to workspace documents.')
      }}>Use workspace documents</Button>}
    </div>
    {loaded && <small>{loaded.archive.name} · {loaded.archive.dimensions} dimensions · {loaded.archive.format==='fieldwork-rag-index/2' ? loaded.archive.encoder : 'TF–IDF'} / cosine</small>}
    {notice && <p role="status">{notice}</p>}
    {error && <p role="alert">{error}</p>}
  </details>
}
