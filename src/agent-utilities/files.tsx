import { Button } from '../ui/button'
import { Input } from '../ui/input'
import {lazy,Suspense,useEffect,useRef,useState} from 'react'
import type {DemoEntry} from '../catalog-types'
import {Panel,Prompt} from './shared'
const WorkbookExport = lazy(() => import('./workbook-export'))
const MarkdownExport = lazy(() => import('./markdown-export'))
export function Markdown() {
 return <Suspense fallback={<p role="status">Opening Markdown editor…</p>}><MarkdownExport /></Suspense>
}
export function DocumentTool({pdf}:{pdf:boolean}) {
 return pdf ? <PdfPassages /> : <Suspense fallback={<p role="status">Opening workbook reader…</p>}><WorkbookExport /></Suspense>
}
function PdfPassages() {
 const [pages,setPages]=useState<string[]>([])
 const [name,setName]=useState('')
 const [status,setStatus]=useState('')
 const [query,setQuery]=useState('What paper is approved?')
 const [answer,setAnswer]=useState('')
 const request=useRef(0)
 useEffect(()=>()=>{request.current++},[])
 async function load(file?:File){
  if(!file)return
  const run=++request.current
  setStatus('Reading local file…');setAnswer('');setPages([]);setName(file.name)
  try{
   if(file.size>12*1024*1024)throw new Error('Choose a file under 12 MB.')
    const [lib,worker]=await Promise.all([import('pdfjs-dist'),import('pdfjs-dist/build/pdf.worker.min.mjs?url')])
    lib.GlobalWorkerOptions.workerSrc=worker.default
    const task=lib.getDocument({data:new Uint8Array(await file.arrayBuffer()),useSystemFonts:true})
    const doc=await task.promise
    const text:string[]=[]
    try{for(let i=1;i<=Math.min(doc.numPages,60);i++){
      if(request.current!==run)return
      const page=await doc.getPage(i);const words=await page.getTextContent()
      text.push(words.items.flatMap(item=>'str'in item?[item.str+('hasEOL'in item&&item.hasEOL?'\n':' ')]:[]).join(''))
    }}finally{await task.destroy()}
    if(request.current===run){setPages(text);setStatus(text.some(t=>t.trim())?text.length+' pages indexed':'No selectable text found.')}
  }catch(error){if(request.current===run)setStatus(error instanceof Error?error.message:'Unable to read the document.')}
 }
 async function sample(){
   try{const asset=new URL('./samples/proof.pdf',import.meta.url)
     const response=await fetch(asset);if(!response.ok)throw new Error()
     await load(new File([await response.blob()],'proof.pdf'))
   }catch{setStatus('Unable to load the sample.')}
 }
 function ask(){
  const terms=(query.toLowerCase().match(/[a-z]{3,}/g)??[]).filter(w=>!['what','which','does','the','from','for','and','how'].includes(w))
  const passages=pages.flatMap((body,i)=>body.split(/[.!?\n]+/).map(line=>({line:line.trim(),page:i+1,score:terms.filter(t=>line.toLowerCase().includes(t)).length}))).sort((a,b)=>b.score-a.score)
  setAnswer(passages[0]?.score?'Page '+passages[0].page+' · '+passages[0].line:'No matching passage in the indexed pages.')
 }
 return <Panel title="PDF passage analysis" subtitle="Local text extraction · up to 60 text-layer pages">
 <label>Choose PDF file<input type="file" accept=".pdf" onChange={e=>void load(e.target.files?.[0])}/></label>
 <Button variant="outline" onClick={()=>void sample()}>Open sample PDF</Button><small role="status">{name} {status}</small>
 {pages.length>0&&<><Prompt label="Question about the PDF" value={query} set={setQuery} action="Find passage" onRun={ask}/>{answer&&<output className="au-result">{answer}</output>}
 <details><summary>Extracted text</summary><pre>{pages.join('\n\n')}</pre></details></>}
 </Panel>
}
type ImageRecord={id:string;url:string;name:string;tags:string;size:string}
const images=import.meta.glob('./samples/*.png',{eager:true,query:'?url',import:'default'}) as Record<string,string>
const originals:ImageRecord[]=Object.entries(images).map(([file,url])=>{const name=file.split('/').at(-1)!.replace('.png','')
 return {id:name,url,name:name.replace('-',' '),tags:name.replaceAll('-',' ')+' landscape geometric',size:'180 × 118'}})
const key='fieldwork:local-image-index'
function saved():ImageRecord[]{try{const data=JSON.parse(sessionStorage.getItem(key)||'[]');return Array.isArray(data)?data.filter(item=>item&&typeof item.id==='string'&&typeof item.name==='string'&&typeof item.tags==='string'&&typeof item.url==='string'&&item.url.startsWith('data:image/jpeg;')):[]}catch{return []}}
export function ImageIndex({search}:{search:boolean}){
 const [records,setRecords]=useState(()=>[...originals,...saved()]);const [selected,setSelected]=useState('');const [query,setQuery]=useState('');const [status,setStatus]=useState('')
 const [tags,setTags]=useState('')
 const version=useRef(0);useEffect(()=>()=>{version.current++},[])
 function store(next:ImageRecord[]){setRecords(next);try{sessionStorage.setItem(key,JSON.stringify(next.filter(item=>item.url.startsWith('data:image/jpeg;'))))}catch{setStatus('Added for this view only.')}}
 async function ingest(file?:File){
  if(!file)return
  const run=++version.current
  try{
   if(file.size>8*1024*1024)throw new Error('Choose an image under 8 MB.')
   const bitmap=await createImageBitmap(file)
   try{
    const canvas=document.createElement('canvas');canvas.width=160;canvas.height=Math.max(1,Math.min(160,Math.round(bitmap.height/bitmap.width*160)))
    const context=canvas.getContext('2d');if(!context)throw new Error('Canvas unavailable.')
    context.drawImage(bitmap,0,0,canvas.width,canvas.height)
    const pixels=context.getImageData(0,0,canvas.width,canvas.height).data;let r=0,g=0,b=0
    for(let i=0;i<pixels.length;i+=4){r+=pixels[i];g+=pixels[i+1];b+=pixels[i+2]}
    const color=Math.max(r,g,b)-Math.min(r,g,b)<pixels.length*2?'neutral':r>=g&&r>=b?'warm':g>=b?'green':'blue'
    const row={id:crypto.randomUUID(),name:file.name,url:canvas.toDataURL('image/jpeg',.7),tags:(tags.trim()+' '+color+' '+(bitmap.width>=bitmap.height?'landscape':'portrait')).trim(),size:bitmap.width+' × '+bitmap.height}
    if(version.current!==run)return
    store([...originals,...records.filter(x=>!originals.some(ref=>ref.id===x.id)).slice(-11),row]);setSelected(row.id);setStatus('Image indexed.')
   }finally{bitmap.close()}
  }catch(error){if(version.current===run)setStatus(error instanceof Error?error.message:'Unable to decode image.')}
 }
 const terms=query.toLowerCase().trim().split(/\s+/).filter(Boolean)
 const results=records.map(item=>({item,score:terms.filter(w=>(item.name+' '+item.tags).toLowerCase().includes(w)).length})).filter(x=>!search||!terms.length||x.score>0).sort((a,b)=>b.score-a.score)
 const current=records.find(item=>item.id===selected)
 return <Panel title={search?'Local image search':'Local image ingest'} subtitle="Original artwork · browser image catalog">
 {search?<><label>Search captions and tags<Input type="search" value={query} onChange={e=>{setQuery(e.target.value);setSelected('')}}/></label>
 <div className="au-presets">{['harbor','hills','blue'].map(term=><Button variant="outline" key={term} onClick={()=>setQuery(term)}>{term}</Button>)}</div><small>{results.length} matches</small></>:
 <><label>Optional image tags<Input value={tags} onChange={e=>setTags(e.target.value)} placeholder="paper, print, studio…"/></label>
 <label>Add a local image<input type="file" accept="image/*" onChange={e=>void ingest(e.target.files?.[0])}/></label></>}
 <div className="au-images">{results.map(({item})=><Button variant="ghost" key={item.id} aria-pressed={selected===item.id} onClick={()=>setSelected(item.id)}><img alt="" src={item.url}/>{item.name}</Button>)}</div>
 {current&&<aside className="au-result"><strong>{current.name}</strong><small>{current.size} · {current.tags}</small></aside>}<small role="status">{status}</small>
 </Panel>
}
export const fileEntries:DemoEntry[]=[
 {id:'ai-pdf-ingest',title:'PDF passage analysis',description:'Index local PDF text and find the passage that matches a question.',Demo:()=> <DocumentTool pdf/>,usage:'<DocumentTool pdf />'},
 {id:'xlsx-csv-export',title:'Workbook to CSV',description:'Read Excel files locally, preview a worksheet and export one or all sheets.',Demo:()=> <DocumentTool pdf={false}/>,usage:'<DocumentTool pdf={false} />'},
 {id:'markdown-parser-export',title:'Markdown section export',description:'Split Markdown at first-level headings and export sections in six formats.',Demo:Markdown,usage:'<Markdown />'},
 {id:'local-image-ingest',title:'Local image ingest',description:'Decode an image locally and index a thumbnail, dimensions, color and tags.',Demo:()=> <ImageIndex search={false}/>,usage:'<ImageIndex search={false} />'},
 {id:'local-image-search',title:'Local image search',description:'Search original artwork and user-added thumbnails by captions and tags.',Demo:()=> <ImageIndex search/>,usage:'<ImageIndex search />'},
]
