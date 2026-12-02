import { Button } from '../ui/button'
import { Textarea } from '../ui/textarea'
import {useChat} from '@ai-sdk/react'
import {isToolUIPart, type UIMessage} from 'ai'
import {useEffect, useState} from 'react'
import {createPatternTransport, marketFor, sources, type Profile} from './engine'
import './patterns.css'

const settings={
 tool:{title:'Station reading',description:'Run the weather tool against the local station index.',presets:['Read Harbor','Read Hilltop','Test missing station']},
 reasoning:{title:'Calculation notebook',description:'A local calculation streams its work summary before the answer.',presets:['Average 8, 12 and 16','What is 15% of 240?']},
 citation:{title:'Reference notes',description:'Read a short answer and inspect the source behind each claim.',presets:['Explain HTTP responses','Explain reduced motion']},
 widget:{title:'Studio support',description:'How can the studio desk help?',presets:['Track a delivery','Return an item','Reset my password']},
 market:{title:'Flash market research',description:'Explore four quarters of modeled demand in the local research collection.',presets:['Cargo bikes','Heat pumps','Refill shops']},
}
type Source={id:string;title:string;url:string}
function CitedText({value,links}:{value:string;links:Source[]}){
 const [selected,setSelected]=useState('')
 const source=links.find(link=>link.id===selected)
 const excerpt=Object.values(sources).find(ref=>ref.url===source?.url)?.excerpt
 return <div className="cp-citation"><p>{value.split(/(\[\d+\])/g).map((segment,i)=>{
   const id=segment.match(/^\[(\d+)\]$/)?.[1]
   return id && links.some(link=>link.id===id) ? <Button variant="ghost" key={i} aria-label={'Open citation '+id} aria-pressed={selected===id}
     onClick={()=>setSelected(selected===id ? '' : id)}>{id}</Button> : segment
 })}</p>{source && <aside aria-label="Source excerpt"><strong>{source.title}</strong><p>{excerpt}</p>
 <a href={source.url} target="_blank" rel="noreferrer">Read source ↗</a></aside>}</div>
}
function Plot({topic}:{topic:string}){
 const series=marketFor(topic)
 if(!series)return null
 const maximum=Math.max(...series.values)
 return <figure className="cp-plot"><figcaption>{series.topic} · {series.unit}</figcaption><div>{series.values.map((value,i)=>
  <div key={i}><b>{value}</b><i style={{height:Math.round(value/maximum*65)+'px'}}/><small>Q{i+1}</small></div>)}</div></figure>
}
function Message({item,profile,prompt}:{item:UIMessage;profile:Profile;prompt:string}){
 const links=item.parts.flatMap(part=>part.type==='source-url' ? [{id:part.sourceId,title:part.title || part.url,url:part.url}] : [])
 return <article className={'cp-turn cp-'+item.role}><small>{item.role==='user'?'You':profile==='widget'?'Studio desk':'Local assistant'}</small>
  {item.parts.map((part,i)=>{
   if(part.type==='reasoning') return <details key={i} className="cp-inspector" open={part.state==='streaming'||undefined}><summary>Calculation summary</summary><p>{part.text}</p></details>
   if(isToolUIPart(part)) return <details key={i} className="cp-inspector" open><summary>stationReading <span>{part.state}</span></summary>
      <div><small>Arguments</small><pre>{JSON.stringify(part.input,null,2)}</pre></div>
      {part.state==='output-available' && <div><small>Reading</small><pre>{JSON.stringify(part.output,null,2)}</pre></div>}
      {part.state==='output-error' && <p role="alert">{part.errorText}</p>}
    </details>
   if(part.type!=='text') return null
   return item.role==='assistant'&&profile==='citation' ? <CitedText key={i} value={part.text} links={links}/> : <p key={i}>{part.text}</p>
  })}
  {profile==='market'&&item.role==='assistant'&&item.parts.some(part=>part.type==='text'&&part.state==='done')&&<Plot topic={prompt}/>}
 </article>
}
export function PatternChat({profile}:{profile:Profile}){
 const [transport]=useState(()=>createPatternTransport(profile))
 const {messages,sendMessage,stop,status,error,setMessages}=useChat({transport})
 const [draft,setDraft]=useState('')
 const [collapsed,setCollapsed]=useState(false)
 const config=settings[profile]
 const busy=status==='submitted'||status==='streaming'
 useEffect(()=>()=>{void stop()},[stop])
 function submit(text:string){
  if(!text.trim()||busy)return
  setDraft('')
  void sendMessage({text:text.trim()})
 }
 if(profile==='widget'&&collapsed)return <div className="cp-widget-launch"><Button variant="outline" onClick={()=>setCollapsed(false)}>Open studio support</Button></div>
 return <section className={'cp-shell cp-view-'+profile}>
  <header><div><h3>{config.title}</h3><small>{profile==='market'?'Local SDK fixture · illustrative figures':'Local SDK fixture'}</small></div>
    {profile==='widget'&&<Button variant="ghost" type="button" onClick={()=>setCollapsed(true)} aria-label="Minimize support chat">−</Button>}
  </header>
  {!messages.length&&<div className="cp-welcome"><p>{config.description}</p></div>}
  <div className="cp-presets">{config.presets.map(text=><Button variant="outline" key={text} disabled={busy} onClick={()=>submit(text)}>{text}</Button>)}</div>
  {!!messages.length&&<div className="cp-log" aria-label="Conversation">{messages.map((item,i)=><Message key={item.id} item={item} profile={profile}
    prompt={messages[i-1]?.parts.flatMap(part=>part.type==='text'?[part.text]:[]).join(' ')||''}/>)}</div>}
  {error&&<p role="alert">{error.message}</p>}
  <form className="cp-compose" onSubmit={event=>{event.preventDefault();submit(draft)}}>
    <label><span className="cp-visually-hidden">Message</span><Textarea value={draft} maxLength={1500} rows={2} onChange={e=>setDraft(e.target.value)} placeholder={
      profile==='market'?'Name a market to analyze…':profile==='tool'?'Request a station reading…':'Write a question…'}
      onKeyDown={e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&!e.nativeEvent.isComposing){e.preventDefault();submit(draft)}}}/></label>
    <div><small role="status">{busy?'Streaming…':messages.length?'Ready':'Ready for a request'}</small>
      {busy?<Button variant="outline" key="stop" type="button" onClick={e=>{e.preventDefault();void stop()}}>Stop</Button>
       :<Button key="send" type="submit" disabled={!draft.trim()}>Send</Button>}</div>
  </form>
  {profile==='widget'&&messages.length>0&&!busy&&<Button variant="outline" className="cp-clear" type="button" onClick={()=>setMessages([])}>Start a new conversation</Button>}
 </section>
}
