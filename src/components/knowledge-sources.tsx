import { useEffect, useRef, useState } from 'react'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { Card } from '../ui/card'
import { Input } from '../ui/input'
import type { Citation } from './conversation'

const storageKey = 'fieldwork.component.knowledge.v1'
const fileLimit = 192 * 1024
const sourceLimit = 8
interface SavedSource { id: string; name: string; body: string }
type Import = { name: string; progress: number; error?: string }
function savedSources(): SavedSource[] {
  try {
    const records: unknown = JSON.parse(localStorage.getItem(storageKey) || '[]')
    if (Array.isArray(records)) return records.filter((r): r is SavedSource => r && typeof r.id === 'string' &&
      typeof r.name === 'string' && typeof r.body === 'string' && r.body.length <= fileLimit).slice(0, sourceLimit)
  } catch { /* A local library can start without storage. */ }
  return []
}

export function KnowledgeSources({ initial }: { initial: readonly Citation[] }) {
  const [saved, setSaved] = useState(savedSources)
  const [jobs, setJobs] = useState<Import[]>([])
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const picker = useRef<HTMLInputElement>(null)
  const active = useRef(true)
  useEffect(() => { active.current = true; return () => { active.current = false } }, [])

  function store(rows: SavedSource[]) {
    setSaved(rows)
    try { localStorage.setItem(storageKey, JSON.stringify(rows)); setNotice('') }
    catch { setNotice('Device storage is unavailable. Your imports will last for this session.') }
  }
  const imports = [...saved.map(s => ({ ...s, href: '' })), ...initial.map(s => ({ id: s.id, name: s.title, body: s.excerpt, href: s.href }))]
  const term = query.trim().toLowerCase()
  const matches = imports.filter(row => (row.name + '\n' + row.body).toLowerCase().includes(term))

  async function ingest(files: File[]) {
    if (busy || !files.length) return
    setBusy(true)
    const rows = [...saved]
    const batch = files.slice(0, sourceLimit)
    const update = (i: number, patch: Partial<Import>) => {
      if (active.current) setJobs(list => list.map((job, index) => index === i ? { ...job, ...patch } : job))
    }
    setJobs(batch.map(file => ({ name: file.name, progress: 0 })))
    for (const [i, file] of batch.entries()) {
      if (!active.current) return
      try {
        if (!/\.(md|txt|csv|json)$/i.test(file.name)) throw new Error('Use a text, Markdown, CSV or JSON file.')
        if (!file.size || file.size > fileLimit) throw new Error('Choose a nonempty file up to 192 KB.')
        const prior = rows.findIndex(row => row.name === file.name)
        if (prior < 0 && rows.length >= sourceLimit) throw new Error('Remove a source before adding another.')
        const decoder = new TextDecoder('utf-8', { fatal: true })
        let body = ''
        for (let offset = 0; offset < file.size; offset += 16384) {
          const end = Math.min(offset + 16384, file.size)
          const bytes = await file.slice(offset, end).arrayBuffer()
          if (!active.current) return
          body += decoder.decode(bytes, { stream: end < file.size })
          update(i, { progress: Math.floor(99 * end / file.size) })
        }
        if (!body.trim() || body.includes('\0')) throw new Error('The source must contain readable UTF-8 text.')
        const record = { id: 'file:' + file.name, name: file.name, body }
        if (prior < 0) rows.push(record)
        else rows[prior] = record
        update(i, { progress: 100 })
      } catch (error) {
        update(i, { error: error instanceof TypeError ? 'The source must contain readable UTF-8 text.' : error instanceof Error ? error.message : 'Source could not be indexed.' })
      }
    }
    if (active.current) {
      store(rows); setBusy(false)
      if (files.length > batch.length) setNotice('Only the first eight files were included in this batch.')
    }
  }
  return <Card className="aui-panel aui-stack fw-knowledge" role="region" aria-label="Knowledge sources">
    <div className="aui-row aui-between"><strong>Knowledge</strong><Button size="sm" variant="outline" disabled={busy} onClick={() => picker.current?.click()}>Add source</Button></div>
    <input type="file" ref={picker} multiple aria-label="Import knowledge files" hidden accept=".txt,.md,.csv,.json" onChange={event => {
      void ingest(Array.from(event.target.files || [])); event.target.value = ''
    }} />
    <Input type="search" aria-label="Search knowledge sources" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search sources" />
    <ul className="aui-source-list">
      {matches.map(row => {
        const index = row.body.toLowerCase().indexOf(term)
        const start = term && index >= 0 ? Math.max(0, index - 45) : 0
        return <li key={row.id}><details><summary>{row.name}</summary>
          <p>{term && index >= 0 ? <>{start > 0 && '…'}{row.body.slice(start, index)}<mark>{row.body.slice(index, index + term.length)}</mark>{row.body.slice(index + term.length, index + term.length + 190)}</> : row.body.slice(0, 480)}</p>
          {row.href ? <a href={row.href} target="_blank" rel="noreferrer">Open source ↗</a> :
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => { store(saved.filter(s => s.id !== row.id)); setJobs([]) }}>Remove {row.name}</Button>}
        </details></li>
      })}
    </ul>
    {!matches.length && <p>No sources match this search.</p>}
    {jobs.map((job, i) => job.error || job.progress < 100 ? <div key={i} className="aui-stack fw-knowledge-job">
      <div className="aui-row aui-between"><strong>{job.name}</strong><Badge variant={job.error ? 'destructive' : 'outline'}>{job.error ? 'Failed' : job.progress + '%'}</Badge></div>
      {job.error ? <small role="alert">{job.error}</small> : <progress aria-label={'Indexing ' + job.name} value={job.progress} max={100} />}
    </div> : null)}
    <small role="status">{busy ? 'Indexing files…' : imports.length + ' sources indexed on this device'}{notice && ' · ' + notice}</small>
  </Card>
}
