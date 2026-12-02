import { useRef, useState } from 'react'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Textarea } from '../ui/textarea'
import { Field, Panel } from './ui'
import { initialReview,labeledRows,reviewItems,type Grade,type ReviewSession } from './review-sampling'

const storageKey='fieldwork.review.session.v2'
export function ReviewQueue() {
  const [session,setSession]=useState(()=>{
    try{return initialReview(localStorage.getItem(storageKey),localStorage.getItem('fieldwork.review.grades.v1'))}
    catch{return initialReview(null,null)}
  })
  const [reason,setReason]=useState<string|null>(null),[error,setError]=useState('')
  const area=useRef<HTMLDivElement>(null),current=session.items[session.cursor],grade=session.grades[session.cursor]
  function save(next:ReviewSession){
    setSession(next)
    try{localStorage.setItem(storageKey,JSON.stringify(next))}catch { /* The current review can still be exported. */ }
  }
  function decide(label:Grade['label'],note=''){
    if(!current || (label==='Fail'&&!note.trim()))return
    const grades=session.grades.slice()
    grades[session.cursor]={label,reason:note.trim()}
    save({...session,grades,cursor:session.cursor+1})
    setReason(null);area.current?.focus()
  }
  function back(){
    if(!session.cursor)return
    save({...session,cursor:session.cursor-1});setReason(null);area.current?.focus()
  }
  function exportRows(){
    const blob=new Blob([labeledRows(session).map(row=>JSON.stringify(row)).join('\n')+'\n'],{type:'application/x-ndjson'})
    const url=URL.createObjectURL(blob),a=document.createElement('a')
    a.href=url;a.download='studio-eval-set.jsonl';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
  }
  return <div className="aw-demo aw-review" ref={area} tabIndex={0} aria-label="Review queue. P passes, F records a failure, S skips, Left goes back"
    onKeyDown={e=>{
      if(e.ctrlKey||e.metaKey||e.altKey||e.repeat)return
      if(e.key==='Escape'&&reason!==null){e.preventDefault();setReason(null);area.current?.focus();return}
      if((e.target as HTMLElement).closest('input,textarea,select,[contenteditable="true"]')||reason!==null)return
      const key=e.key.toLowerCase()
      if(!['p','f','s','arrowleft'].includes(key))return
      e.preventDefault()
      if(key==='arrowleft')back()
      else if(key==='f'&&current)setReason(grade?.reason??'')
      else if(key==='p'||key==='s')decide(key==='p'?'Pass':'Skip')
    }}>
    <Panel title="Output review" aside={<small>{Math.min(session.cursor+1,session.items.length)} of {session.items.length}</small>}>
      {current?<><small>{current.prompt}</small><p>{current.response}</p>{!!current.tools?.length && <small>Called {current.tools.join(', ')}</small>}
        {grade && <small>Previous decision · {grade.label}{grade.reason && ' · '+grade.reason}</small>}
        {reason===null?<div className="aw-row"><Button size="sm" variant="outline" onClick={()=>decide('Skip')}>Skip · S</Button>
          <div className="aw-tools"><Button size="sm" variant="outline" onClick={()=>setReason(grade?.reason??'')}>Fail · F</Button>
            <Button size="sm" className="aw-primary" onClick={()=>decide('Pass')}>Pass · P</Button></div></div>
          :<form onSubmit={e=>{e.preventDefault();decide('Fail',reason)}}>
            <Field label="Failure reason"><Textarea autoFocus rows={2} maxLength={640} value={reason} onChange={e=>setReason(e.target.value)}/></Field>
            <div className="aw-tools"><Button size="sm" type="submit" disabled={!reason.trim()}>Save failure</Button>
              <Button size="sm" type="button" variant="outline" onClick={()=>{setReason(null);area.current?.focus()}}>Cancel</Button></div>
          </form>}
      </>:<><h4>Review complete</h4>{session.grades.map((g,i)=><div className="aw-row" key={session.items[i].id}><span>{session.items[i].prompt}</span><strong>{g.label}{g.reason && ' · '+g.reason}</strong></div>)}
        <Button size="sm" variant="outline" onClick={()=>{save({...session,grades:[],cursor:0});setReason(null)}}>Start over</Button></>}
      {(session.cursor>0 || labeledRows(session).length>0) && <div className="aw-tools"><Button size="sm" variant="outline" disabled={!session.cursor} onClick={back}>Back</Button>
        <Button size="sm" variant="outline" disabled={!labeledRows(session).length} onClick={exportRows}>Export labeled rows</Button></div>}
      <details><summary>Review other messages</summary><Field label="Import AI SDK messages"><Input type="file" accept="application/json,.json" onChange={async e=>{
        const file=e.target.files?.[0];if(!file)return
        e.target.value=''
        try{
          if(file.size>1000000)throw new Error('Choose a messages file under 1 MB.')
          const items=reviewItems(JSON.parse(await file.text()))
          save({items,grades:[],cursor:0});setReason(null);setError('')
        }catch(issue){setError(issue instanceof SyntaxError?'Choose a valid JSON file.':issue instanceof Error?issue.message:'Could not import messages.')}
      }}/></Field>{error && <p role="alert">{error}</p>}</details>
    </Panel>
  </div>
}
