import { FormattedProse } from './FormattedProse'
import { AccountNotebook } from '../blocks/account-notebook'
import { GatewayDraft } from '../templates/GatewayDraft'
import { Badge } from '../ui/badge'
import { initialRevisions, opening, reviewed, revise, revisionTransaction, validRevisions } from './history'
import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { useEffect, useId, useRef, useState } from 'react'
import { ActionRow, DiffReadout, TextField, useDraft, WritingDesk } from './ui'
import { diffProse, draftLimit, replaceRange, reviewChanges } from './text'

export function DocumentHistory() {
  const { draft, type, commit, undo, canUndo } = useDraft(reviewed)
  const [revisions, setRevisions] = useState(initialRevisions)
  const [selected, setSelected] = useState(1)
  const [busy, setBusy] = useState(true)
  const [deviceStore, setDeviceStore] = useState(true)
  const [ready, setReady] = useState(false)
  const [conflict, setConflict] = useState(false)
  useEffect(() => {
    let live = true
    revisionTransaction().then(({ rows }) => {
      if (live) { setRevisions(rows); type(rows[0].text); setSelected(rows[1]?.id ?? rows[0].id) }
    }).catch(() => {
      if (live) { setDeviceStore(false); setNotice('Device storage is unavailable. New revisions will last for this session.') }
    }).finally(() => { if (live) { setBusy(false); setReady(true) } })
    return () => { live = false }
  }, [])
  const [label, setLabel] = useState('')
  const [notice, setNotice] = useState('')
  const revision = revisions.find(item => item.id === selected) ?? revisions[0]
  const alreadySaved = draft === revisions[0].text
  const metaId = useId()

  async function save() {
    if (alreadySaved || busy) return
    setBusy(true)
    try {
      const base = revisions[0].id
      const next = deviceStore ? await revisionTransaction({ head: revisions[0], text: draft, label }) : revise(revisions, base, draft, label)
      setRevisions(next.rows)
      setConflict(next.conflict)
      if (next.conflict) {
        setNotice('Another window saved a revision. Your draft is preserved. Compare the new revision or save your draft separately.')
        setSelected(next.rows[0].id)
      } else {
        setSelected(next.rows[0].id); setLabel('')
        setNotice('Saved ' + next.rows[0].label + '.')
      }
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Could not save the revision. Your draft is still here.') }
    finally { setBusy(false) }
  }

  return <WritingDesk title="Route briefing revisions">
    <div className="writing-stack">
      <div className="writing-stack">
        <div className="writing-history-header"><h4>Saved revisions</h4><Badge variant="outline">{revisions.length} versions</Badge></div>
        <ul className="writing-revisions" aria-label="Saved revisions">{revisions.map(item => <li key={item.id}>
          <Button variant="ghost" type="button" aria-label={item.label+' r'+item.id} aria-describedby={metaId+'-'+item.id} aria-pressed={selected === item.id} onClick={() => setSelected(item.id)}>
            <span>{item.label}<small className="writing-credit" id={metaId+'-'+item.id}>{item.author} · <time dateTime={item.savedAt}>{new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'UTC'}).format(new Date(item.savedAt))} UTC</time></small></span><small>{item.id === revisions[0].id ? 'Current · ' : ''}r{item.id}</small>
          </Button>
        </li>)}</ul>
        <p className="writing-note">Compare with working draft</p>
        <DiffReadout before={revision.text} after={draft} />
        <ActionRow><Button variant="outline" type="button" disabled={revision.text === draft} onClick={() => {
          commit(revision.text)
          setNotice(`Restored ${revision.label} to the working draft.`)
        }}>Restore selected revision</Button></ActionRow>
      </div>
      <details className="writing-revision-editor"><summary>Edit working draft</summary><div className="writing-stack">
        <TextField label="Working draft" disabled={busy} value={draft} onChange={event => { type(event.target.value); setNotice('') }} />
        <form className="writing-stack" onSubmit={event => { event.preventDefault(); save() }}>
          <label className="writing-field">Revision name<Input value={label} maxLength={64} onChange={event => setLabel(event.target.value)} placeholder="Optional" /></label>
          <ActionRow><Button className="writing-primary" type="submit" disabled={alreadySaved || busy}>{conflict ? 'Save as separate revision' : 'Save revision'}</Button>
            <Button variant="outline" type="button" disabled={!canUndo} onClick={() => { undo(); setNotice('Restore undone.') }}>Undo restore</Button></ActionRow>
        </form>
      </div></details>
    </div>
    {ready && <AccountNotebook kind="writing-history" endpoint="writing/history" label="Save or transfer revisions" value={revisions} valid={validRevisions} load={async rows => {
      if (draft !== revisions[0].text) throw new Error('Save your working draft before loading another history.')
      if (deviceStore) {
        const result = await revisionTransaction({ head: revisions[0], copy: rows })
        if (result.conflict) { setRevisions(result.rows); throw new Error('Another window updated this history. Compare the changes before loading the account copy.') }
      }
      setRevisions(rows); type(rows[0].text); setSelected(rows[0].id); setConflict(false); setLabel('')
    }} />}
    <p className="writing-note" role="status">{notice}</p>
  </WritingDesk>
}

export function ProseDiff() {
  const [{ before, after }, setPassages] = useState({ before: opening, after: reviewed })
  const [prior, setPrior] = useState<{ before: string; after: string } | null>(null)
  const [notice, setNotice] = useState('')
  const [position, setPosition] = useState(0)
  const [streamed, setStreamed] = useState<string | null>(null)
  const playback = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearInterval(playback.current), [])
  const diff = diffProse(before, streamed ?? after)
  const changes = reviewChanges(diff)
  const focused = Math.min(position, Math.max(0, changes.length - 1))
  const change = changes[focused]

  function stopReplay() {
    window.clearInterval(playback.current)
    setStreamed(null)
  }
  function replay() {
    stopReplay()
    if (!after) return
    let position = 0
    setStreamed('')
    setNotice('Receiving the proposed revision…')
    playback.current = window.setInterval(() => {
      position = Math.min(after.length, position + Math.max(5, Math.ceil(after.length / 30)))
      setStreamed(after.slice(0, position))
      if (position === after.length) { stopReplay(); setNotice('Revision ready for review.') }
    }, 45)
  }
  function update(next: { before: string; after: string }) {
    stopReplay()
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
    <ActionRow>
      <Button variant="ghost" onClick={() => update({ before: opening, after: reviewed })}>Tighten the briefing</Button>
      <Button variant="ghost" onClick={() => update({ before: 'The trail crew have meet at the bridge. They checks the map before leaving.', after: 'The trail crew has met at the bridge. They check the map before leaving.' })}>Fix grammar</Button>
      <Button variant="ghost" disabled={!after} onClick={streamed === null ? replay : stopReplay}>{streamed === null ? 'Replay proposal' : 'Stop replay'}</Button>
    </ActionRow>
    <div className="writing-word-count">Word count · {before.trim().split(/\s+/).filter(Boolean).length} → {(streamed ?? after).trim().split(/\s+/).filter(Boolean).length}</div>
    <DiffReadout before={before} after={streamed ?? after} diff={diff} active={change} />
    {streamed === null && change && <div className="writing-review" aria-label="Review individual changes" role="group">
      <div className="writing-actions">
        <Button variant="ghost" type="button" aria-label="Previous change" disabled={focused === 0} onClick={() => setPosition(focused - 1)}>←</Button>
        <span className="writing-note" role="status">Change {focused + 1} of {changes.length}</span>
        <Button variant="ghost" type="button" aria-label="Next change" disabled={focused + 1 >= changes.length} onClick={() => setPosition(focused + 1)}>→</Button>
      </div>
      <ActionRow><Button variant="outline" type="button" onClick={() => resolveOne(true)}>Accept selected</Button>
        <Button variant="outline" type="button" onClick={() => resolveOne(false)}>Reject selected</Button></ActionRow>
    </div>}
    <ActionRow>
      <Button variant="outline" className="writing-primary" type="button" disabled={streamed !== null || before === after} onClick={() => resolve(true)}>Accept changes</Button>
      <Button variant="outline" type="button" disabled={streamed !== null || before === after} onClick={() => resolve(false)}>Reject changes</Button>
      <Button variant="outline" type="button" disabled={!prior} onClick={() => {
        if (prior) update(prior)
        setNotice('Decision undone.')
      }}>Undo decision</Button>
      <Button variant="outline" type="button" disabled={before === after} onClick={() => update({ before: after, after: before })}>Swap passages</Button>
      <Button variant="outline" type="button" disabled={before === opening && after === reviewed} onClick={() => update({ before: opening, after: reviewed })}>Reset example</Button>
    </ActionRow>
    <details className="writing-revision-editor"><summary>Formatted passages</summary><div className="writing-split">
      <section aria-label="Formatted original"><h4>Original</h4><FormattedProse text={before}/></section>
      <section aria-label="Formatted proposal"><h4>Proposal</h4><FormattedProse text={streamed ?? after}/></section>
    </div></details>
    <details className="writing-revision-editor"><summary>Edit comparison text</summary><div className="writing-split">
      <TextField label="Before" value={before} onChange={event => update({ before: event.target.value, after })} />
      <TextField label="After" value={after} onChange={event => update({ before, after: event.target.value })} />
    </div></details>
    <GatewayDraft key={before} label="Request a model revision" prompt={'Revise this passage for clarity. Return only the revised passage.\n\n' + before}
      accept={result => { if (result.length > draftLimit) setNotice('The proposal exceeds the draft limit.'); else update({ before, after: result }) }} />
    <p className="writing-note" role="status">{notice}</p>
  </WritingDesk>
}
