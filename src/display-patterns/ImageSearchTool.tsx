import {useEffect,useId,useRef,useState} from 'react'
import type {DynamicToolUIPart,ToolUIPart,UIMessage} from 'ai'
import {Button} from '../ui/button'
import {Input} from '../ui/input'
import {synthesizeLandscape} from '../free-blocks/previews/images'
import {lake} from '../image-interactions/photo'
import {Controls,Display,Status} from './common'
import lunch from './chickpea-lunch.webp'

interface SearchImage {title:string;url:string;sourceUrl:string;description:string;faviconUrl?:string}
function object(value:unknown):value is Record<string,unknown>{return typeof value==='object'&&value!==null&&!Array.isArray(value)}
function webLink(value:unknown,embedded=false){
  if(typeof value!=='string')return
  if(embedded&&/^data:image\/(png|jpeg|webp);base64,/i.test(value))return value
  try{const url=new URL(value);if(url.protocol==='https:'||url.protocol==='http:')return url.href}catch{/* Invalid links are skipped. */}
}
function readSearch(input:unknown):SearchImage[]{
  const entries=Array.isArray(input)?input:[input]
  const parts=entries.flatMap(item=>object(item)&&Array.isArray(item.parts)?item.parts:[item]).filter(object)
  for(const part of parts.reverse()){
    if(typeof part.type!=='string'||(!part.type.startsWith('tool-')&&part.type!=='dynamic-tool')||part.state!=='output-available')continue
    const output=part.output
    const rows=Array.isArray(output)?output:object(output)?output.images??output.results:undefined
    if(!Array.isArray(rows))continue
    const items:SearchImage[]=[]
    for(const value of rows.slice(0,60)){
      if(!object(value))continue
      const url=webLink(value.imageUrl??value.url,true),sourceUrl=webLink(value.sourceUrl??value.pageUrl)
      if(!url||!sourceUrl||typeof value.title!=='string')continue
      items.push({title:value.title,url,sourceUrl,description:typeof value.description==='string'?value.description:'',faviconUrl:webLink(value.faviconUrl,true)})
    }
    if(items.length||rows.length===0)return items
  }
  throw new Error('Choose a completed image search tool part with an image URL, source URL and title for each result.')
}

function SourceBadge({photo}:{photo:SearchImage}){
  const [failed,setFailed]=useState(false)
  const domain=new URL(photo.sourceUrl).hostname
  return <span className="fwd-source-badge">{photo.faviconUrl&&!failed?<img alt="" src={photo.faviconUrl} onError={()=>setFailed(true)}/>:<b aria-hidden="true">{domain[0].toUpperCase()}</b>}{domain}</span>
}

export function ImageSearchTool({message}:{message?:UIMessage|ToolUIPart|DynamicToolUIPart}={}){
  const [query,setQuery]=useState(''),[selected,setSelected]=useState<number|null>(null),[notice,setNotice]=useState('')
  const [imported,setImported]=useState<SearchImage[]|null>(null)
  const [illustration]=useState(()=>synthesizeLandscape('A violet forest at sunset','graphic'))
  const ref=useRef<HTMLDialogElement>(null),opener=useRef<HTMLButtonElement|null>(null),job=useRef(0)
  const search=useId()
  const base=typeof window==='undefined'?'https://example.org/':window.location.href
  const samples:SearchImage[]=[
    {title:'Lake at sunrise',description:'Landscape · Original photograph',url:lake,sourceUrl:new URL('#edit-region',base).href},
    {title:'Chickpea field lunch',description:'Food · Original photograph',url:lunch,sourceUrl:new URL('#claude-recipe-tool',base).href},
    {title:'Violet forest',description:'Landscape · Local illustration',url:illustration,sourceUrl:new URL('#openai-chat-image',base).href},
  ]
  useEffect(()=>{
    ++job.current
    setQuery('');setSelected(null)
    if(!message){setImported(null);return}
    try{setImported(readSearch(message));setNotice('')}catch(error){setImported([]);setNotice(error instanceof Error?error.message:'Could not read image results.')}
  },[message])
  useEffect(()=>{
    if(selected!==null && ref.current&&!ref.current.open)ref.current.showModal()
    else if(selected===null&&ref.current?.open)ref.current.close()
  },[selected])
  const results=(imported??samples).filter(item=>(item.title+' '+item.description+' '+new URL(item.sourceUrl).hostname).toLowerCase().includes(query.trim().toLowerCase()))
  const active=selected===null?undefined:results[selected]
  function move(by:number){setSelected(current=>current===null||!results.length?null:(current+by+results.length)%results.length)}
  async function load(file:File){
    const seq=++job.current
    try{
      if(file.size>12*1024*1024)throw new Error('Choose a JSON file under 12 MB.')
      const rows=readSearch(JSON.parse(await file.text()))
      if(seq!==job.current)return
      setImported(rows);setQuery('');setSelected(null);setNotice('Search results loaded.')
    }catch(error){if(seq===job.current)setNotice(error instanceof Error?error.message:'Could not read results.')}
  }
  return <Display title="Search the local image library" className="fwd-image-search">
    <div className="fwd-image-grid" aria-label="Photo matches" role="group">{results.map((photo,i)=><Button variant="ghost" key={i} aria-label={photo.title} aria-haspopup="dialog" onClick={e=>{opener.current=e.currentTarget;setSelected(i)}}>
      <img src={photo.url} alt=""/><SourceBadge key={photo.sourceUrl} photo={photo}/></Button>)}</div>
    <p className="fwd-small" role="status">{results.length} {imported?'imported':'local'} {results.length===1?'result':'results'}</p>
    <div className="fwd-form"><label htmlFor={search}>Search local images</label><Input id={search} type="search" value={query} onChange={e=>setQuery(e.target.value)}/></div>
    <details><summary>Use image search output</summary><label className="fwd-field">Image search JSON<Input type="file" accept="application/json,.json" onChange={e=>{const file=e.currentTarget.files?.[0];e.currentTarget.value='';if(file)void load(file)}}/></label>
      {imported&&<Button size="sm" variant="ghost" onClick={()=>{++job.current;setImported(null);setQuery('');setNotice('')}}>Use sample images</Button>}</details>
    <dialog ref={ref} className="fwd-photo-dialog" aria-label="Image preview" onClose={()=>{setSelected(null);opener.current?.focus()}} onKeyDown={e=>{
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();move(e.key==='ArrowLeft'?-1:1)}
    }}>{active&&<><div className="fwi-controls fwi-spread"><strong>{active.title}</strong><Button size="sm" variant="ghost" onClick={()=>ref.current?.close()}>Close preview</Button></div>
      <div className="fwd-lightbox-photo"><img src={active.url} alt={active.title}/><SourceBadge key={active.sourceUrl} photo={active}/></div>
      <Controls label="Image navigation"><Button size="sm" variant="outline" disabled={results.length<2} onClick={()=>move(-1)}>Previous image</Button>
        <span aria-live="polite">{selected!+1} / {results.length}</span><Button size="sm" variant="outline" disabled={results.length<2} onClick={()=>move(1)}>Next image</Button>
        <a href={active.sourceUrl} target="_blank" rel="noreferrer">View source</a><a download="fieldwork-image" href={active.url}>Download original</a></Controls>
    </>}</dialog><Status>{notice}</Status>
  </Display>
}
