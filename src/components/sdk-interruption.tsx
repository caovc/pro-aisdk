import { useChat } from '@ai-sdk/react'
import type { ChatTransport, UIMessage, UIMessageChunk } from 'ai'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '../ui/button'
import { replyInterruption } from './reply-actions'

const passage = 'Confirm approval with the release owner. Record the staging checks. Share the tested rollback plan with the on-call lead.'
type Scenario = 'Stopped' | 'Connection lost' | 'Length limit'
function transport(mode: Scenario): ChatTransport<UIMessage> {
  return {
    async sendMessages({messages,abortSignal}) {
      const previous = messages.at(-1)
      const prefix = previous?.role === 'assistant' ? previous.parts.flatMap(part=>part.type === 'text' ? [part.text] : []).join('') : ''
      let index = prefix.length
      let timer: ReturnType<typeof setTimeout>
      let clean = () => {}
      return new ReadableStream<UIMessageChunk>({
        start(controller) {
          const abort = () => { clean(); controller.error(new DOMException('Stopped','AbortError')) }
          clean = () => { clearTimeout(timer); abortSignal?.removeEventListener('abort',abort) }
          if (abortSignal?.aborted) { abort(); return }
          abortSignal?.addEventListener('abort',abort,{once:true})
          controller.enqueue({type:'start',messageId:prefix ? previous!.id : undefined})
          const id = prefix ? 'continued' : 'initial'
          controller.enqueue({type:'text-start',id})
          function step() {
            const delta = passage.slice(index,index+6)
            if (delta) { index+=delta.length; controller.enqueue({type:'text-delta',id,delta}) }
            const limit = !prefix && index>=42
            if (limit && mode === 'Connection lost') { clean(); controller.error(new TypeError('Network connection closed')); return }
            if (!delta || (limit && mode === 'Length limit')) {
              controller.enqueue({type:'text-end',id})
              controller.enqueue({type:'finish',finishReason:delta ? 'length':'stop'})
              clean(); controller.close(); return
            }
            timer = setTimeout(step,85)
          }
          step()
        }, cancel(){ clean() }
      })
    },
    async reconnectToStream(){return null}
  }
}

export function PendingDots() {
  return <span className="ar-pending-dots" aria-hidden="true"><i/><i/><i/></span>
}

export function SDKInterruption() {
  const [mode,setMode] = useState<Scenario>('Stopped')
  const [result,setResult] = useState<ReturnType<typeof replyInterruption>>()
  const [finished,setFinished] = useState(false)
  const connection = useMemo(()=>transport(mode),[mode])
  const {messages,setMessages,status,sendMessage,stop} = useChat({transport:connection,
    onFinish:event=>{ setResult(replyInterruption(event)); setFinished(!event.isError && !event.isAbort && event.finishReason === 'stop') }})
  const retry = useRef(false)
  const pending = status === 'submitted' || status === 'streaming'
  useEffect(()=>()=>{void stop()},[stop])
  function resume() {
    if (pending || !result || retry.current) return
    retry.current=true; setResult(undefined)
    // Resubmitting with an assistant as the last turn continues that message.
    void sendMessage().finally(()=>{retry.current=false})
  }
  useEffect(()=>{
    if (result?.reason !== 'Connection lost') return
    window.addEventListener('online',resume)
    return ()=>window.removeEventListener('online',resume)
  })
  const message = messages.at(-1)
  const text = message?.role === 'assistant' ? message.parts.flatMap(part=>part.type === 'text' ? [part.text] : []).join('') : ''
  return <section className="aui-stack ar-reply" aria-label="SDK interruption">
    <div className="ar-options" role="group" aria-label="SDK interruption reason">{(['Stopped','Connection lost','Length limit'] as const).map(value=>
      <Button size="sm" variant="ghost" key={value} disabled={pending} aria-pressed={value===mode} onClick={()=>{
        setMode(value); setMessages([]); setResult(undefined); setFinished(false)
      }}>{value}</Button>)}</div>
    <div className="ar-question">What should happen before the rollout?</div>
    {text && <p><span aria-label="SDK reply text">{text}</span>{(result || pending) && <PendingDots/>}</p>}
    {result && <small role="status">{result.reason}</small>}
    {finished && <small role="status">SDK reply complete</small>}
    <div className="aui-row">
      {pending ? <Button size="sm" variant="outline" onClick={()=>void stop()}>Stop SDK reply</Button> : result ?
        <Button size="sm" variant="outline" onClick={resume}>Continue SDK reply</Button> :
        <Button size="sm" variant="outline" onClick={()=>{setMessages([]); setFinished(false); void sendMessage({text:'What should happen before the rollout?'})}}>Start SDK reply</Button>}
    </div>
  </section>
}
