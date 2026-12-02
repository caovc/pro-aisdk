import { experimental_useObject as useObject } from '@ai-sdk/react'
import { jsonSchema } from 'ai'
import { useEffect, useRef, useState } from 'react'
import { Button } from '../ui/button'

interface Suggestions { questions: {text: string; ready: boolean}[] }
const schema = jsonSchema<Suggestions>({
  type: 'object', properties: {questions: {type: 'array', items: {
    type:'object', properties:{text:{type:'string'}, ready:{type:'boolean'}}, required:['text','ready']
  }}}, required:['questions']
})

// The Pages example sends a recorded JSON object through the SDK's incremental parser.
async function recordedSuggestions(_input: RequestInfo | URL, init?: RequestInit) {
  const prompts: string[] = JSON.parse(String(init?.body)).prompts
  const pieces = ['{"questions":[']
  prompts.forEach((prompt, index) => {
    const text = JSON.stringify(prompt)
    const mid = Math.floor(text.length / 2)
    pieces.push((index ? ',' : '') + '{"text":' + text.slice(0,mid), text.slice(mid) + ',"ready":true}')
  })
  pieces.push(']}')
  const encoder = new TextEncoder()
  let timer: ReturnType<typeof setTimeout>
  let dispose = () => {}
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let index = 0
      const abort = () => { dispose(); controller.error(new DOMException('Stopped','AbortError')) }
      dispose = () => { clearTimeout(timer); init?.signal?.removeEventListener('abort',abort) }
      if (init?.signal?.aborted) { abort(); return }
      init?.signal?.addEventListener('abort',abort,{once:true})
      const write = () => {
        controller.enqueue(encoder.encode(pieces[index++]))
        if (index < pieces.length) timer = setTimeout(write,350)
        else { dispose(); controller.close() }
      }
      write()
    },
    cancel() { dispose() }
  })
  return new Response(stream,{headers:{'Content-Type':'application/json'}})
}

type PartialSuggestion = string | {text?:string;ready?:boolean} | undefined

export function FollowUpSuggestionList({questions, slots, streaming, onPick}: {
  questions: readonly PartialSuggestion[]; slots:number; streaming:boolean; onPick:(text:string)=>void
}) {
  const [picked, setPicked] = useState(false)
  const sent = useRef(false)
  return <div role="group" aria-label="Suggested follow-up questions" className="ar-choice-list">
    {Array.from({length:slots},(_,index)=>{
      const item = questions[index]
      const text = typeof item === 'string' ? item : item?.text
      // A following array item also proves a plain JSON string has closed.
      const completed = !!text && (typeof item === 'object' && item.ready === true ||
        index < questions.length - 1 || !streaming)
      return <Button variant="ghost" size="sm" key={index} disabled={picked || !completed}
        onClick={()=>{
          if (sent.current || !completed || !text) return
          sent.current = true; setPicked(true); onPick(text)
        }}>{text ? '↳ ' + text : <span aria-label={'Waiting for suggestion ' + (index + 1)} className="ar-choice-placeholder"/>}</Button>
    })}
  </div>
}

export function FollowUpChoices({initial, onPick}: {initial: string[]; onPick:(text:string)=>void}) {
  const {object, isLoading, submit, stop, error} = useObject({api:'recorded-suggestions',schema,fetch:recordedSuggestions})
  const [run, setRun] = useState(0)
  const [picked, setPicked] = useState(false)
  useEffect(()=>stop,[stop])
  return <div className="ar-follow-links">
    <small>Follow-up questions</small>
    <FollowUpSuggestionList key={run} questions={run ? object?.questions ?? [] : initial}
      slots={initial.length} streaming={isLoading || !!error} onPick={text=>{setPicked(true); stop(); onPick(text)}}/>
    {error && <small role="alert">Suggestions could not be loaded.</small>}
    {picked && <small role="status">Question sent</small>}
    <Button variant="ghost" size="sm" disabled={isLoading} onClick={()=>{
      setPicked(false); setRun(value=>value+1); submit({prompts:initial})
    }}>{isLoading ? 'Receiving suggestions…' : 'Stream suggestions'}</Button>
  </div>
}
