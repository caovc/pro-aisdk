import {useState} from 'react'
import {usePlanningRecord} from '../planning/record'
import {Button} from '../ui/button'
import {Input} from '../ui/input'
import {Textarea} from '../ui/textarea'
import {DAY, dateLabel, sampleStart, trialClock} from './plans'
import {advanceTrial, newTrial, recoverTrial} from './ledger'
import {Panel} from './shared'

export function TrialBanner(){
  const [a,update]=usePlanningRecord('billing.trial.countdown.v1',newTrial())
  const [entered,setEntered]=useState<string|null>(null)
  const clock=trialClock(sampleStart,a.expires,a.now)
  const active=a.status==='Trial'
  return <Panel title="Studio trial"><div className={'sub-report'+(active&&!a.method&&clock.minutes<=2880?' sub-urgent':'')}>
    <div className="sub-meter" aria-hidden="true" style={{background:'conic-gradient(currentColor '+(clock.remaining*360)+'deg, var(--line) 0)'}}/>
    <div><strong>{active?clock.countdown+' remaining':a.status==='Studio'?'Studio plan started':'Trial ended'}</strong>
      <p>{active?(a.method?'A demo payment method is on file.':'Add a demo card by '+dateLabel(a.expires)+' to keep editing.'):(a.status==='Studio'?'Studio editing is available.':'Saved work is read-only.')}</p></div>
    {active&&<Button size="sm" variant="outline" onClick={()=>update(s=>s.status==='Trial'?{...s,method:!s.method}:s)}>{a.method?'Remove demo payment method':'Add demo payment method'}</Button>}
  </div><details><summary>Simulate elapsed time</summary><label>Elapsed trial minutes<Input type="number" min={Math.round((a.now-sampleStart)/60000)} max={20160} value={entered??Math.round((a.now-sampleStart)/60000)} onBlur={()=>setEntered(null)} onChange={e=>{const value=e.target.value;setEntered(value);const now=sampleStart+Math.min(20160,Math.max(0,Number(value)))*60000;if(now>a.now)update(s=>advanceTrial(s,now))}}/></label>
    <div className="sub-actions">{active&&<Button variant="outline" size="sm" onClick={()=>update(s=>advanceTrial(s,s.expires))}>Advance to trial end</Button>}
    {!active&&<Button variant="outline" size="sm" onClick={()=>update(()=>newTrial())}>Start a new trial example</Button>}</div></details></Panel>
}

export function TrialEnded(){
  const [a,update]=usePlanningRecord('billing.trial.recovery.v1',newTrial(true))
  const ended=a.status==='Ended'
  function send(){
    const id=crypto.randomUUID()
    update(s=>s.status==='Ended'||!s.draft.trim()?s:{...s,draft:'',messages:[...s.messages,{id,text:s.draft.trim()}]})
  }
  return <Panel title="Conversation after trial"><blockquote>Field report saved to the research notebook.</blockquote>
    {a.messages.map(m=><p key={m.id}>You · {m.text}</p>)}
    <label>Saved message<Textarea value={a.draft} onChange={e=>{const draft=e.target.value;update(s=>({...s,draft}))}}/></label>
    {ended?<><output>Trial ended · conversation saved.</output><div className="sub-actions"><Button className="sub-primary" onClick={()=>update(s=>recoverTrial(s,'Studio'))}>Keep Studio locally</Button>
    <Button variant="outline" disabled={a.extensionUsed} onClick={()=>update(s=>recoverTrial(s,'Trial'))}>Extend three days</Button>
    <Button variant="outline" onClick={()=>update(s=>recoverTrial(s,'Free'))}>Use Free plan</Button></div></>:<>
    <output>{a.status==='Trial'?'Trial extended until '+dateLabel(a.expires):a.status+' plan active'} · composer available</output>
    <div className="sub-actions"><Button className="sub-primary" disabled={!a.draft.trim()} onClick={send}>Send local message</Button>
    {a.status==='Trial'&&<Button variant="outline" onClick={()=>update(s=>advanceTrial(s,s.expires))}>Advance to extension end</Button>}</div></>}
    </Panel>
}
