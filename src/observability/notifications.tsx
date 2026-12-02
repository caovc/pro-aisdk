import { useEffect, useId, useRef, useState } from 'react'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { NativeSelect } from '../ui/native-select'
import { downloadJson, Notebook } from './surface'
import { useDelivery } from './quality-store'
import {
  changeSchedule, channels, quietAt, releaseDue, releaseTime, routeEvent, topics, undoNoticeChange, updateNotices, weekdays,
  type Channel, type Delivery, type Schedule, type Topic,
} from './notification-data'
import './notifications.css'

const folders=['Inbox','Unread','Archived','Queue'] as const
type Folder=typeof folders[number]
const stamp=(iso:string,zone:string)=>new Intl.DateTimeFormat('en',{dateStyle:'medium',timeStyle:'short',timeZone:zone}).format(new Date(iso))
const day=(iso:string,zone:string)=>new Intl.DateTimeFormat('en',{dateStyle:'long',timeZone:zone}).format(new Date(iso))
const zones=[...new Set(['UTC',...Intl.supportedValuesOf('timeZone')])]

function ReadingNotifications({title}:{title:string}) {
  return <Notebook title={title} context="This device"><p role="status">Loading saved notifications…</p></Notebook>
}

export function NotificationCenter() {
  const [state,change,ready]=useDelivery()
  const [folder,setFolder]=useState<Folder>('Inbox'), [expanded,setExpanded]=useState<string>()
  const [message,setMessage]=useState(''), [open,setOpen]=useState(true)
  const popoverId=useId(), panel=useRef<HTMLDivElement>(null), trigger=useRef<HTMLButtonElement>(null)
  useEffect(()=>{
    if(!open)return
    function key(event:KeyboardEvent) {
      if(event.key==='Escape'&&panel.current?.contains(document.activeElement)){setOpen(false);trigger.current?.focus()}
    }
    function outside(event:PointerEvent) {
      if(event.target instanceof Node&&!panel.current?.contains(event.target)&&!trigger.current?.contains(event.target))setOpen(false)
    }
    document.addEventListener('keydown',key);document.addEventListener('pointerdown',outside)
    return ()=>{document.removeEventListener('keydown',key);document.removeEventListener('pointerdown',outside)}
  },[open])
  const inbox=state.items.filter(item=>!item.due&&item.channels.includes('In-app'))
  const queued=state.items.filter(item=>item.due||item.channels.some(channel=>channel!=='In-app'))
  const unread=inbox.filter(item=>item.unread&&!item.archived).length
  const displayed=folder==='Queue'?queued:inbox.filter(item=>folder==='Archived'?item.archived:!item.archived&&(folder!=='Unread'||item.unread))
  const sorted=[...displayed].sort((a,b)=>Date.parse(b.at)-Date.parse(a.at))
  function update(ids:string[],field:'unread'|'archived',value:boolean,result:string) {
    change(current=>updateNotices(current,ids,field,value));setMessage(result)
  }
  if(!ready)return <ReadingNotifications title="Workspace inbox"/>
  return <Notebook title="Workspace inbox" context={unread+' unread'}><div className="fwo-notice-trigger">
    <Button ref={trigger} aria-controls={popoverId} aria-haspopup="dialog" variant="outline" aria-expanded={open} onClick={()=>setOpen(!open)}>Notifications <b>{unread}</b></Button>
  </div>{open&&<div ref={panel} id={popoverId} role="dialog" aria-label="Notifications" className="fwo-inbox"><div className="fwo-folders">
    {folders.map(name=><Button variant="ghost" size="xs" key={name} aria-pressed={name===folder} onClick={()=>{setFolder(name);setExpanded(undefined)}}>{name}{name==='Queue'&&queued.length>0?' ('+queued.length+')':''}</Button>)}
    <Button variant="ghost" size="xs" disabled={!unread} onClick={()=>update(inbox.filter(item=>!item.archived&&item.unread).map(item=>item.id),'unread',false,'Inbox marked as read.')}>Mark all read</Button></div>
    {sorted.length?<ul className="fwo-notices">{sorted.map((item,i)=>{
      const date=day(item.at,state.schedule.zone),outbound=item.channels.filter(c=>c!=='In-app')
      return <li key={item.id}>{(i===0||date!==day(sorted[i-1].at,state.schedule.zone))&&<h4>{date}</h4>}
        <Button variant="ghost" className="fwo-notice-row" aria-expanded={expanded===item.id} onClick={()=>setExpanded(expanded===item.id?undefined:item.id)}>
          <span className={'fwo-event-icon fwo-event-'+topics.indexOf(item.topic)} aria-hidden="true">{['✓','!','↗'][topics.indexOf(item.topic)]}</span>
          <span className="fwo-notice-name"><strong>{item.title}</strong><small>{folder==='Queue'?(item.due?'Held until '+stamp(item.due,state.schedule.zone):outbound.join(', ')+' · awaiting transport'):item.description}</small></span>
          <span className="fwo-notice-state">{folder==='Queue'?(item.due?'Held':'Outbox'):(item.unread?'Unread':'Read')}</span>
        </Button>
        {expanded===item.id&&<div className="fwo-notice-detail"><p>{item.description}</p><small>{item.topic} · {stamp(item.at,state.schedule.zone)} · {state.schedule.zone}</small>
          {outbound.length>0&&<p>{outbound.join(', ')} delivery requires a configured server transport.</p>}
          {folder!=='Queue'&&<div className="fwo-actions"><Button variant="outline" size="xs" aria-label={'Mark '+item.title+' as '+(item.unread?'read':'unread')} onClick={()=>update([item.id],'unread',!item.unread,item.unread?'Marked as read.':'Marked as unread.')}>{item.unread?'Mark read':'Mark unread'}</Button>
            <Button variant="outline" size="xs" aria-label={(item.archived?'Restore ':'Archive ')+item.title} onClick={()=>update([item.id],'archived',!item.archived,item.archived?'Restored to inbox.':'Archived notification.')}>{item.archived?'Restore':'Archive'}</Button></div>}
        </div>}</li>
    })}</ul>:<p className="fwo-empty">No notifications in this folder.</p>}
    {folder==='Queue'&&queued.length>0&&<Button variant="outline" onClick={()=>downloadJson('notification-queue.json',queued)}>Export queue</Button>}
    {state.undo.length>0&&<Button variant="outline" size="sm" onClick={()=>{change(undoNoticeChange);setMessage('Inbox change undone.')}}>Undo last inbox change</Button>}
    <p role="status">{message}</p></div>}</Notebook>
}

export function NotificationPreferences() {
  const [state,change,ready]=useDelivery(), [topic,setTopic]=useState<Topic>(topics[0]), [message,setMessage]=useState('')
  function toggle(item:Topic,channel:Channel) {
    change(current=>{
      const enabled=current.preferences[item]
      return {...current,preferences:{...current.preferences,[item]:enabled.includes(channel)?enabled.filter(k=>k!==channel):[...enabled,channel]}}
    });setMessage('')
  }
  function test(send:boolean) {
    const enabled=state.preferences[topic]
    if(!enabled.length){setMessage(topic+' is muted.');return}
    const now=new Date().toISOString(),release=releaseTime(state.schedule,Date.parse(state.clock??now),topic)
    setMessage(topic+' · '+enabled.join(', ')+' · '+(release?'held until '+stamp(release,state.schedule.zone):'eligible now'))
    if(send) {
      const event={id:crypto.randomUUID(),topic,title:'Test · '+topic,description:'Test event from delivery preferences.'}
      change(current=>routeEvent(current,event,now))
    }
  }
  if(!ready)return <ReadingNotifications title="Event delivery preferences"/>
  return <Notebook title="Event delivery preferences" context="This device"><table className="fwo-matrix fwo-channels"><thead><tr><th>Event</th>{channels.map(channel=><th key={channel}>{channel}</th>)}</tr></thead><tbody>
    {topics.map((item,index)=><tr key={item}><th>{item}<small>{['Run captured','Quality rule triggered','Audit entry recorded'][index]}</small></th>{channels.map(channel=><td key={channel}>
      <input type="checkbox" aria-label={item+': '+channel} checked={state.preferences[item].includes(channel)} onChange={()=>toggle(item,channel)}/></td>)}</tr>)}
    </tbody></table><details className="fwo-details"><summary>Test delivery</summary><div className="fwo-stack"><label className="fwo-pick">Preview an event<NativeSelect aria-label="Preview an event" value={topic} onChange={e=>{setTopic(e.target.value as Topic);setMessage('')}}>{topics.map(t=><option key={t}>{t}</option>)}</NativeSelect></label>
      <div className="fwo-actions"><Button variant="outline" onClick={()=>test(false)}>Preview delivery</Button><Button variant="outline" onClick={()=>test(true)}>Create test event</Button></div>
      <p role="status">{message}</p></div></details>
    <small className="fwo-meta">In-app events appear in the workspace inbox. Email, Slack and push remain in the outbox until a server handles delivery.</small>
  </Notebook>
}

function Clock({state,change}:{state:Delivery;change:(fn:(s:Delivery)=>Delivery)=>void}) {
  const [value,setValue]=useState((state.clock??new Date().toISOString()).slice(0,16)), [error,setError]=useState('')
  function apply(iso:string|null) {
    const now=new Date().toISOString()
    change(current=>releaseDue({...current,clock:iso},now));setError('')
  }
  return <details className="fwo-details"><summary>Delivery clock</summary><div className="fwo-stack">
    <small className="fwo-meta">{state.clock?'Test clock · '+state.clock:'System clock'}</small>
    <label>Test date and time (UTC)<Input type="datetime-local" value={value} onChange={e=>setValue(e.target.value)}/></label>
    <div className="fwo-actions"><Button variant="outline" onClick={()=>{
      const time=Date.parse(value+'Z')
      if(!Number.isFinite(time)){setError('Choose a UTC date and time.');return}
      apply(new Date(time).toISOString())
    }}>Apply test clock</Button><Button variant="ghost" disabled={!state.clock} onClick={()=>apply(null)}>Use system clock</Button></div>
    <p role="status">{error}</p></div></details>
}

export function QuietHours() {
  const [state,change,ready]=useDelivery(), s=state.schedule, [error,setError]=useState('')
  const [live,setLive]=useState(Date.now)
  useEffect(()=>{
    if(state.clock)return
    setLive(Date.now())
    const timer=window.setInterval(()=>setLive(Date.now()),30000)
    return ()=>window.clearInterval(timer)
  },[state.clock])
  const now=state.clock?Date.parse(state.clock):live, held=releaseTime(s,now,'Evaluation finished')
  function set(patch:Partial<Schedule>) {
    const next={...s,...patch}
    if(!next.start||!next.end||next.start===next.end){setError('Choose different start and end times.');return}
    const at=new Date().toISOString()
    change(current=>changeSchedule(current,patch,at));setError('')
  }
  if(!ready)return <ReadingNotifications title="Quiet hours schedule"/>
  return <Notebook title="Quiet hours schedule" context={s.zone}><div className="fwo-row-head">
    <p className="fwo-headline">{held?'Delivery paused':'Available'}<small>{held?'Until '+stamp(held,s.zone):s.enabled?s.start+' – '+s.end+' · '+s.zone:'Schedule off'}</small></p>
    <Button variant="outline" size="sm" onClick={()=>set({pauseUntil:s.pauseUntil&&Date.parse(s.pauseUntil)>now?null:new Date(now+3600000).toISOString()})}>{s.pauseUntil&&Date.parse(s.pauseUntil)>now?'Resume one-hour pause':'Pause for 1 hour'}</Button></div>
    <label className="fwo-check"><input type="checkbox" checked={s.enabled} onChange={e=>set({enabled:e.target.checked})}/>Enable quiet hours</label>
    <div className="fwo-week" aria-label="Start days">{weekdays.map((day,index)=><Button key={day} variant="ghost" size="xs" aria-label={day} aria-pressed={s.days.includes(index)} disabled={!s.enabled} onClick={()=>set({days:s.days.includes(index)?s.days.filter(d=>d!==index):[...s.days,index]})}>{day}</Button>)}</div>
    <div className="fwo-columns"><label>Start time<Input type="time" disabled={!s.enabled} value={s.start} onChange={e=>set({start:e.target.value})}/></label>
      <label>End time<Input type="time" disabled={!s.enabled} value={s.end} onChange={e=>set({end:e.target.value})}/></label></div>
    <label className="fwo-pick">Schedule timezone<NativeSelect aria-label="Schedule timezone" value={s.zone} onChange={e=>set({zone:e.target.value})}>{zones.map(zone=><option key={zone}>{zone}</option>)}</NativeSelect></label>
    <label className="fwo-check"><input type="checkbox" checked={s.priorityBypass} onChange={e=>set({priorityBypass:e.target.checked})}/>Let quality alerts through</label>
    <Clock state={state} change={change}/><p role="status" className="fwo-meta">{error||(quietAt(s,now)?'The scheduled window is active.':held?'The one-hour pause is active.':'Outside the scheduled quiet window.')}</p>
  </Notebook>
}
