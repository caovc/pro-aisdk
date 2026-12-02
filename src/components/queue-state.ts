import type { UIMessage } from 'ai'

export interface QueuedPrompt { id: string; content: string }
export type Delivery = 'local' | 'recording' | 'gateway'
export interface QueueState {
  pending: QueuedPrompt[]
  active: QueuedPrompt | null
  phase: 'ready' | 'running' | 'stopped' | 'failed' | 'restored'
  draft: string
  automatic: boolean
  delivery: Delivery
  messages: UIMessage[]
  recording: string[]
}
const key = 'fieldwork.follow-up-queue.v1'
export const textOf = (message?: UIMessage) => message?.parts.flatMap(part=>part.type==='text' ? [part.text] : []).join('') ?? ''
export const localGateway = () => typeof location !== 'undefined' && ['localhost','127.0.0.1','[::1]'].includes(location.hostname)
export function initialQueue(): QueueState {
  return { pending:[{id:'one',content:'How do I stop an active reply?'},{id:'two',content:'Explain how retries work.'}],
    messages:[{id:'sample-q',role:'user',parts:[{type:'text',text:'How should we test this chat transport?'}]},
      {id:'sample-a',role:'assistant',parts:[{type:'text',text:'Start with cancellation and retry. Queue both checks so you can inspect one reply at a time.'}]}],
    active:null,phase:'ready',draft:'',automatic:true,delivery:'local',recording:[] }
}
export function loadQueue(): QueueState {
  const initial = initialQueue()
  try {
    const value = JSON.parse(sessionStorage.getItem(key) ?? 'null')
    const prompt = (v: QueuedPrompt) => v && typeof v.id === 'string' && typeof v.content === 'string' && v.content.trim() && v.content.length <= 1000
    if (!value || !Array.isArray(value.pending) || !value.pending.every(prompt) ||
      !(value.active === null || prompt(value.active)) || typeof value.draft !== 'string' || typeof value.automatic !== 'boolean' ||
      !Array.isArray(value.messages) || !value.messages.every((m: UIMessage)=>m && typeof m.id==='string' && ['user','assistant'].includes(m.role) &&
        Array.isArray(m.parts) && m.parts.every(part=>part?.type==='text' && typeof part.text==='string')) ||
      !['ready','running','stopped','failed','restored'].includes(value.phase) || !['local','recording','gateway'].includes(value.delivery)) return initial
    if (value.active) {
      if (!value.messages.some((m:UIMessage)=>m.id===value.active.id)) value.messages.push({id:value.active.id,role:'user',parts:[{type:'text',text:value.active.content}]})
      if (value.phase==='running') value.phase='restored'
      value.pending = value.pending.filter((item:QueuedPrompt)=>item.id!==value.active.id)
    }
    if (!Array.isArray(value.recording) || !value.recording.every((line:unknown)=>typeof line==='string')) value.recording=[]
    return value
  } catch { return initial }
}
export function saveQueue(queue: QueueState) {
  try { sessionStorage.setItem(key,JSON.stringify({...queue,messages:queue.messages.map(message=>({
    id:message.id,role:message.role,parts:[{type:'text',text:textOf(message)}],
  }))})); return true } catch { return false }
}

export function movePrompt(items: QueuedPrompt[], id:string, before:string | number) {
  const from = items.findIndex(item=>item.id===id)
  if (from < 0 || before===id) return items
  const others = items.filter(item=>item.id!==id)
  const to = typeof before==='number' ? from+before : others.findIndex(item=>item.id===before)
  if (to<0 || to>others.length) return items
  return [...others.slice(0,to),items[from],...others.slice(to)]
}
