import { DAY, limits, monthAfter, periodEnd, quote, sampleStart, type Cadence, type Plan } from './plans.ts'

export const members = ['Lee', 'Ari', 'Jo', 'Ira', 'Dara']
export const agents = ['Report editor','Topic monitor','Source checker','Weekly digest']
export type Change =
  | {kind:'pause'; months:number}
  | {kind:'cancel'; reason?:string; note?:string}
  | {kind:'plan'; plan:Plan; cadence:Cadence; keep?:string[]}
  | {kind:'discount'}
export type Receipt = {time:number; label:string; cents?:number; note?:string}
export type Account = {
  now:number; start:number; end:number; plan:Plan; cadence:Cadence
  status:'Active'|'Paused'|'Cancelled'; resumes:number|null
  pending:Change|null; editors:string[]; usage:number; receipts:Receipt[]
}

export function newAccount(team=false):Account {
  return {now:sampleStart+14*DAY,start:sampleStart,end:periodEnd,plan:team?'Collective':'Studio',
    cadence:'monthly',status:'Active',resumes:null,pending:null,
    editors:team?[...members]:members.slice(0,3),usage:team?92000:58000,receipts:[]}
}

function log(a:Account,time:number,label:string,cents?:number,note?:string):Account {
  return {...a,receipts:[...a.receipts,{time,label,cents,note}].slice(-48)}
}

export function schedule(a:Account,change:Change):Account {
  if(a.pending || a.status!=='Active')return a
  if(change.kind==='plan'){
    const {plan,cadence,keep}=change
    if(a.plan===plan && a.cadence===cadence)return a
    if(keep && (!keep.includes(members[0]) || new Set(keep).size!==keep.length ||
      keep.length>limits[plan].seats || keep.some(m=>!members.includes(m))))return a
    const q=quote(a.plan,plan,a.cadence,cadence,a.start,a.end,a.now)
    if(q.immediate)return log({...a,plan,editors:keep??a.editors},a.now,'Plan changed to '+plan,q.dueNow)
  }
  if(change.kind==='pause' && ![1,2,3].includes(change.months))return a
  const note=change.kind==='cancel'?[change.reason,change.note].filter(Boolean).join(' · '):undefined
  return log({...a,pending:change},a.now,'Scheduled '+change.kind,undefined,note)
}

export function runTeamAgent(a:Account,member:string,agent:string):Account {
  if(a.status!=='Active'||!a.editors.includes(member)||!agents.slice(0,limits[a.plan].agents).includes(agent)
    ||a.usage+5000>limits[a.plan].tokens)return a
  return log({...a,usage:a.usage+5000},a.now,member+' ran '+agent)
}

export function undo(a:Account) {
  return a.pending?log({...a,pending:null},a.now,'Removed scheduled '+a.pending.kind):a
}

export function resume(a:Account,at=a.now):Account {
  if(a.status==='Active')return a
  return log({...a,status:'Active',resumes:null,start:at,end:monthAfter(at,a.cadence==='monthly'?1:12),usage:0},
    at,'Subscription resumed',limits[a.plan][a.cadence])
}

export function advance(a:Account,now:number):Account {
  if(!Number.isFinite(now)||now<=a.now||now>Date.UTC(2040,0,1))return a
  let next={...a,now}
  while(next.status!=='Cancelled'){
    if(next.status==='Paused'){
      if(next.resumes===null || now<next.resumes)break
      next=resume(next,next.resumes)
      continue
    }
    const at=next.end
    if(now<at)break
    const change=next.pending
    next={...next,pending:null}
    if(change?.kind==='pause'){
      next=log({...next,status:'Paused',resumes:monthAfter(at,change.months)},at,'Subscription paused')
      continue
    }
    if(change?.kind==='cancel'){
      next=log({...next,status:'Cancelled'},at,'Paid access ended')
      continue
    }
    if(change?.kind==='plan'){
      next={...next,plan:change.plan,cadence:change.cadence,editors:change.keep??next.editors.slice(0,limits[change.plan].seats)}
      next=log(next,at,'Plan became '+change.plan)
    }
    const amount=limits[next.plan][next.cadence]
    next=log({...next,start:at,end:monthAfter(at,next.cadence==='monthly'?1:12),usage:0},at,
      change?.kind==='discount'?'Discounted renewal':'Renewal',change?.kind==='discount'?Math.round(amount/2):amount)
  }
  return next
}

export type Trial = {
  now:number; expires:number; status:'Trial'|'Ended'|'Studio'|'Free'; method:boolean
  extensionUsed:boolean; draft:string; messages:{id:string;text:string}[]
}
export function newTrial(ended=false):Trial{
  return {now:sampleStart+(ended?14:10)*DAY,expires:sampleStart+14*DAY,status:ended?'Ended':'Trial',method:false,
    extensionUsed:false,draft:'Can we reopen the field report?',messages:[]}
}
export function advanceTrial(a:Trial,now:number):Trial{
  if(now<=a.now || !Number.isFinite(now))return a
  return {...a,now,status:a.status==='Trial' && now>=a.expires?(a.method?'Studio':'Ended'):a.status}
}
export function recoverTrial(a:Trial,choice:'Trial'|'Studio'|'Free'):Trial{
  if(a.status!=='Ended'||(choice==='Trial'&&a.extensionUsed))return a
  return choice==='Trial'?{...a,status:'Trial',expires:a.now+3*DAY,extensionUsed:true}:{...a,status:choice}
}
