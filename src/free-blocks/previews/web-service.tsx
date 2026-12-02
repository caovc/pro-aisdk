import { useEffect, useRef, useState } from 'react'
import { Button } from '../../ui/button'
import { Card } from '../../ui/card'
import { Input } from '../../ui/input'
import { NativeSelect } from '../../ui/native-select'
import { webSources, type WebService } from './web-sources'

const actions = {
  exa:['searchUrls','searchForUrlsContent','searchWikipedia','searchReddit','searchNews'],firecrawl:['searchWeb','scrapeUrl','crawlWebsite','mapWebsite','trackChanges'],cheerio:['scrapeUrl','crawlWebsite'],
  jina:['scrapeUrl','crawlWebsite'],'markdown-new':['scrapeUrl'],
}
type Target = string | {url?:string; title?:string}
interface DocumentResult {
  title?:string; url?:string; content?:string; text?:string; markdown?:string; publishedDate?:string; description?:string; metaDescription?:string
  links?:Target[]; images?:string[]; changeTracking?:{changeStatus:string;added?:string[];removed?:string[]}
}
function httpLink(value?:string) {
  if(!value)return
  try {const u=new URL(value);if(['http:','https:'].includes(u.protocol)&&!u.username&&!u.password)return u.href} catch { /* No navigable link. */ }
}
function Targets({items,label}: {items:Target[];label:string}) {
  return <details><summary>{label} · {items.length}</summary><ul>{items.map((item,i)=>{
    const url=httpLink(typeof item==='string'?item:item.url),title=(typeof item==='string'?item:item.title)||url
    return <li key={i}>{url?<a href={url} target="_blank" rel="noreferrer">{title}</a>:title}</li>
  })}</ul></details>
}
function RecordView({row}:{row:DocumentResult}) {
  const href=httpLink(row.url)
  return <article><h4>{href?<a href={href} target="_blank" rel="noreferrer">{row.title||href}</a>:row.title||'Document'}</h4>
    {row.publishedDate && <time>{row.publishedDate}</time>}
    {(row.description||row.metaDescription) && <p>{row.description||row.metaDescription}</p>}
    {row.changeTracking && <div><strong>Change status · {row.changeTracking.changeStatus}</strong>
      {row.changeTracking.added?.map((line,i)=><p key={i}>+ {line}</p>)}{row.changeTracking.removed?.map((line,i)=><p key={i}>− {line}</p>)}</div>}
    {(row.markdown||row.content||row.text) && <pre>{row.markdown||row.content||row.text}</pre>}
    {row.links && <Targets label="Source links" items={row.links}/>}
    {row.images && <Targets label="Images" items={row.images}/>}
  </article>
}
export function WebToolService({service}:{service:WebService}) {
  const [operation,setOperation]=useState(actions[service][0]),[mode,setMode]=useState('collection')
  const [query,setQuery]=useState('paper'),[source,setSource]=useState('edition'),[limit,setLimit]=useState(3),[depth,setDepth]=useState(2)
  const [result,setResult]=useState<DocumentResult|DocumentResult[]|null>(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false)
  const baseline=useRef(new Map<string,{url:string;content:string}>()),pending=useRef<AbortController|null>(null)
  const local=['127.0.0.1','localhost','[::1]'].includes(location.hostname)
  const [sourceIds,setSourceIds]=useState<string[]>(['edition','binding'])
  const searching=operation.startsWith('search') && operation!=='searchForUrlsContent'
  const selected=webSources.find(item=>item.id===source)!
  useEffect(()=>()=>pending.current?.abort(),[])
  function reset(){
    pending.current?.abort();setResult(null);setMessage('');setBusy(false)
  }
  async function submit(){
    reset()
    const controller=new AbortController()
    pending.current=controller;setBusy(true)
    try{
      const previous=operation==='trackChanges'&&mode==='collection'?baseline.current.get(source):undefined
      const response=await fetch('/api/chat/web-tools',{method:'POST',headers:{'Content-Type':'application/json'},signal:controller.signal,
        body:JSON.stringify({service,operation,mode,source,limit,depth,query,previous,sourceIds})})
      if(!response.ok)throw new Error(response.headers.get('content-type')?.startsWith('text/plain')?await response.text():'Start npm run dev:api and retry.')
      if(!response.headers.get('content-type')?.includes('application/json'))throw new Error('Start npm run dev:api and retry.')
      const data=(await response.json()).result
      if(controller.signal.aborted)return
      if(operation==='trackChanges'&&mode==='collection')baseline.current.set(source,{url:selected.url,content:data.content})
      setResult(data)
    }catch(issue){if(!controller.signal.aborted)setMessage(issue instanceof Error?issue.message:'Could not reach the HTTP service.')}
    finally{if(!controller.signal.aborted)setBusy(false)}
  }
  return <details className="web-service"><summary>Run the HTTP tool</summary><Card className="web-service-panel" size="sm">
    {!local?<p>Start <code>npm run dev:api</code> and <code>npm run dev</code> in a local checkout to use the HTTP service.</p>:<>
      <form onSubmit={e=>{e.preventDefault();void submit()}}>
        <label>Tool operation<NativeSelect value={operation} onChange={e=>{reset();setOperation(e.target.value);setQuery(e.target.value.startsWith('search')?'paper':'')}}>
          {actions[service].map(action=><option key={action}>{action}</option>)}</NativeSelect></label>
        {service!=='cheerio' && <label>Run with<NativeSelect value={mode} onChange={e=>{reset();setMode(e.target.value)}}>
          <option value="collection">Studio extraction service</option><option value="provider">{service==='markdown-new'?'markdown.new':service==='jina'?'Jina Reader':service==='exa'?'Exa API':'Firecrawl API'}</option>
        </NativeSelect></label>}
        {!searching && operation!=='searchForUrlsContent' && <label>Public document<NativeSelect value={source} onChange={e=>{reset();setSource(e.target.value)}}>
          {webSources.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}</NativeSelect></label>}
        {operation==='searchForUrlsContent' && <fieldset><legend>Content sources</legend>{webSources.map(item=><label key={item.id} className="web-source-choice"><input type="checkbox" checked={sourceIds.includes(item.id)} onChange={e=>{reset();setSourceIds(ids=>e.target.checked?[...ids,item.id]:ids.filter(id=>id!==item.id))}}/>{item.title}</label>)}</fieldset>}
        {(searching || operation==='mapWebsite') && <label>{searching?'Research query':'Map filter'}<Input value={query} maxLength={240} onChange={e=>{reset();setQuery(e.target.value)}}/></label>}
        {service!=='exa' && ['mapWebsite','searchWeb','crawlWebsite'].includes(operation) && <label>Result limit<Input type="number" min={1} max={operation==='searchWeb'?20:10} value={limit} onChange={e=>{reset();setLimit(Number(e.target.value))}}/></label>}
        {operation==='crawlWebsite' && <label>Crawl depth<Input type="number" min={1} max={3} value={depth} onChange={e=>{reset();setDepth(Number(e.target.value))}}/></label>}
        {busy?<Button type="button" size="sm" variant="outline" onClick={()=>{reset();setMessage('Request stopped.')}}>Stop request</Button>
          :<Button type="submit" size="sm" disabled={(searching&&!query.trim()) || (operation==='searchForUrlsContent'&&!sourceIds.length)}>{message?'Retry tool':'Run tool'}</Button>}
      </form>
      {mode==='collection' && ['searchWikipedia','searchReddit','searchNews'].includes(operation) && <small>Select Exa API for external domain and news results.</small>}
      {mode==='provider' && <small>{service==='exa'||service==='firecrawl'?'Uses the configured provider account on the local server.':'Sends the selected public document address to the reader service.'}</small>}
      {message && <p role="alert">{message}</p>}
      {result && <section className="web-service-results" aria-label="HTTP tool result">
        {Array.isArray(result)?<><strong>{result.length} results</strong>{result.map((row,i)=><RecordView key={i} row={row}/>)}</>:<RecordView row={result}/>}
        <details><summary>Inspect response JSON</summary><pre>{JSON.stringify(result,null,2)}</pre></details>
      </section>}
    </>}
  </Card></details>
}
