import type {SessionMessage} from './store'
const normalized=(value:string)=>value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
export function matchedText(value:string,query:string) {
  const terms=query.trim().split(/\s+/).map(normalized).filter(Boolean)
  return (value.match(/[\p{L}\p{M}\p{N}]+|[^\p{L}\p{M}\p{N}]+/gu) ?? []).map(text=>({
    text,matched:terms.some(term=>normalized(text).includes(term)),
  }))
}
export function matchingTurns(messages:SessionMessage[],query:string){
  return messages.flatMap((turn,index)=>matchedText(turn.text,query).some(part=>part.matched)?[index]:[])
}
export const jumpKey='fieldwork.sessions.search.jump'
