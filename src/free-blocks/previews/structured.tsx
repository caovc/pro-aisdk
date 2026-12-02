import { Button } from '../../ui/button'
import { simulateReadableStream } from 'ai'
import { BasicSettings } from './basic-settings'
import { useBasicRun } from './basic-run'
import { Textarea } from '../../ui/textarea'
import type { Recipe, ModelProfile } from './basic-generation'
import { useState } from 'react'
import { fixtureModel } from '../../agent-controls/model'
import './structured.css'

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

type Model = ReturnType<typeof fixtureModel>
type ProviderStream = Awaited<ReturnType<Model['doStream']>>['stream']
type Chunk = ProviderStream extends ReadableStream<infer T> ? T : never
function menuModel(body:string):Model {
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
function selectRecipes(prompt:string,offset:number,limit=3):Recipe[] {
  const query=[...new Set(prompt.toLowerCase().match(/[a-z]{3,}/g) ?? [])]
  const ranked = samples.map((_,i)=>{
    const recipe=samples[(i+offset)%samples.length]
    const terms=(recipe.name+' '+recipe.ingredients.join(' ')).toLowerCase()
    return {recipe,score:query.filter(word=>terms.includes(word)).length}
  })
  return ranked.sort((a,b)=>b.score-a.score).slice(0,limit).map(item=>item.recipe)
}

function Drinks({slug}:{slug:RecipeMode}) {
  const {title,provider,offset}=recipeModes[slug]
  const streaming=slug==='basics-stream-object'
  const profile:ModelProfile=provider==='OpenAI'?'openai':provider==='Claude'?'anthropic':provider==='Google'?'google':'default'
  const job=useBasicRun(profile)
  const [prompt,setPrompt]=useState(streaming?'Make three alcohol-free drinks with mint and citrus.':'')
  const [rows,setRows]=useState<Partial<Recipe>[]>(()=>streaming?[]:selectRecipes('',offset,5))
  function generate(){
    if(!prompt.trim()||job.busy)return
    const recipes=selectRecipes(prompt,offset)
    const valid=JSON.stringify({cocktails:recipes})
    const sample=job.options.fixture==='invalid'?JSON.stringify({cocktails:[{...recipes[0],ingredients:4}]}):
      job.options.fixture==='truncated'?valid.slice(0,Math.floor(valid.length/2)):valid
    setRows([])
    void job.start(streaming?'stream-object':'generate-object',prompt,menuModel(sample),event=>{
      if(event.type==='partial')setRows(event.rows)
      if(event.type==='menu')setRows(event.menu.cocktails)
    })
  }
  const controls=<>    <form onSubmit={event=>{event.preventDefault();void generate()}}>
      <label>Menu brief<Textarea aria-label="Menu brief" value={prompt} maxLength={4000} rows={2} placeholder="Try mint, lime, peach or tea…" onChange={e=>setPrompt(e.target.value)}/><small>{prompt.length} / 4,000</small></label>
      {job.busy?<Button variant="outline" key="stop" type="button" onClick={job.stop}>Stop</Button>:
        <Button key="generate" type="submit" aria-label={streaming?'Stream menu':'Generate menu'} title={streaming?'Stream menu':'Generate menu'} disabled={!prompt.trim()}>{streaming?'↑':'Generate menu'}</Button>}
    </form>
    <small role="status">{job.status==='initial'?(streaming?'Enter a brief to stream recipe fields.':'Example menu'):
      job.busy?'Generating…':job.status==='error'?job.error+(streaming&&rows.length?' Partial fields are unvalidated.':''):job.status==='stopped'?'Stream stopped.':rows.length+(rows.length===1?' recipe validated':' recipes validated')}</small>
</>
  return <section className={'fs-preview fs-drinks fs-'+provider.toLowerCase()}>
    <header>{streaming&&<div className="sdk-prompt-tools" aria-label="Example menu briefs">{['Create a mint and lime spritz','Make a ginger cooler','Suggest a tea and peach blend'].map((brief,i)=><Button key={brief} variant="ghost" disabled={job.busy} aria-label={'Use brief: '+brief} title={brief} onClick={()=>setPrompt(brief)}>{['✦','◌','⌁'][i]}</Button>)}</div>}<h3>{title}</h3><small>{job.options.source==='gateway'?'Server Gateway':'Local SDK fixture'} · alcohol-free recipes</small></header>
    {streaming&&controls}
    <ol className="fs-recipes">{rows.map((row,i)=><li key={i}>
      <span className="fs-index" aria-hidden="true">♧</span>
      <div><h4>{row.name || 'Receiving recipe…'}</h4>
      {provider==='Claude' && row.instructions && <p><strong>Method</strong> {row.instructions}</p>}
      {row.ingredients && <div className="fs-ingredients"><strong>Ingredients</strong>{row.ingredients.filter(Boolean).map((ingredient,j)=><span key={j}>{ingredient}</span>)}</div>}
      {provider!=='Claude' && row.instructions && <p><strong>Method</strong> {row.instructions}</p>}</div>
    </li>)}</ol>
    {!streaming&&controls}
    <BasicSettings value={job.options} change={job.setOptions} busy={job.busy} structured/>
  </section>
}

export default function StructuredPreview({slug}:{slug:string}){
  if(Object.hasOwn(recipeModes,slug)) return <Drinks key={slug} slug={slug as RecipeMode}/>
  return null
}
