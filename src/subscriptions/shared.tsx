import {useState, type ReactNode} from 'react'
import {usePlanningRecord} from '../planning/record'
import {Button} from '../ui/button'
import {Input} from '../ui/input'
import {advance, newAccount, type Account} from './ledger'
import {dateLabel, price} from './plans'

export function Panel({title,children}:{title:string;children:ReactNode}) {
  return <section className="sub-panel"><h3><span className="sub-mark" aria-hidden="true">◇</span>{title}</h3>{children}</section>
}
export function useAccount(team=false){
  return usePlanningRecord(team?'billing.team.v1':'billing.studio.v1',newAccount(team))
}
type Update=(change:(a:Account)=>Account)=>void
export function BillingDetails({account,update}:{account:Account;update:Update}){
  const [date,setDate]=useState('')
  const iso=(time:number)=>new Date(time).toISOString().slice(0,10)
  const today=iso(account.now)
  const boundary=account.status==='Paused'?account.resumes:account.status==='Active'?account.end:null
  return <details className="sub-details"><summary>Billing calendar and activity</summary>
    <p>{dateLabel(account.now)} UTC · {account.status} · {account.plan} {account.cadence}</p>
    <label>Advance billing date<Input type="date" min={today} max="2040-01-01" value={date||today} onChange={e=>setDate(e.target.value)}/></label>
    <div className="sub-actions"><Button variant="outline" size="sm" disabled={date<=today||date>'2040-01-01'} onClick={()=>update(a=>advance(a,Date.parse(date+'T00:00:00Z')))}>Apply date</Button>
    {boundary!==null && iso(boundary)<='2040-01-01' && <Button variant="outline" size="sm" onClick={()=>update(a=>advance(a,boundary))}>Advance to {dateLabel(boundary)}</Button>}</div>
    {!!account.receipts.length && <ol className="sub-activity" aria-label="Local billing activity">{[...account.receipts].reverse().map((r,i)=><li key={i}><time>{dateLabel(r.time)}</time> <span>{r.label}{r.note&&<small className="sub-receipt-note">{r.note}</small>}</span> {r.cents!==undefined&&<b>{price(r.cents)}</b>}</li>)}</ol>}
  </details>
}
