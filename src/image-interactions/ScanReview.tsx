import {useState} from 'react'
import {NativeSelect,NativeSelectOption} from '../ui/native-select'
import {Button} from '../ui/button'
import {Input} from '../ui/input'
import {downloadJson} from '../observability/surface'
import {usePlanningRecord} from '../planning/record'
import type {ReadPhoto} from './uploads'
import {Controls} from './surface'
import {AnnotationMark, MessageExport, overlaps, useAnnotationGesture, type Annotation} from './annotation'
import {imageCanvas} from './photo'

interface Revision {line:number;text:string;at:string}
export function ScanReview({photo,readOnly}:{photo:ReadPhoto;readOnly:boolean}) {
  const [review,update]=usePlanningRecord<{confirmed:Record<string,string>;history:Revision[]}>('image.ocr.v1.'+photo.id,{confirmed:{},history:[]})
  const [selected,setSelected]=useState(0)
  const [draft,setDraft]=useState<string|null>(null)
  const line=photo.lines[selected]
  function select(index:number){setSelected(index);setDraft(null)}
  function confirm(){
    const text=(draft??review.confirmed[selected]??line.text).trim();if(!text)return
    const at=new Date().toISOString()
    update(current=>({...current,confirmed:{...current.confirmed,[selected]:text},history:[...current.history,{line:selected,text,at}].slice(-50)}));setDraft(null)
  }
  const result=photo.lines.map((row,i)=>({id:i+1,original:row.text,value:review.confirmed[i]??row.text,verified:review.confirmed[i]!==undefined,confidence:row.confidence,
    pixels:{x:Math.round(row.x*photo.width),y:Math.round(row.y*photo.height),width:Math.round(row.width*photo.width),height:Math.round(row.height*photo.height)}}))
  return <><div className="fwi-receipt-layout" data-view={readOnly?'read':'fields'}><div className="fwi-scanned"><img src={photo.url} alt={photo.name}/>
    {!readOnly&&photo.lines.map((row,index)=><Button variant="ghost" type="button" key={index} aria-label={`Locate line ${index+1}`} aria-pressed={index===selected} className="fwi-line-box" style={{left:row.x*100+'%',top:row.y*100+'%',width:row.width*100+'%',height:row.height*100+'%'}} onClick={()=>select(index)}/>)}</div>
    {!readOnly&&<div className="fwi-review-fields"><ul aria-label="Detected text lines">{photo.lines.map((row,index)=><li key={index}><Button size="sm" variant="ghost" aria-pressed={selected===index} onClick={()=>select(index)}><strong>{review.confirmed[index]??row.text}</strong><small>{row.confidence.toFixed(0)}% · {review.confirmed[index]!==undefined?'Verified':'OCR'}</small></Button></li>)}</ul>
      {line&&<><label>Verified text<Input value={draft??review.confirmed[selected]??line.text} onChange={e=>setDraft(e.target.value)}/></label><Button variant="outline" disabled={!(draft??review.confirmed[selected]??line.text).trim()} onClick={confirm}>Confirm line</Button></>}
      {!line&&<p>No text was detected in this image.</p>}</div>}</div>
    <Controls label="OCR evidence"><Button variant="outline" onClick={()=>downloadJson('ocr-evidence.json',{file:photo.name,sha256:photo.id,width:photo.width,height:photo.height,lines:result,history:review.history})}>Export OCR evidence</Button></Controls>
    {review.history.length>0&&<details className="fwi-details"><summary>Review history ({review.history.length})</summary><ol>{review.history.slice().reverse().map((r,i)=><li key={i}>Line {r.line+1} · {r.text}</li>)}</ol></details>}</>
}

export function ScreenPins({photo}:{photo:ReadPhoto}) {
  type Pin={id:string;x:number;y:number;line:number|null;width?:number;height?:number}
  const [pins,update]=usePlanningRecord<Pin[]>('image.pins.v1.'+photo.id,[])
  const [chosen,setChosen]=useState('0'),[question,setQuestion]=useState('What text appears at these positions?'),[answer,setAnswer]=useState('')
  function linesAt(mark:Annotation) {
    return photo.lines.filter(row=>overlaps(mark,row.x*100,row.y*100,row.width*100,row.height*100))
  }
  function add(mark:Annotation,index?:number) {
    const hit=index??photo.lines.indexOf(linesAt(mark)[0])
    const pin:Pin={id:crypto.randomUUID(),x:mark.x/100,y:mark.y/100,line:hit<0?null:hit}
    if(mark.width!==undefined){pin.width=mark.width/100;pin.height=(mark.height??0)/100}
    update(now=>now.length<5?[...now,pin]:now)
    setAnswer('')
  }
  const {events,draft}=useAnnotationGesture(add,pins.length>=5)
  const marks=pins.map(pin=>{
    const mark:Annotation={x:pin.x*100,y:pin.y*100}
    if(pin.width!==undefined){mark.width=pin.width*100;mark.height=(pin.height??0)*100}
    const lines=mark.width!==undefined?linesAt(mark):pin.line!==null&&photo.lines[pin.line]?[photo.lines[pin.line]]:[]
    return {...mark,lines,description:lines.map(line=>line.text).join(' · ')}
  })
  const evidence=pins.map((pin,i)=>({pin:i+1,x:pin.x,y:pin.y,width:pin.width,height:pin.height,pixelX:Math.min(photo.width-1,Math.floor(pin.x*photo.width)),pixelY:Math.min(photo.height-1,Math.floor(pin.y*photo.height)),line:marks[i].lines[0]??null,lines:marks[i].lines}))
  return <><p>Click to pin or drag to outline up to five details.</p>
    <div className="fwi-scanned fwi-pinboard" {...events}><img src={photo.url} alt={photo.name} draggable={false}/>
    {marks.map((mark,i)=><AnnotationMark key={pins[i].id} mark={mark} number={i+1}/>)}
    {draft&&<AnnotationMark mark={draft} number={marks.length+1}/>}</div>
    <div className="fwi-controls"><label>Detected line<NativeSelect size="sm" value={chosen} onChange={e=>setChosen(e.target.value)}>{photo.lines.map((row,i)=><NativeSelectOption key={i} value={i}>{row.text}</NativeSelectOption>)}</NativeSelect></label>
    <Button variant="outline" disabled={!photo.lines.length||pins.length>=5} onClick={()=>{const i=Number(chosen),line=photo.lines[i];add({x:(line.x+line.width/2)*100,y:(line.y+line.height/2)*100},i)}}>Pin detected line</Button>
    <Button variant="outline" disabled={!photo.lines.length||pins.length>=5} onClick={()=>{const row=photo.lines[Number(chosen)];add({x:row.x*100,y:row.y*100,width:row.width*100,height:row.height*100})}}>Box detected line</Button></div>
    <ol className="fwi-mark-list">{evidence.map((pin,i)=><li key={pins[i].id}>{marks[i].description||'No detected text'} · {pin.pixelX}, {pin.pixelY} px <Button variant="ghost" aria-label={`Remove screenshot pin ${i+1}`} onClick={()=>{update(rows=>rows.filter(p=>p.id!==pins[i].id));setAnswer('')}}>Remove</Button></li>)}</ol>
    <form className="fwi-form" onSubmit={e=>{e.preventDefault();setAnswer(question.trim())}}><label>Question about screenshot pins<Input value={question} onChange={e=>{setQuestion(e.target.value);setAnswer('')}}/></label><Button disabled={!pins.length||!question.trim()} type="submit">Inspect pinned evidence</Button></form>
    {answer&&<section className="fwi-note" aria-label="Pinned screenshot evidence"><strong>{answer}</strong><ol>{evidence.map(pin=><li key={pin.pin}>{pin.lines.map(row=>row.text+' · '+row.confidence.toFixed(0)+'% OCR confidence').join(' / ')||'No detected text at this position.'}</li>)}</ol></section>}
    <Controls label="Export annotations"><Button variant="outline" disabled={!pins.length} onClick={()=>downloadJson('pinned-evidence.json',{file:photo.name,sha256:photo.id,width:photo.width,height:photo.height,question,pins:evidence})}>Export pinned evidence</Button>
      <MessageExport marks={marks} question={question} canvas={async()=>(await imageCanvas(photo.url)).canvas}/></Controls></>
}
