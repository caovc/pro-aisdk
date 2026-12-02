import type {EditedArguments,SavedDraft} from '../../server/review-draft.mjs'
import {saveEditedDraft} from '../../server/review-draft.mjs'
import {usePlanningRecord} from '../planning/record'
import {Button} from '../ui/button'
import {Textarea} from '../ui/textarea'
import {useState} from 'react'

export type Proposal={id:string;args:EditedArguments}
type DeviceRequest=Proposal & {outcome:'pending'|'approved'|'denied';reason?:string;decided?:number}
type DeviceQueue={requests:DeviceRequest[];documents:Record<string,SavedDraft>}
const blank:DeviceQueue={requests:[],documents:{}}
export function useDeviceDrafts(){return usePlanningRecord('review.edited-device.v1',blank)}
export function addDeviceDraft(state:DeviceQueue,proposal:Proposal):DeviceQueue{
  if(state.requests.some(r=>r.id===proposal.id))return state
  return {...state,requests:[{...proposal,outcome:'pending'},...state.requests]}
}
export function DraftContent({args}:{args:EditedArguments|SavedDraft}){
  return <dl className="aui-run-inputs">
    <div><dt>Source</dt><dd>{args.source}</dd></div>
    <div><dt>Destination</dt><dd>{args.destination}</dd></div>
    <div><dt>Quoting enabled</dt><dd>{args.includeQuotes?'Yes':'No'}</dd></div>
    <div><dt>{'body' in args?'Draft body':'Run instructions'}</dt><dd style={{whiteSpace:'pre-wrap'}}>{'body' in args?args.body:args.instructions}</dd></div>
  </dl>
}

export function EditedDeviceQueue(){
  const [state,update]=useDeviceDrafts()
  const [notes,setNotes]=useState<Record<string,string>>({})
  if(!state.requests.length)return null
  function decide(id:string,outcome:'approved'|'denied'){
    const reason=(notes[id]||'').trim(),decided=Date.now()
    update(s=>{
      const request=s.requests.find(r=>r.id===id)
      if(!request || request.outcome!=='pending' || (outcome==='denied'&&!reason))return s
      return {requests:s.requests.map(r=>r.id===id?{...r,outcome,reason,decided}:r),
        documents:outcome==='approved'?{...s.documents,[id]:saveEditedDraft(request.args)}:s.documents}
    })
  }
  return <details className="fwb-evidence" onKeyDown={e=>e.stopPropagation()}><summary>Edited device requests · {state.requests.filter(r=>r.outcome==='pending').length} pending</summary>
    {state.requests.map(r=><article className="fwb-approval-card" key={r.id} aria-label={r.args.source}><h4>{r.args.source}</h4>
      <p>Save review draft · {r.outcome}</p><DraftContent args={r.args}/>
      {r.outcome==='pending'?<><label>Decline reason<Textarea maxLength={160} value={notes[r.id]||''} onChange={e=>setNotes({...notes,[r.id]:e.target.value})}/></label><div className="fwb-actions">
      <Button variant="outline" disabled={!notes[r.id]?.trim()} onClick={()=>decide(r.id,'denied')}>Decline device request</Button><Button onClick={()=>decide(r.id,'approved')}>Approve device request</Button></div></>:
      <>{r.decided&&<time dateTime={new Date(r.decided).toISOString()}>{new Date(r.decided).toLocaleString()}</time>}{r.reason&&<p>{r.reason}</p>}
      {state.documents[r.id]&&<details><summary>Open saved document</summary><DraftContent args={state.documents[r.id]}/></details>}</>}
    </article>)}</details>
}
