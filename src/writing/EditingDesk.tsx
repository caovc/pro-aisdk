import { SelectionChat, type QuoteAction } from './SelectionChat'
import { GatewayDraft } from '../templates/GatewayDraft'
import { Button } from '../ui/button'
import { useId, useLayoutEffect, useRef, useState } from 'react'
import { applyEdit, completionAt, draftLimit, interpretInstruction, rewrites, rewriteText, type TextEdit, type TextRange } from './text'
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
  const [quoteAction, setQuoteAction] = useState<QuoteAction | null>(null)
  const [edit, setEdit] = useState<TextEdit | null>(null)
  const [notice, setNotice] = useState('')
  const editor = useRef<HTMLTextAreaElement>(null)
  const afterApply = useRef<TextRange | null>(null)
  const hint = useId()
  const stage = useRef<HTMLDivElement>(null)
  const marker = useRef<HTMLSpanElement>(null)
  const anchorMirror = useRef<HTMLDivElement>(null)
  const popup = useRef<HTMLDivElement>(null)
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

  const showAnchor = inline || Boolean(selection.trim())
  useLayoutEffect(() => {
    const field = editor.current, host = stage.current, mark = marker.current
    const panel = popup.current, mirror = anchorMirror.current
    if (!field || !host || !mark || !panel || !mirror || !showAnchor) return
    function position() {
      if (!field || !host || !mark || !panel || !mirror) return
      mirror.style.width = field.clientWidth + 'px'
      const origin = host.getBoundingClientRect(), rect = field.getBoundingClientRect()
      const relative = mark.getBoundingClientRect(), bounds = mirror.getBoundingClientRect()
      const x = rect.left-origin.left+relative.left-bounds.left-field.scrollLeft
      const y = rect.top-origin.top + Math.max(0,Math.min(field.clientHeight,relative.bottom-bounds.top-field.scrollTop))
      panel.style.left = Math.max(0,Math.min(host.clientWidth-panel.offsetWidth,x)) + 'px'
      panel.style.top = (y+4) + 'px'
      host.style.paddingBottom = Math.max(0, y+4+panel.offsetHeight-(rect.bottom-origin.top)) + 'px'
    }
    position()
    const resize = new ResizeObserver(position)
    resize.observe(field); resize.observe(panel)
    field.addEventListener('scroll',position)
    return () => {resize.disconnect();field.removeEventListener('scroll',position);host.style.paddingBottom=''}
  },[draft,range,showAnchor,prompt])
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
    <div className="writing-anchor-stage" ref={stage}>
      <TextField label="Working draft" ref={editor} aria-describedby={hint} value={draft}
        onSelect={event => setRange(readRange(event.currentTarget))}
        onChange={event => {
          type(event.currentTarget.value)
          setRange(readRange(event.currentTarget))
          setEdit(null)
          setNotice('')
        }}/>
      <div className="writing-anchor-mirror" ref={anchorMirror} aria-hidden="true">{draft.slice(0, range.end)}<span ref={marker}>{draft.slice(range.end,range.end+1)||'\u200b'}</span>{draft.slice(range.end+1)}</div>
      <div className={showAnchor?'writing-anchor-popup':'writing-idle-actions'} ref={popup}>
      {inline ?
        <form className="writing-inline-form" onSubmit={event => { event.preventDefault(); if (prompt.trim()) proposeInstruction() }}>
          <TextField label="Edit instruction" rows={1} value={prompt}
            onChange={event => { setPrompt(event.target.value); setEdit(null); setNotice('') }} placeholder="Insert: Bring a headlamp."/>
          {selection.trim() && <ActionRow>{(['Tighten', 'Friendlier', 'More formal'] as const).map(action => <Button variant="outline" type="button" key={action} onClick={() => {
            setPrompt(action); showEdit(rewriteText(selection, action))
          }}>{action}</Button>)}</ActionRow>}
          <Button type="submit" className="writing-primary" disabled={!prompt.trim()}>Preview edit</Button>
        </form> : <div role="toolbar" aria-label="Selection actions"><ActionRow>
          {(['Ask', 'Explain', 'Quote'] as const).map(kind => <Button variant="ghost" size="sm" key={kind} disabled={!selection.trim()}
            onMouseDown={event => event.preventDefault()} onClick={() => setQuoteAction(last => ({ kind, quote: selection, order: (last?.order ?? 0) + 1 }))}>{kind}</Button>)}
          {rewrites.map(action => <Button variant="outline" type="button" key={action} disabled={!selection.trim()}
            onMouseDown={e=>e.preventDefault()} onClick={() => showEdit(rewriteText(selection, action))}>{action}</Button>)}
        </ActionRow></div>}
      </div>
    </div>
    <p className="writing-note" id={hint}>{selection ? selection.length+' characters selected.' :
      inline ? 'Place the cursor to insert text or select a passage to replace.' : 'Select a passage to see editing actions.'}</p>
    {!inline && <ActionRow><Button variant="outline" type="button" onClick={selectOpening} disabled={!draft}>Select opening sentence</Button></ActionRow>}
    {!inline && <SelectionChat selection={quoteAction} draft={draft} />}
    {(inline ? prompt.trim() : selection.trim()) && <GatewayDraft key={JSON.stringify([draft, range, prompt])} label={inline ? 'Use model instructions' : 'Rewrite selection with a model'}
      prompt={'Output only the replacement text. ' + (prompt || 'Clarify this selected passage.') + '\nSelected passage: ' + selection.slice(0, 2400) +
        '\nSurrounding context: ' + draft.slice(Math.max(0, range.start - 180), range.start) + ' […] ' + draft.slice(range.end, range.end + 180)}
      accept={replacement => showEdit(replacement)} />}
    {edit ? <div className="writing-stack">
      <DiffReadout before={edit.source} after={edit.replacement} />
      <ActionRow><Button variant="outline" className="writing-primary" type="button" onClick={apply}>Apply edit</Button>
        <Button variant="outline" type="button" onClick={() => { setEdit(null); setNotice('Edit discarded.') }}>Discard edit</Button></ActionRow>
    </div> : null}
    <ActionRow><Button variant="outline" type="button" disabled={!canUndo} onClick={() => {
      undo()
      setRange(emptyRange)
      setEdit(null)
      setNotice('Edit undone.')
    }}>Undo edit</Button></ActionRow>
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
  const [caret, setCaret] = useState(cueDraft.length)
  const [offered, setOffered] = useState<{ draft: string; caret: number; text: string } | null>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  const nextPosition = useRef<number | null>(null)
  const previousCaret = useRef(cueDraft.length)
  const [dismissed, setDismissed] = useState(false)
  const [notice, setNotice] = useState('')
  const mirror = useRef<HTMLDivElement>(null)
  const hint = useId()
  const modelText = offered?.draft === draft && offered.caret === caret ? offered.text : ''
  const suggestion = !dismissed ? modelText || completionAt(draft, caret) : ''
  useLayoutEffect(() => {
    if (nextPosition.current !== null && field.current) {
      field.current.focus(); field.current.setSelectionRange(nextPosition.current, nextPosition.current)
      setCaret(nextPosition.current); nextPosition.current = null
    }
  }, [draft])

  function syncCaret(textarea: HTMLTextAreaElement) {
    setCaret(textarea.selectionStart === textarea.selectionEnd ? textarea.selectionStart : -1)
  }

  function accept(oneWord = false) {
    const addition = oneWord ? suggestion.match(/^\s*\S+\s*/)?.[0] : suggestion
    if (!addition) return
    const next = draft.slice(0, caret) + addition + draft.slice(caret)
    previousCaret.current = caret
    nextPosition.current = caret + addition.length
    if (modelText) setOffered({ draft: next, caret: nextPosition.current, text: suggestion.slice(addition.length) })
    commit(next)
    setNotice(oneWord ? 'Next word accepted.' : 'Suggestion accepted.')
  }

  function dismiss() {
    setDismissed(true)
    setNotice('Suggestion dismissed.')
  }

  return <WritingDesk title="Draft continuation">
    <TextField ref={field} label="Draft" value={draft} aria-describedby={hint} className="writing-ghost" rows={5}
      onSelect={event => syncCaret(event.currentTarget)} onClick={event => syncCaret(event.currentTarget)}
      onKeyUp={event => syncCaret(event.currentTarget)}
      onScroll={event => { if (mirror.current) mirror.current.scrollTop = event.currentTarget.scrollTop }}
      onChange={event => {
        type(event.currentTarget.value)
        syncCaret(event.currentTarget)
        setDismissed(false)
        setNotice('')
      }} onKeyDown={event => {
        if (!suggestion || event.ctrlKey || event.metaKey || event.shiftKey || event.nativeEvent.isComposing) return
        const { start, end } = readRange(event.currentTarget)
        if (start !== caret || end !== start) return
        if (event.key === 'ArrowRight' && event.altKey) { event.preventDefault(); accept(true); return }
        if (event.altKey) return
        if (event.key === 'Tab') { event.preventDefault(); accept() }
        if (event.key === 'Escape') { event.preventDefault(); dismiss() }
      }}>
      <div ref={mirror} className="writing-mirror" aria-hidden="true"><span>{draft}</span>{caret === draft.length ? suggestion : ''}</div>
    </TextField>
    {suggestion && caret < draft.length && <p className="writing-caret-preview">At the cursor · {suggestion}</p>}
    <p id={hint} className="writing-note">{suggestion ? `Suggested text: ${suggestion} Press Tab for all, Alt + Right for one word, or Escape to dismiss.` :
      'Start a phrase from an earlier sentence, or finish a paragraph with “We will ”, “Next steps: ” or “because ”.'}</p>
    <ActionRow><Button variant="outline" className="writing-primary" type="button" onClick={()=>accept()} disabled={!suggestion}>Accept suggestion</Button>
      <Button variant="outline" type="button" onClick={()=>accept(true)} disabled={!suggestion}>Accept next word</Button>
      <Button variant="outline" type="button" onClick={dismiss} disabled={!suggestion}>Dismiss suggestion</Button>
      <Button variant="outline" type="button" disabled={!canUndo} onClick={() => {
        undo()
        setDismissed(false)
        nextPosition.current = previousCaret.current
        setCaret(previousCaret.current)
        setNotice('Completion undone.')
      }}>Undo completion</Button></ActionRow>
    {caret >= 0 && <GatewayDraft key={JSON.stringify([draft, caret])} label="Request a model continuation"
      prompt={'Continue the passage exactly at the cursor. Return only a short insertion and do not repeat text on either side.\n' +
        draft.slice(Math.max(0, caret - 2200), caret) + ' [CURSOR] ' + draft.slice(caret, caret + 1000)}
      accept={result => {
        if (!result || draft.length + result.length > draftLimit) { setNotice('The continuation exceeds the draft limit.'); return }
        setDismissed(false); setOffered({ draft, caret, text: result }); setNotice('Model continuation ready.')
      }} />}
    <p className="writing-note" role="status">{notice}</p>
  </WritingDesk>
}
