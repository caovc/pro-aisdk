import {useState} from 'react'
import {NativeSelect,NativeSelectOption} from '../ui/native-select'
import {Button} from '../ui/button'
import {Input} from '../ui/input'
import {downloadJson} from '../observability/surface'
import {usePlanningRecord} from '../planning/record'
import type {ReadPhoto} from './uploads'
import {Controls} from './surface'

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
  type Pin={id:string;x:number;y:number;line:number|null}
  const [pins,update]=usePlanningRecord<Pin[]>('image.pins.v1.'+photo.id,[])
  const [chosen,setChosen]=useState('0'),[question,setQuestion]=useState('What text appears at these positions?'),[answer,setAnswer]=useState('')
  function add(x:number,y:number,index?:number){
    const line=index??photo.lines.findIndex(row=>x>=row.x&&x<=row.x+row.width&&y>=row.y&&y<=row.y+row.height)
    const point={id:crypto.randomUUID(),x,y,line:line<0?null:line};update(now=>now.length<5?[...now,point]:now);setAnswer('')
  }
  const evidence=pins.map((pin,i)=>({pin:i+1,x:pin.x,y:pin.y,pixelX:Math.min(photo.width-1,Math.floor(pin.x*photo.width)),pixelY:Math.min(photo.height-1,Math.floor(pin.y*photo.height)),line:pin.line===null?null:photo.lines[pin.line]??null}))
  return <><div className="fwi-scanned fwi-pinboard" onClick={e=>{const rect=e.currentTarget.getBoundingClientRect();add(Math.max(0,Math.min(1,(e.clientX-rect.left)/rect.width)),Math.max(0,Math.min(1,(e.clientY-rect.top)/rect.height)))}}><img src={photo.url} alt={photo.name}/>{pins.map((pin,i)=><span key={pin.id} className="fwi-mark-dot" style={{left:pin.x*100+'%',top:pin.y*100+'%'}}>{i+1}</span>)}</div>
    <div className="fwi-controls"><label>Detected line<NativeSelect size="sm" value={chosen} onChange={e=>setChosen(e.target.value)}>{photo.lines.map((row,i)=><NativeSelectOption key={i} value={i}>{row.text}</NativeSelectOption>)}</NativeSelect></label>
    <Button variant="outline" disabled={!photo.lines.length||pins.length>=5} onClick={()=>{const i=Number(chosen),line=photo.lines[i];add(line.x+line.width/2,line.y+line.height/2,i)}}>Pin detected line</Button></div>
    <ol className="fwi-mark-list">{evidence.map((pin,i)=><li key={pins[i].id}>{pin.line?.text??'No detected text'} · {pin.pixelX}, {pin.pixelY} px <Button variant="ghost" aria-label={`Remove screenshot pin ${i+1}`} onClick={()=>{update(rows=>rows.filter(p=>p.id!==pins[i].id));setAnswer('')}}>Remove</Button></li>)}</ol>
    <form className="fwi-form" onSubmit={e=>{e.preventDefault();setAnswer(question.trim())}}><label>Question about screenshot pins<Input value={question} onChange={e=>{setQuestion(e.target.value);setAnswer('')}}/></label><Button disabled={!pins.length||!question.trim()} type="submit">Inspect pinned evidence</Button></form>
    {answer&&<section className="fwi-note" aria-label="Pinned screenshot evidence"><strong>{answer}</strong><ol>{evidence.map(pin=><li key={pin.pin}>{pin.line?`${pin.line.text} · ${pin.line.confidence.toFixed(0)}% OCR confidence`:'No detected text at this position.'}</li>)}</ol></section>}
    <Button variant="outline" disabled={!pins.length} onClick={()=>downloadJson('pinned-evidence.json',{file:photo.name,sha256:photo.id,width:photo.width,height:photo.height,question,pins:evidence})}>Export pinned evidence</Button></>
}
