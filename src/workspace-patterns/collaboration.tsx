import { Button } from '../ui/button'
import { Textarea } from '../ui/textarea'
import { Input } from '../ui/input'
import { useId, useState } from 'react'
import type { DemoEntry } from '../catalog-types'
import { Card, Segments, Switch, copyText, downloadText, useLocal } from './ui'

const shortThread = [
  ['You', 'What remains before the import release?'],
  ['Assistant', 'Confirm how the duplicate handling affects rows that already exist.'],
  ['You', 'Which review should happen first?'],
  ['Assistant', 'Check the repeated import before merging conflicting values.'],
  ['You', 'Write a release handoff note.'],
  ['Assistant', 'Record the two test outcomes and name the person who will approve the release.'],
]
function ShareThread() {
  const [limit, setLimit] = useState(4)
  const [access, setAccess] = useState('Workspace members')
  const [continueChat, setContinueChat] = useState(false)
  const [results, setResults] = useState(true)
  const [files, setFiles] = useState(false)
  const [snapshot, setSnapshot] = useLocal('thread-share', '')
  const [notice, setNotice] = useState('')
  function create() {
    setSnapshot(JSON.stringify({ access, continueChat, messages:shortThread.slice(0, limit),
      toolResults:results ? ['Read release checklist · two open cases'] : [],
      files:files ? ['import-checks.csv'] : [] }, null, 2))
    setNotice('A local share snapshot was created.')
  }
  return <Card title="Share a thread snapshot" tools={<small>{snapshot ? 'Snapshot ready' : 'No snapshot yet'}</small>}>
    <ol className="fww-list fww-share-turns" aria-label="Messages included in the share">
      {shortThread.map(([author, message], index) => <li key={message} data-included={index < limit}>
        <label className="fww-row"><input type="radio" name="share-end" checked={index + 1 === limit} onChange={() => setLimit(index + 1)} />
          <span><b>{author}</b> {message}</span></label>
      </li>)}
    </ol>
    <p className="fww-result">Share through message {limit} of {shortThread.length}.</p>
    <label>Audience<select aria-label="Audience" value={access} onChange={(event) => setAccess(event.target.value)}>
      <option>Workspace members</option><option>Invited teammates</option><option>Only me</option>
    </select></label>
    <Switch label="Allow a follow-up" enabled={continueChat} onChange={setContinueChat} />
    <Switch label="Include tool results" enabled={results} onChange={setResults} />
    <Switch label="Include file names" enabled={files} onChange={setFiles} />
    <Button variant="outline" className="fww-primary" type="button" onClick={create}>Create snapshot</Button>
    {snapshot ? <div className="fww-panel fww-stack"><label>Snapshot JSON<Textarea readOnly rows={6} value={snapshot} /></label>
      <div className="fww-row"><Button variant="outline" onClick={async () => setNotice(await copyText(snapshot))}>Copy snapshot</Button>
        <Button variant="outline" onClick={() => downloadText('thread-snapshot.json', snapshot)}>Download snapshot</Button><Button variant="outline" onClick={() => {setSnapshot('');setNotice('Snapshot removed.')}}>Revoke local snapshot</Button></div>
    </div> : null}
    {notice ? <p role="status">{notice}</p> : null}
  </Card>
}

interface QueuedNote { actor:string; text:string; id:number }
const initialMessages: QueuedNote[] = [
  {actor:'June',text:'Does the proof need another color check?',id:1},
  {actor:'Ari',text:'Use the most recent press profile as the comparison.',id:2},
]
function MultiplayerThread() {
  const [messages, setMessages] = useLocal('team-thread-messages', initialMessages)
  const [queue, setQueue] = useState<QueuedNote[]>([
    {actor:'Ari',text:'Check the final two pages first.',id:3},
    {actor:'June',text:'Post the panel numbers as a reply.',id:4},
  ])
  const [actor, setActor] = useState('June')
  const [draft, setDraft] = useState('')
  function sendNext() {
    if (!queue.length) return
    const next = queue[0]
    setMessages((previous) => [...previous, {...next,id:Math.max(0,...previous.map((item)=>item.id))+1}])
    setQueue(queue.slice(1))
  }
  return <Card title="Shared proof discussion" tools={<small>June and Ari · Local participants</small>}>
    <ol className="fww-list" aria-label="Shared conversation">{messages.map((item) => <li key={item.id}><b>{item.actor}</b><p>{item.text}</p></li>)}</ol>
    <div className="fww-panel fww-stack">
      <div className="fww-row fww-between"><strong>{queue.length} queued</strong><Button variant="outline" type="button" className="fww-primary" disabled={!queue.length} onClick={sendNext}>Post next</Button></div>
      <ol className="fww-list" aria-label="Queued messages">{queue.map((item, index) => <li key={item.id} className="fww-row fww-between">
        <span><b>{item.actor}:</b> {item.text}</span><Button variant="ghost" type="button" aria-label={'Remove ' + item.text} onClick={() => setQueue(queue.filter((entry) => entry.id !== item.id))}>Remove</Button>{index === 0 ? <small>Next</small> : null}
      </li>)}</ol>
      <form className="fww-stack" onSubmit={(event) => {
        event.preventDefault()
        if (!draft.trim()) return
        setQueue((previous) => [...previous,{actor,text:draft.trim(),id:Math.max(4,...previous.map((item)=>item.id))+1}])
        setDraft('')
      }}>
        <label>Post as<select aria-label="Post as" value={actor} onChange={(event) => setActor(event.target.value)}><option>June</option><option>Ari</option></select></label>
        <div className="fww-row fww-input-row"><Input aria-label="Queued message" value={draft} onChange={(event) => setDraft(event.target.value)} /><Button disabled={!draft.trim()} type="submit">Queue message</Button></div>
      </form>
    </div>
  </Card>
}

const handoffViews = ['Receive handoff','Send handoff'] as const
function HandoffCard() {
  const [view, setView] = useState<typeof handoffViews[number]>('Receive handoff')
  const [owner, setOwner] = useLocal('handoff-owner', 'June')
  const [recipient, setRecipient] = useState('Ari')
  const [note, setNote] = useLocal('handoff-note', 'Both duplicate cases need a reviewer before release.')
  const [status, setStatus] = useState('')
  return <div className="fww-standalone fww-stack">
    <Segments label="Handoff view" items={handoffViews} selected={view} onSelect={(item) => { setView(item); setStatus('') }} />
    <Card title="Import release handoff" tools={<small>Owner · {owner}</small>}>
      <p>{note}</p>
      <section className="fww-panel fww-stack"><strong>What remains</strong>
        <ul className="fww-list"><li>Complete · Verify keyboard navigation</li><li>Complete · Review field mapping</li><li>Blocked · Validate duplicate rows</li></ul>
      </section>
      {view === 'Receive handoff' ? <div className="fww-row">
        <Button variant="outline" onClick={() => setStatus('Handoff deferred.')}>Not now</Button><Button variant="outline" className="fww-primary" onClick={() => {setOwner('You');setStatus('You took over this local review.')}}>Take over</Button>
      </div> : <form className="fww-stack" onSubmit={(event) => { event.preventDefault(); if (note.trim()) {setOwner(recipient);setStatus('Handoff assigned to ' + recipient + '.')} }}>
        <label>Handoff note<Textarea value={note} onChange={(event) => setNote(event.target.value)} rows={2}/></label>
        <label>Assign to<select aria-label="Assign to" value={recipient} onChange={(event) => setRecipient(event.target.value)}><option>Ari</option><option>June</option><option>Lee</option></select></label>
        <Button className="fww-primary" type="submit" disabled={!note.trim()}>Assign handoff</Button>
      </form>}
      {status ? <p role="status" className="fww-result">{status}</p> : null}
    </Card>
  </div>
}

const bylines = [
  { name:'June', badge:'JU', kind:'Person', detail:'Release lead', message:'What is blocking the next import release?' },
  { name:'Proof assistant', badge:'PA', kind:'Agent', detail:'Acting for June', message:'The proof checklist passed except for duplicate handling.' },
  { name:'Release report', badge:'RR', kind:'Project', detail:'Delivery workspace', message:'The import checklist was updated at 9:14.' },
  { name:'Work tracker', badge:'WT', kind:'Integration', detail:'Local fixture', message:'Moved the issue into review.' },
]
const bylineViews = ['Thread','Compact','Expanded'] as const
function ActorByline() {
  const [view, setView] = useState<typeof bylineViews[number]>('Thread')
  const [selected, setSelected] = useState(0)
  return <Card title="Conversation participants">
    <Segments label="Byline view" items={bylineViews} selected={view} onSelect={setView} />
    <ol className="fww-list">{bylines.map((item,index) => <li key={item.name} className="fww-stack">
      <Button variant="ghost" type="button" className="fww-list-button" aria-pressed={selected === index} onClick={() => setSelected(index)}>
        <span className="fww-row"><span className="fww-avatar">{item.badge}</span><b>{item.name}</b></span><small>{item.kind}</small>
      </Button>
      {view !== 'Compact' ? <p>{item.message}</p> : null}
      {view === 'Expanded' && selected === index ? <p className="fww-result">{item.detail}</p> : null}
    </li>)}</ol>
    {view !== 'Expanded' ? <small>{bylines[selected].name} · {bylines[selected].detail}</small> : null}
  </Card>
}

const mirrorOptions = [{title:'Release channel', count:24, last:'7 min ago'},{title:'Proof tracker',count:12,last:'14 min ago'},{title:'Review notebook',count:8,last:'Just now'}]
const mirrorScenarios = ['Mirrored','Public destination','Sync failed','None'] as const
function ThreadSync() {
  const [scenario, setScenario] = useState<typeof mirrorScenarios[number]>('Mirrored')
  const [mirrors, setMirrors] = useLocal<string[]>('thread-mirrors', ['Release channel','Proof tracker'])
  const [pending, setPending] = useState('')
  const [recovered, setRecovered] = useState(false)
  const current = scenario === 'None' ? [] : mirrorOptions.filter((option) => mirrors.includes(option.title))
  const count = current.reduce((sum, item) => sum + item.count, 0)
  return <Card title="Thread mirrors">
    <Segments label="Mirror scenario" items={mirrorScenarios} selected={scenario} onSelect={(item) => {setScenario(item);setRecovered(false)}} />
    <p className="fww-result"><strong>{count}</strong> reported members across destinations</p>
    {scenario === 'Public destination' ? <p className="fww-error">A public destination can be read outside the workspace.</p> : null}
    {scenario === 'Sync failed' && !recovered ? <div className="fww-row"><p className="fww-error">The last sample mirror failed.</p><Button variant="outline" onClick={() => setRecovered(true)}>Retry sync</Button></div> : null}
    {recovered ? <p role="status">Local sync recovered.</p> : null}
    <ul className="fww-list">{current.map((item) => <li key={item.title} className="fww-row fww-between">
      <span><b>{item.title}</b><small className="fww-subtext">{item.count} members · {scenario === 'Sync failed' && !recovered ? 'Sync pending' : recovered ? 'Synced just now' : 'Synced ' + item.last}</small></span><Button variant="ghost" type="button" aria-label={'Remove ' + item.title} onClick={() => setMirrors(mirrors.filter((title) => title !== item.title))}>Remove</Button>
    </li>)}</ul>
    <div className="fww-row"><select aria-label="Mirror destination" value={pending} onChange={(event) => setPending(event.target.value)}>
      <option value="">Choose a destination</option>{mirrorOptions.filter((item) => !mirrors.includes(item.title)).map((item) => <option key={item.title}>{item.title}</option>)}
    </select><Button variant="outline" className="fww-primary" disabled={!pending} onClick={() => {setMirrors([...mirrors,pending]);setPending('');setScenario('Mirrored')}}>Add mirror</Button></div>
  </Card>
}

interface Comment {id:number; body:string; resolved:boolean}
function AnswerComments() {
  const [comments, setComments] = useLocal<Comment[]>('answer-comments', [
    {id:1,body:'Name the person who will review the two open tests.',resolved:false},
    {id:2,body:'Mention that keyboard navigation already passed.',resolved:false},
  ])
  const [draft, setDraft] = useState('')
  const [answer, setAnswer] = useLocal('answer-comment-revision', '')
  const open = comments.filter((item) => !item.resolved)
  return <Card title="Document comments" tools={<small>{open.length} open</small>}>
    <div className="fww-panel fww-stack"><p>The release checklist is nearly complete. <mark>Run a final review</mark> before sending the notes.</p>
      {answer ? <pre className="fww-code">{answer}</pre> : null}
    </div>
    <ul className="fww-list">{comments.map((item) => <li className="fww-row fww-between" key={item.id}>
      <span>{item.body}{item.resolved ? ' · Resolved' : ''}</span>
      <Button variant="outline" onClick={() => setComments((previous) => previous.map((entry) => entry.id === item.id ? {...entry,resolved:!entry.resolved}:entry))}>{item.resolved ? 'Reopen' : 'Resolve'}</Button>
    </li>)}</ul>
    <form className="fww-row fww-input-row" onSubmit={(event) => {
      event.preventDefault()
      if (!draft.trim()) return
      setComments((previous) => [...previous,{id:Math.max(0,...previous.map((item)=>item.id))+1,body:draft.trim(),resolved:false}]);setDraft('')
    }}><Input aria-label="New comment" value={draft} onChange={(event) => setDraft(event.target.value)}/><Button type="submit" disabled={!draft.trim()}>Add comment</Button></form>
    <Button variant="outline" className="fww-primary" type="button" disabled={!open.length} onClick={() => {
      setAnswer((previous) => [previous,'Revision requests:\n'+open.map((item)=>'• '+item.body).join('\n')].filter(Boolean).join('\n\n'))
      setComments((previous) => previous.map((item) => ({...item,resolved:true})))
    }}>Collect {open.length} open comments</Button>
  </Card>
}

const promptTemplates = [
  {title:'Release handoff', template:'Summarize the release for {{project}}. Call out the owner and checks due by {{date}}.', fields:['project','date']},
  {title:'Proof review', template:'Describe the changes in {{document}} and flag the sections that need another review.', fields:['document']},
  {title:'Weekly update', template:'Draft a weekly update for {{team}}. List decisions, blockers and next actions.', fields:['team']},
]
function PromptLibrary() {
  const draftId = useId()
  const [query,setQuery] = useState('')
  const [selected,setSelected] = useState(0)
  const [values,setValues] = useState<Record<string,string>>({})
  const [output,setOutput] = useState('')
  const [notice,setNotice] = useState('')
  const item = promptTemplates[selected]
  const matches = promptTemplates.filter((entry) => entry.title.toLowerCase().includes(query.trim().toLowerCase()))
  function compile() {
    let text = item.template
    for (const field of item.fields) text = text.split('{{'+field+'}}').join(values[field].trim())
    setOutput(text);setNotice('')
  }
  return <Card title="Prompt library" tools={<small>{matches.length} templates</small>}>
    <Input type="search" aria-label="Search prompt templates" placeholder="Search prompt templates…" value={query} onChange={(event) => setQuery(event.target.value)} />
    <ul className="fww-list">{matches.map((entry) => <li key={entry.title}><Button variant="ghost" className="fww-list-button" aria-pressed={entry===item} onClick={() => {setSelected(promptTemplates.indexOf(entry));setValues({});setOutput('');setNotice('')}}>{entry.title}</Button></li>)}</ul>
    <article className="fww-panel fww-stack">
      <strong>{item.title}</strong><p>{item.template}</p>
      <form className="fww-stack" onSubmit={(event) => {event.preventDefault();compile()}}>
        {item.fields.map((field) => <label key={field}>{field.charAt(0).toUpperCase()+field.slice(1)}<Input required value={values[field]??''} onChange={(event) => setValues({...values,[field]:event.target.value})}/></label>)}
        <Button className="fww-primary" type="submit" disabled={item.fields.some((field) => !values[field]?.trim())}>Use prompt</Button>
      </form>
    </article>
    {output ? <div className="fww-stack"><label htmlFor={draftId}>Prompt draft</label><Textarea id={draftId} rows={3} value={output} onChange={(event) => setOutput(event.target.value)}/><Button variant="outline" onClick={async()=>setNotice(await copyText(output))}>Copy prompt</Button></div> : null}
    {notice ? <small role="status">{notice}</small> : null}
  </Card>
}

export const collaborationEntries: DemoEntry[] = [
  {id:'share-thread',title:'Share a thread snapshot',description:'Choose an audience and a transcript boundary, then export a local snapshot.',Demo:ShareThread},
  {id:'multiplayer-thread',title:'Shared thread queue',description:'Queue messages for named sample participants and post each next turn.',Demo:MultiplayerThread},
  {id:'handoff-card',title:'Work handoff',description:'Take over a pending review or assign it to a sample teammate.',Demo:HandoffCard},
  {id:'actor-byline',title:'Actor bylines',description:'Inspect people, agent, project and integration attribution in a sample thread.',Demo:ActorByline},
  {id:'thread-sync',title:'Thread mirrors',description:'Manage a sample thread’s mirror destinations and recover a failed sync.',Demo:ThreadSync},
  {id:'answer-comments',title:'Answer comments',description:'Add, resolve and group revision comments on a sample answer.',Demo:AnswerComments},
  {id:'prompt-library',title:'Prompt template library',description:'Search templates, fill variables and copy a draft.',Demo:PromptLibrary},
]
