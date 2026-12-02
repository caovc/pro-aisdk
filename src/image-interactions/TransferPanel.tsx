import {useEffect,useRef,useState} from 'react'
import {Button} from '../ui/button'
import {lake} from './photo'

export function TransferPanel(){
  const job=useRef<AbortController|null>(null)
  const [progress,setProgress]=useState({bytes:0,total:0})
  const [url,setUrl]=useState(''),[phase,setPhase]=useState(''),[busy,setBusy]=useState(false)
  useEffect(()=>()=>job.current?.abort(),[])
  useEffect(()=>()=>{if(url) URL.revokeObjectURL(url)},[url])
  async function load(){
    if(job.current)return
    const next=new AbortController();job.current=next;setUrl('');setProgress({bytes:0,total:0});setBusy(true);setPhase('Requesting gallery image…')
    let temporary=''
    try{
      const response=await fetch(lake,{cache:'no-store',signal:AbortSignal.any([next.signal,AbortSignal.timeout(30000)])})
      if(!response.ok||!response.body)throw new Error(`Image request failed · HTTP ${response.status}`)
      const total=Number(response.headers.get('content-length'))||0
      const reader=response.body.getReader(),chunks:ArrayBuffer[]=[];let bytes=0
      try {while(true){const chunk=await reader.read();if(chunk.done)break;next.signal.throwIfAborted();bytes+=chunk.value.length
        if(bytes>8*1024*1024){await reader.cancel();throw new Error('Image exceeds 8 MB.')}
        chunks.push(chunk.value.slice().buffer);setProgress({bytes,total});setPhase('Receiving image bytes…')}}finally{reader.releaseLock()}
      temporary=URL.createObjectURL(new Blob(chunks,{type:response.headers.get('content-type')||'image/webp'}))
      const image=new Image();image.src=temporary;await image.decode();next.signal.throwIfAborted()
      setUrl(temporary);temporary='';setPhase(`Decoded ${image.naturalWidth} × ${image.naturalHeight} · ${bytes.toLocaleString('en-US')} bytes`)
    }catch(e){if(!next.signal.aborted)setPhase(e instanceof Error?e.message:'Transfer failed.')}
    finally{if(temporary)URL.revokeObjectURL(temporary);if(job.current===next){job.current=null;setBusy(false)}}
  }
  return <details className="fwi-details"><summary>Measure an image transfer</summary><div className="fwi-upload">
    {url&&<img className="fwi-transfer-preview" src={url} alt="Completed gallery transfer"/>}
    {busy&&<progress aria-label="Downloaded bytes" {...(progress.total?{max:progress.total,value:progress.bytes}:{})}/>}
    <small role="status">{phase}{busy&&progress.bytes>0?` · ${progress.bytes.toLocaleString('en-US')} bytes`:''}</small>
    {busy?<Button variant="outline" onClick={()=>{job.current?.abort();job.current=null;setBusy(false);setPhase('Transfer canceled.')}}>Cancel transfer</Button>:<Button variant="outline" onClick={load}>Fetch gallery image</Button>}</div></details>
}
