import type { UIMessage } from 'ai'

export interface ChatDocument { name: string; text: string; preview?:string }
export interface TurnOptions { references?: boolean; detailed?: boolean; concise?:boolean; documents?: ChatDocument[] }
export type ChatTurn = UIMessage<TurnOptions, never, {}>
export interface SavedChat { id: string; messages: ChatTurn[]; updated: number }

export function turnText(message: ChatTurn) {
  return message.parts.flatMap(part => part.type === 'text' ? [part.text] : []).join('\n')
}

const prefix = (slug:string) => 'fieldwork.free-chat.v1.' + slug + '.'
const memory = new Map<string,string>()
function get(key:string) {
  try { return memory.get(key) ?? localStorage.getItem(key) }
  catch { return memory.get(key) ?? null }
}
function parse(raw:string | null): SavedChat | undefined {
  try {
    const chat = JSON.parse(raw ?? 'null')
    if (chat && typeof chat.id === 'string' && Array.isArray(chat.messages) &&
      chat.messages.every((m:ChatTurn) => m && typeof m.id === 'string' && ['user','assistant'].includes(m.role) && Array.isArray(m.parts))) return chat
  } catch { /* Treat an unreadable saved item independently from other conversations. */ }
}

export function conversations(slug:string) {
  const start = prefix(slug) + 'thread.'
  const keys = new Set(memory.keys())
  try {
    for (let i=0; i<localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key) keys.add(key)
    }
  } catch { /* The open tab still has its current conversations. */ }
  return [...keys].filter(k=>k.startsWith(start)).flatMap(k=>parse(get(k)) ?? []).sort((a,b)=>b.updated-a.updated)
}

export function selectConversation(slug:string, id:string) {
  try { sessionStorage.setItem(prefix(slug)+'active', id) } catch { /* The current React state retains the selection. */ }
}

export function openConversation(slug:string, seed:ChatTurn[]) {
  const history = conversations(slug)
  let id: string | null = null
  try { id = sessionStorage.getItem(prefix(slug)+'active') } catch { /* Start from the most recent thread. */ }
  return history.find(item => item.id === id) ?? history[0] ?? { id:crypto.randomUUID(), messages:seed, updated:0 }
}

export function saveConversation(slug:string, chat:SavedChat, expected:number) {
  const key = prefix(slug)+'thread.'+chat.id
  const existing = parse(get(key))
  const raw = JSON.stringify(chat.messages)
  if (existing && JSON.stringify(existing.messages) === raw) return { chat:existing, durable:!memory.has(key) }
  const updated = Math.max(Date.now(), (existing?.updated ?? 0) + 1)
  const next = {...chat, updated}
  const writes = new Map<string,string>()
  // Preserve the other tab's snapshot when both tabs write from the same starting revision.
  if (existing && existing.updated !== expected) {
    const other = {...existing, id:crypto.randomUUID()}
    writes.set(prefix(slug)+'thread.'+other.id, JSON.stringify(other))
  }
  writes.set(key, JSON.stringify(next))
  try {
    for (const [k,v] of writes) { localStorage.setItem(k,v); memory.delete(k) }
    return { chat:next, durable:true }
  } catch {
    for (const [k,v] of writes) memory.set(k,v)
    return { chat:next, durable:false }
  }
}

export function matchingPassages(prompt:string, documents:ChatDocument[]) {
  const keywords = new Set(prompt.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [])
  return documents.map(doc => {
    const lines = doc.text.split(/\r?\n/).map((text,index)=>({text:text.trim(),line:index+1})).filter(row=>row.text)
    const ranked = lines.map(row => ({...row,score:[...new Set(row.text.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [])].filter(w=>keywords.has(w)).length}))
      .sort((a,b)=>b.score-a.score || a.line-b.line)
    const row = ranked[0]
    return row ? doc.name+' · line '+row.line+': '+row.text.slice(0,450) : doc.name+' · empty file'
  })
}

export function gatewayMessages(messages:ChatTurn[]) {
  const groups = messages.map(message => {
    const output: {role:'user'|'assistant'; text:string}[] = []
    if (message.role !== 'user' && message.role !== 'assistant') return output
    if (message.role === 'user') {
      for (const doc of message.metadata?.documents ?? []) {
        const title = 'Attached file: '+doc.name+'\n'
        const chars = [...doc.text]
        let chunk = title
        for (const char of chars) {
          if (chunk.length + char.length > 4000) { output.push({role:'user',text:chunk}); chunk=title }
          chunk += char
        }
        output.push({role:'user',text:chunk})
      }
      if (message.metadata?.references) output.push({role:'user',text:'Local project notes: two repeated-row checks remain open. The release owner must confirm the review.'})
      if (message.metadata?.concise) output.push({role:'user',text:'Reply briefly in plain language.'})
      if (message.metadata?.detailed) output.push({role:'user',text:'Include a review checklist with the response.'})
    }
    const text = turnText(message).trim()
    if (text) output.push({role:message.role, text:text.slice(0,4000)})
    return output
  })
  const bytes = new TextEncoder()
  function fits(rows:{role:string;text:string}[]) {
    return rows.length <= 24 && bytes.encode(JSON.stringify({messages:rows})).length <= 32768
  }
  let recent = groups.pop() ?? []
  if (!fits(recent)) throw new Error('The current prompt and attachments exceed the local API request limit. Shorten the prompt or attach a smaller file.')
  while (groups.length) {
    const expanded = [...groups.pop()!, ...recent]
    if (!fits(expanded)) break
    recent = expanded
  }
  return recent
}
