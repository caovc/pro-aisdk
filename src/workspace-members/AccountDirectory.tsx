import { useState } from 'react'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { NativeSelect,NativeSelectOption } from '../ui/native-select'
import { readSession, rememberSession, workspaceRequest, workspaceService } from '../templates/ServerAccount'
type Mode = 'members'|'issue'|'accept'|'switch'|'request'
type Access = {id:string;owner:string;requester:string;note:string;decision:string;reply:string}
type Directory = {libraries:{owner:string;role:string}[];members:{member:string;role:string}[]}
export function AccountDirectory({mode}:{mode:Mode}) {
  const [account,setAccount] = useState('')
  const [directory,setDirectory] = useState<Directory|null>(null)
  const [role,setRole] = useState('reader')
  const [token,setToken] = useState('')
  const [created,setCreated] = useState('')
  const [note,setNote] = useState('')
  const [requests,setRequests]=useState<Access[]>([])
  const [requestOwner,setRequestOwner]=useState(''),[requestNote,setRequestNote]=useState(''),[decisionNote,setDecisionNote]=useState('')
  const [busy,setBusy] = useState(false)
  if (!workspaceService) return null
  async function run(operation:()=>Promise<void>) {
    if (busy) return
    setBusy(true)
    try { setNote(''); await operation() }
    catch(e) { setNote(e instanceof Error?e.message:'The server could not complete this action.') }
    finally { setBusy(false) }
  }
  async function load() {
    const session = readSession(await workspaceRequest('session'))
    rememberSession(true)
    setAccount(session.name)
    setDirectory(await workspaceRequest('libraries'))
    if(mode==='request')setRequests(await workspaceRequest('access-requests'))
  }
  async function edit(member:string,role:string) {
    setDirectory(await workspaceRequest('members','POST',{name:account,member,role}))
    setNote('Library access updated.')
  }
  async function open(owner:string) {
    const session = readSession(await workspaceRequest('library/' + encodeURIComponent(owner)))
    if (session.name !== account) throw new Error('The account changed. Reload your library.')
    try {sessionStorage.setItem('fieldwork.commonroom.library.'+account,owner)} catch{}
    location.hash='team-chat'
  }
  return <details className="wm-managed"><summary>Account library</summary>
    <Button variant="outline" size="sm" disabled={busy} onClick={()=>void run(load)}>{directory?'Refresh account library':'Connect signed-in account'}</Button>
    {directory && <section aria-label="Server library management">
      <small>{account} · authenticated library</small>
      {mode==='members' && <><strong>{directory.members.length} shared members</strong>
        {directory.members.map(person=><div className="wm-row" key={person.member}>
          <span>{person.member}</span><NativeSelect aria-label={'Server role for '+person.member} disabled={busy} value={person.role} onChange={e=>void run(()=>edit(person.member,e.target.value))}>
            <NativeSelectOption value="reader">Reader</NativeSelectOption><NativeSelectOption value="editor">Editor</NativeSelectOption>
          </NativeSelect><Button variant="ghost" disabled={busy} onClick={()=>void run(()=>edit(person.member,'remove'))}>Remove {person.member}</Button>
        </div>)}</>}
      {mode==='issue' && <><label>Server invitation role<NativeSelect aria-label="Server invitation role" value={role} onChange={e=>setRole(e.target.value)}>
        <NativeSelectOption value="reader">Reader</NativeSelectOption><NativeSelectOption value="editor">Editor</NativeSelectOption>
      </NativeSelect></label><Button disabled={busy} onClick={()=>void run(async()=>{const result=await workspaceRequest('member-invite','POST',{name:account,role});setCreated(result.token)})}>Issue server invitation</Button>
      {created && <label>Single-use server code<Input readOnly value={created} onFocus={e=>e.target.select()} /></label>}</>}
      {mode==='accept' && <><label>Server invitation code<Input value={token} onChange={e=>setToken(e.target.value)} /></label>
        <Button disabled={busy||!token.trim()} onClick={()=>void run(async()=>{const result=await workspaceRequest('accept-invite','POST',{name:account,invite:token.trim()});setToken('');setDirectory(await workspaceRequest('libraries'));setNote('Joined '+result.owner+' as '+result.role+'.')})}>Redeem server invitation</Button></>}
      {mode==='request'&&<><label>Library owner<Input value={requestOwner} onChange={e=>setRequestOwner(e.target.value)} /></label>
        <label>Note to owner<Input value={requestNote} maxLength={600} onChange={e=>setRequestNote(e.target.value)}/></label>
        <Button disabled={busy||!requestOwner.trim()||requestOwner.trim()===account} onClick={()=>void run(async()=>{
          setRequests(await workspaceRequest('access-requests','POST',{name:account,action:'request',owner:requestOwner.trim().toLowerCase(),note:requestNote}));setNote('Request sent to the library owner.')
        })}>Request server editing access</Button>
        {requests.some(r=>r.owner===account&&r.decision==='pending')&&<label>Decision note<Input value={decisionNote} maxLength={600} onChange={e=>setDecisionNote(e.target.value)}/></label>}
        {requests.map(r=><section className="wm-request-record" key={r.id}><strong>{r.requester} → {r.owner}</strong><small>{r.decision} · {r.note}</small>{r.reply&&<p>{r.reply}</p>}
          {r.owner===account&&r.decision==='pending'&&<div className="wm-actions">{(['approved','declined'] as const).map(outcome=><Button variant="outline" size="sm" key={outcome} disabled={busy||(outcome==='declined'&&!decisionNote.trim())}
            onClick={()=>void run(async()=>{setRequests(await workspaceRequest('access-requests','POST',{name:account,id:r.id,action:outcome,reply:decisionNote}));setNote('Decision recorded.');setDecisionNote('')})}>{outcome==='approved'?'Grant editing access':'Decline request'}</Button>)}</div>}
        </section>)}</>}
      {mode==='switch' && directory.libraries.map(item=><Button variant="outline" key={item.owner} disabled={busy} onClick={()=>void run(()=>open(item.owner))}>{item.owner} · {item.role}</Button>)}
    </section>}
    {note&&<p role="status">{note} <a href="#team-chat">Team Chat account</a></p>}
  </details>
}
