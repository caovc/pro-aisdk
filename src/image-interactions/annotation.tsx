import { useRef, useState, type PointerEvent } from 'react'
import type { UIMessage } from 'ai'
import { Button } from '../ui/button'
import { downloadJson } from '../observability/surface'
import { relativePoint, type Point } from './photo'

/** Coordinates are percentages of the displayed image, including for exported marks. */
export interface Annotation extends Point { width?: number; height?: number }

function gesture(start:Point, event:PointerEvent<HTMLDivElement>):Annotation {
  const end = relativePoint(event,event.currentTarget)
  const bounds = event.currentTarget.getBoundingClientRect()
  if (Math.abs(start.x-end.x)*bounds.width/100 < 4 || Math.abs(start.y-end.y)*bounds.height/100 < 4) return start
  return { x:Math.min(start.x,end.x), y:Math.min(start.y,end.y), width:Math.abs(start.x-end.x), height:Math.abs(start.y-end.y) }
}

export function useAnnotationGesture(add:(mark:Annotation)=>void, full:boolean) {
  const active = useRef<{start:Point; id:number} | null>(null)
  const [draft,setDraft] = useState<Annotation>()
  return {draft, events:{
    onPointerDown(event:PointerEvent<HTMLDivElement>) {
      if (full || active.current || event.button!==0) return
      active.current = {start:relativePoint(event,event.currentTarget),id:event.pointerId}
      event.currentTarget.setPointerCapture(event.pointerId)
    },
    onPointerMove(event:PointerEvent<HTMLDivElement>) {
      if (active.current?.id===event.pointerId) setDraft(gesture(active.current.start,event))
    },
    onPointerUp(event:PointerEvent<HTMLDivElement>) {
      if (active.current?.id!==event.pointerId) return
      const mark=gesture(active.current.start,event)
      active.current=null
      setDraft(undefined)
      add(mark)
    },
    onPointerCancel() { active.current=null; setDraft(undefined) },
    onLostPointerCapture() { active.current=null; setDraft(undefined) },
  }}
}

export function AnnotationMark({mark,number}:{mark:Annotation;number:number}) {
  const position={left:mark.x+'%',top:mark.y+'%'}
  return mark.width!==undefined
    ? <span aria-hidden="true" className="fwi-area-mark" style={{...position,width:mark.width+'%',height:mark.height+'%'}}><span className="fwi-mark-dot">{number}</span></span>
    : <span aria-hidden="true" className="fwi-mark-dot" style={position}>{number}</span>
}

export function overlaps(mark:Annotation,x:number,y:number,width:number,height:number) {
  return mark.x+(mark.width??0)>=x && mark.x<=x+width && mark.y+(mark.height??0)>=y && mark.y<=y+height
}

export function describeMark(mark:Annotation) {
  const percent=(v:number)=>Number(v.toFixed(1))+'%'
  const location=percent(mark.x)+', '+percent(mark.y)
  return mark.width!==undefined ? 'Box at '+location+' · '+percent(mark.width)+' × '+percent(mark.height??0) : 'Point at '+location
}

/** Draw the authored sample board from its live layout, including wrapped words. */
export function dispatchCanvas(board:HTMLElement) {
  const bounds=board.getBoundingClientRect()
  const canvas=document.createElement('canvas')
  canvas.width=Math.round(bounds.width*2);canvas.height=Math.round(bounds.height*2)
  const ctx=canvas.getContext('2d')!
  ctx.scale(canvas.width/bounds.width,canvas.height/bounds.height)
  ctx.fillStyle=getComputedStyle(board).backgroundColor
  ctx.fillRect(0,0,bounds.width,bounds.height)
  for(const card of board.querySelectorAll('[data-fact]')){
    const b=card.getBoundingClientRect(),css=getComputedStyle(card)
    ctx.fillStyle=css.backgroundColor;ctx.strokeStyle=css.borderColor
    ctx.beginPath();ctx.roundRect(b.left-bounds.left,b.top-bounds.top,b.width,b.height,6);ctx.fill();ctx.stroke()
  }
  for(const label of board.querySelectorAll('.fwi-dispatch-heading > *, [data-fact] > *')){
    const node=label.firstChild
    if(!node || node.nodeType!==Node.TEXT_NODE)continue
    const css=getComputedStyle(label)
    ctx.font=css.fontWeight+' '+css.fontSize+' '+css.fontFamily;ctx.textBaseline='middle';ctx.fillStyle=css.color
    for(const word of (node.textContent??'').matchAll(/\S+/gu)){
      const range=document.createRange();range.setStart(node,word.index!);range.setEnd(node,word.index!+word[0].length)
      const box=range.getBoundingClientRect()
      ctx.fillText(word[0],box.left-bounds.left,box.top-bounds.top+box.height/2)
    }
  }
  return canvas
}

export function MessageExport({marks,question,canvas}:{marks:(Annotation & {description:string})[];question:string;canvas:()=>Promise<HTMLCanvasElement>|HTMLCanvasElement}) {
  const [busy,setBusy]=useState(false),[error,setError]=useState('')
  async function download(){
    setBusy(true);setError('')
    try{
      const picture=await canvas(), ctx=picture.getContext('2d')!
      const size=Math.max(6,Math.min(picture.width,picture.height)*.027)
      marks.forEach((mark,index)=>{
        const x=mark.x*picture.width/100,y=mark.y*picture.height/100
        if(mark.width!==undefined){
          const width=mark.width*picture.width/100,height=(mark.height??0)*picture.height/100
          ctx.fillStyle='rgba(37,99,235,.16)';ctx.fillRect(x,y,width,height)
          ctx.strokeStyle='#2563eb';ctx.lineWidth=Math.max(2,size*.2);ctx.strokeRect(x,y,width,height)
        }
        ctx.beginPath();ctx.arc(x,y,size,0,Math.PI*2);ctx.fillStyle='#2563eb';ctx.fill();ctx.strokeStyle='white';ctx.lineWidth=Math.max(1,size*.12);ctx.stroke()
        ctx.fillStyle='white';ctx.textBaseline='middle';ctx.textAlign='center';ctx.font='bold '+Math.round(size*1.3)+'px sans-serif';ctx.fillText(String(index+1),x,y)
      })
      const text=[question.trim(),...marks.map((mark,i)=>(i+1)+'. '+describeMark(mark)+(mark.description?' — '+mark.description:''))].join('\n')
      const message:UIMessage={id:crypto.randomUUID(),role:'user',parts:[{type:'text',text},{type:'file',mediaType:'image/png',filename:'marked-image.png',url:picture.toDataURL('image/png')}]}
      downloadJson('marked-message.json',message)
    }catch{setError('Could not export this image. Try again.')}
    finally{setBusy(false)}
  }
  return <div className="fwi-controls"><Button variant="outline" type="button" disabled={busy||!marks.length||!question.trim()} onClick={download}>Download message parts</Button>{error&&<small role="alert">{error}</small>}</div>
}
