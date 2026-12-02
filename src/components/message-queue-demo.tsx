import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useChat } from '@ai-sdk/react'
import { Button } from '../ui/button'
import { NativeSelect, NativeSelectOption } from '../ui/native-select'
import { Textarea } from '../ui/textarea'
import { MessageQueue } from './message-queue'
import { loadQueue, localGateway, movePrompt, saveQueue, textOf, type Delivery, type QueueState } from './queue-state'
import { queueTransport } from './queue-transport'

export function QueueDemo() {
  const [queue,setQueue] = useState(loadQueue)
  const [storageError,setStorageError] = useState(false)
  const current = useRef(queue)
  const mounted = useRef(true)
  const locked = useRef(false)
  const fail = useRef(false)
  const [editing,setEditing] = useState<string | null>(null)
  const [advance,setAdvance] = useState(false)
  const save = useCallback((patch:Partial<QueueState>)=>{
    if (!mounted.current) return
    const next = {...current.current,...patch}
    current.current=next
    setQueue(next)
    setStorageError(!saveQueue(next))
  },[])
  const [transport] = useState(()=>queueTransport(()=>current.current,rows=>save({recording:rows}),fail))
  const {messages,sendMessage,regenerate,stop,status,error,clearError} = useChat({
    transport, messages:queue.messages, onFinish:({messages,isAbort,isError,isDisconnect})=>{
      if (!mounted.current) return
      locked.current=false
      if (isAbort || isError || isDisconnect) save({messages,phase:isAbort?'stopped':'failed'})
      else {save({messages,active:null,phase:'ready',recording:[]});setAdvance(true)}
    }, onError:()=>{locked.current=false;save({phase:'failed'})},
  })
  useLayoutEffect(()=>{if (messages!==current.current.messages) save({messages})},[messages,save])
  useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false;void stop()}},[stop])
  const busy=status==='streaming' || status==='submitted'
  const runNext=useCallback(()=>{
    const state=current.current
    if (locked.current || state.active || !state.pending.length) return
    locked.current=true
    const [first,...pending]=state.pending
    save({pending,active:first,phase:'running',recording:[]})
    void sendMessage({id:first.id,role:'user',parts:[{type:'text',text:first.content}]})
  },[save,sendMessage])
  useEffect(()=>{
    if (!advance || busy || (editing && editing===current.current.pending[0]?.id)) return
    setAdvance(false)
    if (current.current.automatic) runNext()
  },[advance,busy,runNext,editing])
  const interrupted = Boolean(queue.active && !busy && ['stopped','failed','restored'].includes(queue.phase))
  const lastUser=[...messages].reverse().find(message=>message.role==='user')
  const last=messages.at(-1)
  const answer=last?.role==='assistant' ? textOf(last) : ''
  function add() {
    const value=current.current.draft.trim()
    if (!value) return
    save({pending:[...current.current.pending,{id:crypto.randomUUID(),content:value}],draft:''})
  }
  return <section className="queue-demo" aria-label="Follow-up queue demo">
    <header><h3>Reply desk</h3><span className="queue-status" role="status" data-busy={busy}>
      {busy ? 'Streaming' : queue.phase==='failed' ? 'Stream failed' : queue.phase==='restored' ? 'Reply interrupted' : queue.phase==='stopped' ? 'Stopped' : 'Ready'}
    </span></header>
    <div className="queue-turn"><p className="queue-user">{textOf(lastUser)}</p>
      <p className="queue-answer">{answer || (busy ? 'Opening the reply…' : 'Awaiting a reply.')}</p></div>
    {busy && <div className="queue-tools"><Button variant="outline" onClick={()=>void stop()}>Stop reply</Button>
      <Button variant="outline" onClick={()=>{fail.current=true}}>Test interruption</Button></div>}
    {interrupted && <div className="queue-tools"><small>{error?.message || (queue.phase==='restored' ? 'The tab closed before the reply finished.' : 'The current reply did not finish.')}</small>
      <Button variant="outline" onClick={()=>{if(locked.current)return;locked.current=true;save({phase:'running'});void regenerate()}}>Retry reply</Button>
      <Button variant="outline" onClick={()=>{clearError();save({active:null,phase:'ready',recording:[]})}}>Skip interrupted reply</Button></div>}
    <label className="queue-auto"><input type="checkbox" checked={queue.automatic} onChange={e=>save({automatic:e.target.checked})}/>Continue queue after a successful reply</label>
    <MessageQueue onEditingChange={setEditing} items={queue.pending} busy={busy || !!queue.active} onDispatch={runNext} onMove={(id,offset)=>save({pending:movePrompt(current.current.pending,id,offset)})}
      onDropBefore={(id,before)=>save({pending:movePrompt(current.current.pending,id,before)})}
      onEdit={(id,content)=>save({pending:current.current.pending.map(item=>item.id===id?{...item,content}:item)})}
      onRemove={id=>save({pending:current.current.pending.filter(item=>item.id!==id)})}/>
    <form className="queue-compose" onSubmit={e=>{e.preventDefault();add()}}>
      <label>Queue a follow-up<Textarea aria-label="Queue a follow-up" value={queue.draft} maxLength={1000} rows={2} placeholder="Add the next question…"
        onChange={e=>save({draft:e.target.value})} onKeyDown={e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'&&!e.nativeEvent.isComposing){e.preventDefault();add()}}}/></label>
      <Button variant="outline" type="submit" disabled={!queue.draft.trim()}>Add to queue</Button>
    </form>
    <details className="queue-settings"><summary>Delivery and history</summary>
      <label>Answer source<NativeSelect disabled={busy || !!queue.active} value={queue.delivery} onChange={event=>save({delivery:event.target.value as Delivery})}>
        <NativeSelectOption value="local">Local SDK example</NativeSelectOption><NativeSelectOption value="recording">Recorded rollout reply · HTTP</NativeSelectOption>
        {localGateway() && <NativeSelectOption value="gateway">Local model Gateway</NativeSelectOption>}
      </NativeSelect></label>
      <ol aria-label="Delivered messages">{messages.map(message=><li key={message.id}><strong>{message.role==='user'?'You':'Assistant'}</strong> {textOf(message)}</li>)}</ol>
    </details>
    {storageError && <small role="alert">Tab storage is unavailable. Keep this page open to preserve the queue.</small>}
  </section>
}
