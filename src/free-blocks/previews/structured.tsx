import { Input } from '../../ui/input'
import { Button } from '../../ui/button'
import { generateText, jsonSchema, Output, simulateReadableStream, streamText } from 'ai'
import { useEffect, useRef, useState } from 'react'
import { fixtureModel } from '../../agent-controls/model'
import './structured.css'

type Recipe = { name:string; ingredients:string[]; instructions:string }
type Menu = { cocktails:Recipe[] }
const samples = [
  {name:'Ruby soda', ingredients:['60 ml cranberry juice','15 ml lime','90 ml soda'], instructions:'Pour the juice and lime over ice, then top with soda.'},
  {name:'Orchard fizz', ingredients:['75 ml apple juice','15 ml lemon','60 ml sparkling water'], instructions:'Mix the juice and lemon in a chilled glass. Finish with sparkling water.'},
  {name:'Ginger cooler', ingredients:['80 ml ginger beer','40 ml pear juice','Mint sprig'], instructions:'Stir the pear juice into the ginger beer. Gently clap the mint and garnish.'},
  {name:'Citrus highball', ingredients:['60 ml orange juice','15 ml lemon','90 ml soda'], instructions:'Combine citrus juices in a tall glass. Add ice and soda.'},
  {name:'Mint garden', ingredients:['5 mint leaves','45 ml cucumber juice','90 ml tonic'], instructions:'Press the mint lightly, add cucumber juice and strain into tonic.'},
  {name:'Berry steep', ingredients:['80 ml hibiscus tea','4 berries','10 ml honey syrup'], instructions:'Crush the berries with syrup, add cold tea and strain over ice.'},
  {name:'Amber tea', ingredients:['100 ml black tea','20 ml peach purée','Lemon peel'], instructions:'Shake cooled tea with peach purée and ice. Pour and garnish with the peel.'},
  {name:'Lime spritz', ingredients:['20 ml lime','10 ml syrup','100 ml soda'], instructions:'Swirl the syrup with lime juice, fill with ice and add soda.'},
  {name:'Peach blossom', ingredients:['50 ml peach juice','70 ml jasmine tea','Lemon wedge'], instructions:'Stir peach juice into chilled tea and serve with lemon.'},
] satisfies Recipe[]

const menuSchema = jsonSchema<Menu>({
  type:'object',properties:{cocktails:{type:'array',items:{type:'object',
    properties:{name:{type:'string'},ingredients:{type:'array',items:{type:'string'}},instructions:{type:'string'}},
    required:['name','ingredients','instructions'],additionalProperties:false}}},required:['cocktails'],additionalProperties:false,
},{validate(value){
  const rows = value && typeof value==='object' && 'cocktails' in value ? value.cocktails : null
  if (Array.isArray(rows) && rows.every(row=>row && typeof row.name==='string' && typeof row.instructions==='string'
    && Array.isArray(row.ingredients) && row.ingredients.every((part:unknown)=>typeof part==='string'))) {
    return {success:true,value:{cocktails:rows}}
  }
  return {success:false,error:new Error('Each drink needs a name, ingredients and instructions.')}
}})

type Model = ReturnType<typeof fixtureModel>
type ProviderStream = Awaited<ReturnType<Model['doStream']>>['stream']
type Chunk = ProviderStream extends ReadableStream<infer T> ? T : never
function menuModel(menu:Menu):Model {
  const body=JSON.stringify(menu)
  const base=fixtureModel(()=>({type:'text',text:body}))
  return {...base,async doStream(){
    const parts:Chunk[]=[{type:'stream-start',warnings:[]},{type:'text-start',id:'menu'}]
    for(let i=0;i<body.length;i+=26) parts.push({type:'text-delta',id:'menu',delta:body.slice(i,i+26)})
    parts.push({type:'text-end',id:'menu'},{type:'finish',finishReason:{unified:'stop',raw:'stop'},
      usage:{inputTokens:{total:undefined,noCache:undefined,cacheRead:undefined,cacheWrite:undefined},
        outputTokens:{total:undefined,text:undefined,reasoning:undefined}}})
    return {stream:simulateReadableStream({chunks:parts,initialDelayInMs:0,chunkDelayInMs:55})}
  }}
}
const recipeModes = {
  'basics-stream-object':{title:'Streaming drinks menu',provider:'Streaming',offset:0},
  'basics-generate-object-openai':{title:'OpenAI structured menu',provider:'OpenAI',offset:1},
  'basics-generate-object-claude':{title:'Claude structured menu',provider:'Claude',offset:3},
  'basics-generate-object-google':{title:'Google structured menu',provider:'Google',offset:6},
} as const
type RecipeMode=keyof typeof recipeModes
function selectRecipes(prompt:string,offset:number):Recipe[] {
  const query=[...new Set(prompt.toLowerCase().match(/[a-z]{3,}/g) ?? [])]
  const ranked = samples.map((_,i)=>{
    const recipe=samples[(i+offset)%samples.length]
    const terms=(recipe.name+' '+recipe.ingredients.join(' ')).toLowerCase()
    return {recipe,score:query.filter(word=>terms.includes(word)).length}
  })
  return ranked.sort((a,b)=>b.score-a.score).slice(0,3).map(item=>item.recipe)
}

type PartialRecipe={name?:string; ingredients?:(string|undefined)[]; instructions?:string}
function Drinks({slug}:{slug:RecipeMode}) {
  const {title,provider,offset}=recipeModes[slug]
  const streaming=slug==='basics-stream-object'
  const [prompt,setPrompt]=useState('')
  const [rows,setRows]=useState<PartialRecipe[]>(()=>streaming ? [] : selectRecipes('',offset))
  const [status,setStatus]=useState<'sample'|'working'|'finished'|'stopped'|'error'>('sample')
  const run=useRef<AbortController|null>(null)
  useEffect(()=>()=>{run.current?.abort()},[])
  async function generate(){
    if(!prompt.trim() || run.current) return
    const controller=new AbortController()
    run.current=controller
    setStatus('working');setRows([])
    const options={model:menuModel({cocktails:selectRecipes(prompt,offset)}),output:Output.object({schema:menuSchema}),prompt,abortSignal:controller.signal}
    try {
      if(streaming){
        const result=streamText(options)
        for await(const item of result.partialOutputStream) {
          if (!controller.signal.aborted) setRows(item.cocktails?.filter((row):row is PartialRecipe=>Boolean(row)) ?? [])
        }
        if (!controller.signal.aborted) setRows((await result.output).cocktails)
      } else {
        const result=await generateText(options)
        if(!controller.signal.aborted) setRows(result.output.cocktails)
      }
      if(!controller.signal.aborted) setStatus('finished')
    } catch {
      if(!controller.signal.aborted) setStatus('error')
    } finally {if(run.current===controller) run.current=null}
  }
  return <section className={'fs-preview fs-drinks fs-'+provider.toLowerCase()}>
    <header><h3>{title}</h3><small>Local SDK fixture · alcohol-free recipes</small></header>
    <form onSubmit={event=>{event.preventDefault();void generate()}}>
      <label>Menu brief<Input value={prompt} maxLength={280} placeholder="Try mint, lime, peach or tea…" onChange={e=>setPrompt(e.target.value)}/></label>
      {status==='working' && streaming ? <Button variant="outline" key="stop" type="button" onClick={event=>{event.preventDefault();run.current?.abort();run.current=null;setStatus('stopped')}}>Stop</Button> :
        <Button key="generate" type="submit" disabled={!prompt.trim()||status==='working'}>{streaming ? 'Stream menu' : 'Generate menu'}</Button>}
    </form>
    <small role="status">{status==='sample' ? (streaming ? 'Enter a brief to stream recipe fields.' : 'Example menu') :
      status==='working' ? 'Generating…' : status==='error' ? 'Could not validate the menu.' : status==='stopped' ? 'Stream stopped.' : rows.length+' recipes validated'}</small>
    <ol className="fs-recipes">{rows.map((row,i)=><li key={i}>
      <span className="fs-index" aria-hidden="true">{String(i+1).padStart(2,'0')}</span>
      <div><h4>{row.name || 'Receiving recipe…'}</h4>
      {provider==='Claude' && row.instructions && <p>{row.instructions}</p>}
      {row.ingredients && <div className="fs-ingredients">{row.ingredients.filter(Boolean).map((ingredient,j)=><span key={j}>{ingredient}</span>)}</div>}
      {provider!=='Claude' && row.instructions && <p>{row.instructions}</p>}</div>
    </li>)}</ol>
  </section>
}

const gateExamples=['Count the print proofs','Replace the final layout','Archive the client folder']
function Gate(){
  const [draft,setDraft]=useState('')
  const [decision,setDecision]=useState<{text:string;probability:number;status:'passed'|'held'|'approved'|'dismissed'}>()
  function evaluate(text:string){
    if(!text.trim()) return
    const probability=/\b(replace|overwrite|delete|archive|publish|send|remove)\b/i.test(text) ? .12 :
      /^(count|list|read|inspect|show)\b/i.test(text.trim()) ? .96 : .51
    setDecision({text,probability,status:probability>=.9 ? 'passed' : 'held'})
  }
  return <section className="fs-preview fs-gate"><header><h3>Action gate</h3><small>Local score fixture · approval floor 90%</small></header>
    <div className="fs-presets">{gateExamples.map(item=><Button variant="outline" key={item} onClick={()=>{setDraft(item);evaluate(item)}}>{item}</Button>)}</div>
    <form onSubmit={e=>{e.preventDefault();evaluate(draft)}}><label>Proposed action<Input value={draft} maxLength={200} onChange={e=>setDraft(e.target.value)} placeholder="Describe a studio action"/></label><Button type="submit" disabled={!draft.trim()}>Evaluate</Button></form>
    <div className="fs-gate-stage" data-open={decision?.status==='passed'||decision?.status==='approved'} aria-hidden="true"><i/><em/><i/></div>
    <div className="fs-gate-readout" role="status"><strong>{decision ? {passed:'Cleared by the gate',held:'Held for review',approved:'Approved locally',dismissed:'Dismissed'}[decision.status] : 'Awaiting an action'}</strong>
      {decision && <><p>{decision.text}</p><meter min="0" max="1" value={decision.probability} aria-label="Local safety score"/><small>{Math.round(decision.probability*100)}% estimated safe · 90% required</small></>}
    </div>
    {decision?.status==='held' && <div className="fs-presets"><Button variant="outline" onClick={()=>setDecision({...decision,status:'approved'})}>Approve locally</Button><Button variant="outline" onClick={()=>setDecision({...decision,status:'dismissed'})}>Dismiss</Button></div>}
  </section>
}

const teams=['Billing','Technical','Account','Other'] as const
const vocab=[/\b(bill|invoice|charge|refund|payment)\w*/gi,/\b(bug|error|integration|outage|crash)\w*/gi,/\b(login|profile|password|sign[ -]?in|account)\w*/gi,/\b(general|feedback|suggestion|newsletter)\w*/gi]
const messages=['Refund a duplicate charge','The integration crashes','My account has a billing error']
type Ticket={id:number;message:string;queue:string;confidence:number;probability:number}
function Router(){
  const [draft,setDraft]=useState('')
  const [tickets,setTickets]=useState<Ticket[]>([])
  const serial=useRef(0)
  function deliver(message:string){
    if(!message.trim()) return
    const counts=vocab.map(re=>message.match(re)?.length ?? 0)
    const total=counts.reduce((a,b)=>a+b,0)
    const best=Math.max(...counts),index=counts.indexOf(best)
    const probability=total ? best/total : 0
    const confidence=total ? Math.min(.99,.46+.44*probability+.03*best) : .2
    const ticket={id:++serial.current,message,confidence,probability,queue:confidence>=.6 && probability>=.7 ? teams[index] : 'Review'}
    setTickets(previous=>[...previous,ticket])
  }
  const latest=tickets.at(-1)
  return <section className="fs-preview fs-router"><header><h3>Confidence router</h3><small>Local scoring fixture · four destination queues</small></header>
    <div className="fs-presets">{messages.map(message=><Button variant="outline" key={message} onClick={()=>setDraft(message)}>{message}</Button>)}</div>
    <form onSubmit={e=>{e.preventDefault();deliver(draft)}}><label>Incoming message<Input value={draft} maxLength={200} placeholder="Describe the request…" onChange={e=>setDraft(e.target.value)}/></label><Button type="submit" disabled={!draft.trim()}>Route</Button></form>
    <div className="fs-review"><strong>Human review</strong>{tickets.filter(ticket=>ticket.queue==='Review').map(ticket=><p key={ticket.id}>{ticket.message}</p>)}</div>
    <div className="fs-boards">{teams.map(team=><section key={team} aria-label={team}><h4>{team}</h4>{tickets.filter(ticket=>ticket.queue===team).map(ticket=><p key={ticket.id}>{ticket.message}</p>)}</section>)}</div>
    {latest && <small role="status">{latest.queue} · {Math.round(latest.confidence*100)}% confidence · {Math.round(latest.probability*100)}% selected share</small>}
  </section>
}

const stock=[
 ['✂️','Scissors','tools cut craft'],['🧵','Thread','tools sewing craft'],['🔔','Bell','sound music metal'],['🎺','Trumpet','sound music brass'],
 ['🥨','Pretzel','food snack bakery'],['🍊','Orange','food fruit sweet'],['🍐','Pear','food fruit sweet'],['🧁','Cupcake','food sweet bakery'],
 ['🧤','Gloves','wear clothing hands'],['🧢','Cap','wear clothing head'],['🧣','Scarf','wear clothing neck'],
 ['⚾','Baseball','sport ball'],['🎾','Tennis ball','sport ball'],['🔨','Hammer','tools metal'],['🧀','Cheese','food dairy'],['👕','Shirt','wear clothing'],
]
const filters=['Food','Tools','Sound','Wear','Sport','Sweet']
function Search(){
  const [query,setQuery]=useState('')
  const [detail,setDetail]=useState('')
  const terms=(query.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter(term=>!['things','something','items','which','that','are','the','for','make','used','with','can','you','a','in','of'].includes(term))
  function score(item:string[]){
    if(!terms.length) return 0
    const text=(item[1]+' '+item[2]).toLowerCase()
    return terms.filter(term=>text.includes(term)).length/terms.length
  }
  const matches=stock.filter(item=>score(item)>=.7)
  function update(value:string){setQuery(value);setDetail('')}
  return <section className="fs-preview fs-search"><header><h3>Search the item shelf</h3><small>Local tag evaluator · 70% match floor</small></header>
    <label>Search this catalog<Input type="search" value={query} maxLength={180} placeholder="Try something sweet…" onChange={e=>update(e.target.value)}/></label>
    <div className="fs-presets">{filters.map(filter=><Button variant="ghost" key={filter} aria-pressed={query===filter} onClick={()=>update(filter)}>{filter}</Button>)}</div>
    <div className="fs-shelf" aria-label="Catalog items">{stock.map(item=><Button variant="ghost" key={item[1]} type="button" aria-label={item[1]} aria-pressed={detail===item[1]}
      data-match={!query.trim()||matches.includes(item)} onClick={()=>setDetail(item[1])}><span aria-hidden="true">{item[0]}</span><small>{item[1]}</small></Button>)}</div>
    <p role="status">{query.trim() ? matches.length+' of '+stock.length+' match' : stock.length+' items on the shelf'}
      {detail && ' · '+detail+' · '+Math.round(score(stock.find(item=>item[1]===detail)!)*100)+'% match'}</p>
  </section>
}

export default function StructuredPreview({slug}:{slug:string}){
  if(Object.hasOwn(recipeModes,slug)) return <Drinks key={slug} slug={slug as RecipeMode}/>
  if(slug==='jev-action-gate')return <Gate/>
  if(slug==='jev-confidence-router')return <Router/>
  if(slug==='jev-search-filter')return <Search/>
  return null
}
