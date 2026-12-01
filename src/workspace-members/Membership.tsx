import {useState, type ReactNode} from 'react'
import {roster,reviewEmails,lastOwner,inviteState,uniqueName,checkPolicy,policies,type Role,type Invitation,type Policy} from './membership'
import './membership.css'

const roles:Role[]=['Owner','Editor','Reader']
function Pane({title,children}:{title:string;children:ReactNode}) {
  return <section className="wm-panel" aria-label={title}><h3>{title}</h3>{children}</section>
}
function RoleSelect({label,value,set,options=roles}:{label:string;value:Role;set:(role:Role)=>void;options?:Role[]}) {
  return <label>{label}<select aria-label={label} value={value} onChange={e=>set(e.target.value as Role)}>{options.map(r=><option key={r}>{r}</option>)}</select></label>
}
export function MembersTable() {
  const [rows,setRows]=useState(roster),[query,search]=useState(''),[message,setMessage]=useState('')
  const visible=rows.filter(r=>r.email.includes(query.toLowerCase().trim()))
  return <Pane title="Studio roster"><label>Find member<input type="search" value={query} onChange={e=>search(e.target.value)}/></label>
    {visible.map(row=><div className="wm-row" key={row.email}><div className="wm-person"><span aria-hidden="true">{row.email.slice(0,2).toUpperCase()}</span><div><strong>{row.email}</strong><small>{row.pending ? 'Invitation' : row.role} · {row.active}</small></div></div>
      <div className="wm-actions">{row.pending?
        <button onClick={()=>{setRows(rows.map(r=>r.email===row.email?{...r,active:'Renewed just now'}:r));setMessage('Invitation renewed locally.')}}>Renew invite</button>:
        <select aria-label={'Role for '+row.email} value={row.role} disabled={lastOwner(rows,row)} onChange={e=>{setRows(rows.map(r=>r.email===row.email?{...r,role:e.target.value as Role}:r));setMessage('Member role updated.')}}>
        {roles.map(r=><option key={r}>{r}</option>)}</select>}
        <button disabled={lastOwner(rows,row)} aria-label={(row.pending?'Revoke ':'Remove ')+row.email} onClick={()=>{setRows(rows.filter(r=>r.email!==row.email));setMessage(row.pending?'Invitation revoked.':'Member removed.')}}>{row.pending?'Revoke':'Remove'}</button>
      </div></div>)}
    {!visible.length && <p>No matching members.</p>}<small>The last active owner retains ownership.</small><output>{message}</output></Pane>
}
export function InviteMembers() {
  const [input,setInput]=useState(''),[invited,setInvited]=useState(roster),[role,setRole]=useState<Role>('Editor'),[message,setMessage]=useState('')
  const checked=reviewEmails(input,invited), ready=checked.filter(c=>c.state==='ready'),invalid=checked.some(c=>c.state==='invalid')
  return <Pane title="Invite to the studio"><label>Email addresses<textarea placeholder="Paste a comma-separated list" value={input} onChange={e=>{setInput(e.target.value);setMessage('')}}/></label>
    {checked.length>0 && <ul className="wm-email-chips">{checked.map((c,i)=><li data-state={c.state} key={i}>{c.email} · {c.state==='duplicate'?'already listed':c.state}</li>)}</ul>}
    <RoleSelect label="Invitation role" options={['Editor','Reader']} value={role} set={setRole}/>
    <p>{invited.length} occupied or reserved seats · {ready.length} additional seats</p>
    <button disabled={!ready.length||invalid} onClick={()=>{setInvited([...invited,...ready.map(c=>({email:c.email,role,pending:true,active:'Invited'}))]);setInput('');setMessage(ready.length+' invitation(s) created in this demo.')}}>Create local invitations</button><output>{message}</output></Pane>
}
export function AccessRequest() {
  const [state,setState]=useState<'idle'|'pending'|'approved'|'declined'>('idle'),[reason,setReason]=useState(''),[reply,setReply]=useState(''),[resource,setResource]=useState(false)
  return <Pane title="Publishing access"><p>Publishing a studio brief requires editor access.</p>
    {state==='idle' && <><small>Reviewer · Lee, studio owner</small><label>Request note<textarea value={reason} onChange={e=>setReason(e.target.value)} placeholder="Optional context for the reviewer"/></label><button onClick={()=>setState('pending')}>Request access</button></>}
    {state==='pending' && <><output>Awaiting studio owner review.</output>{reason && <blockquote>{reason}</blockquote>}<fieldset><legend>Reviewer simulation</legend>
      <label>Reviewer note<input value={reply} onChange={e=>setReply(e.target.value)} /></label><div className="wm-actions"><button onClick={()=>setState('approved')}>Approve</button><button disabled={!reply.trim()} onClick={()=>setState('declined')}>Decline with note</button></div></fieldset></>}
    {state==='approved' && <><output>Publishing access granted.</output><button onClick={()=>setResource(true)} disabled={resource}>Open publisher</button>{resource && <p>Publisher opened for this session.</p>}</>}
    {state==='declined' && <><output>Declined · {reply}</output><button onClick={()=>{setState('idle');setReply('')}}>Revise request</button></>}</Pane>
}
export function InviteAccept() {
  const target='marin@studio.example'
  const [state,setState]=useState<Invitation>('Pending'),[account,setAccount]=useState(target),[joined,setJoined]=useState(false)
  const result=inviteState(state,account,target)
  return <Pane title="Join the print studio"><p>Lee invited you to the print studio.</p><div className="wm-invite-summary"><strong>Editor access</strong><small>{target}</small></div>
    <output>{joined?'Membership created for '+target:result==='Joinable'?'Ready to join':result}</output>
    <button disabled={result!=='Joinable'} onClick={()=>{setState('Used');setJoined(true)}}>Accept invitation</button>
    <fieldset><legend>Preview invitation state</legend>    <label>Invitation scenario<select aria-label="Invitation scenario" value={state} onChange={e=>{setState(e.target.value as Invitation);setJoined(false)}}>{['Pending','Expired','Revoked','Used'].map(s=><option key={s}>{s}</option>)}</select></label>
    <label>Signed-in email<input type="email" value={account} onChange={e=>{setAccount(e.target.value);setJoined(false)}}/></label>
</fieldset></Pane>
}
export function WorkspaceSwitcher() {
  const [spaces,setSpaces]=useState(['Print studio','Reading room']),[active,setActive]=useState('Print studio'),[invited,setInvited]=useState(true),[newName,setNewName]=useState(''),[fail,setFail]=useState(false),[notice,setNotice]=useState('')
  function switchTo(name:string) {
    if(fail){setFail(false);setNotice('Switch failed. '+active+' remains selected.');return}
    setActive(name);setNotice('Opened '+name+'.')
  }
  return <Pane title="Workspace directory"><p>Current workspace · <b>{active}</b></p>
    <div className="wm-workspaces">{spaces.map(n=><button key={n} aria-pressed={active===n} onClick={()=>switchTo(n)}>{n}</button>)}</div>
    <label className="wm-check"><input type="checkbox" checked={fail} onChange={e=>setFail(e.target.checked)}/> Simulate next switch failure</label>
    {invited && <div className="wm-row"><span>Invitation · Map archive</span><button onClick={()=>{setSpaces([...spaces,'Map archive']);setInvited(false);setNotice('Map archive joined.')}}>Join workspace</button></div>}
    <form onSubmit={e=>{e.preventDefault();if(!uniqueName(newName,[...spaces,...(invited?['Map archive']:[])])) return;const name=newName.trim();setSpaces([...spaces,name]);setActive(name);setNewName('');setNotice('Created '+name+'.')}}><label>New workspace name<input value={newName} onChange={e=>setNewName(e.target.value)}/></label>
      <button disabled={!uniqueName(newName,[...spaces,...(invited?['Map archive']:[])])}>Create workspace</button></form><output>{notice}</output></Pane>
}
export function RoleEditor() {
  const [base,setBase]=useState<Role>('Editor'),[saved,setSaved]=useState<Policy|null>(null),[draft,setDraft]=useState<Policy|null>(null),[message,setMessage]=useState('')
  const [assigned,setAssigned]=useState(false)
  const active=draft??policies[base],baseline=saved??policies[base]
  const count=(Object.keys(active) as (keyof Policy)[]).filter(k=>active[k]!==baseline[k]).length
  const error=checkPolicy(active)
  return <Pane title="Permission policy"><RoleSelect label="Built-in role" value={base} set={r=>{setBase(r);setSaved(null);setDraft(null);setAssigned(false);setMessage('')}}/>
    <table className="wm-policy-matrix"><caption>Built-in permissions</caption><thead><tr><th>Capability</th>{roles.map(r=><th key={r}>{r}</th>)}</tr></thead><tbody>{(['publish','manage','model','budget'] as const).map((key,i)=><tr key={key}><th>{['Publish','Manage members','Model tier','Monthly limit'][i]}</th>{roles.map(r=><td key={r}>{key==='budget'?'$'+policies[r][key]:typeof policies[r][key]==='boolean'?(policies[r][key]?'Yes':'No'):String(policies[r][key])}</td>)}</tr>)}</tbody></table>
    <div className="wm-row"><b>{draft?'Studio custom role':base+' · built-in policy'}</b>{!draft && <button onClick={()=>setDraft({...policies[base]})}>Duplicate to edit</button>}</div>
    <fieldset disabled={!draft}><legend>Workspace permissions</legend>
      <label className="wm-check"><input type="checkbox" checked={active.publish} onChange={e=>setDraft({...active,publish:e.target.checked})}/> Publish briefs</label>
      <label className="wm-check"><input type="checkbox" checked={active.manage} onChange={e=>setDraft({...active,manage:e.target.checked})}/> Manage members</label>
      <label>Model tier<select aria-label="Model tier" value={active.model} onChange={e=>setDraft({...active,model:e.target.value as Policy['model']})}><option>Standard</option><option>Advanced</option></select></label>
      <label>Monthly allowance ($)<input type="number" min="0" max="500" value={Number.isNaN(active.budget)?'':active.budget} onChange={e=>setDraft({...active,budget:e.target.valueAsNumber})}/></label></fieldset>
    {draft && <><p>{count} changed {count===1?'permission':'permissions'} · {assigned?'1 assigned member':'0 assigned members'}</p>{error && <p role="alert">{error}</p>}<div className="wm-actions"><button disabled={Boolean(error)||(!count&&Boolean(saved))} onClick={()=>{setSaved({...active});setMessage('Custom role saved locally.')}}>Save custom role</button>
      <button onClick={()=>{setDraft(saved?{...saved}:null);setMessage('Draft discarded.')}}>Discard draft</button></div></>}
    {saved && <label className="wm-check"><input type="checkbox" checked={assigned} onChange={e=>setAssigned(e.target.checked)}/> Assign saved policy to Jo</label>}
    <output>{message}</output></Pane>
}
