import { useId, useLayoutEffect, useRef, useState } from 'react'
import { applyEdit, completionFor, interpretInstruction, rewrites, rewriteText, type TextEdit, type TextRange } from './text'
import { ActionRow, DiffReadout, TextField, useDraft, WritingDesk } from './ui'

const paragraph = 'At this point in time, the east trail is closed due to the fact that the bridge is damaged. Check the creek crossing in order to confirm the alternate route.'
const emptyRange: TextRange = { start: 0, end: 0 }

function readRange(textarea: HTMLTextAreaElement): TextRange {
  return { start: textarea.selectionStart, end: textarea.selectionEnd }
}

function EditWorkbench({ inline }: { inline: boolean }) {
  const { draft, type, commit, undo, canUndo } = useDraft(paragraph)
  const [range, setRange] = useState(emptyRange)
  const [prompt, setPrompt] = useState('')
  const [edit, setEdit] = useState<TextEdit | null>(null)
  const [notice, setNotice] = useState('')
  const editor = useRef<HTMLTextAreaElement>(null)
  const afterApply = useRef<TextRange | null>(null)
  const hint = useId()
  const selection = draft.slice(range.start, range.end)

  useLayoutEffect(() => {
    const field = editor.current
    if (!field || !afterApply.current) return
    const { start, end } = afterApply.current
    afterApply.current = null
    field.focus()
    field.setSelectionRange(start, end)
    setRange(readRange(field))
  }, [draft])

  function showEdit(replacement: string) {
    const proposal = { ...range, source: selection, replacement }
    if (applyEdit(draft, proposal) === null) {
      setNotice('The proposed edit exceeds the draft limit.')
      setEdit(null)
      return
    }
    if (proposal.source === replacement) {
      setNotice('This action leaves the selected text as it is.')
      setEdit(null)
      return
    }
    setEdit(proposal)
    setNotice('Edit ready for review.')
  }

  function proposeInstruction() {
    const proposal = interpretInstruction(prompt, selection)
    if (proposal.replacement !== undefined) showEdit(proposal.replacement)
    else {
      setEdit(null)
      setNotice(proposal.error)
    }
  }

  function apply() {
    if (!edit) return
    const next = applyEdit(draft, edit)
    if (next === null) {
      setNotice('The draft changed. Create a new proposal.')
      setEdit(null)
      return
    }
    afterApply.current = { start: edit.start, end: edit.start + edit.replacement.length }
    commit(next)
    setEdit(null)
    setNotice('Edit applied.')
  }

  function selectOpening() {
    const field = editor.current
    if (!field) return
    const end = draft.search(/[.!?](?:\s|$)/)
    field.focus()
    field.setSelectionRange(0, end === -1 ? draft.length : end + 1)
    setRange(readRange(field))
  }

  return <WritingDesk title={inline ? 'Edit at the cursor' : 'Revise a passage'}>
    <TextField label="Working draft" ref={editor} aria-describedby={hint} value={draft}
      onSelect={event => setRange(readRange(event.currentTarget))}
      onChange={event => {
        type(event.currentTarget.value)
        setRange(readRange(event.currentTarget))
        setEdit(null)
        setNotice('')
      }} />
    <p className="writing-note" id={hint}>{selection ? `${selection.length} characters selected.` :
      inline ? 'Place the cursor to insert text or select a passage to replace.' : 'Select a passage to see editing actions.'}</p>
    {inline ?
      <form className="writing-stack" onSubmit={event => { event.preventDefault(); if (prompt.trim()) proposeInstruction() }}>
        <TextField label="Edit instruction" rows={2} value={prompt}
          onChange={event => { setPrompt(event.target.value); setEdit(null); setNotice('') }} placeholder="Insert: Bring a headlamp." />
        {selection.trim() && <ActionRow>{rewrites.map(action => <button type="button" key={action} onClick={() => {
          setPrompt(action)
          showEdit(rewriteText(selection, action))
        }}>{action}</button>)}</ActionRow>}
        <p className="writing-note">Choose a rewrite for the selection or begin with “Insert:” to supply text directly.</p>
        <ActionRow><button className="writing-primary" disabled={!prompt.trim()} type="submit">Preview edit</button></ActionRow>
      </form> : <ActionRow>
        <button type="button" onClick={selectOpening} disabled={!draft}>Select opening sentence</button>
        {rewrites.map(action => <button type="button" key={action} disabled={!selection.trim()}
          onClick={() => showEdit(rewriteText(selection, action))}>{action}</button>)}
      </ActionRow>}
    {edit ? <div className="writing-stack">
      <DiffReadout before={edit.source} after={edit.replacement} />
      <ActionRow><button className="writing-primary" type="button" onClick={apply}>Apply edit</button>
        <button type="button" onClick={() => { setEdit(null); setNotice('Edit discarded.') }}>Discard edit</button></ActionRow>
    </div> : null}
    <ActionRow><button type="button" disabled={!canUndo} onClick={() => {
      undo()
      setRange(emptyRange)
      setEdit(null)
      setNotice('Edit undone.')
    }}>Undo edit</button></ActionRow>
    <p className="writing-note" role="status">{notice}</p>
  </WritingDesk>
}

export function SelectionActions() {
  return <EditWorkbench inline={false} />
}

export function InlinePrompt() {
  return <EditWorkbench inline />
}

const cueDraft = 'We checked the south footbridge this morning. We will '

export function GhostCompletion() {
  const { draft, type, commit, undo, canUndo } = useDraft(cueDraft)
  const [atEnd, setAtEnd] = useState(true)
  const [dismissed, setDismissed] = useState(false)
  const [notice, setNotice] = useState('')
  const mirror = useRef<HTMLDivElement>(null)
  const hint = useId()
  const suggestion = atEnd && !dismissed ? completionFor(draft) : ''

  function syncCaret(textarea: HTMLTextAreaElement) {
    setAtEnd(textarea.selectionStart === textarea.value.length && textarea.selectionEnd === textarea.value.length)
  }

  function accept() {
    commit(draft + suggestion)
    setNotice('Suggestion accepted.')
  }

  function dismiss() {
    setDismissed(true)
    setNotice('Suggestion dismissed.')
  }

  return <WritingDesk title="Draft continuation">
    <TextField label="Draft" value={draft} aria-describedby={hint} className="writing-ghost" rows={5}
      onSelect={event => syncCaret(event.currentTarget)} onClick={event => syncCaret(event.currentTarget)}
      onKeyUp={event => syncCaret(event.currentTarget)}
      onScroll={event => { if (mirror.current) mirror.current.scrollTop = event.currentTarget.scrollTop }}
      onChange={event => {
        type(event.currentTarget.value)
        syncCaret(event.currentTarget)
        setDismissed(false)
        setNotice('')
      }} onKeyDown={event => {
        if (!suggestion || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.nativeEvent.isComposing) return
        const { start, end } = readRange(event.currentTarget)
        if (start !== draft.length || end !== start) return
        if (event.key === 'Tab') { event.preventDefault(); accept() }
        if (event.key === 'Escape') { event.preventDefault(); dismiss() }
      }}>
      <div ref={mirror} className="writing-mirror" aria-hidden="true"><span>{draft}</span>{suggestion}</div>
    </TextField>
    <p id={hint} className="writing-note">{suggestion ? `Suggested text: ${suggestion} Press Tab to accept or Escape to dismiss.` :
      'End the line with “We will ”, “Next steps: ” or “because ” to show a local completion.'}</p>
    <ActionRow><button className="writing-primary" type="button" onClick={accept} disabled={!suggestion}>Accept suggestion</button>
      <button type="button" onClick={dismiss} disabled={!suggestion}>Dismiss suggestion</button>
      <button type="button" disabled={!canUndo} onClick={() => {
        undo()
        setDismissed(false)
        setAtEnd(true)
        setNotice('Completion undone.')
      }}>Undo completion</button></ActionRow>
    <p className="writing-note" role="status">{notice}</p>
  </WritingDesk>
}
