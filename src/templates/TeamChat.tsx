import { useState } from 'react'
import { Template, downloadText } from './common'

const teams = ['Print studio','Reading room'] as const
type Turn = { question: string; answer: string }
type Thread = { id: string; name: string; turns: Turn[] }
type Threads = Record<string, Thread[]>
const storageKey = 'fieldwork.team-chat.v1'
function load(): Threads {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(storageKey) ?? 'null')
    if (data && typeof data === 'object' && teams.every(team => {
      const list = (data as Threads)[team]
      return Array.isArray(list) && list.length > 0 && list.every(t => t && typeof t.id === 'string' && typeof t.name === 'string' && Array.isArray(t.turns) && t.turns.every(v => v && typeof v.question === 'string' && typeof v.answer === 'string'))
    })) return data as Threads
  } catch { /* Browser storage may be unavailable in a private session. */ }
  return Object.fromEntries(teams.map(team => [team,[{ id:'welcome', name:'Studio notes', turns:[] }]]))
}
export function TeamChat() {
  const [groups, setGroups] = useState(load)
  const [team, setTeam] = useState<string>(teams[0])
  const [selected, select] = useState('welcome')
  const [draft, setDraft] = useState('')
  const [notice, setNotice] = useState('')
  const threads = groups[team]
  const active = threads.find(t => t.id === selected) ?? threads[0]
  function persist(next: Thread[]) {
    const updated = {...groups, [team]:next}
    setGroups(updated)
    try { localStorage.setItem(storageKey, JSON.stringify(updated)); setNotice('Saved in this browser') }
    catch { setNotice('Storage unavailable. This chat is available in this tab.') }
  }
  function send() {
    const question = draft.trim(); if (!question) return
    const answer = team === teams[0]
      ? 'Studio checklist for “' + question + '”: confirm press time, prepare test paper, then record the proof in the print log.'
      : 'Reading-room checklist for “' + question + '”: reserve a table, gather reference titles, then add notes to the reading list.'
    persist(threads.map(t => t.id !== active.id ? t : {...t, name:t.turns.length ? t.name : question.slice(0,45), turns:[...t.turns,{question,answer}]}))
    setDraft('')
  }
  return <Template title="Commonroom" label="Team chat"><div className="lab-split">
    <aside className="lab-rail"><label>Workspace<select aria-label="Workspace" value={team} onChange={e => {setTeam(e.target.value); select('welcome');setDraft('');setNotice('')}}>{teams.map(t => <option key={t}>{t}</option>)}</select></label>
      {threads.map(t => <button className="lab-row" key={t.id} aria-pressed={active.id === t.id} onClick={() => {select(t.id);setDraft('')}}>{t.name}</button>)}
      <button onClick={() => {const id = crypto.randomUUID();persist([...threads,{id,name:'New conversation',turns:[]}]);select(id);setDraft('')}}>New conversation</button></aside>
    <div className="lab-pane"><h3>{active.name}</h3>
      <div className="lab-dialogue" role="log" aria-label="Conversation">{active.turns.map((v,i) => <div key={i}>
        <p className="lab-question">{v.question}</p><small>{team} assistant</small><p className="lab-answer">{v.answer}</p></div>)}</div>
      <form onSubmit={e => {e.preventDefault();send()}}><label>Message<textarea aria-label="Message" value={draft} onChange={e => setDraft(e.target.value)} /></label>
        <button className="lab-primary" disabled={!draft.trim()}>Send message</button></form>
      {active.turns.length > 0 && <div className="lab-actions"><button onClick={() => downloadText('team-transcript.md', '# ' + active.name + '\n\n' + active.turns.map(v => '## ' + v.question + '\n\n' + v.answer).join('\n\n'))}>Export transcript</button></div>}
      <small role="status">{notice}</small>
    </div></div></Template>
}
