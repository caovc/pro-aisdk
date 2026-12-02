export type Plan = 'Free'|'Studio'|'Collective'
export type Cadence = 'monthly'|'yearly'
export const limits:Record<Plan,{monthly:number;yearly:number;seats:number;agents:number;tokens:number}>={
  Free:{monthly:0,yearly:0,seats:1,agents:1,tokens:8000},
  Studio:{monthly:2400,yearly:24000,seats:3,agents:2,tokens:80000},
  Collective:{monthly:6000,yearly:60000,seats:8,agents:4,tokens:240000},
}
export const plans = Object.keys(limits) as Plan[]
export const DAY=86400000
export const sampleStart=Date.UTC(2026,11,1)
export function monthAfter(time:number,months:number) {
  const day=new Date(time)
  const last=new Date(Date.UTC(day.getUTCFullYear(),day.getUTCMonth()+months+1,0)).getUTCDate()
  return Date.UTC(day.getUTCFullYear(),day.getUTCMonth()+months,Math.min(day.getUTCDate(),last))
}
export const dateLabel=(time:number)=>new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(time)
export const price=(cents:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(cents/100)
export function trialClock(start:number,end:number,now:number) {
  const minutes=Math.max(0,Math.ceil((end-now)/60000))
  const count=minutes>=1440?Math.ceil(minutes/1440):minutes>=60?Math.ceil(minutes/60):minutes
  const unit=minutes>=1440?'day':minutes>=60?'hour':'minute'
  return {minutes,countdown:count+' '+unit+(count===1?'':'s'),remaining:Math.min(1,Math.max(0,(end-now)/Math.max(1,end-start)))}
}
export function quote(from:Plan,to:Plan,current:Cadence,next:Cadence,start:number,end:number,now:number) {
  const fraction=Math.max(0,Math.min(1,(end-now)/Math.max(1,end-start)))
  const immediate=current===next && limits[to][next]>limits[from][current]
  return {immediate,dueNow:immediate?Math.round((limits[to][current]-limits[from][current])*fraction):0,nextCharge:limits[to][next],effective:immediate?now:end}
}
export function excess(plan:Plan,seats:number,tokens:number) {
  return {seats:Math.max(0,seats-limits[plan].seats),tokens:Math.max(0,tokens-limits[plan].tokens)}
}
export const periodEnd=monthAfter(sampleStart,1)
export type Reason='Price'|'Low use'|'Missing feature'|'Other'
export function retention(reason:Reason) {
  if(reason==='Price') return 'Half price for the next cycle'
  if(reason==='Low use') return 'Pause for one month'
  if(reason==='Missing feature') return 'Record a feature request'
  return null
}
