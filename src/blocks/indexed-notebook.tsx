import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { GatewayDraft } from '../templates/GatewayDraft'
import { ImportPassages } from '../templates/portable-controls'
import { encodeValues, gatewayEncoder, rankEncoded, validVector } from '../templates/passage-embeddings'
import { portableKey, readSavedIndex, type OpenIndex } from '../templates/portable-index'
import { indexSources, knowledgeKey, loadKnowledge, locatedPassages, rankPassages, type Passage } from '../templates/knowledge-model'

function CitedDraft({question,hits,open}:{question:string;hits:Passage[];open:(hit:Passage)=>void}) {
  const [answer,setAnswer]=useState('')
  const context=hits.map((hit,i)=>'['+(i+1)+'] '+hit.source.slice(0,80)+' · '+hit.location.slice(0,80)+' — '+hit.sentence.slice(0,680)).join('\n')
  return <>
    {answer&&<p className="fwb-cited-answer">{answer.split(/(\[\d+\])/g).map((part,i)=>{
      const index=/^\[(\d+)\]$/.exec(part)
      const hit=index&&hits[Number(index[1])-1]
      return hit ? <Button key={i} variant="outline" size="xs" aria-label={'Open answer citation '+index[1]}
        onClick={()=>open(hit)}>{part}</Button> : part
    })}</p>}
    <GatewayDraft label="Stream a cited answer" prompt={'Answer the question using only the excerpts below. Cite each statement using its numbered citation, such as [1].\nQuestion: '+
      question.slice(0,650)+'\nExcerpts:\n'+context} accept={setAnswer}/>
  </>
}

export function IndexedNotebook() {
  const [workspace,setWorkspace]=useState(loadKnowledge), [query,setQuery]=useState(''), [question,setQuestion]=useState<string>()
  const [selected,setSelected]=useState<Passage|null>(null)
  const agent=workspace.agents.find(item=>item.id===workspace.selected)!
  const [portable,setPortable]=useState(readSavedIndex)
  const sourceMap=useMemo(()=>{
    const sources=portable?.archive.sources ?? workspace.sources.filter(source=>agent.sources.includes(source.name))
    return new Map(sources.map(s=>[s.name,s]))
  },[workspace,agent,portable])
  const [filter,setFilter]=useState('')
  const activeFilter=sourceMap.has(filter)?filter:''
  const index=useMemo(()=>{
    if (!portable) return indexSources(activeFilter?[sourceMap.get(activeFilter)!]:[...sourceMap.values()])
    return activeFilter ? { weights:portable.index.weights, vectors:portable.index.vectors.filter(p=>p.source===activeFilter) } : portable.index
  },[portable,sourceMap,activeFilter])
  function switchIndex(next:OpenIndex|null) {
    setPortable(next);setFilter('');setQuestion(undefined);setQuery('');setSelected(null)
  }
  const dense=portable?.archive.format==='fieldwork-rag-index/2' ? portable : null
  const [attempt,setAttempt]=useState(0)
  const [encoded,setEncoded]=useState<{source:OpenIndex;query:string;vector?:number[];error?:string}>()
  useEffect(()=>{
    if(!dense||!question)return
    const controller=new AbortController()
    setEncoded(undefined)
    void encodeValues(dense.archive.encoder,[question],controller.signal).then(([vector])=>{
      if(!validVector(vector,dense.archive.dimensions))throw new Error('The query and document dimensions differ.')
      if(!controller.signal.aborted)setEncoded({source:dense,query:question,vector})
    }).catch(e=>{
      if(!controller.signal.aborted)setEncoded({source:dense,query:question,error:e instanceof Error?e.message:'Could not embed the query.'})
    })
    return ()=>controller.abort()
  },[dense,question,attempt])
  const reply=encoded?.source===dense && encoded?.query===question ? encoded : null
  const pending=!!(dense&&question&&!reply)
  const hits=dense ? reply?.vector ? rankEncoded(dense.index,reply.vector,activeFilter) : [] : question?rankPassages(index,question):[]
  const reader=useRef<HTMLElement>(null)
  useEffect(()=>{
    function refresh(event:StorageEvent) {
      if(event.key===portableKey||event.key===null)switchIndex(readSavedIndex())
      if(event.key===knowledgeKey||event.key===null){setWorkspace(loadKnowledge());setSelected(null)}
    }
    window.addEventListener('storage',refresh)
    return ()=>window.removeEventListener('storage',refresh)
  },[])
  function show(hit:Passage) { setSelected(hit);requestAnimationFrame(()=>reader.current?.focus()) }
  const active=selected&&sourceMap.get(selected.source)
  return <div className="fwb-rag">
    <header className="fwb-heading"><div><strong>{portable?.archive.name ?? agent.name}</strong><p className="fwb-meta">{sourceMap.size} enabled sources · {index.vectors.length} indexed passages</p></div>
      <a href="#knowledge-workbench">Manage documents</a></header>
    <ImportPassages loaded={portable} select={switchIndex}/>
    <details className="fwb-evidence" open={!question}><summary>Choose searchable documents</summary><div className="fwb-rag-sources">
      {['',...sourceMap.keys()].map(name=><Button key={name} variant="outline" aria-pressed={activeFilter===name} onClick={()=>{setFilter(name);setSelected(null)}}>
        <strong>{name||'All enabled sources'}</strong><small>{name?locatedPassages(sourceMap.get(name)!).length+' passages':(portable?.archive.name ?? agent.name)}</small></Button>)}</div></details>
    {question&&<><div className="fwb-message fwb-user"><p>{question}</p></div>
      {pending?<p role="status">Encoding your question…</p>:reply?.error?<div><p role="alert">{reply.error}</p>
        <Button variant="outline" onClick={()=>setAttempt(n=>n+1)}>Retry query</Button></div>:hits.length?<div className="fwb-notebook-reply">{hits.map((hit,i)=><p key={hit.source+hit.index} className="fwb-cited-excerpt">{hit.sentence}{' '}
        <Button variant="outline" size="xs" aria-label={'Open '+hit.source+', '+hit.location} onClick={()=>show(hit)}>{i+1}</Button><small className="fwb-meta"> {hit.source} · {hit.location}</small></p>)}
        <CitedDraft key={JSON.stringify([question,activeFilter,...hits.map(hit=>[hit.source,hit.index,hit.sentence,hit.location])])}
          question={question} hits={hits} open={show}/></div>:<p className="fwb-empty">{portable ? 'No indexed passage matches this question.' : agent.fallback}</p>}</>}
    {active&&selected&&<section ref={reader} tabIndex={-1} aria-label="Indexed source passage" className="fwb-source-detail">
      <div className="fwb-actions"><strong>{active.name}</strong><Button variant="ghost" size="xs" onClick={()=>setSelected(null)}>Close passage</Button></div>
      {locatedPassages(active).slice(Math.max(0,selected.index-1),selected.index+2).map((p,i)=><p key={i}><small>{p.location} · </small>
        {Math.max(0,selected.index-1)+i===selected.index?<mark>{p.sentence}</mark>:p.sentence}</p>)}</section>}
    <form className="fwb-form fwb-chat-composer" onSubmit={e=>{e.preventDefault();if(query.trim()){setQuestion(query.trim());setSelected(null);setQuery('')}}}>
      {dense&&gatewayEncoder(dense.archive.encoder)&&<small>Search sends this question to the local Gateway using {dense.archive.encoder.slice(8)}.</small>}
      <div className="fwb-inline"><Input aria-label="Search indexed documents" placeholder="Ask about an indexed document…" value={query} onChange={e=>setQuery(e.target.value)}/>
        <Button type="submit" className="fwb-primary" disabled={!query.trim()} aria-label="Retrieve indexed passages">↑</Button></div></form>
  </div>
}
