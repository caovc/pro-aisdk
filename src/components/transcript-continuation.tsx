import { useChat } from '@ai-sdk/react'
import type { UIMessage } from 'ai'
import { useEffect, useMemo, useState } from 'react'
import { createLocalTransport } from '../sdk/transport'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import type { ResultComparison } from './answers'

function plain(message: UIMessage) {
  return message.parts.flatMap(part => part.type === 'text' ? [part.text] : []).join('')
}

export function TranscriptContinuation({candidate}: {candidate: ResultComparison}) {
  const [draft,setDraft] = useState('')
  const transcript = useMemo<UIMessage[]>(()=>[
    {id:'comparison-prompt',role:'user',parts:[{type:'text',text:'How should I run the release review?'}]},
    {id:candidate.id,role:'assistant',parts:[{type:'text',text:candidate.response}]},
  ],[candidate.id,candidate.response])
  const transport = useMemo(()=>createLocalTransport(16, messages => {
    const evidence = messages.find(message=>message.role === 'assistant')
    const question = plain(messages[messages.length-1])
    return 'For “' + question + '”, start from this part of the selected review: “' + (evidence ? plain(evidence).split('. ')[0].replace(/\.$/,'') : '') + '.” Record the owner and the supporting evidence next to that action.'
  }),[])
  const {messages,sendMessage,status,stop,error} = useChat({id:'compare-'+candidate.id,messages:transcript,transport})
  useEffect(()=>()=>{void stop()},[stop])
  const busy = status === 'streaming' || status === 'submitted'
  return <section className="aui-stack" aria-label={'Conversation with ' + candidate.model}>
    <details><summary>Conversation context</summary>{messages.slice(0,2).map(m=><p key={m.id}><strong>{m.role}</strong> {plain(m)}</p>)}</details>
    <div role="log" aria-label="Continued conversation">{messages.slice(2).map(m=><p key={m.id}><strong>{m.role}</strong> {plain(m)}</p>)}</div>
    <form className="ar-composer" onSubmit={e=>{
      e.preventDefault()
      if (busy || !draft.trim()) return
      void sendMessage({text:draft.trim()}); setDraft('')
    }}>
      <Input aria-label={'Follow up with ' + candidate.model} placeholder={'Follow up with ' + candidate.model} value={draft}
        maxLength={600} onChange={e=>setDraft(e.target.value)}/>
      <Button type="submit" size="sm" variant="ghost" disabled={busy || !draft.trim()}>Send</Button>
    </form>
    {error && <span role="alert">The reply could not be completed.</span>}
  </section>
}
