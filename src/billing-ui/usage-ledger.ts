import {readUsageReceipt} from '../recordings/receipt.ts'

export interface BillingEvent {id:string; day:string; model:string; input:number; output:number; micros:number|null}
export interface AccountLedger { events:BillingEvent[]; checked:Record<string,{count:number; micros:number}>; message:string; action?:'import'|'reconcile' }
export const emptyLedger:AccountLedger = {events:[],checked:{},message:''}
const maxEvents = 2000
const safeDay = (day:string) => /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0,10) === day
function reportingDay(value:unknown, fallback:string) {
  if (value === undefined || value === null) value = fallback
  if (typeof value !== 'string' || !safeDay(value.slice(0,10))) throw new Error('Use an ISO date or timestamp for every row.')
  if (value.length === 10) return value
  if (!/^\d{4}-\d\d-\d\dT.+(Z|[+-]\d\d:\d\d)$/i.test(value) || !Number.isFinite(Date.parse(value))) throw new Error('Timestamps must include a time zone.')
  return new Date(value).toISOString().slice(0,10)
}
export async function parseBillingFile(text:string, fallbackDay:string):Promise<BillingEvent[]> {
  const source = text.trim()
  let value:unknown
  try { value=JSON.parse(source) }
  catch { try { value=source.split(/\r?\n/).filter(line=>line.trim()).map(line=>JSON.parse(line)) } catch { throw new Error('Choose JSON or newline-delimited JSON usage records.') } }
  const records=Array.isArray(value) ? value : (value && typeof value === 'object' && 'results' in value && Array.isArray(value.results)) ? value.results : [value]
  if (!records.length || records.length>maxEvents) throw new Error(`Import 1–${maxEvents} usage records at a time.`)
  const occurrences=new Map<string,number>()
  return Promise.all(records.map(async (raw,index)=>{
    try {
      if (!raw || typeof raw!=='object' || Array.isArray(raw)) throw new Error('Expected a usage object.')
      if (raw.currency !== undefined && raw.currency !== 'USD') throw new Error('Only USD charges are supported.')
      const receipt=readUsageReceipt(raw)
      const reportedAt=raw.response?.timestamp ?? raw.timestamp ?? raw.hour ?? raw.day ?? fallbackDay
      const day=reportingDay(reportedAt, fallbackDay)
      const micros=receipt.totalCost===null ? null : Math.round(receipt.totalCost*1e6)
      if (receipt.inputTokens+receipt.outputTokens>1e10 || (micros!==null && micros>1e12)) throw new Error('The usage count or charge exceeds the import range.')
      const fields={day,model:receipt.model,input:receipt.inputTokens,output:receipt.outputTokens,micros}
      let id=raw.response?.id ?? raw.id
      if (id!==undefined && (typeof id!=='string' || !id.trim() || id.length>200)) throw new Error('Use a nonempty request ID of up to 200 characters.')
      if (id===undefined) {
        const canonical=JSON.stringify([new Date(reportedAt).toISOString(),receipt.model,receipt.inputTokens,receipt.outputTokens,micros,raw.provider ?? '',raw.tag ?? '',raw.userId ?? '',raw.credentialType ?? ''])
        const ordinal=occurrences.get(canonical) ?? 0
        occurrences.set(canonical,ordinal+1)
        const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical))
        id='row-'+Array.from(new Uint8Array(hash),byte=>byte.toString(16).padStart(2,'0')).join('')+'-'+(ordinal+1)
      }
      return {id,...fields}
    } catch(error) {throw new Error(`Row ${index+1}: ${error instanceof Error ? error.message : 'Invalid record.'}`)}
  }))
}
export function importEvents(ledger:AccountLedger, batch:BillingEvent[]):AccountLedger {
  const all=new Map(ledger.events.map(event=>[event.id,event]))
  let added=0, updated=0
  for (const event of batch) {
    const previous=all.get(event.id)
    if (!previous) {all.set(event.id,event);added++;continue}
    if (previous.day!==event.day || previous.model!==event.model || previous.input!==event.input || previous.output!==event.output ||
      (previous.micros!==null && event.micros!==null && previous.micros!==event.micros)) return {...ledger,action:'import',message:`Conflicting usage for ${event.id}. No records added.`}
    if (previous.micros===null && event.micros!==null) {all.set(event.id,event);updated++}
  }
  if (all.size>maxEvents) return {...ledger,action:'import',message:`The local ledger holds up to ${maxEvents} records. No records added.`}
  return {...ledger,action:'import',events:[...all.values()],message:`Added ${added} · updated ${updated} · already recorded ${batch.length-added-updated}`}
}
export function monthlyStatement(ledger:AccountLedger,month:string) {
  const events=ledger.events.filter(event=>event.day.startsWith(month+'-')).sort((a,b)=>a.day.localeCompare(b.day)||a.id.localeCompare(b.id))
  const groups=new Map<string,{model:string;tokens:number;micros:number;unpriced:number;records:number}>()
  let input=0,output=0,micros=0,unpriced=0
  for (const event of events) {
    const group=groups.get(event.model) ?? {model:event.model,tokens:0,micros:0,unpriced:0,records:0}
    group.records++;group.tokens+=event.input+event.output;group.micros+=event.micros ?? 0;group.unpriced+=Number(event.micros===null);groups.set(event.model,group)
    input+=event.input;output+=event.output;micros+=event.micros ?? 0;unpriced+=Number(event.micros===null)
  }
  const checked=ledger.checked[month]
  return {month,events,groups:[...groups.values()].sort((a,b)=>b.micros-a.micros||a.model.localeCompare(b.model)),input,output,micros,unpriced,
    cents:Math.floor((micros+5000)/10000),reconciled:!!checked && !unpriced && checked.count===events.length && checked.micros===micros}
}
export function reconcile(ledger:AccountLedger,month:string,amount:string):AccountLedger {
  if (!/^\d{1,13}(\.\d{1,2})?$/.test(amount)) return {...ledger,action:'reconcile',message:'Enter a USD amount with up to two decimal places.'}
  const report=monthlyStatement(ledger,month)
  if (!report.events.length || report.unpriced) return {...ledger,action:'reconcile',message:'Every usage record needs a reported charge before reconciliation.'}
  const [dollars,fraction='']=amount.split('.')
  if (report.cents!==Number(dollars)*100+Number(fraction.padEnd(2,'0'))) return {...ledger,action:'reconcile',message:'Statement amount does not match the imported charges.'}
  return {...ledger,action:'reconcile',checked:{...ledger.checked,[month]:{count:report.events.length,micros:report.micros}},message:'Statement amount reconciled.'}
}
