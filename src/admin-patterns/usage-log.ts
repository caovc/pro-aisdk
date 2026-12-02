import type { LanguageModelUsage } from 'ai'
import { quote, type Rate } from '../observability/estimate.ts'
import { readUsageReceipt } from '../recordings/receipt.ts'

const dayMs = 86_400_000
export const dimensions = { Members: 'member', Keys: 'key', Models: 'model' } as const
export type Dimension = 'member' | 'key' | 'model' | 'feature'
export interface UsageEvent { day: number; member: string; key: string; model: string; feature: string; usd: number }
export interface UsageLog { day: number; members: string[]; paidSeats: number; events: UsageEvent[] }

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
function name(value: unknown): string {
  if (typeof value !== 'string' || !value.trim() || value.length > 120) throw Error('Use a nonempty name of at most 120 characters.')
  return value.trim()
}
function day(value: unknown): number {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\d(?:T.*(?:Z|[+-]\d\d:\d\d))?$/.test(value))
    throw Error('Use an ISO date or a timestamp with its time zone.')
  const time = Date.parse(value)
  if (!Number.isFinite(time) || new Date(value.slice(0,10)+'T00:00:00Z').toISOString().slice(0,10) !== value.slice(0,10))
    throw Error('Invalid log date.')
  return Math.floor(time / dayMs)
}

/** Ingest stored generateText/streamText receipts plus the workspace attribution and seat roster. */
export function readAdminUsageLog(value: unknown): UsageLog {
  if (!record(value) || !Array.isArray(value.events) || value.events.length > 2000 || !Array.isArray(value.members))
    throw Error('Provide a members array and up to 2,000 usage events.')
  const end = day(value.asOf), members = value.members.map(name), paidSeats = value.paidSeats
  if (new Set(members).size !== members.length || typeof paidSeats !== 'number' || !Number.isSafeInteger(paidSeats) || paidSeats < members.length || paidSeats>5000)
    throw Error('Use unique members and a paid seat count from the roster size to 5,000.')
  const rates = value.rates
  const events = value.events.map((event): UsageEvent => {
    if (!record(event)) throw Error('Each usage event must be an object.')
    const receipt = readUsageReceipt(event)
    const rate = record(rates) && Object.hasOwn(rates,receipt.model) ? rates[receipt.model] : undefined
    let usd = receipt.totalCost
    if (usd === null) {
      if (!record(rate) || typeof rate.input !== 'number' || typeof rate.output !== 'number') throw Error('Supply a reported cost or model rates per million tokens.')
      const result = quote([{model:receipt.model,input:receipt.inputTokens,output:receipt.outputTokens,reported:null}],{input:rate.input,output:rate.output},1,1)
      if (!result) throw Error('Model rates must be finite and nonnegative.')
      usd = result.usd
    }
    return { day:day(event.at), member:name(event.member), key:name(event.key), feature:name(event.feature), model:receipt.model, usd }
  })
  return {day:end,members,paidSeats,events}
}

export function rankedSpend(log: UsageLog, group: Dimension) {
  const aggregate = new Map<string,{name:string;current:number;previous:number}>()
  for (const event of log.events) {
    const age = log.day - event.day
    if (age < 0 || age >= 14) continue
    const name = event[group], row = aggregate.get(name) ?? {name,current:0,previous:0}
    row[age < 7 ? 'current' : 'previous'] += event.usd
    aggregate.set(name,row)
  }
  return [...aggregate.values()].filter(row=>row.current>0).sort((a,b)=>b.current-a.current || a.name.localeCompare(b.name))
}

export function seatActivity(log: UsageLog) {
  const last = new Map<string,number>()
  for (const event of log.events) {
    if (event.day <= log.day && event.day > (last.get(event.member) ?? -Infinity)) last.set(event.member,event.day)
  }
  return log.members.map(member=>({member,age:last.has(member)?log.day-last.get(member)!:null}))
}

export function dailySpike(log: UsageLog, feature:string, group:Dimension) {
  const costs = Array<number>(7).fill(0), byDay = Array.from({length:7},()=>new Map<string,number>())
  for (const event of log.events) {
    const index=6 + event.day - log.day
    if(index<0 || index>6 || event.feature!==feature) continue
    costs[index]+=event.usd
    const groups=byDay[index],name=event[group]
    groups.set(name,(groups.get(name)??0)+event.usd)
  }
  const peak=Math.max(...costs),index=costs.indexOf(peak), usual=[...costs].sort((a,b)=>a-b)[3]
  const drivers=[...byDay[index]].map(([name,amount])=>{
    const baseline=byDay.reduce((sum,groups,i)=>sum+(i===index?0:groups.get(name)??0),0)/6
    return {name,amount,growth:amount-baseline}
  }).sort((a,b)=>b.growth-a.growth || a.name.localeCompare(b.name))
  return {costs,index,peak,usual,spike:peak>0 && peak>=2*usual,driver:drivers[0]}
}

const asOf='2026-08-14'
const config: Record<string,Rate>={Spruce:{input:2,output:6},Rowan:{input:1,output:3},Larch:{input:2,output:6},Cedar:{input:1,output:3}}
const members=['Inez','Noor','Ari','Sana','Oren','Mara','Cleo','Ira']
function sampleEvent(age:number,member:string,key:string,model:string,feature:string,usd:number) {
  const at=new Date(Date.parse(asOf)-age*dayMs).toISOString()
  const usage: Pick<LanguageModelUsage,'inputTokens'|'outputTokens'>={inputTokens:usd*250_000/config[model].input,outputTokens:usd*250_000/config[model].input}
  return {at,member,key,model,feature,usage}
}
const events=[
  ...[42,18,6,4,4,6,4].map((cost,i)=>sampleEvent(i,members[i%4],'Indexer','Spruce','Indexing',cost)),
  ...[3,3,3,3,24,3,3].map((cost,i)=>sampleEvent(i,members[(i+1)%5],'Drafting','Rowan','Research',cost)),
  ...[3,3,4,3,3,3,3].map((cost,i)=>sampleEvent(i,members[(i+2)%5],'Archive','Larch','Routine',cost)),
  ...[1,1,2,1,1,1,1].map((cost,i)=>sampleEvent(i,members[(i+3)%5],'Testing','Cedar','Routine',cost)),
  ...[56,51,14,6].map((cost,i)=>sampleEvent(8+i,members[i],['Indexer','Drafting','Archive','Testing'][i],Object.keys(config)[i],'Routine',cost)),
  ...[32,41,50].map((age,i)=>sampleEvent(age,members[i+5],'Archive','Larch','Routine',1)),
]
export const sampleUsageData={asOf,paidSeats:10,members,rates:config,events}
export const sampleUsageLog=readAdminUsageLog(sampleUsageData)
export function isoDay(value:number){return new Date(value*dayMs).toISOString().slice(0,10)}
