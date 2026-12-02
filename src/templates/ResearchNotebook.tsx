import { Textarea } from '../ui/textarea'
import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { useState } from 'react'
import { downloadText, Template } from './common'

const sources = [
  { id: 'R1', title: 'Wayfinding walk', type: 'Observation', text: 'At the entrance, four of six visitors stopped at the map. Direction labels disappeared behind the open door.', finding: 'Move the orientation map onto the wall opposite the entrance.' },
  { id: 'R2', title: 'Counter interviews', type: 'Interview', text: 'Three visitors described the same route using different names. Staff used landmarks to explain the route.', finding: 'Pair each route name with a recognizable landmark.' },
  { id: 'R3', title: 'Sign trial', type: 'Field test', text: 'A paper arrow beside the stairs helped seven of eight visitors reach the reading room without assistance.', finding: 'Test permanent direction markers beside the stairs.' },
  { id: 'R4', title: 'Quiet-hour diary', type: 'Diary', text: 'Readers returning after lunch looked for unoccupied desks. No sign showed which rooms had reopened.', finding: 'Post room availability where readers return after lunch.' },
]
type Finding = { id: string; note: string }
export function ResearchNotebook() {
  const [query, setQuery] = useState('')
  const [selected, select] = useState('R1')
  const [notes, setNotes] = useState<Finding[]>([])
  const [draft, setDraft] = useState('')
  const filtered = sources.filter(s => (s.title + ' ' + s.text + ' ' + s.type).toLowerCase().includes(query.trim().toLowerCase()))
  const active = filtered.find(s => s.id === selected) ?? filtered[0]
  const saved = notes.some(s => s.id === active?.id)

  function exportBrief() {
    downloadText('reading-room-field-brief.md', '# Reading room field brief\n\n' + notes.map(n => {
      const source = sources.find(s => s.id === n.id)!
      return '- ' + n.note + ' [' + source.id + ' · ' + source.title + ']\n  > ' + source.text
    }).join('\n\n'))
  }
  return <Template title="Field notes" label="Research notebook">
    <div className="lab-split">
      <aside className="lab-rail"><label>Find evidence<Input type="search" value={query} onChange={e => { setQuery(e.target.value); setDraft('') }} placeholder="Search fieldwork" /></label>
        {filtered.map(s => <Button variant="outline" className="lab-row" key={s.id} aria-pressed={active?.id === s.id} onClick={() => { select(s.id); setDraft('') }}><small>{s.id} · {s.type}</small>{s.title}</Button>)}
        {!filtered.length && <p>No matching sources.</p>}
      </aside>
      <div className="lab-pane">{active ? <>
        <small>{active.type} / {active.id}</small><h3>{active.title}</h3><blockquote>{active.text}</blockquote>
        <label>Finding<Textarea value={draft} onChange={e => setDraft(e.target.value)} placeholder="Write a finding or use the suggested note" /></label>
        <div className="lab-actions"><Button variant="outline" onClick={() => setDraft(active.finding)}>Suggest finding</Button>
        <Button className="lab-primary" disabled={!draft.trim() || saved} onClick={() => { setNotes(n => [...n, { id: active.id, note: draft.trim() }]); setDraft('') }}>{saved ? 'In brief' : 'Add to brief'}</Button></div>
      </> : <p>Change the search to open a source.</p>}</div>
    </div>
    <div className="lab-bottom"><div className="lab-heading"><h4>Research brief</h4><span>{notes.length} {notes.length === 1 ? 'finding' : 'findings'}</span></div>
      {notes.map(n => <div className="lab-note" key={n.id}><span><b>[{n.id}]</b> {n.note}</span><Button variant="outline" aria-label={'Remove finding ' + n.id} onClick={() => setNotes(v => v.filter(x => x.id !== n.id))}>Remove</Button></div>)}
      {notes.length > 0 && <Button variant="outline" onClick={exportBrief}>Download brief</Button>}
    </div>
  </Template>
}
