import { Button } from '../ui/button'
import {useState} from 'react'
import type {DemoEntry} from '../catalog-types'
import {searchNotes, type Note} from '../free-blocks/previews/web-corpus'
import {Panel,Prompt,useNotes,download} from './shared'
const scrapeNames={
 'cheerio-scraper':'DOM document scraper',
 'jina-scraper':'Reader extraction',
 'markdown-new-scraper':'Web page to Markdown',
}
type Scraper=keyof typeof scrapeNames
export function Scrape({kind}:{kind:Scraper}){
 const {notes,notice}=useNotes()
 const [source,setSource]=useState('edition.html')
 const [result,setResult]=useState<Note>()
 const [error,setError]=useState(false)
 const [tab,setTab]=useState('Text')
 function run(){
   const item=notes.find(note=>source===note.file||source===note.url)
   setResult(item);setError(!item);setTab('Text')
 }
 return <Panel title={scrapeNames[kind]} subtitle="Single-page extraction from the local studio corpus">
   <Prompt label="Source URL or file" value={source} set={setSource} action="Extract" onRun={run} disabled={!notes.length}/>
   <div className="au-presets">{notes.map(note=><Button variant="outline" key={note.file} onClick={()=>setSource(note.file)}>{note.file}</Button>)}</div>{notice}
   {error&&<p role="alert">Choose one of the three local source files.</p>}
   {result&&<article className="au-result"><h4>{result.title}</h4>{kind==='markdown-new-scraper'?<>
     <pre>{result.markdown}</pre><Button variant="outline" onClick={()=>download(result.file.replace('.html','.md'),result.markdown,'text/markdown')}>Download Markdown</Button>
   </>:kind==='jina-scraper'?<>
     <small>{result.date} · {result.markdown.split(/\s+/).length} words</small><p>{result.summary}</p>
     {result.sections.map(section=><details key={section.heading}><summary>{section.heading}</summary><p>{section.lines.join(' ')}</p></details>)}
   </>:<>
     <div className="au-presets">{['Text','Links','Images'].map(name=><Button variant="ghost" key={name} aria-pressed={tab===name} onClick={()=>setTab(name)}>{name}</Button>)}</div>
     {tab==='Text'?<pre>{result.markdown}</pre>:<ul>{(tab==='Links'?result.links:result.images).map(item=><li key={item.url}><a href={item.url} target="_blank" rel="noreferrer">{item.label}</a></li>)}</ul>}
   </>}</article>}
 </Panel>
}
const searchNames={
 'ai-websearch':'Web search preview',
 'tool-websearch-claude':'Cited search briefing',
 'tool-websearch-exa':'Ranked source search',
 'tool-websearch-exa-2':'Search with highlights',
 'tool-websearch-firecrawl':'Search and scrape chat',
 'jev-web-context':'Web context comparison',
}
type SearchKind=keyof typeof searchNames
export function Search({kind}:{kind:SearchKind}){
 const {notes,notice}=useNotes()
 const [draft,setDraft]=useState('proof')
 const [query,setQuery]=useState('')
 const [selected,setSelected]=useState('')
 const [on,setOn]=useState(true)
 const all=query ? searchNotes(notes,query) : []
 const isContext=kind==='jev-web-context'
 const shown=isContext&&!on?[]:all
 const picked=shown.find(row=>row.file===selected)
 function run(){setQuery(draft.trim());setSelected('')}
 return <Panel title={searchNames[kind]} subtitle="Search three locally bundled source pages">
   <div className="au-presets">{['proof','binding','delivery'].map(q=><Button variant="outline" key={q} onClick={()=>setDraft(q)}>{q}</Button>)}</div>
   <Prompt label="Search query" value={draft} set={setDraft} action={isContext?'Compare':'Search'} onRun={run} disabled={!notes.length}/>
   {isContext&&<label className="au-check"><input type="checkbox" checked={on} onChange={e=>setOn(e.target.checked)}/>Include retrieved context</label>}{notice}
   {!!query&&<div className="au-result"><small>{shown.length} local sources · {query}</small>
     {kind==='tool-websearch-claude'&&shown.length>0&&<p>{shown.map((record,i)=><span key={record.file}>{record.summary} <Button variant="ghost" aria-label={'Inspect source '+(i+1)} onClick={()=>setSelected(record.file)}>[{i+1}]</Button> </span>)}</p>}
     {isContext&&<p>{shown.length ? 'Grounded answer · '+shown[0].summary : 'No source evidence is available for this request.'}</p>}
     {!shown.length&&<p>There are no matching source pages.</p>}
     {shown.map((record,i)=><article className="au-hit" key={record.file}>
       <Button variant="outline" onClick={()=>setSelected(selected===record.file?'':record.file)}>{kind==='tool-websearch-exa'?(i+1)+'. ':''}{record.title}</Button>
       <small>{record.file} · {record.date}</small>
       {kind==='tool-websearch-exa-2'?<p>{(record.markdown.split('\n').find(line=>qas(line,query))||record.summary).split(/(\s+)/).map((word,k)=>qas(word,query)?<mark key={k}>{word}</mark>:word)}</p>:
        kind==='ai-websearch'||kind==='tool-websearch-exa'?<p>{record.summary}</p>:null}
     </article>)}
     {picked&&<aside><h4>{kind==='tool-websearch-firecrawl'?'Extracted page': 'Selected source'}</h4>
       {kind==='tool-websearch-firecrawl'?<pre>{picked.markdown}</pre>:<p>{picked.summary}</p>}<a href={picked.url} target="_blank" rel="noreferrer">Open original page ↗</a></aside>}
   </div>}
 </Panel>
}
function qas(line:string,query:string){return query.toLowerCase().split(/\s+/).some(word=>word&&line.toLowerCase().includes(word))}
export const webEntries:DemoEntry[]=[
 ...Object.entries(scrapeNames).map(([id,title])=>({id,title,description:'Extract and inspect an original local source page.',Demo:()=> <Scrape kind={id as Scraper}/>,usage:'<Scrape kind="'+id+'" />'})),
 ...Object.entries(searchNames).map(([id,title])=>({id,title,description:'Search a local corpus and inspect the evidence behind the result.',Demo:()=> <Search kind={id as SearchKind}/>,usage:'<Search kind="'+id+'" />'})),
]
