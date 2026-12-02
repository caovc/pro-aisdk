import type { ChatTransport, UIMessage, UIMessageChunk } from 'ai'
import { createLocalTransport } from '../sdk/transport'
import { consumeAnswer, recording, restoreCursor } from './answer-stream'
import { textOf, type QueueState } from './queue-state'

export function queueTransport(read: () => QueueState, saveParts: (rows:string[]) => void, fail: { current:boolean }): ChatTransport<UIMessage> {
  const local = createLocalTransport(60)
  return { ...local, async sendMessages(options) {
    fail.current = false
    const { delivery } = read()
    let stream
    if (delivery === 'recording') {
      const saved = restoreCursor(JSON.stringify(read().recording))
      const abort = new AbortController()
      const signal = options.abortSignal ? AbortSignal.any([options.abortSignal,abort.signal]) : abort.signal
      stream = new ReadableStream<UIMessageChunk>({
        async start(output) {
          output.enqueue({type:'start'}); output.enqueue({type:'text-start',id:'recording'})
          let previous = saved.text
          if (previous) output.enqueue({type:'text-delta',id:'recording',delta:previous})
          try {
            await consumeAnswer(import.meta.env.BASE_URL + 'answer-streams/' + recording + '.ndjson',saved,false,signal,next=>{
              signal.throwIfAborted()
              if (fail.current) throw new Error('The recording was interrupted.')
              saveParts(next.rows)
              output.enqueue({type:'text-delta',id:'recording',delta:next.text.slice(previous.length)})
              previous=next.text
            })
            output.enqueue({type:'text-end',id:'recording'});output.enqueue({type:'finish',finishReason:'stop'});output.close()
          } catch(error) {output.error(error)}
        },
        cancel() { abort.abort() },
      })
    } else if (delivery === 'gateway') {
      const { DefaultChatTransport } = await import('ai')
      const gateway = new DefaultChatTransport<UIMessage>({api:'/api/chat',prepareSendMessagesRequest:({messages})=>{
        let recent=messages.slice(-23).map(message=>({role:message.role,text:textOf(message).slice(0,4000)})).filter(message=>message.text.trim())
        const encoder=new TextEncoder()
        while (recent.length>1 && encoder.encode(JSON.stringify({messages:recent})).length>32000) recent=recent.slice(1)
        return {body:{messages:recent}}
      }})
      stream = await gateway.sendMessages(options)
    } else stream = await local.sendMessages(options)
    if (delivery === 'recording') return stream
    return stream.pipeThrough(new TransformStream<UIMessageChunk,UIMessageChunk>({transform(chunk,output){
      if (fail.current) {fail.current=false;output.error(new Error('The stream was interrupted.'));return}
      output.enqueue(chunk)
    }}))
  }}
}
