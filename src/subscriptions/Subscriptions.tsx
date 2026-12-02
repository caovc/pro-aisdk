import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Textarea } from '../ui/textarea'
import {useState, type ReactNode} from 'react'
import {DAY, dateLabel, excess, limits, monthAfter, periodEnd, plans, price, quote, retention, sampleStart, trialClock,type Cadence,type Plan,type Reason} from './plans'
import './subscriptions.css'

function Panel({title,children}:{title:string;children:ReactNode}) {return <section className="sub-panel"><h3>{title}</h3>{children}</section>}
function PlanMenu({value,set,options=plans}:{value:Plan;set:(p:Plan)=>void;options?:Plan[]}) {
  return <label>Target plan<select aria-label="Target plan" value={value} onChange={e=>set(e.target.value as Plan)}>{options.map(p=><option key={p}>{p}</option>)}</select></label>
}

export function TrialBanner() {
  const [elapsed,setElapsed]=useState(10*1440),[method,setMethod]=useState(false)
  const clock=trialClock(sampleStart,sampleStart+14*DAY,sampleStart+elapsed*60000)
  return <Panel title="Studio trial">
    <div className={'sub-report'+(!method && clock.minutes>0 && clock.minutes<=2880?' sub-urgent':'')}><div><strong>{clock.minutes?clock.countdown+' remaining':method?'Studio plan started':'Trial ended'}</strong>
    <progress aria-label="Trial time remaining" max={1} value={clock.remaining}/>
    <p>{method?'A demo payment method is on file.':'The workspace becomes read-only when this trial ends.'}</p></div>
    <Button variant="outline" onClick={()=>setMethod(!method)}>{method?'Remove demo payment method':'Add demo payment method'}</Button></div><details><summary>Simulate elapsed time</summary><label>Elapsed trial minutes<Input type="number" min={0} max={20160} value={elapsed} onChange={e=>setElapsed(Math.min(20160,Math.max(0,Number(e.target.value))))}/></label></details></Panel>
}
export function TrialEnded() {
  const [draft,setDraft]=useState('Can we reopen the field report?'),[state,setState]=useState<'Ended'|'Extended'|'Free'|'Studio'>('Ended'),[sent,setSent]=useState<string[]>([])
  return <Panel title="Conversation after trial"><blockquote>Field report saved to the research notebook.</blockquote>
    {sent.map((d,i)=><p key={i}>You · {d}</p>)}
    <label>Saved message<Textarea value={draft} onChange={e=>setDraft(e.target.value)}/></label>
    {state==='Ended'?<><output>Trial ended · conversation saved.</output><div className="sub-actions"><Button variant="outline" className="sub-primary" onClick={()=>setState('Studio')}>Keep Studio locally</Button><Button variant="outline" onClick={()=>setState('Extended')}>Extend three days</Button><Button variant="outline" onClick={()=>setState('Free')}>Use Free plan</Button></div></>:
      <><output>{state==='Extended'?'Trial extended until '+dateLabel(periodEnd+3*DAY):state+' plan active'} · composer available</output>
      <Button variant="outline" disabled={!draft.trim()} onClick={()=>{setSent([...sent,draft.trim()]);setDraft('')}}>Send local message</Button></>}
    </Panel>
}
export function SubscriptionStatus() {
  const [stage,setStage]=useState<'Active'|'Review pause'|'Review cancel'|'Pause scheduled'|'Cancellation scheduled'>('Active'),[months,setMonths]=useState(1)
  const review=stage.startsWith('Review'),pause=stage.includes('pause')||stage.startsWith('Pause')
  return <Panel title="Studio subscription"><output>{stage}</output>
    <p>{stage==='Active'?'Monthly renewal on '+dateLabel(periodEnd):pause?'Billing stops on '+dateLabel(periodEnd)+' and resumes on '+dateLabel(monthAfter(periodEnd,months))+'.':'Paid access ends on '+dateLabel(periodEnd)+'.'}</p>
    {stage==='Active'?<div className="sub-actions"><Button variant="outline" onClick={()=>setStage('Review pause')}>Pause plan</Button><Button variant="outline" onClick={()=>setStage('Review cancel')}>Cancel plan</Button></div>:
    review?<>{pause && <label>Pause duration<select aria-label="Pause duration" value={months} onChange={e=>setMonths(Number(e.target.value))}>{[1,2,3].map(n=><option value={n} key={n}>{n} {n===1?'month':'months'}</option>)}</select></label>}
      <div className="sub-actions"><Button variant="outline" className="sub-primary" onClick={()=>setStage(pause?'Pause scheduled':'Cancellation scheduled')}>Confirm schedule</Button><Button variant="outline" onClick={()=>setStage('Active')}>Keep current subscription</Button></div></>:
      <Button variant="outline" onClick={()=>setStage('Active')}>Undo scheduled change</Button>}</Panel>
}
export function DowngradeImpact() {
  const members=['Lee','Ari','Jo','Ira','Dara']
  const [plan,setPlan]=useState<Plan>('Studio'),[keep,setKeep]=useState<string[]>(['Lee','Ari','Jo']),[step,setStep]=useState<'Choose'|'Review'|'Scheduled'>('Choose')
  const impact=excess(plan,members.length,92000)
  return <Panel title="Downgrade assessment">{step==='Choose'?<>
    <PlanMenu value={plan} set={p=>{setPlan(p);setKeep(members.slice(0,limits[p].seats))}} options={['Free','Studio']}/>
    <dl className="sub-limits"><div><dt>Available seats</dt><dd>{members.length} → {limits[plan].seats}</dd></div><div><dt>Monthly token allowance</dt><dd>{limits[plan].tokens.toLocaleString('en-US')}</dd></div></dl><p>At least {impact.seats} members lose editing access. Token usage exceeds the new limit by {impact.tokens.toLocaleString('en-US')}.</p>
    <fieldset><legend>Retain up to {limits[plan].seats} seats</legend>{members.map(m=><label className="sub-check" key={m}><input type="checkbox" checked={keep.includes(m)} disabled={m==='Lee'||(!keep.includes(m)&&keep.length>=limits[plan].seats)} onChange={e=>setKeep(e.target.checked?[...keep,m]:keep.filter(v=>v!==m))}/>{m}{m==='Lee'?' · owner':''}</label>)}</fieldset>
    <Button variant="outline" className="sub-primary" onClick={()=>setStep('Review')}>Review downgrade</Button></>:<>
    <output>{step==='Scheduled'?'Downgrade scheduled':'Review access changes'} · {plan} · {price(limits[plan].monthly)} per month from {dateLabel(periodEnd)}</output>
    <p>Editing seats retained by {keep.join(', ')}. Saved documents remain readable.</p>
    {step==='Review'?<div className="sub-actions"><Button variant="outline" className="sub-primary" onClick={()=>setStep('Scheduled')}>Confirm access changes</Button><Button variant="outline" onClick={()=>setStep('Choose')}>Revise selection</Button></div>:<Button variant="outline" onClick={()=>setStep('Choose')}>Undo downgrade</Button>}</>}</Panel>
}
export function CancelFlow() {
  const [stage,setStage]=useState<'Reason'|'Offer'|'Confirm'|'Cancelled'|'Retained'>('Reason'),[reason,setReason]=useState<Reason>('Price'),[note,setNote]=useState('')
  const offer=retention(reason)
  return <Panel title="Cancellation review">{stage==='Reason'?<>
    <fieldset className="sub-reasons"><legend>Why are you considering cancellation?</legend>{(['Price','Low use','Missing feature','Other'] as Reason[]).map(r=><label className="sub-check" key={r}><input type="radio" name="cancellation-reason" checked={reason===r} onChange={()=>setReason(r)}/>{r}</label>)}</fieldset>
    <label>Optional note<Textarea value={note} onChange={e=>setNote(e.target.value)}/></label><Button variant="outline" className="sub-primary" onClick={()=>setStage(offer?'Offer':'Confirm')}>Continue</Button></>:
    stage==='Offer'?<><p>{offer}{reason==='Price'?' · '+price(limits.Studio.monthly/2):reason==='Low use'?' · resumes '+dateLabel(monthAfter(periodEnd,1)):''}</p>
      <div className="sub-actions"><Button variant="outline" onClick={()=>setStage('Retained')}>Accept this option</Button><Button variant="outline" onClick={()=>setStage('Confirm')}>Continue cancellation</Button></div></>:
    stage==='Confirm'?<><p>Studio access ends on {dateLabel(periodEnd)}. Saved files remain in your workspace.</p>{note && <blockquote>{note}</blockquote>}<div className="sub-actions"><Button variant="outline" onClick={()=>setStage('Cancelled')}>Confirm cancellation</Button><Button variant="outline" onClick={()=>setStage('Reason')}>Go back</Button></div></>:
    <><output>{stage==='Cancelled'?'Cancellation scheduled for '+dateLabel(periodEnd):'Recorded locally · '+offer}</output>
      <Button variant="outline" onClick={()=>setStage('Reason')}>{stage==='Cancelled'?'Resume subscription':'Review subscription again'}</Button></>}</Panel>
}
export function PlanPicker() {
  const [current,setCurrent]=useState<Plan>('Studio'),[plan,setPlan]=useState<Plan>('Collective'),[cadence,setCadence]=useState<Cadence>('monthly'),[review,setReview]=useState(false),[pending,setPending]=useState(false),[notice,setNotice]=useState('')
  const now=sampleStart+14*DAY
  const preview=quote(current,plan,'monthly',cadence,sampleStart,periodEnd,now)
  return <Panel title="Compare studio plans"><p>Current plan · {current}, monthly</p>
    <fieldset disabled={review||pending}><legend>New plan</legend>
    <label>Billing interval<select aria-label="Billing interval" value={cadence} onChange={e=>{setCadence(e.target.value as Cadence);setNotice('')}}><option>monthly</option><option>yearly</option></select></label>
    <div className="sub-plan-choices">{plans.map(candidate=><label key={candidate} className="sub-plan-choice"><input type="radio" name="target-plan" checked={candidate===plan} onChange={()=>{setPlan(candidate);setNotice('')}}/><span><strong>{candidate}</strong>{current===candidate?' · current':''}<small>{limits[candidate].seats} seats · {limits[candidate].tokens.toLocaleString('en-US')} tokens</small></span><b>{price(limits[candidate][cadence])}</b></label>)}</div></fieldset>
    <p>{price(limits[plan][cadence])} / {cadence==='monthly'?'month':'year'} · 3 of {limits[plan].seats} seats · 58,000 of {limits[plan].tokens.toLocaleString('en-US')} tokens</p>
    {review?<><output>Due now {price(preview.dueNow)} · next renewal {price(preview.nextCharge)} · change effective {dateLabel(preview.effective)}</output>
      <div className="sub-actions"><Button variant="outline" className="sub-primary" onClick={()=>{if(preview.immediate){setCurrent(plan);setNotice('Plan changed locally.')}else{setPending(true);setNotice('Plan change scheduled for '+dateLabel(periodEnd)+'.')}setReview(false)}}>Confirm plan</Button><Button variant="outline" onClick={()=>setReview(false)}>Back to plans</Button></div></>:
      pending?<Button variant="outline" onClick={()=>{setPending(false);setNotice('Scheduled plan change removed.')}}>Undo scheduled plan</Button>:<Button variant="outline" className="sub-primary" disabled={current===plan&&cadence==='monthly'} onClick={()=>setReview(true)}>Preview price change</Button>}
    {notice && <output>{notice}</output>}</Panel>
}
