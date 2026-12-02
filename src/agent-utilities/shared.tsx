import { Card, CardHeader, CardTitle } from '../ui/card'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import {useEffect, useState, type ReactNode} from 'react'
import {extractNote, files, type Note} from '../free-blocks/previews/web-corpus'
import './utilities.css'

export function Panel({title,children,subtitle}:{title:string;children:ReactNode;subtitle?:string}){
 return <Card asChild><section className="au-panel"><CardHeader asChild><header><CardTitle asChild><h3>{title}</h3></CardTitle>{subtitle&&<small>{subtitle}</small>}</header></CardHeader>{children}</section></Card>
}
export function useNotes(){
 const [notes,setNotes]=useState<Note[]>([])
 const [failed,setFailed]=useState(false)
 const [attempt,setAttempt]=useState(0)
 useEffect(()=>{
   const controller=new AbortController()
   setFailed(false)
   Promise.all(files.map(async file=>{
     const url=new URL(import.meta.env.BASE_URL+'studio-notes/'+file,document.baseURI).href
     const response=await fetch(url,{signal:controller.signal})
     if(!response.ok)throw new Error('Missing note')
     return extractNote(file,url,await response.text())
   })).then(records=>{if(!controller.signal.aborted)setNotes(records)}).catch(()=>{if(!controller.signal.aborted)setFailed(true)})
   return ()=>controller.abort()
 },[attempt])
 return {notes,notice:failed?<p role="alert">The local notes could not be loaded. <Button variant="outline" onClick={()=>setAttempt(n=>n+1)}>Retry</Button></p>:notes.length?null:<small role="status">Opening local notes…</small>}
}
export function Prompt({label,value,set,onRun,action='Run',disabled=false}:{label:string;value:string;set:(s:string)=>void;onRun:()=>void;action?:string;disabled?:boolean}){
 return <form className="au-prompt" onSubmit={event=>{event.preventDefault();if(value.trim()&&!disabled)onRun()}}>
   <label>{label}<Input value={value} maxLength={1500} onChange={event=>set(event.target.value)}/></label><Button type="submit" disabled={!value.trim()||disabled}>{action}</Button>
 </form>
}
export function download(name:string,data:string | Blob,type='text/plain'){
 const url=URL.createObjectURL(data instanceof Blob ? data : new Blob([data],{type}))
 const anchor=document.createElement('a');anchor.href=url;anchor.download=name;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
