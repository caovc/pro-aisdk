import { Button } from '../ui/button'
import { Textarea } from '../ui/textarea'
import { Input } from '../ui/input'
import {useEffect,useRef,useState} from 'react'
import type {DemoEntry} from '../catalog-types'
import {serializeTable} from '../artifacts/data'
import {Panel,Prompt,download} from './shared'
type Sheet={name:string;rows:string[][]}
export function DocumentTool({pdf}:{pdf:boolean}){
 const [sheets,setSheets]=useState<Sheet[]>([])
 const [chosen,setChosen]=useState(0)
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
  setStatus('Reading local file…');setAnswer('');setPages([]);setSheets([]);setChosen(0);setName(file.name)
  try{
   if(file.size>12*1024*1024)throw new Error('Choose a file under 12 MB.')
   if(pdf){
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
   }else{
    const reader=(await import('read-excel-file/browser')).default
    const workbook=await reader(file)
    const parsed=workbook.map(sheet=>({name:sheet.sheet,rows:sheet.data.map(row=>row.map(cell=>cell instanceof Date?cell.toISOString():String(cell??'')))}))
    if(request.current===run){setSheets(parsed);setStatus(parsed.length+' worksheets loaded')}
   }
  }catch(error){if(request.current===run)setStatus(error instanceof Error?error.message:'Unable to read the document.')}
 }
 async function sample(){
   try{const asset=pdf?new URL('./samples/proof.pdf',import.meta.url):new URL('./samples/studio.xlsx',import.meta.url)
     const response=await fetch(asset);if(!response.ok)throw new Error()
     await load(new File([await response.blob()],pdf?'proof.pdf':'studio.xlsx'))
   }catch{setStatus('Unable to load the sample.')}
 }
 function ask(){
  const terms=(query.toLowerCase().match(/[a-z]{3,}/g)??[]).filter(w=>!['what','which','does','the','from','for','and','how'].includes(w))
  const passages=pages.flatMap((body,i)=>body.split(/[.!?\n]+/).map(line=>({line:line.trim(),page:i+1,score:terms.filter(t=>line.toLowerCase().includes(t)).length}))).sort((a,b)=>b.score-a.score)
  setAnswer(passages[0]?.score?'Page '+passages[0].page+' · '+passages[0].line:'No matching passage in the indexed pages.')
 }
 const sheet=sheets[chosen]
 return <Panel title={pdf?'PDF passage analysis':'Workbook to CSV'} subtitle={pdf?'Local text extraction · up to 60 text-layer pages':'Local XLSX parsing · worksheet selection and CSV export'}>
 <label>Choose {pdf?'PDF':'XLSX'} file<input type="file" accept={pdf?'.pdf':'.xlsx'} onChange={e=>void load(e.target.files?.[0])}/></label>
 <Button variant="outline" onClick={()=>void sample()}>Open sample {pdf?'PDF':'workbook'}</Button><small role="status">{name} {status}</small>
 {pdf&&pages.length>0&&<><Prompt label="Question about the PDF" value={query} set={setQuery} action="Find passage" onRun={ask}/>{answer&&<output className="au-result">{answer}</output>}
 <details><summary>Extracted text</summary><pre>{pages.join('\n\n')}</pre></details></>}
 {!pdf&&sheet&&<><label>Worksheet<select value={chosen} onChange={e=>setChosen(+e.target.value)}>{sheets.map((item,i)=><option key={item.name} value={i}>{item.name}</option>)}</select></label>
 <pre>{serializeTable(sheet.rows.slice(0,12),'csv')}</pre><Button variant="outline" onClick={()=>download(sheet.name+'.csv',serializeTable(sheet.rows,'csv'),'text/csv')}>Download CSV</Button></>}
 </Panel>
}
export function Markdown(){
 const [raw,setRaw]=useState('# Edition notes\nA paper review for the winter edition.\n## Materials\nIvory stock and linen covers.\n## Approval\nSign the first folded proof.')
 const [format,setFormat]=useState('JSON')
 const rows:{title:string;text:string[]}[]=[]
 for(const line of raw.split('\n')){if(/^#{1,6}\s/.test(line))rows.push({title:line.replace(/^#+\s+/,''),text:[]})
 else if(line.trim()){if(!rows.length)rows.push({title:'Notes',text:[]});rows.at(-1)!.text.push(line.trim())}}
 const table=[['Section','Content'],...rows.map(row=>[row.title,row.text.join('\n')])]
 const exported=format==='JSON'?JSON.stringify(rows,null,2):format==='Markdown'?raw:format==='CSV'?serializeTable(table,'csv'):rows.map(row=>row.title+'\n'+row.text.join('\n')).join('\n\n')
 const ext=({JSON:'json',CSV:'csv',Markdown:'md',Text:'txt'} as Record<string,string>)[format]
 return <Panel title="Markdown section exporter"><div className="au-pair"><label>Markdown input<Textarea rows={8} value={raw} onChange={e=>setRaw(e.target.value)}/></label>
 <section className="au-record"><label>Export format<select value={format} onChange={e=>setFormat(e.target.value)}>{['JSON','CSV','Markdown','Text'].map(s=><option key={s}>{s}</option>)}</select></label>
 <strong>{rows.length} parsed sections</strong><pre>{exported}</pre><Button variant="outline" onClick={()=>download('edition.'+ext,exported)} disabled={!raw.trim()}>Download export</Button></section></div></Panel>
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
 {id:'xlsx-csv-export',title:'Workbook to CSV',description:'Read an XLSX file locally, preview a worksheet and download CSV.',Demo:()=> <DocumentTool pdf={false}/>,usage:'<DocumentTool pdf={false} />'},
 {id:'markdown-parser-export',title:'Markdown section export',description:'Parse headings and export the resulting sections as Markdown, CSV, text or JSON.',Demo:Markdown,usage:'<Markdown />'},
 {id:'local-image-ingest',title:'Local image ingest',description:'Decode an image locally and index a thumbnail, dimensions, color and tags.',Demo:()=> <ImageIndex search={false}/>,usage:'<ImageIndex search={false} />'},
 {id:'local-image-search',title:'Local image search',description:'Search original artwork and user-added thumbnails by captions and tags.',Demo:()=> <ImageIndex search/>,usage:'<ImageIndex search />'},
]
