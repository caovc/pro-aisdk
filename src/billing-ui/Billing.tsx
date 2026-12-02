import { downloadJson } from '../observability/surface'
import { usePlanningRecord } from '../planning/record'
import { ImportedInvoice, MonthSelect, UsageImport, useUsageBook } from './UsageBooks'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Textarea } from '../ui/textarea'
import {useEffect, useId, useRef, useState} from 'react'
import type {ReactNode} from 'react'
import {dateLabel, limits, periodEnd, price} from '../subscriptions/plans'
import type {Cadence} from '../subscriptions/plans'
import {allowance, checkout, extra, figures, invoiceLabels, invoiceTotal, meter, scenarios} from './model'
import type {Invoice, Scenario} from './model'
import './billing.css'

function Switch<T extends string>({values, current, onChange, label}: {values: readonly T[]; current:T|null; onChange:(value:T)=>void; label:string}) {
  return <div className="bill-switch" role="group" aria-label={label}>{values.map(value =>
    <Button variant="ghost" type="button" key={value} aria-pressed={current === value} onClick={()=>onChange(value)}>{value}</Button>)}</div>
}
function CadenceSwitch({value, onChange}: {value:Cadence; onChange:(value:Cadence)=>void}) {
  return <Switch label="Billing period" values={['monthly','yearly']} current={value} onChange={onChange}/>
}
function Row({label,children}: {label:ReactNode;children:ReactNode}) {
  return <div className="bill-row"><span>{label}</span><strong>{children}</strong></div>
}
function SeatStepper({seats,setSeats}: {seats:number;setSeats:(n:number)=>void}) {
  const [draft, setDraft] = useState(String(seats))
  useEffect(()=>setDraft(String(seats)),[seats])
  function change(n:number) {const value=Math.min(50, Math.max(1, Math.trunc(n)));setDraft(String(value));setSeats(value)}
  return <span className="bill-seats"><Button variant="ghost" type="button" aria-label="Remove seat" disabled={seats===1} onClick={()=>change(seats-1)}>−</Button>
    <Input aria-label="Seats" type="number" min={1} max={50} value={draft} onChange={e=>{
      setDraft(e.target.value);const n=e.target.valueAsNumber;if(Number.isInteger(n)&&n>=1&&n<=50)setSeats(n)
    }} onBlur={()=>change(Number(draft)||1)}/><span>seats</span>
    <Button variant="ghost" type="button" aria-label="Add seat" disabled={seats===50} onClick={()=>change(seats+1)}>+</Button></span>
}
export function CheckoutSummary() {
  const [scenario,setScenario]=useState<Scenario>('Add seats')
  const [cadence,setCadence]=useState<Cadence>('monthly')
  const [seats,setSeats]=useState(3)
  const [code,setCode]=useState('')
  const [promo,setPromo]=useState(false)
  const [promoError,setPromoError]=useState('')
  const [method,setMethod]=useState('Studio credit')
  const [chooseMethod,setChooseMethod]=useState(false)
  const [confirmed,setConfirmed]=useState(false)
  const [saved,save]=usePlanningRecord<{id:string;scenario:Scenario;cadence:Cadence;seats:number;promo:boolean;method:string;quote:ReturnType<typeof checkout>;at:string}[]>('billing.checkout-quotes.v1',[])
  const q=checkout(scenario,cadence,seats,promo)
  function review(){
    const row={id:crypto.randomUUID(),scenario,cadence,seats:q.units,promo,method,quote:q,at:new Date().toISOString()}
    save(all=>[row,...all.filter(v=>v.id!==row.id)].slice(0,20));setConfirmed(true)
  }
  function edit<T,>(setter:(v:T)=>void) {return (value:T)=>{setConfirmed(false);setter(value)}}
  return <section className="bill-ui" aria-label="Checkout summary">
    <Switch label="Checkout scenario" values={scenarios} current={scenario} onChange={edit(setScenario)}/>
    <div className="bill-card"><div className="bill-head"><h3>Studio checkout</h3><CadenceSwitch value={cadence} onChange={edit(setCadence)}/></div>
      <Row label={<>{scenario === 'Flat rate' ? 'Flat studio license' : <SeatStepper seats={seats} setSeats={edit(setSeats)}/>} <small>× {price(q.unitPrice)}</small></>}>{price(q.subtotal)}</Row>
      {q.credit>0 && <Row label="Unused plan credit"><span className="bill-credit">−{price(q.credit)}</span></Row>}
      {promo && <Row label="Studio promotion · 15%">−{price(q.discount)}</Row>}
      <Row label="Sample tax · 7.5%">{price(q.tax)}</Row>
      {scenario==='Start trial' && <Row label="Deferred until trial ends">−{price(q.subtotal - q.discount + q.tax)}</Row>}
      <div className="bill-tally"><span>Due today</span><strong>{price(q.due)}</strong></div>
      <p className="bill-muted">From {dateLabel(q.renewal)}, {price(scenario==='Start trial'?q.subtotal-q.discount+q.tax:q.recurring)} per {cadence==='monthly'?'month':'year'}{scenario==='Start trial' && promo ? ' for the first cycle' : ''}. Estimated usage adds {price(q.units * 180)} per month.</p>
      <div className="bill-row"><span>{method}</span><Button variant="outline" onClick={()=>setChooseMethod(v=>!v)}>{chooseMethod?'Close methods':'Change method'}</Button></div>
      {chooseMethod && <label>Sample payment method<select value={method} onChange={e=>{edit(setMethod)(e.target.value);setChooseMethod(false)}}><option>Studio credit</option><option>Workshop account</option></select></label>}
      <div className="bill-checkout-footer"><details><summary>Promotion code</summary><form className="bill-form" onSubmit={e=>{e.preventDefault(); const valid=code.trim().toUpperCase()==='STUDIO15';edit(setPromo)(valid);setPromoError(valid?'Applied to the first cycle.':'Use STUDIO15 to try a 15% first-cycle discount.')}}><label>Code<Input value={code} placeholder="STUDIO15" onChange={e=>setCode(e.target.value)}/></label><Button type="submit">Apply</Button></form><small role="status">{promoError}</small></details>
      <Button variant="outline" className="bill-primary" disabled={confirmed} onClick={review}>Review checkout</Button></div>
      {confirmed && <output>Local estimate ready · {q.units} {scenario==='Flat rate'?'license':'seat(s)'} · {price(q.due)} due today. No payment collected.</output>}
      {saved.length>0 && <details className="bill-quotes"><summary>Saved checkout estimates ({saved.length})</summary>{saved.map(row=><div className="bill-row" key={row.id}><span>{row.scenario} · {row.cadence} · {price(row.quote.due)}</span><Button size="xs" variant="ghost" onClick={()=>downloadJson(`estimate-${row.id.slice(0,8)}.json`,{...row,currency:'USD',moneyUnit:'cent'})}>Download estimate</Button></div>)}</details>}
    </div></section>
}

export function UpgradePaywall() {
  const [account,updateAccount]=usePlanningRecord('billing.feature-preview.v1',{enabled:false,question:'Trace the sources for the next print run.',completed:false,cadence:'yearly' as Cadence,seats:2})
  const [visible,setOpen]=useState<boolean|null>(null)
  const {enabled,cadence,seats,question,completed}=account
  const open=visible ?? !enabled
  const book=useUsageBook()
  const lastMonth=book.months[0]
  const recent=lastMonth ? book.statement : null
  const used=recent ? recent.input+recent.output : 18000
  const launch=useRef<HTMLButtonElement>(null)
  const close=useRef<HTMLButtonElement>(null)
  const titleId=useId()
  function dismiss(){setOpen(false);requestAnimationFrame(()=>launch.current?.focus())}
  function request(){if(enabled){updateAccount(a=>a.enabled?{...a,completed:true}:a);return}setOpen(true);requestAnimationFrame(()=>close.current?.focus())}
  return <section className="bill-ui bill-stage" aria-label="Feature access"><div className="bill-background" inert={open}>
    <label>Research brief<Textarea value={question} onChange={e=>{const question=e.target.value;updateAccount(a=>({...a,question,completed:false}))}}/></label>
    <Button variant="outline" ref={launch} disabled={!question.trim()} onClick={request}>Run source review</Button>
    {completed && <output>Local review queued for “{question}”.</output>}
    {enabled && <Button variant="outline" onClick={()=>{updateAccount(a=>({...a,enabled:false,completed:false}));setOpen(true)}}>Restore feature gate</Button>}
    </div>{open && <div className="bill-veil"><div className="bill-dialog" role="dialog" aria-labelledby={titleId} onKeyDown={e=>{if(e.key==='Escape')dismiss()}}>
      <div className="bill-head"><span className="bill-mark" aria-hidden="true">✧</span><Button variant="ghost" ref={close} aria-label="Close offer" onClick={dismiss}>×</Button></div>
      <h3 id={titleId}>Source review with Studio</h3><p>Check citations across a shared collection and keep the report with your brief.</p>
      <div className="bill-head"><strong>Studio</strong><CadenceSwitch value={cadence} onChange={cadence=>updateAccount(a=>({...a,cadence}))}/></div>
      <div className="bill-price">{price(limits.Studio[cadence]*seats/(cadence==='yearly'?12:1))}<small> / month</small></div>
      <SeatStepper seats={seats} setSeats={seats=>updateAccount(a=>({...a,seats}))}/>
      <ul><li>Review multi-document citations</li><li>Share source notes with your studio</li><li>Export a reference list</li></ul>
      <label>{recent ? recent.month : 'Last cycle'} · {used.toLocaleString('en-US')} of {allowance.toLocaleString('en-US')} tokens<progress max={allowance} value={Math.min(used,allowance)}/></label>
      <Button variant="outline" className="bill-primary" onClick={()=>{updateAccount(a=>({...a,enabled:true}));dismiss()}}>Preview access</Button><small>{price(limits.Studio[cadence]*seats)} billed {cadence} · local simulation</small>
    </div></div>}</section>
}

const states=['Paid','Due','Failed'] as const
type State=typeof states[number]
function saveInvoice(invoice:Invoice,status:State) {
  const lines=[invoice.number+' · '+invoice.month+' 2026',status,...invoice.groups.map((c,i)=>invoiceLabels[i]+' '+price(c)),'Credit −'+price(invoice.credit),'Total '+price(invoiceTotal(invoice))]
  const url=URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/plain;charset=utf-8'}))
  const anchor=document.createElement('a');anchor.href=url;anchor.download=invoice.number+'.txt';anchor.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
}
export function InvoiceHistory() {
  const [sample,setSample]=usePlanningRecord<{scenario:State;settled:string[]}>('billing.sample-invoices.v1',{scenario:'Paid',settled:[]})
  const {scenario:state,settled}=sample
  const [open,setOpen]=useState<string|null|undefined>(undefined)
  const book=useUsageBook()
  const [source,setSource]=useState<'sample'|'usage'|null>(null)
  const imported=book.months.length>0 && source!=='sample'
  const outstanding=(invoice:Invoice):State=>{
    if(settled.includes(invoice.number))return 'Paid'
    if(state==='Failed' && invoice===figures[1])return 'Failed'
    if(state!=='Paid' && invoice===figures[0])return 'Due'
    return 'Paid'
  }
  const rank={Failed:0,Due:1,Paid:2}
  const displayed=[...figures].sort((a,b)=>rank[outstanding(a)]-rank[outstanding(b)])
  const attention=displayed.filter(invoice=>outstanding(invoice)!=='Paid')
  function showScenario(value:State){
    setSource('sample');setSample(()=>({scenario:value,settled:[]}));setOpen(figures[value==='Failed'?1:0].number)
  }
  return <section className="bill-ui" aria-label="Invoice history"><div className="bill-sources"><Switch label="Latest invoice state" values={states} current={imported?null:state} onChange={showScenario}/>{book.months.length>0&&<Button size="sm" variant="ghost" aria-pressed={imported} onClick={()=>setSource('usage')}>Imported usage</Button>}</div>
    {imported ? <ImportedInvoice book={book}/> :
    <div className="bill-card"><small>Studio invoices</small><h3>{attention.length===0?'All invoices settled':outstanding(displayed[0])==='Failed'?'Payment needs attention':'One invoice due'}</h3>
    <p className="bill-muted">{attention.length===0?'November usage includes three studio services.':attention.length+' outstanding · '+price(attention.reduce((sum,invoice)=>sum+invoiceTotal(invoice),0))}</p>
    {displayed.map(invoice=>{const active=(open===undefined?figures[state==='Failed'?1:0].number:open)===invoice.number,status=outstanding(invoice),total=invoiceTotal(invoice),gross=total+invoice.credit
      return <div className="bill-invoice" key={invoice.number}>
        <div className="bill-invoice-bar"><Button variant="outline" aria-expanded={active} onClick={()=>setOpen(active?null:invoice.number)}><span aria-hidden="true">{active?'▾':'▸'} </span>{invoice.month} 2026 <b>{price(total)}</b></Button>
          <Button variant="ghost" aria-label={'Download invoice '+invoice.number} onClick={()=>saveInvoice(invoice,status)}>↓</Button></div>
        {active && <div className="bill-detail"><div className="bill-head"><small>{invoice.number}</small><small>{status}</small></div>
          <div className="bill-composition" aria-hidden="true">{invoice.groups.map((c,j)=><i key={j} data-swatch={j%4} style={{flex:c}}/>)}</div>
          {invoice.groups.map((c,j)=><div className="bill-invoice-line" key={j} data-swatch={j%4}><span>{invoiceLabels[j]}</span><small>{Math.round(c/gross*100)}%</small><b>{price(c)}</b></div>)}
          <Row label="Gross usage">{price(gross)}</Row><Row label="Included credit">−{price(invoice.credit)}</Row>
          {status!=='Paid' && <Button variant="outline" onClick={()=>setSample(v=>v.settled.includes(invoice.number)?v:{...v,settled:[...v.settled,invoice.number]})}>{status==='Failed'?'Simulate successful retry':'Mark settled locally'}</Button>}
        </div>}</div>})}</div>}<UsageImport book={book} onLoad={()=>setSource('usage')}/></section>
}

const meterSamples={'On track':32000,'Near limit':70000,'On credits':89000,'Credits exhausted':100000}
const count=(n:number)=>n.toLocaleString('en-US')
export function UsageMeter() {
  const [sampleTotal,setTotal]=useState(70000)
  const book=useUsageBook()
  const [source,setSource]=useState<'sample'|'usage'|null>(null)
  const imported=book.months.length>0 && source!=='sample'
  const total=imported ? book.statement.input+book.statement.output : sampleTotal
  const reset=imported ? new Date(book.month+'-01T00:00:00Z') : new Date(periodEnd)
  if(imported)reset.setUTCMonth(reset.getUTCMonth()+1)
  const [expanded,setExpanded]=useState(false)
  const limit=expanded?limits.Collective.tokens:allowance
  const m=meter(total,limit)
  const credits=total>=limit
  return <section className="bill-ui" aria-label="Usage meter"><Switch label="Usage scenario" values={Object.keys(meterSamples) as (keyof typeof meterSamples)[]} current={imported?null:m.status as keyof typeof meterSamples} onChange={v=>{setSource('sample');setExpanded(false);setTotal(meterSamples[v])}}/>
    {book.months.length>0 && <div className="bill-head bill-ledger-select"><Button size="sm" variant="ghost" aria-pressed={imported} onClick={()=>setSource('usage')}>Imported usage</Button>{imported && <MonthSelect book={book}/>}</div>}

    <div className={'bill-card bill-meter '+(credits?'is-credit':m.status==='Near limit'?'is-near':'')}><div className="bill-head"><h3>{credits?'Usage credits':'Token usage'}</h3><small>{expanded?'Collective':'Studio'}</small></div>
      <div className="bill-meter-value"><strong>{count(credits?Math.min(m.credits,extra):total)}</strong><small> / {count(credits?extra:limit)} tokens</small><b>{credits?Math.min(100,Math.round(m.credits/extra*100)):m.percent}%</b></div>
      <progress aria-label={credits?'Credits used':'Plan tokens used'} max={credits?extra:limit} value={credits?m.credits:m.base}/>
      <div className="bill-head"><span><b>{count(m.remaining)} left</b> · Resets {dateLabel(reset.getTime())}</span>
      <Button variant="outline" className="bill-upgrade" disabled={expanded} onClick={()=>setExpanded(true)}>{expanded?'Plan expanded':'Preview upgrade'}</Button></div>
      {imported && <small>{book.statement.events.length} imported records · {count(total)} tokens{total>limit+extra?` · ${count(total-limit-extra)} over allowance and credits`:''}</small>}
    </div><div className="bill-footer">{!imported && <Button variant="outline" disabled={m.status==='Credits exhausted'} onClick={()=>setTotal(v=>Math.min(limit+extra,v+10000))}>Simulate 10,000-token run</Button>}<small role="status">{m.status}</small></div>
    <UsageImport book={book} onLoad={()=>setSource('usage')}/>
  </section>
}
