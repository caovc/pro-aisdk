import {useEffect,useRef,useState} from 'react'
import {Input} from '../ui/input'
import {Button} from '../ui/button'
import {readImage} from '../media-patterns/tools'
import type {ScannedLine} from '../display-patterns/scan-pdf'

export interface LocalPhoto {url:string;name:string;width:number;height:number}
export interface ReadPhoto extends LocalPhoto {id:string;lines:ScannedLine[]}
export function PhotoInput({label,onPhoto,disabled=false}:{label:string;onPhoto:(photo:LocalPhoto,file:File)=>void|Promise<void>;disabled?:boolean}) {
  const [error,setError]=useState('')
  const version=useRef(0)
  useEffect(()=>()=>{version.current++},[])
  async function pick(file?:File) {
    if (!file) return
    const ticket=++version.current
    setError('')
    try {
      const url=await readImage(file)
      const image=new Image();image.src=url;await image.decode()
      if(ticket===version.current)await onPhoto({url,name:file.name,width:image.naturalWidth,height:image.naturalHeight},file)
    } catch(e) {if(ticket===version.current)setError(e instanceof Error ? e.message : 'Could not read the image.')}
  }
  return <label className="fwi-file">{label}<Input type="file" accept="image/png,image/jpeg,image/webp" disabled={disabled} onChange={e=>{const file=e.currentTarget.files?.[0];e.currentTarget.value='';void pick(file)}}/>{error&&<small role="alert">{error}</small>}</label>
}
export function ScanInput({onRead,label='Upload receipt image'}:{onRead:(photo:ReadPhoto)=>void;label?:string}) {
  const job=useRef<AbortController|null>(null)
  const [busy,setBusy]=useState(false)
  const [message,setMessage]=useState('')
  useEffect(()=>()=>{job.current?.abort();job.current=null},[])
  async function scan(photo:LocalPhoto,file:File) {
    job.current?.abort();const next=new AbortController();job.current=next
    setBusy(true);setMessage('Starting English OCR…')
    const canvas=document.createElement('canvas')
    try {
      const hash=await crypto.subtle.digest('SHA-256',await file.arrayBuffer())
      const id=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')
      const image=new Image();image.src=photo.url;await image.decode();next.signal.throwIfAborted()
      const scale=Math.min(1,2300/Math.max(photo.width,photo.height))
      canvas.width=Math.max(1,Math.round(photo.width*scale));canvas.height=Math.max(1,Math.round(photo.height*scale))
      const context=canvas.getContext('2d');if(!context)throw new Error('Canvas unavailable.')
      context.fillStyle='white';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(image,0,0,canvas.width,canvas.height)
      const {recognizeCanvas}=await import('../display-patterns/scan-pdf')
      const {lines}=await recognizeCanvas(canvas,next.signal,p=>setMessage(`Reading text · ${p}%`));next.signal.throwIfAborted()
      const visible=lines.filter(line=>line.text && line.width>0 && line.height>0)
      onRead({...photo,id,lines:visible});setMessage(`${visible.length} text lines detected.`)
    } catch(e){if(!next.signal.aborted)setMessage(e instanceof Error?e.message:'Could not read text.')}
    finally {canvas.width=canvas.height=0;if(job.current===next){setBusy(false);job.current=null}}
  }
  return <div className="fwi-upload"><PhotoInput label={label} onPhoto={scan}/>{busy&&<Button size="sm" variant="outline" onClick={()=>{job.current?.abort();job.current=null;setBusy(false);setMessage('OCR canceled.')}}>Cancel OCR</Button>}{message&&<small role="status">{message}</small>}</div>
}
