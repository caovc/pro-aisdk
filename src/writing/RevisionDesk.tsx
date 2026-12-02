import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { useId, useState } from 'react'
import { ActionRow, DiffReadout, TextField, useDraft, WritingDesk } from './ui'
import { diffProse, draftLimit, replaceRange, reviewChanges } from './text'

const opening = 'Our crew will meet at the north trailhead. Bring a map and check the river level before setting out.'
const reviewed = 'Meet at the north trailhead at 08:30. Bring a paper map and check the river gauge before leaving.'

interface Revision {
  id: number
  label: string
  author: string
  savedAt: string
  text: string
}

const initialRevisions: Revision[] = [
  { id: 2, label: 'Route review', author: 'Jo', savedAt: '2026-12-02T08:30:00.000Z', text: reviewed },
  { id: 1, label: 'First draft', author: 'Lee', savedAt: '2026-12-01T16:45:00.000Z', text: opening },
]

export function DocumentHistory() {
  const { draft, type, commit, undo, canUndo } = useDraft(reviewed)
  const [revisions, setRevisions] = useState(initialRevisions)
  const [selected, setSelected] = useState(2)
  const [label, setLabel] = useState('')
  const [notice, setNotice] = useState('')
  const revision = revisions.find(item => item.id === selected) ?? revisions[0]
  const alreadySaved = draft === revisions[0].text
  const metaId = useId()

  function save() {
    if (alreadySaved) return
    const id = revisions[0].id + 1
    const name = label.trim() || `Revision ${id}`
    setRevisions(current => [{ id, label: name, author: 'You', savedAt: new Date().toISOString(), text: draft }, ...current])
    setSelected(id)
    setLabel('')
    setNotice(`Saved ${name}.`)
  }

  return <WritingDesk title="Route briefing revisions">
    <div className="writing-split">
      <div className="writing-stack">
        <TextField label="Working draft" value={draft} onChange={event => { type(event.target.value); setNotice('') }} />
        <form className="writing-stack" onSubmit={event => { event.preventDefault(); save() }}>
          <label className="writing-field">Revision name<Input value={label} maxLength={64} onChange={event => setLabel(event.target.value)} placeholder="Optional" /></label>
          <ActionRow><Button className="writing-primary" type="submit" disabled={alreadySaved}>Save revision</Button>
            <Button variant="outline" type="button" disabled={!canUndo} onClick={() => { undo(); setNotice('Restore undone.') }}>Undo restore</Button></ActionRow>
        </form>
      </div>
      <div className="writing-stack">
        <h4>Saved revisions</h4>
        <ul className="writing-revisions" aria-label="Saved revisions">{revisions.map(item => <li key={item.id}>
          <Button variant="ghost" type="button" aria-label={item.label+' r'+item.id} aria-describedby={metaId+'-'+item.id} aria-pressed={selected === item.id} onClick={() => setSelected(item.id)}>
            <span>{item.label}<small className="writing-credit" id={metaId+'-'+item.id}>{item.author} · <time dateTime={item.savedAt}>{new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'UTC'}).format(new Date(item.savedAt))} UTC</time></small></span><small>r{item.id}</small>
          </Button>
        </li>)}</ul>
        <p className="writing-note">Compare with working draft</p>
        <DiffReadout before={revision.text} after={draft} />
        <ActionRow><Button variant="outline" type="button" disabled={revision.text === draft} onClick={() => {
          commit(revision.text)
          setNotice(`Restored ${revision.label} to the working draft.`)
        }}>Restore selected revision</Button></ActionRow>
      </div>
    </div>
    <p className="writing-note" role="status">{notice}</p>
  </WritingDesk>
}

export function ProseDiff() {
  const [{ before, after }, setPassages] = useState({ before: opening, after: reviewed })
  const [prior, setPrior] = useState<{ before: string; after: string } | null>(null)
  const [notice, setNotice] = useState('')
  const [position, setPosition] = useState(0)
  const diff = diffProse(before, after)
  const changes = reviewChanges(diff)
  const focused = Math.min(position, Math.max(0, changes.length - 1))
  const change = changes[focused]

  function update(next: { before: string; after: string }) {
    setPassages(next)
    setPrior(null)
    setNotice('')
    setPosition(0)
  }

  function resolve(accepted: boolean) {
    const text = accepted ? after : before
    setPrior({ before, after })
    setPassages({ before: text, after: text })
    setNotice(accepted ? 'Revised passage accepted.' : 'Original passage restored.')
  }

  function resolveOne(accepted: boolean) {
    if (!change) return
    const revised = after.slice(change.after.start, change.after.end)
    const original = before.slice(change.before.start, change.before.end)
    const next = accepted ? { before: replaceRange(before, change.before, revised), after } :
      { before, after: replaceRange(after, change.after, original) }
    if (next.before.length > draftLimit || next.after.length > draftLimit) {
      setNotice('The revised passage would exceed the draft limit.')
      return
    }
    setPrior({ before, after })
    setPassages(next)
    setNotice(accepted ? 'Selected change accepted.' : 'Selected change rejected.')
  }

  return <WritingDesk title="Briefing comparison">
    <div className="writing-word-count">Word count · {before.trim().split(/\s+/).filter(Boolean).length} → {after.trim().split(/\s+/).filter(Boolean).length}</div>
    <DiffReadout before={before} after={after} diff={diff} active={change} />
    <div className="writing-split">
      <TextField label="Before" value={before} onChange={event => update({ before: event.target.value, after })} />
      <TextField label="After" value={after} onChange={event => update({ before, after: event.target.value })} />
    </div>
    {change && <div className="writing-review" aria-label="Review individual changes" role="group">
      <div className="writing-actions">
        <Button variant="ghost" type="button" aria-label="Previous change" disabled={focused === 0} onClick={() => setPosition(focused - 1)}>←</Button>
        <span className="writing-note" role="status">Change {focused + 1} of {changes.length}</span>
        <Button variant="ghost" type="button" aria-label="Next change" disabled={focused + 1 >= changes.length} onClick={() => setPosition(focused + 1)}>→</Button>
      </div>
      <ActionRow><Button variant="outline" type="button" onClick={() => resolveOne(true)}>Accept selected</Button>
        <Button variant="outline" type="button" onClick={() => resolveOne(false)}>Reject selected</Button></ActionRow>
    </div>}
    <ActionRow>
      <Button variant="outline" className="writing-primary" type="button" disabled={before === after} onClick={() => resolve(true)}>Accept changes</Button>
      <Button variant="outline" type="button" disabled={before === after} onClick={() => resolve(false)}>Reject changes</Button>
      <Button variant="outline" type="button" disabled={!prior} onClick={() => {
        if (prior) update(prior)
        setNotice('Decision undone.')
      }}>Undo decision</Button>
      <Button variant="outline" type="button" disabled={before === after} onClick={() => update({ before: after, after: before })}>Swap passages</Button>
      <Button variant="outline" type="button" disabled={before === opening && after === reviewed} onClick={() => update({ before: opening, after: reviewed })}>Reset example</Button>
    </ActionRow>
    <p className="writing-note" role="status">{notice}</p>
  </WritingDesk>
}
