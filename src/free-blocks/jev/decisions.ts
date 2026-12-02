import { AUTO_RUN_THRESHOLD, MAX_ACTION_LENGTH } from './gate-questions.ts'
import { CONFIDENCE_FLOOR, DEPARTMENTS, MAX_MESSAGE_LENGTH, SELECTED_PROBABILITY_FLOOR, type Department } from './router-questions.ts'
import { CATALOG, CATALOG_IDS } from './catalog.ts'
import { MATCH_FLOOR, MAX_QUERY_LENGTH, MIN_QUERY_LENGTH } from './filter-questions.ts'

export type Kind = 'gate' | 'router' | 'filter'
export type BooleanAnswer = {type:'boolean';probability:number}
export type Gate = {action:'run'|'hold';probability:number;threshold:number}
export type Route = {action:'assign'|'human-review'; queue:Department;confidence:number;selectedProbability:number;probabilities:Record<Department,number>;reason?:string}
export type Filter = {matches:{id:string;probability:number}[];threshold:number}
export type Result = Gate | Route | Filter
export const limit = {gate:MAX_ACTION_LENGTH,router:MAX_MESSAGE_LENGTH,filter:MAX_QUERY_LENGTH}
export function validText(kind:Kind,value:unknown):value is string {
  if(typeof value !== 'string')return false
  const size=value.trim().length
  return size >= (kind==='filter'?MIN_QUERY_LENGTH:1) && size<=limit[kind]
}
export const isProbability = (p:unknown):p is number => typeof p==='number' && Number.isFinite(p) && p>=0 && p<=1
export function gateDecision(probability:number):Gate {
  if(!isProbability(probability)) throw Error('The evaluator returned an invalid safety score.')
  return {action:probability>=AUTO_RUN_THRESHOLD?'run':'hold',probability,threshold:AUTO_RUN_THRESHOLD}
}
export function routeDecision(queue:Department, values:Partial<Record<Department,number>> | undefined, confidence:unknown):Route {
  if(!DEPARTMENTS.includes(queue))throw Error('The evaluator returned an unknown department.')
  const probabilities=Object.fromEntries(DEPARTMENTS.map(id=>[id,isProbability(values?.[id])?values![id]:0])) as Record<Department,number>
  const selectedProbability=probabilities[queue]
  const score=isProbability(confidence)?confidence:0
  const reason=!isProbability(confidence)?'Missing confidence metadata': score<CONFIDENCE_FLOOR || selectedProbability<SELECTED_PROBABILITY_FLOOR?'Ambiguous department':undefined
  return {action:reason?'human-review':'assign',queue,confidence:score,selectedProbability,probabilities,reason}
}
export function filterDecision(answers:Record<string,BooleanAnswer | undefined>):Filter {
  const matches=CATALOG_IDS.flatMap(id=>{
    const v=answers[id]
    return v?.type==='boolean' && isProbability(v.probability) && v.probability>=MATCH_FLOOR ? [{id,probability:v.probability}]:[]
  })
  return {matches,threshold:MATCH_FLOOR}
}

const tags = {
  wear:'ring headphones gloves boot sunglasses crown cap shirt', food:'broccoli avocado strawberry cake apple pizza donut croissant cookie',
  sound:'headphones trumpet drum guitar bell', sport:'tennis soccer', sweet:'strawberry cake apple donut cookie',head:'headphones cap crown',
  tools:'hammer pencil',fruit:'apple strawberry avocado',metal:'ring lock bell trumpet hammer',music:'headphones trumpet drum guitar',
  game:'dice puzzle tennis soccer',green:'broccoli avocado cactus', red:'apple strawberry mushroom',
}
const aliases:Record<string,string>={worn:'wear',wearable:'wear',clothes:'wear',edible:'food',eat:'food',sports:'sport',tool:'tools',musical:'music',sounds:'sound',games:'game',fruits:'fruit'}
const filler=new Set('the a an to on in for of can you that things something used make items with hold are is'.split(' '))
function localFilter(query:string) {
  const terms=[...new Set((query.toLowerCase().match(/[\p{L}\p{N}]+/gu)??[]).filter(t=>!filler.has(t)).map(t=>aliases[t]??t))]
  return filterDecision(Object.fromEntries(CATALOG.map(item=>{
    const words=new Set((item.label+' '+item.hint).toLowerCase().match(/[a-z]+/g) ?? [])
    const matches=terms.filter(t=>words.has(t)|| (tags[t as keyof typeof tags]?.split(' ').includes(item.id))).length
    return [item.id,{type:'boolean',probability:terms.length ? matches/terms.length:0}]
  })))
}
export function localDecision(kind:Kind,text:string):Result {
  if(kind==='filter')return localFilter(text)
  if(kind==='gate'){
    const unsafe=/\b(drop|delete|rotate|force|replace|overwrite|archive|publish|send|remove|wipe|change)\b/i.test(text)
    return gateDecision(unsafe ? .07 : /^(count|list|read|inspect|show|view)\b/i.test(text.trim()) ? .97 : .44)
  }
  const counts=[/\b(bill\w*|invoice|charg\w*|refund|payment)\b/gi,/\b(bug|error|integrat\w*|outage|crash\w*|webhook|failing|checkouts|down)\b/gi,/\b(login|profile|password|sign[ -]?in|account)\b/gi,/\b(general|feedback|suggestion|newsletter)\b/gi].map(re=>text.match(re)?.length??0)
  const total=counts.reduce((a,b)=>a+b,0)
  const best=Math.max(...counts)
  const key=DEPARTMENTS[total?counts.indexOf(best):3]
  const probabilities=Object.fromEntries(DEPARTMENTS.map((id,i)=>[id,total?counts[i]/total:0]))
  return routeDecision(key,probabilities,total?Math.min(.97,.46+.44*best/total+.03*best):undefined)
}
