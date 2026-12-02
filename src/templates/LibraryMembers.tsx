import { useState } from 'react'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { readSession, workspaceRequest, type AccountSession } from './ServerAccount'

type Membership = {member:string;role:'reader'|'editor'}
type Directory = {libraries:{owner:string;role:'owner'|'reader'|'editor'}[];members:Membership[]}
export function LibraryMembers({session,switchTo}:{session:AccountSession;switchTo:(next:AccountSession)=>void}) {
  const [directory,setDirectory] = useState<Directory|null>(null)
  const [role,setRole] = useState<'reader'|'editor'>('reader')
  const [token,setToken] = useState('')
  const [invite,setInvite] = useState('')
  const [busy,setBusy] = useState(false)
  const [notice,setNotice] = useState('')
  const owner = session.owner ?? session.name
  async function run(operation:()=>Promise<void>) {
    if (busy) return
    setBusy(true)
    setNotice('')
    try { await operation() }
    catch (error) { setNotice(error instanceof Error ? error.message : 'Library request failed.') }
    finally { setBusy(false) }
  }
  async function refresh() { setDirectory(await workspaceRequest('libraries')) }
  async function open(ownerName:string) {
    const next=readSession(await workspaceRequest('library/' + encodeURIComponent(ownerName)))
    if (session.name !== next.name) throw new Error('The signed-in account changed. Reopen the workspace.')
    switchTo(next)
  }
  async function change(body: Record<string,unknown>) {
    setDirectory(await workspaceRequest('members','POST',{...body,name:session.name}))
    setNotice('Library access updated.')
  }
  return <details className="lab-library-access" onToggle={event=>{
    if (event.currentTarget.open && !directory) void run(refresh)
  }}>
    <summary>Shared libraries</summary>
    {directory && <div className="lab-library-grid">
      <label>Active library<select value={owner} disabled={busy} onChange={event=>void run(()=>open(event.target.value))}>
        {directory.libraries.map(library=><option key={library.owner} value={library.owner}>{library.owner} · {library.role}</option>)}
      </select></label>
      <form onSubmit={event=>{event.preventDefault(); void run(async()=>{
        const result=await workspaceRequest('accept-invite','POST',{name:session.name,invite:invite.trim()})
        await open(result.owner)
      })}}>
        <label>Library invitation<Input value={invite} onChange={e=>setInvite(e.target.value)} autoComplete="off" /></label>
        <Button type="submit" variant="outline" disabled={busy || !invite.trim()}>Join library</Button>
      </form>
      {owner === session.name && <>
        <form onSubmit={event=>{event.preventDefault();void run(async()=>{
          const next=await workspaceRequest('member-invite','POST',{name:session.name,role})
          setToken(next.token)
        })}}>
          <label>Invite access<select value={role} onChange={e=>setRole(e.target.value as typeof role)}>
            <option value="reader">Read only</option><option value="editor">Can edit</option>
          </select></label>
          <Button type="submit" variant="outline" disabled={busy}>Create library invitation</Button>
        </form>
        {token && <label>Single-use code · expires in 24 hours<Input aria-label="Created library invitation" readOnly value={token} onFocus={e=>e.target.select()} /></label>}
        <div className="lab-actions">
          <Button variant="outline" disabled={busy} onClick={()=>void run(refresh)}>Refresh members</Button>
          <Button variant="outline" disabled={busy} onClick={()=>void run(async()=>{await change({clearInvites:true});setToken('')})}>Clear pending invitations</Button>
        </div>
        {directory.members.map(row=><div className="lab-membership" key={row.member}>
          <span>{row.member}</span>
          <select aria-label={'Access for ' + row.member} value={row.role} disabled={busy}
            onChange={event=>void run(()=>change({member:row.member,role:event.target.value}))}>
            <option value="reader">Read only</option><option value="editor">Can edit</option>
          </select>
          <Button variant="outline" disabled={busy} onClick={()=>void run(()=>change({member:row.member,role:'remove'}))}>Remove {row.member}</Button>
        </div>)}
      </>}
    </div>}
    {!directory && !busy && notice && <Button variant="outline" onClick={()=>void run(refresh)}>Retry</Button>}
    {notice && <p role="status">{notice}</p>}
  </details>
}
