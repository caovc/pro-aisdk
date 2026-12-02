import type { UIMessage } from 'ai'
import { textOf } from './queue-state.ts'

export const profiles = {
  cl100k_base:{model:'GPT-4',limit:8192},
  o200k_base:{model:'GPT-4o',limit:128000},
} as const
export type Encoding = keyof typeof profiles
export type Field = {key:string; role:'user'|'assistant'|'system'; text:string}
export function contextFields(instruction:string, sources:{id:string;name:string;body:string}[], history:UIMessage[], prompt:string):Field[] {
  return [
    {key:'instruction',role:'system' as const,text:instruction},
    ...sources.map(source=>({key:'source:'+source.id,role:'system' as const,text:source.body})),
    ...history.map(entry=>({key:'history:'+entry.id,role:entry.role,text:textOf(entry)})),
    {key:'prompt',role:'user' as const,text:prompt},
  ].filter(field=>field.text.length>0)
}
export function recentTurns(messages:UIMessage[]) {
  const starts=messages.flatMap((message,i)=>message.role==='user'?[i]:[])
  return starts.length > 1 ? messages.slice(starts[Math.ceil(starts.length/2)]) : messages
}
