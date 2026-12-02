import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { indexSources, knowledgeKey, loadKnowledge, locatedPassages, rankPassages, type Passage } from '../templates/knowledge-model'

export function IndexedNotebook() {
  const [workspace,setWorkspace]=useState(loadKnowledge), [query,setQuery]=useState(''), [question,setQuestion]=useState<string>()
  const [selected,setSelected]=useState<Passage|null>(null)
  const agent=workspace.agents.find(item=>item.id===workspace.selected)!
  const sourceMap=useMemo(()=>new Map(workspace.sources.filter(source=>agent.sources.includes(source.name)).map(s=>[s.name,s])),[workspace,agent])
  const [filter,setFilter]=useState('')
  const activeFilter=sourceMap.has(filter)?filter:''
  const index=useMemo(()=>indexSources(activeFilter?[sourceMap.get(activeFilter)!]:[...sourceMap.values()]),[sourceMap,activeFilter])
  const hits=question?rankPassages(index,question):[]
  const reader=useRef<HTMLElement>(null)
  useEffect(()=>{
    function refresh(event:StorageEvent) {
      if(event.key===knowledgeKey||event.key===null){setWorkspace(loadKnowledge());setSelected(null)}
    }
    window.addEventListener('storage',refresh)
    return ()=>window.removeEventListener('storage',refresh)
  },[])
  const active=selected&&sourceMap.get(selected.source)
  return <div className="fwb-rag">
    <header className="fwb-heading"><div><strong>{agent.name}</strong><p className="fwb-meta">{sourceMap.size} enabled sources · {index.vectors.length} indexed passages</p></div>
      <a href="#knowledge-workbench">Manage documents</a></header>
    <details className="fwb-evidence" open={!question}><summary>Choose searchable documents</summary><div className="fwb-rag-sources">
      {['',...sourceMap.keys()].map(name=><Button key={name} variant="outline" aria-pressed={activeFilter===name} onClick={()=>{setFilter(name);setSelected(null)}}>
        <strong>{name||'All enabled sources'}</strong><small>{name?locatedPassages(sourceMap.get(name)!).length+' passages':agent.name}</small></Button>)}</div></details>
    {question&&<><div className="fwb-message fwb-user"><p>{question}</p></div>
      {hits.length?<div className="fwb-notebook-reply">{hits.map((hit,i)=><p key={hit.source+hit.index} className="fwb-cited-excerpt">{hit.sentence}{' '}
        <Button variant="outline" size="xs" aria-label={'Open '+hit.source+', '+hit.location} onClick={()=>{
          setSelected(hit);requestAnimationFrame(()=>reader.current?.focus())
        }}>{i+1}</Button><small className="fwb-meta"> {hit.source} · {hit.location}</small></p>)}</div>:<p className="fwb-empty">{agent.fallback}</p>}</>}
    {active&&selected&&<section ref={reader} tabIndex={-1} aria-label="Indexed source passage" className="fwb-source-detail">
      <div className="fwb-actions"><strong>{active.name}</strong><Button variant="ghost" size="xs" onClick={()=>setSelected(null)}>Close passage</Button></div>
      {locatedPassages(active).slice(Math.max(0,selected.index-1),selected.index+2).map((p,i)=><p key={i}><small>{p.location} · </small>
        {Math.max(0,selected.index-1)+i===selected.index?<mark>{p.sentence}</mark>:p.sentence}</p>)}</section>}
    <form className="fwb-form fwb-chat-composer" onSubmit={e=>{e.preventDefault();if(query.trim()){setQuestion(query.trim());setSelected(null);setQuery('')}}}>
      <div className="fwb-inline"><Input aria-label="Search indexed documents" placeholder="Ask about an indexed document…" value={query} onChange={e=>setQuery(e.target.value)}/>
        <Button type="submit" className="fwb-primary" disabled={!query.trim()} aria-label="Retrieve indexed passages">↑</Button></div></form>
  </div>
}
