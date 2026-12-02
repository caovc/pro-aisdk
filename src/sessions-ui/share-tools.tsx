import {useState} from 'react'
import {Button} from '../ui/button'
import {Input} from '../ui/input'
import {NativeSelect,NativeSelectOption} from '../ui/native-select'
import {readSession,workspaceRequest,workspaceService} from '../templates/ServerAccount'
import {downloadText} from '../templates/common'
import {encodeSnapshot,snapshot} from './thread-snapshot'
import {sessionTranscript,type Session} from './store'

const viewerUrl=(fragment:string)=>{const url=new URL('thread.html',location.href);url.search='';url.hash=fragment;return url.href}
type Row={id:string;owner:string;author:string;title:string}
export function ShareTools({thread}:{thread:Session}){
  const [link,setLink]=useState(''),[notice,setNotice]=useState('')
  return <div className="fws-stack">
    <div className="fws-row"><Button variant="outline" size="sm" onClick={()=>{
      try{setLink(viewerUrl('portable.'+encodeSnapshot(thread)));setNotice('Anyone with this link can read this copy.')}
      catch(error){setNotice(error instanceof Error?error.message:'Could not create link.')}
    }}>Create portable link</Button>
    <Button variant="ghost" size="sm" onClick={()=>downloadText('conversation.md',sessionTranscript(thread))}>Download transcript</Button></div>
    {link&&<><Input aria-label="Portable conversation link" readOnly value={link} onFocus={e=>e.target.select()}/><a href={link} target="_blank" rel="noreferrer">Open read-only copy</a></>}
    {notice&&<small role="status">{notice}</small>}
    <AccountThreads thread={thread}/>
  </div>
}
export function AccountThreads({thread}:{thread?:Session}){
  const [name,setName]=useState(''),[libraries,setLibraries]=useState<{owner:string;role:string}[]>([]),[owner,setOwner]=useState('')
  const [rows,setRows]=useState<Row[]>([]),[busy,setBusy]=useState(false),[notice,setNotice]=useState('')
  if(!workspaceService)return null
  async function run(op:()=>Promise<void>){
    if(busy)return
    setBusy(true);setNotice('')
    try{await op()}catch(error){setNotice(error instanceof Error?error.message:'Library unavailable.')}finally{setBusy(false)}
  }
  async function load(){
    const account=readSession(await workspaceRequest('session'))
    const directory=await workspaceRequest('libraries')
    const list=await workspaceRequest('thread-library')
    setName(account.name);setLibraries(directory.libraries);setOwner(account.name);setRows(list)
  }
  return <details className="fws-account-library"><summary>Account thread library</summary>
    <Button variant="outline" size="sm" disabled={busy} onClick={()=>void run(load)}>{name?'Refresh library':'Connect account'}</Button>
    {name&&<div className="fws-stack">
      {thread&&<><label>Publish to library<NativeSelect aria-label="Publish to library" value={owner} onChange={e=>setOwner(e.target.value)}>{libraries.filter(row=>row.role!=='reader').map(row=><NativeSelectOption key={row.owner} value={row.owner}>{row.owner}</NativeSelectOption>)}</NativeSelect></label>
        <Button disabled={busy} onClick={()=>void run(async()=>{await workspaceRequest('thread-library','POST',{name,owner,thread:snapshot(thread)});setRows(await workspaceRequest('thread-library'));setNotice('Saved a read-only library snapshot.')})}>Publish library link</Button></>}
      {rows.map(row=><div className="fws-library-row" key={row.id}><div><a href={viewerUrl('library.'+row.id)} target="_blank" rel="noreferrer">{row.title}</a><small>{row.owner} · {row.author}</small></div>
        {(row.owner===name || row.author===name&&libraries.some(lib=>lib.owner===row.owner&&lib.role==='editor'))&&
          <Button variant="ghost" size="sm" disabled={busy} onClick={()=>void run(async()=>{await workspaceRequest('thread-library/'+row.id,'DELETE');setRows(await workspaceRequest('thread-library'));setNotice('Library link revoked.')})}>Revoke link</Button>}</div>)}
      {!rows.length&&<small>No saved thread snapshots.</small>}
    </div>}
    {notice&&<p role="status">{notice}</p>}</details>
}
