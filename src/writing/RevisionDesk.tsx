import { useState } from 'react'
import { ActionRow, DiffReadout, TextField, useDraft, WritingDesk } from './ui'

const opening = 'Our crew will meet at the north trailhead. Bring a map and check the river level before setting out.'
const reviewed = 'Meet at the north trailhead at 08:30. Bring a paper map and check the river gauge before leaving.'

interface Revision {
  id: number
  label: string
  text: string
}

const initialRevisions: Revision[] = [
  { id: 2, label: 'Route review', text: reviewed },
  { id: 1, label: 'First draft', text: opening },
]

export function DocumentHistory() {
  const { draft, type, commit, undo, canUndo } = useDraft(reviewed)
  const [revisions, setRevisions] = useState(initialRevisions)
  const [selected, setSelected] = useState(2)
  const [label, setLabel] = useState('')
  const [notice, setNotice] = useState('')
  const revision = revisions.find(item => item.id === selected) ?? revisions[0]
  const alreadySaved = draft === revisions[0].text

  function save() {
    if (alreadySaved) return
    const id = revisions[0].id + 1
    const name = label.trim() || `Revision ${id}`
    setRevisions(current => [{ id, label: name, text: draft }, ...current])
    setSelected(id)
    setLabel('')
    setNotice(`Saved ${name}.`)
  }

  return <WritingDesk title="Route briefing revisions">
    <div className="writing-split">
      <div className="writing-stack">
        <TextField label="Working draft" value={draft} onChange={event => { type(event.target.value); setNotice('') }} />
        <form className="writing-stack" onSubmit={event => { event.preventDefault(); save() }}>
          <label className="writing-field">Revision name<input value={label} maxLength={64} onChange={event => setLabel(event.target.value)} placeholder="Optional" /></label>
          <ActionRow><button className="writing-primary" type="submit" disabled={alreadySaved}>Save revision</button>
            <button type="button" disabled={!canUndo} onClick={() => { undo(); setNotice('Restore undone.') }}>Undo restore</button></ActionRow>
        </form>
      </div>
      <div className="writing-stack">
        <h4>Saved revisions</h4>
        <ul className="writing-revisions" aria-label="Saved revisions">{revisions.map(item => <li key={item.id}>
          <button type="button" aria-pressed={selected === item.id} onClick={() => setSelected(item.id)}>
            <span>{item.label}</span><small>r{item.id}</small>
          </button>
        </li>)}</ul>
        <p className="writing-note">Compare with working draft</p>
        <DiffReadout before={revision.text} after={draft} />
        <ActionRow><button type="button" disabled={revision.text === draft} onClick={() => {
          commit(revision.text)
          setNotice(`Restored ${revision.label} to the working draft.`)
        }}>Restore selected revision</button></ActionRow>
      </div>
    </div>
    <p className="writing-note" role="status">{notice}</p>
  </WritingDesk>
}

export function ProseDiff() {
  const [{ before, after }, setPassages] = useState({ before: opening, after: reviewed })
  const [prior, setPrior] = useState<{ before: string; after: string } | null>(null)
  const [notice, setNotice] = useState('')

  function update(next: { before: string; after: string }) {
    setPassages(next)
    setPrior(null)
    setNotice('')
  }

  function resolve(accepted: boolean) {
    const text = accepted ? after : before
    setPrior({ before, after })
    setPassages({ before: text, after: text })
    setNotice(accepted ? 'Revised passage accepted.' : 'Original passage restored.')
  }

  return <WritingDesk title="Briefing comparison">
    <div className="writing-split">
      <TextField label="Before" value={before} onChange={event => update({ before: event.target.value, after })} />
      <TextField label="After" value={after} onChange={event => update({ before, after: event.target.value })} />
    </div>
    <DiffReadout before={before} after={after} />
    <ActionRow>
      <button className="writing-primary" type="button" disabled={before === after} onClick={() => resolve(true)}>Accept changes</button>
      <button type="button" disabled={before === after} onClick={() => resolve(false)}>Reject changes</button>
      <button type="button" disabled={!prior} onClick={() => {
        if (prior) update(prior)
        setNotice('Decision undone.')
      }}>Undo decision</button>
      <button type="button" disabled={before === after} onClick={() => update({ before: after, after: before })}>Swap passages</button>
      <button type="button" disabled={before === opening && after === reviewed} onClick={() => update({ before: opening, after: reviewed })}>Reset example</button>
    </ActionRow>
    <p className="writing-note" role="status">{notice}</p>
  </WritingDesk>
}
