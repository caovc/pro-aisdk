import type { UIMessage } from 'ai'

export interface ReviewItem { id:string; prompt:string; response:string; tools?:string[] }
export type Grade = { label:'Pass'|'Fail'|'Skip'; reason:string }
export interface ReviewSession { items:ReviewItem[]; grades:Grade[]; cursor:number }
type TextMessage = Pick<UIMessage,'id'|'role'|'parts'>

const examples = [
  ['Can I have a binding sample?', 'Two samples are available at the studio desk.'],
  ['Is the edition ready?', 'The proof is approved. Dispatch is awaiting the cover sheet.'],
  ['Where is the paper order?', 'The delivery record lists shelf B2.'],
]
export const reviewExamples:TextMessage[] = examples.flatMap(([prompt,response],i)=>[
  {id:'request-'+i,role:'user',parts:[{type:'text',text:prompt}]},
  {id:'proof-'+i,role:'assistant',parts:[{type:'dynamic-tool',toolName:'readShelf',toolCallId:'shelf-'+i,state:'output-available',input:{edition:i},output:{count:2}},{type:'text',text:response}]},
])
export function reviewItems(input:unknown):ReviewItem[]{
  if(!Array.isArray(input) || !input.length || input.length>200)throw new Error('Choose an array containing 1–200 AI SDK messages.')
  const result:ReviewItem[]=[], ids=new Set<string>()
  let prompt=''
  for(const message of input){
    if(!message || typeof message.id!=='string' || !message.id || ids.has(message.id) || !Array.isArray(message.parts))throw new Error('Each message needs a unique ID and a parts array.')
    ids.add(message.id)
    const text=message.parts.filter((part:unknown)=>part && typeof part==='object' && 'type' in part && part.type==='text' && 'text' in part && typeof part.text==='string')
      .map((part:{text:string})=>part.text).join('').trim()
    if(text.length>8000)throw new Error('Keep each message under 8,001 characters.')
    if(message.role==='user')prompt=text
    if(message.role==='assistant' && prompt && text){
      const tools=new Set<string>()
      for(const part of message.parts){
        if(part?.type==='dynamic-tool' && typeof part.toolName==='string')tools.add(part.toolName)
        else if(typeof part?.type==='string' && part.type.startsWith('tool-'))tools.add(part.type.slice(5))
      }
      result.push({id:message.id,prompt,response:text,...(tools.size?{tools:[...tools]}:{})})
    }
  }
  if(!result.length)throw new Error('A user question followed by an assistant text answer is required.')
  return result
}
export function initialReview(saved:string|null,legacy:string|null):ReviewSession {
  const items=reviewItems(reviewExamples)
  try{
    if(saved){
      const value=JSON.parse(saved)
      if(Array.isArray(value.items) && value.items.length>0 && value.items.length<=200 && value.items.every((i:ReviewItem)=>i && typeof i.id==='string' && typeof i.prompt==='string' && typeof i.response==='string' && (!i.tools || Array.isArray(i.tools) && i.tools.every(t=>typeof t==='string'))) &&
        Array.isArray(value.grades) && value.grades.length<=value.items.length && value.grades.every((g:Grade)=>g && ['Pass','Fail','Skip'].includes(g.label) && typeof g.reason==='string') &&
        Number.isInteger(value.cursor) && value.cursor>=0 && value.cursor<=value.grades.length)return value
    }
    if(legacy){
      const labels=JSON.parse(legacy)
      if(Array.isArray(labels)&&labels.length<=items.length&&labels.every(label=>['Pass','Fail','Skip'].includes(label)))return {items,grades:labels.map(label=>({label,reason:''})),cursor:labels.length}
    }
  }catch { /* An unreadable session can be replaced by a new review. */ }
  return {items,grades:[],cursor:0}
}
export function labeledRows(session:ReviewSession) {
  return session.grades.flatMap((grade,index)=>grade.label==='Skip'?[]:[{
    messageId:session.items[index].id,input:session.items[index].prompt,output:session.items[index].response,
    label:grade.label.toLowerCase(),reason:grade.reason,
  }])
}

// FNV-1a over UTF-8. A chat stays in the same bucket across processes,
// input ordering and retries. Increasing the rate preserves the lower cohort.
export function shouldJudge(chatId:string,rate:number,thumbsDown:boolean,includeNegative:boolean) {
  if(!chatId.trim()||!Number.isFinite(rate)||rate<0||rate>100)throw new Error('Choose a chat ID and a percentage from 0 to 100.')
  if(thumbsDown && includeNegative)return true
  let hash=2166136261
  for(const byte of new TextEncoder().encode(chatId)){ hash^=byte;hash=Math.imul(hash,16777619) }
  return (hash>>>0)/4294967296*100 < rate
}
export const dailyChats=Array.from({length:2400},(_,i)=>({id:'studio-chat-'+i,thumbsDown:i<18}))
export function samplingStats(rate:number,includeNegative:boolean,criteria:number,unitCost:number) {
  const sampled=dailyChats.filter(chat=>shouldJudge(chat.id,rate,chat.thumbsDown,includeNegative)).length
  // Two independent daily proportions, a 90% baseline, two-sided alpha=.05
  // and power=.80. The approximation describes a random cohort; including
  // extra negative ratings changes its composition.
  const randomSample=dailyChats.filter(chat=>shouldJudge(chat.id,rate,false,false)).length
  const drop=randomSample && criteria>0 ? (1.96+.842)*Math.sqrt(2*.9*.1/randomSample)*100 : null
  return {sampled,cost:sampled*criteria*unitCost,drop}
}
