import { useEffect, useRef, useState } from 'react'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Textarea } from '../ui/textarea'
import { downloadText } from './common'
import { checkpoint, embeddingJobKey, jobArchive, newJob, nextBatch, rowsFor, savedJob, type EmbeddingJob } from './embedding-job'
import { importKnowledge } from './knowledge-import'
import type { Source } from './knowledge-model'
import { localEncoder, localService } from './passage-embeddings'
import { maxIndexBytes, openIndex, portableKey, type OpenIndex } from './portable-index'

const sample:Source={name:'Print room notes',body:'The proof press is beside the west sink.\nThe hand roller is in the blue drawer.\nThe ink cupboard opens at noon.\nAprons hang on the oak pegs.\nDry the test sheet on the maple rack.'}
function restore() {
  try { return savedJob() } catch { return null }
}
export function PassageBuilder({workspace}:{workspace:Source[]}) {
  const [job,setJob]=useState(restore)
  const [editing,setEditing]=useState(!job), [sources,setSources]=useState<Source[]>([])
  const [name,setName]=useState('Passage notebook'), [kind,setKind]=useState('local'), [model,setModel]=useState('openai/text-embedding-3-small')
  const [batch,setBatch]=useState(2), [tab,setTab]=useState('Files'), [body,setBody]=useState(''), [filename,setFilename]=useState('')
  const [error,setError]=useState(''), [busy,setBusy]=useState(false)
  const active=useRef<AbortController|null>(null), upload=useRef<HTMLInputElement>(null), finished=useRef<HTMLInputElement>(null)
  useEffect(()=>{
    function refresh(e:StorageEvent){if(e.key===embeddingJobKey || e.key===null){setJob(restore());setEditing(false)}}
    window.addEventListener('storage',refresh)
    return ()=>{active.current?.abort();window.removeEventListener('storage',refresh)}
  },[])
  const count=job ? rowsFor(job.sources).length : 0
  const step=editing || !job ? 1 : job.completed.length<count ? 2 : 3
  function add(list:Source[]) {
    setSources(previous=>{
      const seen=new Set(previous.map(s=>s.name))
      return [...previous,...list.filter(s=>{if(seen.has(s.name))return false;seen.add(s.name);return true})]
    })
  }
  async function files(list:FileList|null) {
    if (!list?.length || active.current) return
    const controller=new AbortController()
    active.current=controller;setError('');setBusy(true)
    try {
      const all=[]
      for (const file of Array.from(list)) all.push(await importKnowledge(file,controller.signal,()=>{}))
      controller.signal.throwIfAborted()
      add(all)
    } catch(e) {if(!controller.signal.aborted)setError(e instanceof Error?e.message:'Could not read source.')}
    finally {if(active.current===controller){active.current=null;setBusy(false)}}
  }
  async function exclusive(task:()=>Promise<void>) {
    if(active.current)return
    const controller=new AbortController()
    active.current=controller;setBusy(true);setError('')
    try {
      if(navigator.locks) await navigator.locks.request(embeddingJobKey,{ifAvailable:true},async lock=>{
        if(!lock)throw new Error('Another tab is embedding this index.')
        controller.signal.throwIfAborted();await task()
      })
      else await task()
    } catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:'Could not save the embedding job.')}
    finally{if(active.current===controller){active.current=null;setBusy(false)}}
  }
  function begin() {
    void exclusive(async()=>{
      const next=newJob(name,sources,kind==='local'?localEncoder:'gateway:'+model.trim(),batch)
      checkpoint(next,job);setJob(next);setEditing(false)
    })
  }
  function run(all:boolean) {
    if(!job)return
    void exclusive(async()=>{
      const signal=active.current!.signal
      let previous=job
      do {
        const next=await nextBatch(previous,signal)
        signal.throwIfAborted()
        checkpoint(next,previous);setJob(next);previous=next
        if(all && previous.completed.length<count) {
          await new Promise(resolve=>setTimeout(resolve,0))
          signal.throwIfAborted()
        }
      }while(all && previous.completed.length<count)
    })
  }
  function openNotebook(archive:OpenIndex['archive']) {
    const text=JSON.stringify(archive)
    if(new Blob([text]).size>maxIndexBytes)throw new Error('The portable index exceeds 4 MiB.')
    try {localStorage.setItem(portableKey,text)}
    catch {throw new Error('Could not save this index for the notebook. Download the file and open it in the retrieval notebook.')}
    location.hash='retrieval-notebook'
  }
  async function openFile(file:File) {
    if(file.size>maxIndexBytes){setError('Choose an index of 4 MiB or less.');return}
    try { openNotebook(openIndex(JSON.parse(await file.text())).archive) }
    catch(e){setError(e instanceof SyntaxError?'Choose a valid index JSON file.':e instanceof Error?e.message:'Could not open the index.')}
  }
  function download() {
    if(!job)return
    try{
      const text=JSON.stringify(jobArchive(job))
      if(new Blob([text]).size>maxIndexBytes)throw new Error('The exported index exceeds 4 MiB. Use a smaller corpus.')
      downloadText('embedded-passages.json',text,'application/json')
    }catch(e){setError(e instanceof Error?e.message:'Could not export the index.')}
  }
  return <section className="fwb-builder" aria-label="Passage index builder">
    <header><h4>Passage index builder</h4><p>Prepare a searchable index for the retrieval notebook.</p></header>
    <ol className="fwb-builder-steps">{[['Add sources','Choose files or paste text.'],['Embed passages','Save each completed batch.'],['Export index','Download vectors and original locations.']].map(([label,detail],i)=>
      <li key={label} aria-current={step===i+1?'step':undefined}><span>{i+1}</span><div><strong>{label}</strong><small>{detail}</small></div></li>)}</ol>
    <section className="fwb-builder-panel">
      {step===1 ? <>
        <h4>Add sources</h4>
        <div className="fwb-actions">{['Files','Paste'].map(t=><Button key={t} variant="outline" size="sm" aria-pressed={tab===t} onClick={()=>setTab(t)}>{t}</Button>)}
          <Button variant="ghost" size="sm" disabled={busy} onClick={()=>add([sample])}>Add sample</Button></div>
        {tab==='Files'?<div className="lab-rag-drop" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();void files(e.dataTransfer.files)}}>
          <Button variant="ghost" disabled={busy} onClick={()=>upload.current?.click()}>Drop documents or browse files</Button>
          <Input ref={upload} hidden multiple type="file" aria-label="Builder source files" accept=".txt,.md,.mdx,.pdf,.csv,.tsv,.json,.xlsx" onChange={e=>{
            const work=files(e.currentTarget.files);e.currentTarget.value='';void work
          }}/></div>:<><label>Source name<Input value={filename} onChange={e=>setFilename(e.target.value)}/></label>
          <label>Paste source text<Textarea value={body} onChange={e=>setBody(e.target.value)}/></label>
          <Button variant="outline" disabled={!filename.trim()||!body.trim()||sources.some(s=>s.name===filename.trim())} onClick={()=>{
            add([{name:filename.trim(),body:body.trim()}]);setFilename('');setBody('')
          }}>Add pasted source</Button></>}
        <Button variant="ghost" size="sm" onClick={()=>add(workspace)}>Add enabled workspace sources</Button>
        {sources.length>0&&<ul>{sources.map(s=><li key={s.name}>{s.name} <Button variant="ghost" size="xs" aria-label={'Remove '+s.name}
          onClick={()=>setSources(sources.filter(item=>item!==s))}>×</Button></li>)}</ul>}
        <details className="fwb-builder-options"><summary>Index and embedding settings</summary>
        <label>Index name<Input value={name} onChange={e=>setName(e.target.value)}/></label>
        <label>Embedding model<select aria-label="Embedding model" value={kind} onChange={e=>setKind(e.target.value)}><option value="local">On-device token hash</option>
          {localService()&&<option value="gateway">Configured AI Gateway</option>}</select></label>
        {kind==='gateway'&&<label>Gateway model ID<Input aria-label="Gateway model ID" value={model} onChange={e=>setModel(e.target.value)}/><small>The local server sends the selected passages to this model.</small></label>}
        <label>Passages per batch<select aria-label="Passages per batch" value={batch} onChange={e=>setBatch(Number(e.target.value))}>{[1,2,4].map(n=><option key={n}>{n}</option>)}</select></label>
        </details>
        <div className="fwb-actions"><Button disabled={busy||!sources.length||!name.trim()} onClick={begin}>{job?'Replace checkpoint and continue':'Continue to embed'}</Button>
          <Button variant="outline" disabled={busy} onClick={()=>finished.current?.click()}>Open existing index</Button>
          <Input hidden ref={finished} type="file" aria-label="Existing passage index" accept=".json,application/json" onChange={e=>{
            const file=e.currentTarget.files?.[0];e.currentTarget.value='';if(file)void openFile(file)
          }}/></div>
        {job&&<Button variant="ghost" onClick={()=>{setEditing(false);setError('')}}>Return to saved index</Button>}
      </>:job&&<>
        <h4>{step===2?'Embed passages':'Export index'}</h4>
        <strong>{job.name}</strong><small>{job.encoder}</small>
        <progress max={count} value={job.completed.length} aria-label="Embedding progress"/>
        <p role="status">{job.completed.length} of {count} passages saved</p>
        <div className="fwb-actions">{step===2?<><Button disabled={busy} onClick={()=>run(true)}>Embed remaining batches</Button>
          <Button variant="outline" disabled={busy} onClick={()=>run(false)}>Embed one batch</Button>
          {busy&&<Button variant="outline" onClick={()=>active.current?.abort()}>Pause embedding</Button>}</>:<>
          <Button onClick={download}>Download embedded index</Button><Button variant="outline" onClick={()=>{
            try {openNotebook(jobArchive(job))} catch(e){setError(e instanceof Error?e.message:'Could not open the notebook.')}
          }}>Search this index</Button></>}
          <Button variant="ghost" disabled={busy} onClick={()=>{setEditing(true);setError('')}}>Start another index</Button></div>
      </>}
      {error&&<p role="alert">{error}</p>}
    </section>
  </section>
}
