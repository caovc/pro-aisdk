import {Input} from '../ui/input'
import type {GenerateImageResult, UIMessage} from 'ai'
import {readVersions, versionsFromSdk} from './versions'
import { Button } from '../ui/button'
import { ScanInput, PhotoInput, type ReadPhoto, type LocalPhoto } from './uploads'
import { ScanReview } from './ScanReview'
import { useEffect, useState } from 'react'
import { clamp, comparePhoto, downloadPhoto, grades, lake, lakeAlt, relativePoint, type Grade } from './photo'
import { Controls, ImageDesk, Status } from './surface'

const fields = [
  { id: 'merchant', name: 'Merchant', text: 'Pine Crossing Outfitters' },
  { id: 'date', name: 'Date', text: '18 Nov 2026' },
  { id: 'number', name: 'Receipt number', text: 'PC-1048' },
  { id: 'subtotal', name: 'Subtotal', text: '$86.50' },
  { id: 'tax', name: 'Tax', text: '$6.92' },
  { id: 'total', name: 'Total', text: '$93.42' },
] as const

type Field = (typeof fields)[number]['id']
const items = [
  { name: 'Map folio', price: '$22.00' },
  { name: 'Field notebook', price: '$14.50' },
  { name: 'Dry sack', price: '$50.00' },
]

export function RegionOverlay() {
  const [photo,setPhoto]=useState<ReadPhoto|null>(null)
  const [view, setView] = useState<'read' | 'fields'>('fields')
  const [selected, setSelected] = useState<Field>('total')
  const [reviewed, setReviewed] = useState(false)
  const [notice, setNotice] = useState('')
  const active = fields.find(field => field.id === selected)!

  function value(id: Field) {
    const field = fields.find(item => item.id === id)!
    return <span data-field={id} className={view === 'fields' && selected === id ? 'fwi-receipt-active' : undefined}>{field.text}</span>
  }

  return <ImageDesk className="fwi-interaction" title="Receipt review">
    <Controls label="Receipt view">
      <Button variant="ghost" type="button" aria-pressed={view === 'read'} onClick={() => setView('read')}>Read receipt</Button>
      <Button variant="ghost" type="button" aria-pressed={view === 'fields'} onClick={() => setView('fields')}>Review fields</Button>
    </Controls>
    {photo?<ScanReview key={photo.id} photo={photo} readOnly={view==='read'}/>:<div className="fwi-receipt-layout" data-view={view}>
      <section className="fwi-receipt" aria-label="Sample receipt" data-review={view === 'fields'}>
        <div className="fwi-receipt-mast"><strong>{value('merchant')}</strong><small>19 Crossing Way · Whittaker</small></div>
        <div className="fwi-receipt-line"><span>{value('date')}</span><span>{value('number')}</span></div>
        <ul>{items.map(item => <li key={item.name} className="fwi-receipt-line"><span>{item.name}</span><span>{item.price}</span></li>)}</ul>
        <dl>{fields.slice(3).map(field => <div key={field.id} className="fwi-receipt-line"><dt>{field.name}</dt><dd>{value(field.id)}</dd></div>)}</dl>
        <small className="fwi-receipt-end">Thank you for supporting the field team.</small>
      </section>
      {view === 'fields' && <div className="fwi-review-fields">
        <ul aria-label="Extracted receipt fields">{fields.map(field => <li key={field.id}><Button variant="ghost" type="button" aria-pressed={field.id === selected}
          onClick={() => { setSelected(field.id); setNotice(`${field.name} highlighted on the receipt.`) }}>
          <span>{field.name}</span><strong>{field.text}</strong>{field.id === 'number' && !reviewed ? <small>Check</small> : null}
        </Button></li>)}</ul>
        <p>{reviewed ? 'All fields checked.' : '1 field to check.'}</p>
        {active.id === 'number' && !reviewed && <Button variant="outline" className="fwi-primary" type="button" onClick={() => { setReviewed(true); setNotice('Receipt number verified.') }}>Confirm receipt number</Button>}
      </div>}
    </div>}
    <details className="fwi-details"><summary>Scan a receipt</summary><ScanInput onRead={data=>{setPhoto(data);setView('fields');setNotice('')}}/>{photo&&<Button variant="ghost" onClick={()=>setPhoto(null)}>Use sample receipt</Button>}</details>
    <Status>{notice}</Status>
  </ImageDesk>
}

export function BeforeAfter({history}:{history?:Pick<GenerateImageResult,'images'>|UIMessage[]}={}) {
  const [source,setSource]=useState<LocalPhoto>({url:lake,name:lakeAlt,width:1536,height:1024})
  const [versions,setVersions]=useState<(LocalPhoto & {id:string})[]>([])
  const [activeVersion,setActiveVersion]=useState('')
  const after=versions.find(version=>version.id===activeVersion)
  const [pair,setPair]=useState(false)
  const [split, setSplit] = useState(50)
  const [selected, setSelected] = useState<Grade>(grades[1])
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  const treatment=pair&&after ? after.name : selected.name
  const right=pair&&after ? after.url : source.url
  const filter=pair&&after ? 'none' : selected.filter
  const [saved,setSaved]=useState<{grade:Grade;split:number;version:string}[]>([])
  useEffect(()=>{
    if(!history)return
    let active=true
    if((Array.isArray(history)?history.length:history.images.length)===0){
      setVersions([]);setActiveVersion('');setPair(false);setSaved([])
      return
    }
    versionsFromSdk(history).then(photos=>{
      if(!active)return
      const next=photos.map(photo=>({...photo,id:crypto.randomUUID()}))
      setVersions(next);setActiveVersion(next[next.length-1].id);setPair(true);setSaved([])
    }).catch(error=>{if(active)setNotice(error instanceof Error?error.message:'Could not read this history.')})
    return ()=>{active=false}
  },[history])
  function addVersions(photos:LocalPhoto[]) {
    const incoming=photos.map(photo=>({...photo,id:crypto.randomUUID()}))
    const next=[...versions,...incoming].slice(-8)
    setVersions(next)
    setSaved(rows=>rows.filter(row=>!row.version||next.some(photo=>photo.id===row.version)))
    setActiveVersion(incoming[incoming.length-1].id)
    setPair(true)
  }
  async function importVersions(file:File) {
    setBusy(true)
    try{const photos=await readVersions(file);addVersions(photos);setNotice(photos.length+' image versions imported.')}
    catch(error){setNotice(error instanceof Error?error.message:'Could not import these versions.')}
    finally{setBusy(false)}
  }
  async function useGrade(composite=false) {
    if (busy) return
    setBusy(true)
    try {
      downloadPhoto(await comparePhoto(source.url,right,composite?split:0,filter),composite?'fieldwork-comparison.png':'fieldwork-'+(pair?'after':selected.id)+'.png')
      setNotice(`Downloaded ${composite?'comparison':treatment}.`)
    } catch { setNotice('Unable to export this grade. Try again.') }
    finally { setBusy(false) }
  }

  return <ImageDesk className="fwi-interaction" title="Compare color grades">
    <div className="fwi-photo fwi-compare" onPointerDown={event => {
      if (event.button !== 0) return
      event.currentTarget.setPointerCapture(event.pointerId)
      setSplit(Math.round(relativePoint(event, event.currentTarget).x))
    }} onPointerMove={event => {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) setSplit(Math.round(relativePoint(event, event.currentTarget).x))
    }}>
      <img src={source.url} alt={source.name} width={source.width} height={source.height} draggable={false} />
      <img className="fwi-after" src={right} alt="" draggable={false}
        style={{ filter, height:'100%', objectFit:'cover', clipPath: `inset(0 0 0 ${split}%)` }} />
      {split > 12 && <span className="fwi-before-label">Original</span>}
      {split < 88 && <span className="fwi-after-label">{treatment}</span>}
      <span className="fwi-compare-edge" aria-hidden="true" style={{ left: clamp(split, .3, 99.7) + '%' }}><span>↔</span></span>
    </div>
    <label className="fwi-range">Comparison split
      <input type="range" min="0" max="100" value={split} aria-valuetext={`${split}% original, ${100 - split}% ${treatment}`}
        onChange={event => setSplit(Number(event.currentTarget.value))} />
      <span>{split}% original</span>
    </label>
    <div className="fwi-grade-grid" role="group" aria-label="Compare treatments">{grades.slice(1, 5).map(grade => <Button variant="ghost" type="button"
      key={grade.id} aria-pressed={!pair && selected.id === grade.id} onClick={() => { setSelected(grade); setPair(false); setNotice('') }}>
      <img src={source.url} alt="" style={{ filter: grade.filter }} /><span>{grade.name}</span>
    </Button>)}</div>
    {versions.length>0&&<div className="fwi-versions" role="group" aria-label="Image versions">{versions.map((version,i)=>
      <Button variant="ghost" key={version.id} aria-label={'Version '+(i+1)+' · '+version.name} aria-pressed={pair&&activeVersion===version.id} onClick={()=>{setActiveVersion(version.id);setPair(true);setNotice('')}}>
        <img src={version.url} alt=""/><span>{version.name}</span>
      </Button>)}</div>}
    <Controls label="Grade export"><Button variant="outline" className="fwi-primary" type="button" disabled={busy} onClick={() => { void useGrade() }}>{pair?'Use after image':'Use this grade'}</Button><Button variant="outline" disabled={busy} onClick={()=>useGrade(true)}>Export split PNG</Button></Controls>
    <details className="fwi-details"><summary>Compare your images</summary><div className="fwi-upload"><PhotoInput label="Original image" disabled={busy} onPhoto={photo=>{setSource(photo);setVersions([]);setActiveVersion('');setPair(false);setSaved([]);setNotice('Original image loaded.')}}/>
    <PhotoInput label="After image" disabled={busy} onPhoto={photo=>{addVersions([photo]);setNotice('After image loaded and fitted to the original.')}}/>
    <label className="fwi-file">Import SDK image versions<Input type="file" accept="application/json,.json" disabled={busy} onChange={event=>{const file=event.currentTarget.files?.[0];event.currentTarget.value='';if(file)void importVersions(file)}}/></label>
    {after&&<Button variant="ghost" aria-pressed={pair} onClick={()=>setPair(true)}>Show uploaded after image</Button>}</div></details>
    <details className="fwi-details"><summary>Comparison history</summary><Button size="sm" variant="outline" onClick={()=>setSaved(rows=>[{grade:selected,split,version:pair?activeVersion:''},...rows].slice(0,8))}>Save view</Button>
    {saved.map((row,index)=><Button variant="ghost" size="sm" key={index} onClick={()=>{setSelected(row.grade);setActiveVersion(row.version||activeVersion);setPair(!!row.version);setSplit(row.split)}}>Restore {row.version?'uploaded pair':row.grade.name} · {row.split}%</Button>)}</details>
    <Status>{notice}</Status>
  </ImageDesk>
}
