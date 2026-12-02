import {PdfDownload} from '../artifact-patterns/pdf-download'
import {useMemo,useRef,useState} from 'react'
import {usePlanningRecord} from '../planning/record'
import {downloadJson} from '../observability/surface'
import {Button} from '../ui/button'
import {Input} from '../ui/input'
import {price} from '../subscriptions/plans'
import {emptyLedger,importEvents,monthlyStatement,parseBillingFile,reconcile} from './usage-ledger'

export function useUsageBook() {
  const [ledger,update]=usePlanningRecord('billing.imported-usage.v1',emptyLedger)
  const [selected,setSelected]=useState('')
  const months=useMemo(()=>[...new Set(ledger.events.map(event=>event.day.slice(0,7)))].sort().reverse(),[ledger.events])
  const month=months.includes(selected) ? selected : months[0] ?? ''
  const statement=useMemo(()=>monthlyStatement(ledger,month),[ledger,month])
  return {ledger,update,months,month,setSelected,statement}
}
type Book=ReturnType<typeof useUsageBook>
export function UsageImport({book,onLoad}:{book:Book;onLoad?:()=>void}) {
  const [day,setDay]=useState(()=>new Date().toISOString().slice(0,10))
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const active=useRef(0)
  async function load(file?:File) {
    if (!file) return
    const ticket=++active.current
    setError('');setBusy(true)
    try {
      if (file.size>1024*1024) throw new Error('Choose a usage file of up to 1 MiB.')
      const events=await parseBillingFile(await file.text(),day)
      if (ticket!==active.current) return
      book.update(current=>importEvents(current,events))
      book.setSelected(events.map(event=>event.day.slice(0,7)).sort().at(-1)!)
      onLoad?.()
    } catch(e) {if (ticket===active.current) setError(e instanceof Error ? e.message : 'Could not import usage.')}
    finally {if (ticket===active.current) setBusy(false)}
  }
  return <details className="bill-import"><summary>Import usage records</summary><div>
    <label>Date for undated records<Input type="date" value={day} onChange={e=>setDay(e.target.value)}/></label>
    <label>SDK or Gateway usage file<Input type="file" accept=".json,.jsonl,.ndjson,application/json" onChange={e=>{const file=e.target.files?.[0];e.target.value='';void load(file)}}/></label>
    <small>Upload JSON or JSONL. Existing request IDs are counted once.</small>
    <p role="status">{busy?'Reading usage…':error||(book.ledger.action==='import'?book.ledger.message:'')}</p></div></details>
}
export function MonthSelect({book}:{book:Book}) {
  return <label className="bill-month">Usage month<select value={book.month} onChange={e=>book.setSelected(e.target.value)}>{book.months.map(month=><option key={month}>{month}</option>)}</select></label>
}
export function ImportedInvoice({book}:{book:Book}) {
  const [amount,setAmount]=useState('')
  const report=book.statement
  function groupAmount(group:typeof report.groups[number]) {
    return group.unpriced===group.records ? 'Unpriced' : 'USD '+(group.micros/1e6).toFixed(6)+(group.unpriced?' + unpriced':'')
  }
  return <div className="bill-card"><div className="bill-head"><h3>Usage statement</h3><MonthSelect book={book}/></div>
    <div className="bill-tally"><span>{report.unpriced?'Known charges':'Reported charges'}</span><strong>{price(report.cents)}</strong></div>
    <small>{report.events.length} records · {(report.input+report.output).toLocaleString('en-US')} tokens · {report.unpriced ? `${report.unpriced} unpriced` : report.reconciled?'Reconciled':'Awaiting reconciliation'}</small>
    <div className="bill-composition" aria-hidden="true">{report.groups.map((group,index)=><i key={group.model} data-swatch={index%4} style={{flex:group.micros}}/>)}</div>
    {report.groups.map((group,index)=><div data-swatch={index%4} className="bill-invoice-line" key={group.model}><span>{group.model}</span><small>{group.tokens.toLocaleString('en-US')} tokens</small><b>{groupAmount(group)}</b></div>)}
    <details><summary>Reconcile statement amount</summary><form className="bill-form" onSubmit={e=>{e.preventDefault();book.update(current=>reconcile(current,book.month,amount.trim()))}}><label>Statement total in USD<Input inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)} placeholder="0.00"/></label><Button type="submit" size="sm" variant="outline">Compare total</Button></form><small role="status">{book.ledger.action==='reconcile'?book.ledger.message:''}</small></details>
    <details className="bill-print"><summary>Printable statement</summary><PdfDownload filename={`usage-${book.month}.pdf`} title={`Studio usage statement · ${book.month}`} sections={[
      {heading:'Monthly usage',text:`${report.events.length} records · ${report.input.toLocaleString('en-US')} input and ${report.output.toLocaleString('en-US')} output tokens.`},
      {heading:report.unpriced?'Known charges':'Reported charges',text:`${price(report.cents)} USD · ${report.unpriced} unpriced records · ${report.reconciled?'Reconciled':'Unreconciled'}.`},
      {heading:'Model breakdown',text:report.groups.map(group=>`${group.model} · ${group.tokens.toLocaleString('en-US')} tokens · ${groupAmount(group)}`).join('\n')},
    ]}/></details>
    <Button size="sm" variant="outline" onClick={()=>downloadJson(`usage-${book.month}.json`,{currency:'USD',month:book.month,inputTokens:report.input,outputTokens:report.output,reportedMicros:report.micros,reportedCents:report.cents,unpricedRecords:report.unpriced,reconciled:report.reconciled,models:report.groups,results:report.events.map(e=>({id:e.id,day:e.day,model:e.model,inputTokens:e.input,outputTokens:e.output,totalCost:e.micros===null?undefined:e.micros/1e6}))})}>Download usage statement</Button>
  </div>
}
