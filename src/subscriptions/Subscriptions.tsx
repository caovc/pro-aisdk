import {useState} from 'react'
import {Button} from '../ui/button'
import {NativeSelect} from '../ui/native-select'
import {Textarea} from '../ui/textarea'
import {usePlanningRecord} from '../planning/record'
import {dateLabel, excess, limits, monthAfter, plans, price, quote, retention, type Cadence, type Plan, type Reason} from './plans'
import {agents, members, resume, runTeamAgent, schedule, undo} from './ledger'
import {BillingDetails, Panel, useAccount} from './shared'
import './subscriptions.css'

export {TrialBanner,TrialEnded} from './Trials'

export function SubscriptionStatus(){
  const [a,update]=useAccount()
  const [review,setReview]=useState<'pause'|'cancel'|null>(null),[months,setMonths]=useState(1)
  const change=a.pending
  const stage=a.status!=='Active'?a.status:change?{pause:'Pause scheduled',cancel:'Cancellation scheduled',plan:'Plan change scheduled',discount:'Discount scheduled'}[change.kind]:
    review==='pause'?'Review pause':review==='cancel'?'Review cancel':'Active'
  const pauseMonths=change?.kind==='pause'?change.months:months
  return <Panel title="Studio subscription"><output>{stage}</output>
    <p>{a.status==='Paused'?'Billing resumes on '+dateLabel(a.resumes!)+'.':a.status==='Cancelled'?'Saved files remain readable.':
      (change?.kind==='pause'||review==='pause')?'Billing stops on '+dateLabel(a.end)+' and resumes on '+dateLabel(monthAfter(a.end,pauseMonths))+'.':
      (change?.kind==='cancel'||review==='cancel')?'Paid access ends on '+dateLabel(a.end)+'.':
      'Next renewal on '+dateLabel(a.end)+' · '+a.plan+' '+a.cadence+'.'}</p>
    {a.status!=='Active'?<Button onClick={()=>update(s=>resume(s))}>Resume subscription</Button>:
      change?<Button variant="outline" onClick={()=>{update(undo);setReview(null)}}>Undo scheduled change</Button>:
      review?<>{review==='pause'&&<label>Pause duration<NativeSelect value={months} onChange={e=>setMonths(Number(e.target.value))}>{[1,2,3].map(n=><option value={n} key={n}>{n} {n===1?'month':'months'}</option>)}</NativeSelect></label>}
      <div className="sub-actions"><Button className="sub-primary" onClick={()=>{update(s=>schedule(s,review==='pause'?{kind:'pause',months}:{kind:'cancel'}));setReview(null)}}>Confirm schedule</Button>
      <Button variant="outline" onClick={()=>setReview(null)}>Keep current subscription</Button></div></>:
      <div className="sub-actions"><Button variant="outline" onClick={()=>setReview('pause')}>Pause plan</Button><Button variant="outline" onClick={()=>setReview('cancel')}>Cancel plan</Button></div>}
    <BillingDetails account={a} update={update}/></Panel>
}

export function DowngradeImpact(){
  const [a,update]=useAccount(true)
  const [form,setForm]=usePlanningRecord('billing.team.review.v1',{plan:'Studio' as Plan,keep:members.slice(0,3),review:false})
  const [member,setMember]=useState(members[0]),[agent,setAgent]=useState(agents[0]),[restore,setRestore]=useState(false)
  const {plan,keep,review}=form
  const target=limits[plan]
  const impact=excess(plan,a.editors.length,a.usage)
  const pending=a.pending?.kind==='plan'?a.pending:null
  const writable=a.editors.includes(member) && a.status==='Active'
  const agentActive=agents.indexOf(agent)<limits[a.plan].agents
  return <Panel title="Downgrade assessment">{pending?<><output>Downgrade scheduled · {pending.plan} from {dateLabel(a.end)}</output>
    <p>Editing seats retained by {pending.keep?.join(', ')}. Saved documents remain readable.</p>
    <Button variant="outline" onClick={()=>{update(undo);setForm(s=>({...s,review:false}))}}>Undo downgrade</Button></>:
    a.plan!=='Collective'?<><output>{a.plan} access applied</output><p>Editing seats retained by {a.editors.join(', ')}. All five members can read the field report.</p>
    {restore?<><p>Restore all five editors and four agents. Estimated charge today {price(quote(a.plan,'Collective',a.cadence,'monthly',a.start,a.end,a.now).dueNow)}.</p>
    <div className="sub-actions"><Button className="sub-primary" onClick={()=>{update(s=>schedule(s,{kind:'plan',plan:'Collective',cadence:'monthly',keep:[...members]}));setRestore(false)}}>Confirm restoration</Button><Button variant="outline" onClick={()=>setRestore(false)}>Keep current access</Button></div></>:
    <Button variant="outline" onClick={()=>setRestore(true)}>Restore Collective access</Button>}</>:
    !review?<><label>Target plan<NativeSelect value={plan} onChange={e=>{const targetPlan=e.target.value as Plan;setForm(s=>({...s,plan:targetPlan,keep:members.slice(0,limits[targetPlan].seats)}))}}>{['Free','Studio'].map(p=><option key={p}>{p}</option>)}</NativeSelect></label>
    <dl className="sub-limits"><div><dt>Available seats</dt><dd>{a.editors.length} → {target.seats}</dd></div><div><dt>Active agents</dt><dd>{limits[a.plan].agents} → {target.agents}</dd></div><div><dt>Monthly token allowance</dt><dd>{target.tokens.toLocaleString('en-US')}</dd></div></dl>
    <p>At least {impact.seats} members lose editing access. Token usage exceeds the new limit by {impact.tokens.toLocaleString('en-US')}.</p>
    <details className="sub-seats"><summary>Choose editing seats · {keep.length} retained</summary><fieldset><legend>Retain up to {target.seats} seats</legend>{members.map(m=><label className="sub-check" key={m}><input type="checkbox" checked={keep.includes(m)} disabled={m===members[0]||(!keep.includes(m)&&keep.length>=target.seats)}
      onChange={e=>{const checked=e.target.checked;setForm(s=>({...s,keep:checked?[...new Set([...s.keep,m])].slice(0,limits[s.plan].seats):s.keep.filter(v=>v!==m)}))}}/>{m}{m===members[0]?' · owner':''}</label>)}</fieldset></details>
    <Button className="sub-primary" onClick={()=>setForm(s=>({...s,review:true}))}>Review downgrade</Button></>:
    <><output>Review access changes · {plan} · {price(target.monthly)} per month from {dateLabel(a.end)}</output><p>Editing seats retained by {keep.join(', ')}. Saved documents remain readable.</p>
    <div className="sub-actions"><Button className="sub-primary" onClick={()=>{update(s=>schedule(s,{kind:'plan',plan,cadence:'monthly',keep}));setForm(s=>({...s,review:false}))}}>Confirm access changes</Button>
    <Button variant="outline" onClick={()=>setForm(s=>({...s,review:false}))}>Revise selection</Button></div></>}
    <details className="sub-details"><summary>Workspace access and usage</summary><label>Test access as<NativeSelect value={member} onChange={e=>setMember(e.target.value)}>{members.map(m=><option key={m}>{m}</option>)}</NativeSelect></label>
      <p>{member} · {writable?'Can edit':'Read-only'} · Field report available</p><p>{a.usage.toLocaleString('en-US')} of {limits[a.plan].tokens.toLocaleString('en-US')} tokens used</p>
      <label>Workspace agent<NativeSelect value={agent} onChange={e=>setAgent(e.target.value)}>{agents.map((name,i)=><option key={name} value={name}>{name}{i<limits[a.plan].agents?' · active':' · paused'}</option>)}</NativeSelect></label>
      <Button variant="outline" disabled={!writable||!agentActive||a.usage+5000>limits[a.plan].tokens} onClick={()=>update(s=>runTeamAgent(s,member,agent))}>Run 5,000-token task</Button></details>
    <BillingDetails account={a} update={update}/></Panel>
}

type ExitForm={stage:'Reason'|'Offer'|'Confirm'|'Retained';reason:Reason|null;note:string}
export function CancelFlow(){
  const [a,update]=useAccount()
  const [form,setForm]=usePlanningRecord<ExitForm>('billing.studio.exit.v1',{stage:'Reason',reason:null,note:''})
  const {stage,reason,note}=form,offer=reason?retention(reason):null
  const move=(stage:ExitForm['stage'])=>setForm(s=>({...s,stage}))
  return <Panel title="Cancellation review">{a.status!=='Active'?<><output>{a.status==='Cancelled'?'Paid access ended':'Subscription paused'}</output>
    <Button onClick={()=>{update(s=>resume(s));move('Reason')}}>Resume subscription</Button></>:
    a.pending?<><output>{a.pending.kind==='cancel'?'Cancellation scheduled for '+dateLabel(a.end):'Scheduled '+a.pending.kind+' · '+dateLabel(a.end)}</output>
    {(a.pending.kind==='cancel'&&a.pending.note)&&<blockquote>{a.pending.note}</blockquote>}<Button variant="outline" onClick={()=>{update(undo);move('Reason')}}>{a.pending.kind==='cancel'?'Resume subscription':'Undo scheduled change'}</Button></>:
    stage==='Reason'?<><fieldset className="sub-reasons"><legend>Why are you considering cancellation?</legend>{(['Price','Low use','Missing feature','Other'] as Reason[]).map(r=><label className="sub-check" key={r}>
    <input type="radio" name="cancellation-reason" checked={reason===r} onChange={()=>setForm(s=>({...s,reason:r}))}/>{r}</label>)}</fieldset>
    {reason&&<label>Optional note<Textarea rows={2} value={note} onChange={e=>{const value=e.target.value;setForm(s=>({...s,note:value}))}}/></label>}<div className="sub-footer"><span>{a.plan} · {price(limits[a.plan][a.cadence])} / {a.cadence==='monthly'?'mo':'yr'}</span><Button className="sub-primary" disabled={!reason} onClick={()=>move(offer?'Offer':'Confirm')}>Continue</Button></div></>:
    stage==='Offer'?<><p>{offer}{reason==='Price'?' · '+price(limits[a.plan][a.cadence]/2):reason==='Low use'?' · resumes '+dateLabel(monthAfter(a.end,1)):''}</p>
    <div className="sub-actions"><Button variant="outline" onClick={()=>{if(reason==='Price'||reason==='Low use'){update(s=>schedule(s,reason==='Price'?{kind:'discount'}:{kind:'pause',months:1}));move('Reason')}else move('Retained')}}>Accept this option</Button><Button variant="outline" onClick={()=>move('Confirm')}>Continue cancellation</Button></div></>:
    stage==='Confirm'?<><p>{a.plan} access ends on {dateLabel(a.end)}. Saved files remain in your workspace.</p>{note&&<blockquote>{note}</blockquote>}
    <div className="sub-actions"><Button className="sub-primary" onClick={()=>{update(s=>schedule(s,{kind:'cancel',reason:reason??undefined,note:note.trim()}));move('Reason')}}>Confirm cancellation</Button><Button variant="outline" onClick={()=>move('Reason')}>Go back</Button></div></>:
    <><output>Feature request saved in this browser.</output><Button variant="outline" onClick={()=>move('Reason')}>Review subscription again</Button></>}
    <BillingDetails account={a} update={update}/></Panel>
}

export function PlanPicker(){
  const [a,update]=useAccount()
  const [plan,setPlan]=useState<Plan>('Collective'),[cadence,setCadence]=useState<Cadence>('monthly'),[review,setReview]=useState(false),[notice,setNotice]=useState('')
  const q=quote(a.plan,plan,a.cadence,cadence,a.start,a.end,a.now)
  return <Panel title="Compare studio plans"><p>Current plan · {a.plan}, {a.cadence}</p>
    <fieldset disabled={review||!!a.pending||a.status!=='Active'}><legend className="sub-sr">New plan</legend><label className="sub-cadence">Billing interval<NativeSelect value={cadence} onChange={e=>{setCadence(e.target.value as Cadence);setNotice('')}}><option>monthly</option><option>yearly</option></NativeSelect></label>
    <div className="sub-plan-choices">{plans.map(candidate=><label key={candidate} className="sub-plan-choice"><input type="radio" name="target-plan" checked={candidate===plan} onChange={()=>{setPlan(candidate);setNotice('')}}/>
    <span><strong>{candidate}</strong>{a.plan===candidate?' · current':''}<small>{limits[candidate].seats} seats · {limits[candidate].tokens.toLocaleString('en-US')} tokens</small></span><b>{price(limits[candidate][cadence])}</b>{(candidate===plan||candidate===a.plan)&&<span className="sub-usage"><progress aria-label={candidate+' token usage'} max={limits[candidate].tokens} value={Math.min(a.usage,limits[candidate].tokens)}/><small>{a.usage.toLocaleString('en-US')} / {limits[candidate].tokens.toLocaleString('en-US')}</small></span>}</label>)}</div></fieldset>
    {a.status!=='Active'?<output>{a.status} · resume your subscription to change plans.</output>:a.pending?<><output>{a.pending.kind==='plan'?a.pending.plan+' '+a.pending.cadence+' scheduled for '+dateLabel(a.end):'Scheduled '+a.pending.kind+' · '+dateLabel(a.end)}</output>
    <Button variant="outline" onClick={()=>{update(undo);setReview(false);setNotice('Scheduled plan change removed.')}}>Undo scheduled {a.pending.kind==='plan'?'plan':'change'}</Button></>:
    review?<><output>Due now {price(q.dueNow)} · next renewal {price(q.nextCharge)} · change effective {dateLabel(q.effective)}</output>
    <div className="sub-actions"><Button className="sub-primary" onClick={()=>{update(s=>schedule(s,{kind:'plan',plan,cadence}));setReview(false);setNotice('')}}>Confirm plan</Button><Button variant="outline" onClick={()=>setReview(false)}>Back to plans</Button></div></>:
    <Button className="sub-primary" disabled={a.plan===plan&&cadence===a.cadence} onClick={()=>setReview(true)}>Preview price change</Button>}
    {notice&&<output>{notice}</output>}<BillingDetails account={a} update={update}/></Panel>
}
