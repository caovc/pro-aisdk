import type { Field } from './context-tokens'
type Count = (text:string,options:{allowedSpecial:Set<string>;disallowedSpecial:Set<string>}) => number
export function countRequests(count:Count) {
  const safe = {allowedSpecial:new Set<string>(),disallowedSpecial:new Set<string>()}
  let previous = new Map<string,{text:string;tokens:number}>()
  self.onmessage=({data}:{data:{request:number;fields:Field[]}})=>{
    try {
      const next = new Map<string,{text:string;tokens:number}>()
      const counts = data.fields.map(field=>{
        const entry=previous.get(field.key)
        const tokens=entry?.text===field.text ? entry.tokens : count(field.text,safe)
        next.set(field.key,{text:field.text,tokens})
        return [field.key,tokens]
      })
      previous=next
      self.postMessage({request:data.request,counts})
    } catch {self.postMessage({request:data.request,error:'The supplied text could not be counted.'})}
  }
}
