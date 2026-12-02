import { Input } from '../ui/input'
import { Card } from '../ui/card'
import { Button } from '../ui/button'
import { useId, useRef, useState, type FormEvent } from 'react'
import { useTabMemory } from './tab-memory'

interface Branch {
  id: number
  label: string
  body: string
  parentId?: number
}

const branchSeed: Branch[] = [
  { id: 1, label: 'Short pilot', body: 'Start with a single location and collect notes from three visits. Review the first day’s results before expanding.' },
  { id: 2, label: 'Parallel review', body: 'Give two reviewers the same field notebook. Compare where their notes differ before changing the form.' },
]

function BranchIndex({ items, parentId, selected, onSelect }: {
  items: Branch[]
  parentId?: number
  selected: number
  onSelect: (id: number) => void
}) {
  const siblings = items.filter(item => item.parentId === parentId)
  return siblings.length ? <ol className="fwb-branch-index">{siblings.map((item, index) => <li key={item.id}>
    <Button type="button" aria-label={`Open branch: ${item.label}`} aria-current={selected === item.id ? 'true' : undefined}
      onClick={() => onSelect(item.id)}><small>{index + 1}</small><span>{item.label}</span></Button>
    <BranchIndex items={items} parentId={item.id} selected={selected} onSelect={onSelect} />
  </li>)}</ol> : null
}

interface Turn {
  prompt: string
  replyTo?: { turn: number; branch: number }
  branches: Branch[]
  selected: number
}

const firstTurn: Turn = {
  prompt: 'How should we run the first field pilot?',
  branches: branchSeed,
  selected: 1,
}
interface Conversation { turns: Turn[]; current: number }
const initial: Conversation = {
  turns: [
    { prompt: 'Where should the field team begin?', selected: 1, branches: [
      { id: 1, label: 'Start with the pilot', body: 'Choose a location with a returning field lead so the team can check its process in one afternoon.' },
      { id: 2, label: 'Compare two sites', body: 'Visit the same type of site twice and note which observations can be repeated.' },
    ] },
    { ...firstTurn, replyTo: { turn: 0, branch: 1 } },
  ], current: 1,
}

function isConversation(value: unknown): value is Conversation {
  const data = value as Conversation | null
  if (!data || !Array.isArray(data.turns) || !Number.isInteger(data.current) ||
    data.current < 0 || data.current >= data.turns.length) return false
  return data.turns.every((turn, index) => {
    if (!turn || typeof turn.prompt !== 'string' || !Array.isArray(turn.branches) || !turn.branches.length) return false
    if (turn.replyTo && (!Number.isInteger(turn.replyTo.turn) || turn.replyTo.turn < 0 || turn.replyTo.turn >= index ||
      !data.turns[turn.replyTo.turn].branches.some(branch => branch.id === turn.replyTo?.branch))) return false
    return turn.branches.every((branch, i) => branch && branch.id === i + 1 &&
      typeof branch.label === 'string' && typeof branch.body === 'string' &&
      (branch.parentId === undefined || Number.isInteger(branch.parentId) && branch.parentId > 0 && branch.parentId < branch.id)) &&
      turn.branches.some(branch => branch.id === turn.selected)
  })
}

export function BranchHistory() {
  const ideaId = useId()
  const panelId = useId()
  const toggle = useRef<HTMLButtonElement>(null)
  const [session, save] = useTabMemory('fieldwork.branch-history.v1', initial, isConversation)
  const [history, setHistory] = useState(true)
  const [idea, setIdea] = useState('')
  const [followUp, setFollowUp] = useState(false)
  const { turns, current } = session
  const turn = turns[current]
  const { branches, selected } = turn
  const branch = branches[selected - 1]
  const parent = branches.find(item => item.id === branch.parentId)
  const previous = turn.replyTo
  const siblings = branches.filter(item => item.parentId === branch.parentId)
  const childCount = branches.filter(item => item.parentId === selected).length
  const position = branches.indexOf(branch)
  const continuations = turns.map((item, index) => ({ ...item, index })).filter(item =>
    item.replyTo?.turn === current && item.replyTo.branch === selected)

  function selectTurn(index: number, id = turns[index].selected) {
    save({ current: index, turns: turns.map((item, i) => i === index ? { ...item, selected: id } : item) })
    setIdea('')
  }
  function add(label: string, body: string, parentId?: number) {
    const id = branches.length + 1
    save({ current, turns: turns.map((item, index) => index === current
      ? { ...item, selected: id, branches: [...branches, { id, parentId, label, body }] } : item) })
  }
  function submit(event: FormEvent) {
    event.preventDefault()
    const label = idea.trim()
    if (!label) return
    if (followUp) {
      const next: Turn = { prompt: label, replyTo: { turn: current, branch: selected }, selected: 1,
        branches: [{ id: 1, label: 'First reply', body: 'For “' + label + '”, start from the decision in “' + branch.label + '”. Record one observable result before the field team meets again.' }] }
      save({ current: turns.length, turns: [...turns, next] })
    } else {
      add(label, 'For “' + label + '”, write a brief proposal and bring it to the next field review. Ask one teammate to identify the first assumption to test.', selected)
    }
    setIdea('')
  }

  return <Card role="region" className="fw-block fwb-branch-desk" aria-label="Conversation branches demo">
    <div className="fwb-body">
      <div className="fwb-branch-stage" onKeyDown={event => {
        if (event.key === 'Escape' && history) { setHistory(false); toggle.current?.focus() }
      }}>
        {previous && <Button type="button" className="fwb-back-turn" onClick={() => selectTurn(previous.turn, previous.branch)}>
          ← Previous turn · {turns[previous.turn].branches[previous.branch - 1].label}
        </Button>}
        <div className="fwb-message fwb-user"><p>{turn.prompt}</p></div>
        <div className="fwb-history-anchor">
          <Button type="button" ref={toggle} aria-expanded={history} aria-controls={panelId}
            onClick={() => setHistory(!history)}>Branch history · {current + 1}/{turns.length}</Button>
          {history && <div id={panelId} className="fwb-branch-popover fwb-branch-tree" aria-label="Branch history">
            {turns.map((item, index) => <section key={index}>
              <Button className="fwb-turn-link" type="button" aria-label={'Open turn ' + (index + 1) + ': ' + item.prompt}
                aria-pressed={index === current} onClick={() => selectTurn(index)}>{index + 1}. {item.prompt}</Button>
              {index === current && <BranchIndex items={item.branches} selected={item.selected} onSelect={id => selectTurn(index, id)} />}
            </section>)}
          </div>}
        </div>
        <div className="fwb-branch-reply">
          <div className="fwb-message" aria-live="polite"><strong>{branch.label}</strong><p>{branch.body}</p></div>
          <div className="fwb-actions fwb-tab-row" aria-label="Branch navigation">
            <Button aria-label="Previous" title="Previous version" disabled={position === 0} onClick={() => selectTurn(current, branches[position - 1].id)}>‹</Button>
            <span className="fwb-meta">{position + 1} / {branches.length}</span>
            <Button aria-label="Next" title="Next version" disabled={position + 1 === branches.length} onClick={() => selectTurn(current, branches[position + 1].id)}>›</Button>
            <Button title="Regenerate reply" aria-label="Regenerate reply" onClick={() => add('Another reply ' + (branches.length + 1),
              'An alternative to “' + branch.label + '”: review one observation with a teammate before expanding.', branch.parentId)}>↻</Button>
            {parent && <Button onClick={() => selectTurn(current, parent.id)}>Back to {parent.label}</Button>}
          </div>
          <p className="fwb-meta">{parent ? 'Forked from ' + parent.label + ' · ' : ''}{childCount} {childCount === 1 ? 'child branch' : 'child branches'}</p>
          {!history && siblings.length > 1 && <div className="fwb-actions" aria-label="Reply versions">{siblings.map(item =>
            <Button key={item.id} aria-pressed={item.id === selected} onClick={() => selectTurn(current, item.id)}>{item.label}</Button>)}</div>}
          {continuations.map(item => <Button type="button" key={item.index} className="fwb-back-turn"
            onClick={() => selectTurn(item.index)}>Continue · {item.prompt}</Button>)}
        </div>
      </div>
      <form className="fwb-form fwb-branch-compose" onSubmit={submit}>
        <div className="fwb-actions"><Button type="button" aria-pressed={!followUp} onClick={() => setFollowUp(false)}>Branch this reply</Button>
          <Button type="button" aria-pressed={followUp} onClick={() => setFollowUp(true)}>Ask a follow-up</Button></div>
        <label htmlFor={ideaId}>{followUp ? 'Follow-up question' : 'New direction'}</label>
        <div className="fwb-inline"><Input id={ideaId} placeholder={followUp ? 'Ask about this version…' : 'e.g. Remote walkthrough'} maxLength={180}
          value={idea} onChange={event => setIdea(event.target.value)} />
          <Button type="submit" className="fwb-primary" disabled={!idea.trim()}>{followUp ? 'Send follow-up' : 'Create branch'}</Button></div>
      </form>
    </div>
  </Card>
}
