import { Button } from '../ui/button'
import { Textarea } from '../ui/textarea'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useChat } from '@ai-sdk/react'
import type { ChatTransport, UIMessage, UIMessageChunk } from 'ai'
import { createLocalTransport } from '../sdk/transport'
import { MessageQueue, type QueuedPrompt } from './message-queue'

const history:UIMessage[] = [
  {id:'sample-q',role:'user',parts:[{type:'text',text:'How should we test this chat transport?'}]},
  {id:'sample-a',role:'assistant',parts:[{type:'text',text:'Start with cancellation and retry. Queue both checks so you can inspect one reply at a time.'}]},
]

function messageText(message?:UIMessage) {
  return message?.parts.flatMap(part=>part.type==='text' ? [part.text] : []).join('') || ''
}

export function QueueDemo() {
  const [items,setItems] = useState<QueuedPrompt[]>([
    {id:'one',content:'How do I stop an active reply?'},
    {id:'two',content:'Explain how retries work.'},
  ])
  const [draft,setDraft] = useState('')
  const [automatic,setAutomatic] = useState(true)
  const [finished,setFinished] = useState(false)
  const [stopped,setStopped] = useState(false)
  const fail = useRef(false)
  const locked = useRef(false)
  const [transport] = useState<ChatTransport<UIMessage>>(()=>{
    const local = createLocalTransport(60)
    return {...local, async sendMessages(options) {
      fail.current=false
      const stream=await local.sendMessages(options)
      return stream.pipeThrough(new TransformStream<UIMessageChunk,UIMessageChunk>({transform(chunk,output){
        if (fail.current) {fail.current=false;output.error(new Error('The local stream was interrupted.'));return}
        output.enqueue(chunk)
      }}))
    }}
  })
  const {messages,sendMessage,regenerate,stop,status,error} = useChat({
    transport, messages:history, onFinish:({isAbort,isError})=>{
      locked.current=false
      setStopped(isAbort)
      setFinished(!isAbort && !isError)
    }, onError:()=>{locked.current=false;setFinished(false)},
  })
  useEffect(()=>()=>{void stop()},[stop])
  const busy=status==='streaming' || status==='submitted'
  const runNext=useCallback(()=>{
    if (locked.current || busy || !items.length) return
    locked.current=true
    const [first,...rest]=items
    setItems(rest);setStopped(false);setFinished(false)
    void sendMessage({text:first.content})
  },[busy,items,sendMessage])
  useEffect(()=>{
    if (!finished || status!=='ready') return
    setFinished(false)
    if (automatic) runNext()
  },[finished,status,automatic,runNext])
  const lastUser=[...messages].reverse().find(message=>message.role==='user')
  const last=messages.at(-1)
  const answer=last?.role==='assistant' ? messageText(last) : ''
  function moveBefore(id:string,beforeId:string) {
    if(id===beforeId)return
    setItems(old=>{
      const item=old.find(row=>row.id===id)
      const rows=old.filter(row=>row.id!==id)
      const index=rows.findIndex(row=>row.id===beforeId)
      if (!item || index===-1)return old
      rows.splice(index,0,item);return rows
    })
  }
  function move(id:string,offset:-1|1) {
    setItems(old=>{
      const from=old.findIndex(row=>row.id===id),to=from+offset
      if(from<0 || to<0 || to>=old.length)return old
      const next=[...old];[next[from],next[to]]=[next[to],next[from]];return next
    })
  }
  function add() {
    if(!draft.trim())return
    const item={id:crypto.randomUUID(),content:draft.trim()}
    setItems(old=>[...old,item]);setDraft('')
  }
  return <section className="queue-demo" aria-label="Follow-up queue demo">
    <header><h3>Reply desk</h3><span className="queue-status" role="status" data-busy={busy}>
      {busy ? 'Streaming' : error ? 'Stream failed' : stopped ? 'Stopped' : 'Ready'}
    </span></header>
    <div className="queue-turn"><p className="queue-user">{messageText(lastUser)}</p>
      <p className="queue-answer">{answer || (busy ? 'Opening the reply…' : 'Awaiting a reply.')}</p></div>
    {busy && <div className="queue-tools"><Button variant="outline" type="button" onClick={()=>void stop()}>Stop reply</Button>
      <Button variant="outline" type="button" onClick={()=>{fail.current=true}}>Test interruption</Button></div>}
    {(stopped || error) && !busy && <div className="queue-tools"><small>{error?.message || 'The current reply was stopped.'}</small>
      <Button variant="outline" type="button" onClick={()=>{if(locked.current)return;locked.current=true;setStopped(false);void regenerate()}}>Retry reply</Button></div>}
    <label className="queue-auto"><input type="checkbox" checked={automatic} onChange={e=>setAutomatic(e.target.checked)}/>Continue queue after a successful reply</label>
    <MessageQueue items={items} busy={busy} onDispatch={runNext} onMove={move} onDropBefore={moveBefore}
      onRemove={id=>setItems(old=>old.filter(item=>item.id!==id))}/>
    <form className="queue-compose" onSubmit={e=>{e.preventDefault();add()}}>
      <label>Queue a follow-up<Textarea value={draft} maxLength={1000} rows={2} placeholder="Add the next question…"
        onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'&&!e.nativeEvent.isComposing){e.preventDefault();add()}}}/></label>
      <Button variant="outline" type="submit" disabled={!draft.trim()}>Add to queue</Button>
    </form>
  </section>
}
