import {createRoot} from 'react-dom/client'
import {useEffect,useState} from 'react'
import {Card,CardContent,CardHeader,CardTitle} from '../ui/card'
import {Badge} from '../ui/badge'
import {workspaceRequest} from '../templates/ServerAccount'
import {decodeSnapshot,validSnapshot,type ThreadSnapshot} from './thread-snapshot'
import '../ui/theme.css'
import './viewer.css'

function Reader(){
  const [thread,show]=useState<ThreadSnapshot|null>(null)
  const [status,setStatus]=useState('Opening conversation…')
  useEffect(()=>{
    let current=0
    async function open(){
      const request=++current
      show(null)
      const fragment=location.hash.slice(1)
      try{
        let value
        if(fragment.startsWith('portable.')) value=decodeSnapshot(fragment.slice(9))
        else if(/^library\.[0-9a-f-]{36}$/.test(fragment)) value=(await workspaceRequest('thread-library/'+fragment.slice(8))).thread
        if(!validSnapshot(value))throw Error('This conversation link is invalid or incomplete.')
        if(current===request){show(value);setStatus('')}
      }catch(error){if(current===request)setStatus(error instanceof Error?error.message:'Could not open conversation.')}
    }
    void open()
    window.addEventListener('hashchange',open)
    return ()=>{current++;window.removeEventListener('hashchange',open)}
  },[])
  return <article className="fws-viewer"><a href="./#thread-header">Fieldwork / Conversations</a><Card>
    <CardHeader><Badge variant="outline">Read-only conversation</Badge><CardTitle><h1>{thread?.title??'Shared conversation'}</h1></CardTitle>
    {thread&&<small>{thread.workspace} · {thread.model}</small>}</CardHeader>
    <CardContent>{status&&<p role="status">{status}</p>}
      {thread?.messages.map((message,index)=><section key={index}><strong>{message.role==='user'?'You':'Assistant'}</strong><p>{message.text}</p></section>)}
      {thread && !thread.messages.length && <p>No messages in this snapshot.</p>}
      {thread?.approval&&<p>Handoff {thread.approval}{thread.approvalAt?' · '+new Date(thread.approvalAt).toLocaleString():''}</p>}
      {thread&&thread.artifacts.length>0&&<p>Attached references · {thread.artifacts.join(', ')}</p>}
      {!thread&&location.hash.startsWith('#library.')&&<a href="./#team-chat">Open Team Chat to sign in</a>}
    </CardContent>
  </Card></article>
}
createRoot(document.getElementById('root')!).render(<Reader/>)
