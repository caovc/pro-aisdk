import { Card,CardHeader } from '../ui/card'
import { NativeSelect,NativeSelectOption } from '../ui/native-select'
import { Badge } from '../ui/badge'
import { AccountDirectory } from './AccountDirectory'
import { inviteDuration,inviteUrl,maxSeats,useLocalRecord,useRoster } from './local-directory'
import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { Textarea } from '../ui/textarea'
import {useRef,useState, type ReactNode} from 'react'
import {reviewEmails,lastOwner,inviteState,uniqueName,checkPolicy,policies,type Role,type Invitation,type Policy} from './membership'
import './membership.css'

const roles:Role[]=['Owner','Editor','Reader']
function Pane({title,children}:{title:string;children:ReactNode}) {
  return <Card className="wm-panel" role="region" aria-label={title}><CardHeader className="wm-heading"><h3>{title}</h3></CardHeader>{children}</Card>
}
function RoleSelect({label,value,set,options=roles}:{label:string;value:Role;set:(role:Role)=>void;options?:Role[]}) {
  return <label>{label}<NativeSelect aria-label={label} value={value} onChange={e=>set(e.target.value as Role)}>{options.map(r=><NativeSelectOption key={r}>{r}</NativeSelectOption>)}</NativeSelect></label>
}
export function MembersTable() {
  const [rows,setRows]=useRoster(),[query,search]=useState(''),[message,setMessage]=useState('')
  const visible=rows.filter(r=>r.email.includes(query.toLowerCase().trim()))
  return <Pane title="Studio roster"><label>Find member<Input type="search" value={query} onChange={e=>search(e.target.value)}/></label>
    {([false,true] as const).map(pending=><section key={String(pending)} className="wm-roster-group" aria-label={pending?"Pending invitations":"Current members"}><div className="wm-subhead"><strong>{pending?"Invited":"Members"}</strong><Badge variant="secondary">{visible.filter(row=>row.pending===pending).length}</Badge></div>{visible.filter(row=>row.pending===pending).map(row=><div className="wm-row" key={row.email}><div className="wm-person"><span aria-hidden="true">{row.email.slice(0,2).toUpperCase()}</span><div><strong>{row.email.split('@')[0]}</strong><small>{row.email}</small></div><small className="wm-activity">{row.pending && row.expires && row.expires < Date.now() ? 'Expired' : row.active}</small></div>
      <div className="wm-actions">{row.pending?
        <Button variant="outline" onClick={()=>{void setRows(latest=>latest.map(r=>r.pending && r.email===row.email?{...r,active:'Renewed just now',token:crypto.randomUUID(),expires:Date.now()+inviteDuration}:r));setMessage('Invitation renewed locally.')}}>Renew invite</Button>:
        <NativeSelect aria-label={'Role for '+row.email} value={row.role} disabled={lastOwner(rows,row)} onChange={e=>{const role=e.target.value as Role;void setRows(latest=>latest.map(r=>r.email===row.email&&!lastOwner(latest,r)?{...r,role}:r));setMessage('Member role updated.')}}>
        {roles.map(r=><NativeSelectOption key={r}>{r}</NativeSelectOption>)}</NativeSelect>}
        {row.pending && row.token && <a aria-label={'Open invitation for '+row.email} href={inviteUrl(row.token)}>Invitation link</a>}
        <Button variant="ghost" disabled={lastOwner(rows,row)} aria-label={(row.pending?'Revoke ':'Remove ')+row.email} onClick={()=>{void setRows(latest=>latest.filter(r=>r.email!==row.email||lastOwner(latest,r)));setMessage(row.pending?'Invitation revoked.':'Member removed.')}}>{row.pending?'Revoke':'Remove'}</Button>
      </div></div>)}</section>)}
    {!visible.length && <p>No matching members.</p>}<small>The last active owner retains ownership.</small><a href="#invite-members">Invite people ↗</a><AccountDirectory mode="members"/><output>{message}</output></Pane>
}
export function InviteMembers() {
  const [input,setInput]=useState('sage@studio.example, noor@studio.example'),[invited,setInvited]=useRoster(),[role,setRole]=useState<Role>('Editor'),[message,setMessage]=useState('')
  const checked=reviewEmails(input,invited), ready=checked.filter(c=>c.state==='ready'),invalid=checked.some(c=>c.state==='invalid')
  const [links,setLinks]=useState<{email:string;url:string}[]>([])
  const addressField=useRef<HTMLTextAreaElement>(null)
  function correct(index:number) {
    const token=Array.from(input.matchAll(/[^\s,;]+/g))[index]
    if(!token || token.index===undefined)return
    addressField.current?.focus()
    addressField.current?.setSelectionRange(token.index,token.index+token[0].length)
  }
  const seats=maxSeats-invited.length
  return <Pane title="Invite to the studio"><label>Email addresses<Textarea ref={addressField} aria-label="Email addresses" placeholder="Paste a comma-separated list" value={input} onChange={e=>{setInput(e.target.value);setMessage('')}}/></label>
    {checked.length>0 && <ul className="wm-email-chips">{checked.map((c,i)=><li data-state={c.state} key={i}>{c.state==='invalid'?<Button variant="ghost" size="sm" aria-label={'Correct address '+c.email} onClick={()=>correct(i)}>{c.email}</Button>:c.email}<small>{c.state==='duplicate'?'already listed':c.state}</small><Button variant="ghost" size="icon-xs" aria-label={'Remove address '+c.email} onClick={()=>setInput(checked.filter((_,n)=>n!==i).map(item=>item.email).join(', '))}>×</Button></li>)}</ul>}
    <RoleSelect label="Invitation role" options={['Editor','Reader']} value={role} set={setRole}/>
    <p>{Math.max(0,seats)} of {maxSeats} seats open · {ready.length} requested</p>{ready.length>seats && <p role="alert">Remove addresses or release a reserved seat.</p>}
    <Button variant="outline" disabled={!ready.length||invalid||ready.length>seats} onClick={()=>{void setInvited(latest=>{
      const checkedNow=reviewEmails(input,latest)
      const available=checkedNow.filter(item=>item.state==='ready')
      if(checkedNow.some(item=>item.state==='invalid')||!available.length||available.length>maxSeats-latest.length){setMessage('The roster changed. Review the addresses and available seats.');return latest}
      const batch=available.map(item=>({email:item.email,role,pending:true,active:'Invited',token:crypto.randomUUID(),expires:Date.now()+inviteDuration}))
      setLinks(batch.map(item=>({email:item.email,url:inviteUrl(item.token)})));setInput('');setMessage(batch.length+' invitation(s) created in this demo.')
      return [...latest,...batch]
    })}}>Create local invitations</Button><output>{message}</output>
    {links.length>0 && <div className="wm-links"><small>Browser invitations · valid for 24 hours on this browser profile</small>
      {links.map(link=><a href={link.url} key={link.email}>Open invitation for {link.email}</a>)}</div>}
    <AccountDirectory mode="issue"/></Pane>
}
export function AccessRequest() {
  const [state,setState]=useLocalRecord<'idle'|'pending'|'approved'|'declined'>('request-state','idle'),[reason,setReason]=useLocalRecord('request-note',''),[reply,setReply]=useLocalRecord('review-note',''),[resource,setResource]=useState(false)
  const [reviewer,setReviewer]=useLocalRecord('request-reviewer','Lee')
  const [audit,setAudit]=useLocalRecord<string[]>('request-audit',[])
  function decide(next:typeof state){setState(next);setAudit([...audit,new Date().toLocaleTimeString()+' · '+reviewer+' · '+next])}
  return <Pane title="Publishing access"><div className="wm-request-summary"><span aria-hidden="true">▧</span><div><strong>Publishing requires an editor</strong><small>Ask a workspace reviewer to grant access.</small></div></div>
    {state==='idle' && <><label>Reviewer<NativeSelect aria-label="Reviewer" value={reviewer} onChange={e=>setReviewer(e.target.value)}><NativeSelectOption>Lee</NativeSelectOption><NativeSelectOption>Jo</NativeSelectOption></NativeSelect></label><label>Request note<Textarea value={reason} onChange={e=>setReason(e.target.value)} placeholder="Optional context for the reviewer"/></label><Button variant="outline" onClick={()=>decide('pending')}>Request access</Button></>}
    {state==='pending' && <><output>Awaiting studio owner review.</output>{reason && <blockquote>{reason}</blockquote>}<fieldset><legend>Reviewer simulation</legend>
      <label>Reviewer note<Input value={reply} onChange={e=>setReply(e.target.value)} /></label><div className="wm-actions"><Button variant="outline" onClick={()=>decide('approved')}>Approve</Button><Button variant="outline" disabled={!reply.trim()} onClick={()=>decide('declined')}>Decline with note</Button></div></fieldset></>}
    {state==='approved' && <><output>Publishing access granted.</output><Button variant="outline" onClick={()=>setResource(true)} disabled={resource}>Open publisher</Button>{resource && <p>Publisher opened for this session.</p>}</>}
    {state==='declined' && <><output>Declined · {reply}</output><Button variant="outline" onClick={()=>{setState('idle');setReply('')}}>Revise request</Button></>}{audit.length>0 && <details><summary>Request history · {audit.length}</summary><ol>{audit.map((line,i)=><li key={i}>{line}</li>)}</ol></details>}<AccountDirectory mode="request"/></Pane>
}
export function InviteAccept() {
  const params=new URLSearchParams(typeof location==='undefined'?'':location.search)
  const token=params.get('studioInvite')
  const [rows,setRows]=useRoster(token?params.get('studioSpace')??undefined:undefined)
  const invitation=token?rows.find(row=>row.token===token):undefined
  const target=invitation?.email??'marin@studio.example'
  const [state,setState]=useState<Invitation>('Pending'),[account,setAccount]=useState(target),[joined,setJoined]=useState(false)
  const actual=token ? !invitation ? 'Revoked' : !invitation.pending ? 'Used' : (invitation.expires??0)<=Date.now() ? 'Expired' : 'Pending' : state
  const result=inviteState(actual,account,target)
  const [saving,setSaving]=useState(false),[error,setError]=useState('')
  async function accept(){
    if(saving || result!=='Joinable')return
    if(!token){setState('Used');setJoined(true);return}
    setSaving(true);setError('')
    let accepted=false
    try {
      await setRows(latest=>latest.map(row=>{
        if(row.token!==token || !row.pending || (row.expires??0)<=Date.now() || row.email.toLowerCase()!==account.trim().toLowerCase())return row
        accepted=true
        return {...row,pending:false,active:'Joined today'}
      }),true)
      setJoined(accepted)
    } catch {
      setError('Could not save this membership. Try again.')
    } finally {setSaving(false)}
  }
  return <Pane title="Join the print studio"><div className="wm-invite-logo" aria-hidden="true">F</div><p><strong>Lee invited you to join {params.get('studioSpace')??'Print studio'}.</strong></p><div className="wm-invite-summary"><strong>{invitation?.role??'Editor'} access</strong><small>{target}</small></div>
    <output aria-label="Invitation status">{saving?'Saving membership…':error|| (joined?'Membership created for '+target:result==='Joinable'?'Ready to join':result)}</output>
    <Button variant="outline" disabled={saving||result!=='Joinable'} onClick={()=>void accept()}>Accept invitation</Button>
    <details className="wm-scenarios"><summary>Invitation details</summary><fieldset><legend>Preview conditions</legend>    <label>Invitation scenario<NativeSelect aria-label="Invitation scenario" disabled={!!token} value={actual} onChange={e=>{setState(e.target.value as Invitation);setJoined(false)}}>{['Pending','Expired','Revoked','Used'].map(s=><NativeSelectOption key={s}>{s}</NativeSelectOption>)}</NativeSelect></label>
    <label>Signed-in email<Input type="email" disabled={saving} value={account} onChange={e=>{setAccount(e.target.value);setJoined(false)}}/></label>
</fieldset></details><AccountDirectory mode="accept"/></Pane>
}
export function WorkspaceSwitcher() {
  const [spaces,setSpaces]=useLocalRecord('spaces',['Print studio','Reading room']),[active,setActive]=useLocalRecord('active-space','Print studio'),[invited,setInvited]=useLocalRecord('space-invited',true),[newName,setNewName]=useState(''),[fail,setFail]=useState(false),[notice,setNotice]=useState('')
  function switchTo(name:string) {
    if(fail){setFail(false);setNotice('Switch failed. '+active+' remains selected.');return}
    setActive(name);setNotice('Opened '+name+'.')
  }
  return <Pane title="Workspace directory"><p>Current workspace · <b>{active}</b></p>
    <div className="wm-workspaces">{spaces.map((n,i)=><Button variant="ghost" key={n} aria-label={n} aria-pressed={active===n} onClick={()=>switchTo(n)}
      onKeyDown={event=>{if(!['ArrowUp','ArrowDown'].includes(event.key))return;event.preventDefault();const controls=event.currentTarget.parentElement?.querySelectorAll('button');controls?.[(i+spaces.length+(event.key==='ArrowUp'?-1:1))%spaces.length]?.focus()}}>
      <span className={'wm-space-mark tone-'+(i%3)} aria-hidden="true">{n.slice(0,1)}</span>{n}</Button>)}</div>
    <details className="wm-scenarios"><summary>Switch options</summary><label className="wm-check"><input type="checkbox" checked={fail} onChange={e=>setFail(e.target.checked)}/> Simulate next switch failure</label></details>
    {invited && <div className="wm-row"><span>Invitation · Map archive</span><Button variant="outline" onClick={()=>{setSpaces([...spaces,'Map archive']);setInvited(false);setNotice('Map archive joined.')}}>Join workspace</Button></div>}
    <details className="wm-scenarios"><summary>New workspace</summary><form onSubmit={e=>{e.preventDefault();if(!uniqueName(newName,[...spaces,...(invited?['Map archive']:[])])) return;const name=newName.trim();setSpaces([...spaces,name]);setActive(name);setNewName('');setNotice('Created '+name+'.')}}><label>New workspace name<Input value={newName} onChange={e=>setNewName(e.target.value)}/></label>
      <Button type="submit" disabled={!uniqueName(newName,[...spaces,...(invited?['Map archive']:[])])}>Create workspace</Button></form></details><AccountDirectory mode="switch"/><output>{notice}</output></Pane>
}
export function RoleEditor() {
  const [base,setBase]=useLocalRecord<Role>('policy-base','Editor'),[definitions,setDefinitions]=useLocalRecord<Partial<Record<Role,Policy>>>('policies',{}),[draft,setDraft]=useState<Policy|null>(null),[message,setMessage]=useState('')
  const [assignment,setAssignment]=useLocalRecord<Role|null>('policy-assignment',null)
  const saved=definitions[base]??null,assigned=assignment===base
  const setSaved=(value:Policy)=>setDefinitions({...definitions,[base]:value})
  const active=draft??saved??policies[base],baseline=saved??policies[base]
  const count=(Object.keys(active) as (keyof Policy)[]).filter(k=>active[k]!==baseline[k]).length
  const error=checkPolicy(active)
  return <Pane title="Permission policy"><RoleSelect label="Built-in role" value={base} set={r=>{setBase(r);setDraft(null);setMessage('')}}/>
    <table className="wm-policy-matrix"><caption>Built-in permissions</caption><thead><tr><th>Capability</th>{roles.map(r=><th key={r}>{r}</th>)}{(draft||saved)&&<th>Custom</th>}</tr></thead><tbody>{(['publish','manage','model','budget'] as const).map((key,i)=><tr key={key}><th>{['Publish','Manage members','Model tier','Monthly limit'][i]}</th>{roles.map(r=><td key={r}>{key==='budget'?'$'+policies[r][key]:typeof policies[r][key]==='boolean'?(policies[r][key]?'Yes':'No'):String(policies[r][key])}</td>)}{(draft||saved)&&<td>{key==='budget'?'$'+active.budget:typeof active[key]==='boolean'?(active[key]?'Yes':'No'):String(active[key])}</td>}</tr>)}</tbody></table>
    <div className="wm-row"><b>{draft?'Studio custom role':base+' · built-in policy'}</b>{!draft && <Button variant="outline" onClick={()=>setDraft({...active})}>{saved?'Edit saved policy':'Duplicate to edit'}</Button>}</div>
    {draft && <fieldset><legend>Workspace permissions</legend>
      <label className="wm-check"><input type="checkbox" checked={active.publish} onChange={e=>setDraft({...active,publish:e.target.checked})}/> Publish briefs</label>
      <label className="wm-check"><input type="checkbox" checked={active.manage} onChange={e=>setDraft({...active,manage:e.target.checked})}/> Manage members</label>
      <label>Model tier<NativeSelect aria-label="Model tier" value={active.model} onChange={e=>setDraft({...active,model:e.target.value as Policy['model']})}><NativeSelectOption>Standard</NativeSelectOption><NativeSelectOption>Advanced</NativeSelectOption></NativeSelect></label>
      <label>Monthly allowance ($)<Input type="number" min="0" max="500" value={Number.isNaN(active.budget)?'':active.budget} onChange={e=>setDraft({...active,budget:e.target.valueAsNumber})}/></label></fieldset>}
    {draft && <><p>{count} changed {count===1?'permission':'permissions'} · {assigned?'1 assigned member':'0 assigned members'}</p>{error && <p role="alert">{error}</p>}<div className="wm-actions"><Button variant="outline" disabled={Boolean(error)||(!count&&Boolean(saved))} onClick={()=>{setSaved({...active});setMessage('Custom role saved locally.')}}>Save custom role</Button>
      <Button variant="outline" onClick={()=>{setDraft(saved?{...saved}:null);setMessage('Draft discarded.')}}>Discard draft</Button></div></>}
    {saved && <label className="wm-check"><input type="checkbox" checked={assigned} onChange={e=>setAssignment(e.target.checked?base:null)}/> Assign saved policy to Jo</label>}
    <output>{message}</output></Pane>
}
