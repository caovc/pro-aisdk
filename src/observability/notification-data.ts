export const topics = ['Evaluation finished','Pass rate dropped','Workspace changes'] as const
export const channels = ['In-app','Email','Slack','Push'] as const
export type Topic = typeof topics[number]
export type Channel = typeof channels[number]
export const weekdays = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'] as const

export interface Schedule {
  enabled:boolean
  start:string
  end:string
  zone:string
  days:number[]
  priorityBypass:boolean
  pauseUntil:string|null
}
export interface Notice {
  id:string
  topic:Topic
  title:string
  description:string
  at:string
  channels:Channel[]
  due:string|null
  unread:boolean
  archived:boolean
}
interface Undo { id:string; field:'unread'|'archived'; before:boolean; after:boolean }
export interface Delivery {
  preferences:Record<Topic,Channel[]>
  schedule:Schedule
  clock:string|null
  items:Notice[]
  undo:Undo[]
}
export const deliverySeed:Delivery={
  preferences:{'Evaluation finished':['In-app'],'Pass rate dropped':['In-app','Email'],'Workspace changes':[]},
  schedule:{enabled:true,start:'21:00',end:'07:00',zone:'UTC',days:[0,1,2,3,4,5,6],priorityBypass:false,pauseUntil:null},
  clock:null, undo:[],
  items:[
    {id:'baseline',title:'Baseline review ready',description:'The pickup baseline passed all four active cases.',topic:'Evaluation finished',at:'2026-11-18T10:25:00Z',unread:true},
    {id:'handoff',title:'Handoff notes updated',description:'A teammate added the Friday pickup window to the handoff.',topic:'Workspace changes',at:'2026-11-17T11:10:00Z',unread:true},
    {id:'routing',title:'Routing group created',description:'Checks for pickup locations are now grouped under Routing.',topic:'Workspace changes',at:'2026-11-17T08:45:00Z',unread:false},
  ].map(row=>({...row, topic:row.topic as Topic, channels:['In-app'],archived:false,due:null})),
}

const formatters=new Map<string,Intl.DateTimeFormat>()
function localMinute(time:number, zone:string) {
  let formatter=formatters.get(zone)
  if(!formatter) {
    formatter=new Intl.DateTimeFormat('en-US',{timeZone:zone,weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
    formatters.set(zone,formatter)
  }
  const parts=Object.fromEntries(formatter.formatToParts(time).map(p=>[p.type,p.value]))
  return {day:weekdays.indexOf(parts.weekday as typeof weekdays[number]),time:parts.hour+':'+parts.minute}
}
export function quietAt(schedule:Schedule,time:number) {
  if(!schedule.enabled || !schedule.days.length || schedule.start===schedule.end)return false
  const local=localMinute(time,schedule.zone)
  if(schedule.start<schedule.end)return schedule.days.includes(local.day)&&local.time>=schedule.start&&local.time<schedule.end
  return (local.time>=schedule.start&&schedule.days.includes(local.day)) ||
    (local.time<schedule.end&&schedule.days.includes((local.day+6)%7))
}
export function releaseTime(schedule:Schedule,time:number,topic:Topic):string|null {
  if(topic==='Pass rate dropped'&&schedule.priorityBypass)return null
  const pause=schedule.pauseUntil?Date.parse(schedule.pauseUntil):0
  let next=Math.max(time,pause)
  if(quietAt(schedule,next)) {
    next=(Math.floor(next/60000)+1)*60000
    // Real UTC minutes account for skipped or repeated local times across DST.
    while(quietAt(schedule,next))next+=60000
  }
  return next>time?new Date(next).toISOString():null
}
export interface NewEvent {id:string;topic:Topic;title:string;description:string}
export function routeEvent(state:Delivery,event:NewEvent,now:string):Delivery {
  const outgoing=state.preferences[event.topic]
  if(!outgoing.length||state.items.some(row=>row.id===event.id))return state
  const at=state.clock??now
  const notice:Notice={...event,at,channels:[...outgoing],due:releaseTime(state.schedule,Date.parse(at),event.topic),archived:false,unread:true}
  return {...state,items:[notice,...state.items]}
}
export function releaseDue(state:Delivery,now:string):Delivery {
  const clock=Date.parse(state.clock??now)
  if(!state.items.some(row=>row.due&&Date.parse(row.due)<=clock))return state
  return {...state,items:state.items.map(row=>row.due&&Date.parse(row.due)<=clock?{...row,due:null}:row)}
}
export function changeSchedule(state:Delivery,patch:Partial<Schedule>,now:string):Delivery {
  const schedule={...state.schedule,...patch}
  const released=releaseDue(state,now)
  const time=Date.parse(state.clock??now)
  return {...released,schedule,items:released.items.map(row=>row.due?{...row,due:releaseTime(schedule,Math.max(time,Date.parse(row.at)),row.topic)}:row)}
}
export function updateNotices(state:Delivery,ids:string[],field:'unread'|'archived',value:boolean):Delivery {
  const selected=new Set(ids)
  const undo=state.items.filter(row=>selected.has(row.id)&&row[field]!==value).map(row=>({id:row.id,field,before:row[field],after:value}))
  if(!undo.length)return state
  return {...state,undo,items:state.items.map(row=>selected.has(row.id)?{...row,[field]:value}:row)}
}
export function undoNoticeChange(state:Delivery) {
  const changes=new Map(state.undo.map(change=>[change.id,change]))
  return {...state,undo:[],items:state.items.map(row=>{
    const change=changes.get(row.id)
    return change&&row[change.field]===change.after?{...row,[change.field]:change.before}:row
  })}
}

export const eventActions = ['Viewed notebook', 'Exported dataset', 'Updated case'] as const
export type AuditAction = typeof eventActions[number]
export interface AuditEvent { id:string; time:string; actor:string; action:AuditAction; target:string }
