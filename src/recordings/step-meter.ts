import { readUsageReceipt } from './receipt.ts'

const names = ['Input','Cached input','Cache write','Output','Reasoning']
const rateKeys = ['input','cachedInput','cacheWrite','output','reasoning'] as const
export type RateCard = Record<(typeof rateKeys)[number],number>
type Detail = {label:string;tokens:number;cost:number|null}
type StepCharge = {label:string;tool:string;model:string;tokens:number;cost:number|null;lines:Detail[]}
function obj(value:unknown):Record<string,unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string,unknown> : {}
}
function sum(values:(number|null)[]) {
  return values.some(n=>n===null) ? null : values.reduce<number>((total,n)=>total+(n??0),0)
}
export function readStepMeter(value:unknown) {
  const data = obj(value)
  if (!Array.isArray(data.steps) || !data.steps.length || data.steps.length>150) throw new Error('Provide between 1 and 150 AI SDK steps.')
  const rates = obj(data.rates)
  const saved:(number|null)[]=[]
  const steps:StepCharge[]=data.steps.map((value,index)=>{
    const step = obj(value)
    const usage = readUsageReceipt(step)
    const card = obj(Object.hasOwn(rates,usage.model) ? rates[usage.model] : undefined)
    const lines = usage.categories.map((entry,i)=>{
      const unit = card[rateKeys[i]]
      if (unit !== undefined && (typeof unit!=='number' || !Number.isFinite(unit) || unit<0)) throw new Error('USD rates must be finite nonnegative numbers per million tokens.')
      return {...entry,cost:entry.tokens===0 ? 0 : typeof unit === 'number' ? entry.tokens*unit/1e6 : null}
    })
    const cacheCount = lines[1].tokens
    saved.push(cacheCount === 0 ? 0 : typeof card.input === 'number' && typeof card.cachedInput === 'number' ? (card.input-card.cachedInput)*cacheCount/1e6 : null)
    const tools = Array.isArray(step.toolCalls) ? [...new Set(step.toolCalls.map(c=>obj(c).toolName).filter((n):n is string=>typeof n==='string' && !!n))] : []
    const tool = tools.join(' + ') || 'Model response'
    return {label:'Step '+(index+1),tool,model:usage.model,tokens:usage.inputTokens+usage.outputTokens,
      cost:sum(lines.map(row=>row.cost)) ?? usage.totalCost,lines}
  })
  const categories = names.map((label,i)=>({label,tokens:steps.reduce((n,s)=>n+s.lines[i].tokens,0),cost:sum(steps.map(s=>s.lines[i].cost))}))
  const tools = [...new Set(steps.map(step=>step.tool))].map(label=>{
    const group = steps.filter(step=>step.tool===label)
    return {label,tokens:group.reduce((n,s)=>n+s.tokens,0),cost:sum(group.map(s=>s.cost))}
  })
  return {steps,categories,tools,savings:sum(saved),tokens:steps.reduce((n,s)=>n+s.tokens,0),cost:sum(steps.map(s=>s.cost))}
}
export const fixtureRates:Record<string,RateCard> = {
  'cedar-draft':{input:2,cachedInput:.5,cacheWrite:2.25,output:8,reasoning:8},
  'linden-review':{input:3,cachedInput:.75,cacheWrite:3.75,output:12,reasoning:12}
}
function example(modelId:string,counts:number[],tools:string[]) {
  const [fresh,read,write,text,reason]=counts
  return {response:{modelId},usage:{inputTokens:fresh+read+write,outputTokens:text+reason,inputTokenDetails:{cacheReadTokens:read,cacheWriteTokens:write},outputTokenDetails:{reasoningTokens:reason}},
    toolCalls:tools.map(toolName=>({toolName}))}
}
export function meterExample(mode:string) {
  const routed=mode==='Routed models'
  return {rates:mode==='No prices' ? {} : fixtureRates,steps:[
    example('cedar-draft',[1420,2600,680,120,48],['readBrief']),
    example(routed?'linden-review':'cedar-draft',[860,3200,140,370,160],['checkSources']),
    example(routed?'linden-review':'cedar-draft',[360,1100,0,265,72],[])]}
}
