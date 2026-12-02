import { useEffect, useMemo, useRef, useState } from 'react'
import type { UIMessage } from 'ai'
import { Button } from '../ui/button'
import { Card } from '../ui/card'
import { Input } from '../ui/input'
import { NativeSelect, NativeSelectOption } from '../ui/native-select'
import { Textarea } from '../ui/textarea'
import { KnowledgeSources } from './knowledge-sources'
import { TokenMeter } from './conversation'
import { savedSources } from './source-passages'
import { loadQueue, textOf } from './queue-state'
import { contextFields, profiles, recentTurns, type Encoding, type Field } from './context-tokens'

const sample: UIMessage[] = [
  {id:'q1',role:'user',parts:[{type:'text',text:'Which proof set is ready?'}]},
  {id:'a1',role:'assistant',parts:[{type:'text',text:'The first proof set passed the color check.'}]},
  {id:'q2',role:'user',parts:[{type:'text',text:'Who needs the final proof?'}]},
  {id:'a2',role:'assistant',parts:[{type:'text',text:'Send the approved copy to the print coordinator.'}]},
]

function useCounts(encoding:Encoding, fields:Field[]) {
  const worker=useRef<Worker | null>(null)
  const sequence=useRef(0)
  const [result,setResult]=useState<{fields:Field[]; counts:Map<string,number>; encoding:Encoding} | null>(null)
  const [error,setError]=useState('')
  useEffect(()=>{
    setError('')
    try {
      worker.current=encoding==='cl100k_base' ? new Worker(new URL('./cl100k.worker.ts',import.meta.url),{type:'module'}) :
        new Worker(new URL('./o200k.worker.ts',import.meta.url),{type:'module'})
      worker.current.onerror=()=>setError('The tokenizer could not load. Reopen the measured context to retry.')
    } catch {setError('The tokenizer requires a browser that supports workers.')}
    return ()=>{worker.current?.terminate();worker.current=null}
  },[encoding])
  useEffect(()=>{
    const target=worker.current
    if (!target) return
    const request=++sequence.current
    const timer=window.setTimeout(()=>{
      target.onmessage=({data})=>{
        if (data.request!==sequence.current) return
        if (data.error) setError(data.error)
        else {setError('');setResult({fields,encoding,counts:new Map(data.counts)})}
      }
      target.postMessage({request,fields})
    },60)
    return ()=>{window.clearTimeout(timer);target.onmessage=null}
  },[fields,encoding])
  return {counts:result?.fields===fields && result.encoding===encoding ? result.counts : null,error}
}

export function LiveContext() {
  const [encoding,setEncoding]=useState<Encoding>('cl100k_base')
  const [working,setWorking]=useState(8192)
  const [reserve,setReserve]=useState(256)
  const [sources,setSources]=useState(savedSources)
  const [selected,setSelected]=useState<string[]>([])
  const [history,setHistory]=useState(sample)
  const [backup,setBackup]=useState<UIMessage[] | null>(null)
  const [instruction,setInstruction]=useState('Use the supplied sources and identify the next reviewer.')
  const [prompt,setPrompt]=useState('What is the next step?')
  const [prepared,setPrepared]=useState<Field[] | null>(null)
  const included=useMemo(()=>sources.filter(source=>selected.includes(source.id)),[sources,selected])
  const fields=useMemo(()=>contextFields(instruction,included,history,prompt),[instruction,included,history,prompt])
  const {counts,error}=useCounts(encoding,fields)
  const total=counts ? [...counts.values()].reduce((sum,n)=>sum+n,0) : 0
  const budget=Math.min(profiles[encoding].limit,working)
  const fileCounts=included.map(source=>({label:source.name,tokens:counts?.get('source:'+source.id)??0}))
  const segments=[
    {label:'Instructions',tokens:counts?.get('instruction')??0},
    {label:'Files',tokens:fileCounts.reduce((sum,row)=>sum+row.tokens,0),details:fileCounts},
    {label:'Conversation',tokens:history.reduce((sum,row)=>sum+(counts?.get('history:'+row.id)??0),0)},
    {label:'Prompt',tokens:counts?.get('prompt')??0},
    {label:'Reserved output',tokens:reserve},
  ]
  const canPrepare=Boolean(counts && prompt.trim() && total+reserve<=budget)
  useEffect(()=>setPrepared(null),[fields,budget,reserve,encoding])
  return <Card className="aui-panel aui-stack aui-context-panel" role="region" aria-label="Measured context">
    <div className="aui-row aui-wrap aui-between">
      <label>Tokenizer model<NativeSelect value={encoding} onChange={e=>{const value=e.target.value as Encoding;setEncoding(value);setWorking(profiles[value].limit)}}>
        {(Object.keys(profiles) as Encoding[]).map(id=><NativeSelectOption key={id} value={id}>{profiles[id].model} · {id}</NativeSelectOption>)}
      </NativeSelect></label>
      <label>Working budget<Input type="number" min={1} max={profiles[encoding].limit} value={working} onChange={e=>setWorking(Math.min(profiles[encoding].limit,Math.max(1,e.target.valueAsNumber||1)))}/></label>
      <label>Reserve for output<Input type="number" min={0} max={profiles[encoding].limit} value={reserve} onChange={e=>setReserve(Math.min(profiles[encoding].limit,Math.max(0,e.target.valueAsNumber||0)))}/></label>
    </div>
    {counts ? <><TokenMeter segments={segments} limit={budget} variant="matrix" model={profiles[encoding].model}/>
      <small role="status">{total} input tokens · {reserve} reserved for output · {Math.max(0,budget-total-reserve)} available</small></> :
      <small role="status">{error || 'Counting text…'}</small>}
    <label>System instruction<Textarea rows={2} value={instruction} maxLength={6000} onChange={e=>setInstruction(e.target.value)}/></label>
    <label>Prompt to budget<Textarea rows={2} value={prompt} maxLength={8000} onChange={e=>setPrompt(e.target.value)}/></label>
    <details><summary>Choose source files ({included.length})</summary>
      {sources.map(source=><label className="aui-toggle" key={source.id}><input type="checkbox" checked={selected.includes(source.id)}
        onChange={e=>setSelected(e.target.checked?[...selected,source.id]:selected.filter(id=>id!==source.id))}/>{source.name}</label>)}
      <KnowledgeSources initial={[]} onStore={setSources}/>
    </details>
    <details><summary>Conversation history ({history.length})</summary>
      <ol>{history.map(message=><li key={message.id}><strong>{message.role}</strong> {textOf(message)}</li>)}</ol>
      <div className="aui-row aui-wrap">
        <Button size="sm" variant="outline" onClick={()=>{const queue=loadQueue();setHistory(queue.messages);setBackup(null);setPrompt(queue.pending[0]?.content||queue.draft)}}>Load queue conversation</Button>
        <Button size="sm" variant="outline" disabled={history.filter(row=>row.role==='user').length<2} onClick={()=>{setBackup(history);setHistory(recentTurns(history))}}>Keep recent turns</Button>
        <Button size="sm" variant="ghost" disabled={!history.length} onClick={()=>{setBackup(history);setHistory([])}}>Clear conversation</Button>
        {backup && <Button size="sm" variant="ghost" onClick={()=>{setHistory(backup);setBackup(null)}}>Undo history change</Button>}
      </div>
    </details>
    <div className="aui-row aui-between aui-wrap"><small>Text content only. Provider chat framing is excluded.</small>
      <Button size="sm" disabled={!canPrepare} onClick={()=>setPrepared(fields)}>Prepare measured request</Button></div>
    {prepared && canPrepare && <details className="cm-json" open><summary>Measured request</summary>
      <pre>{JSON.stringify({model:profiles[encoding].model,encoding,maxOutputTokens:reserve,inputTokens:total,messages:prepared.map(({role,text})=>({role,content:text}))},null,2)}</pre>
    </details>}
  </Card>
}
