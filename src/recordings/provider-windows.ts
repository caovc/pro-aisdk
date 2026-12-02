import { readQuota } from './http.ts'

function obj(value:unknown):Record<string,unknown> {
  return value && typeof value==='object' && !Array.isArray(value) ? value as Record<string,unknown> : {}
}
export function providerReset(value:string|null,now:number) {
  if (!value) return null
  if (/^\d+(\.\d+)?$/.test(value)) {
    const n=Number(value)
    return n>=1e12 ? n : n>=1e9 ? n*1000 : now+n*1000
  }
  if (/^(?:\d+(?:\.\d+)?(?:ms|s|m|h))+$/i.test(value)) {
    const units:Record<string,number>={ms:1,s:1000,m:60000,h:3600000}
    const ms=[...value.toLowerCase().matchAll(/(\d+(?:\.\d+)?)(ms|s|m|h)/g)].reduce((n,m)=>n+Number(m[1])*units[m[2]],0)
    return Number.isFinite(ms) ? now+ms : null
  }
  const time=Date.parse(value)
  return Number.isFinite(time) && /\d{4}|GMT/.test(value) ? time : null
}
export interface ProviderWindow {name:string;at:number;requests:number|null;left:number|null;tokens:number|null;tokensLeft:number|null;until:number|null;limited:boolean}
export function sdkProviderWindows(value:unknown,now:number) {
  const steps=obj(value).steps
  if(!Array.isArray(steps) || steps.length>150) throw new Error('Choose an AI SDK result with up to 150 steps.')
  const windows=new Map<string,ProviderWindow>()
  for (const input of steps) {
    const step=obj(input), response=obj(step.response)
    const name=obj(step.model).provider
    if(typeof name!=='string' || !name.trim() || name.length>100) continue
    const at = response.timestamp instanceof Date ? response.timestamp.getTime() : typeof response.timestamp==='string' ? Date.parse(response.timestamp) : now
    if(!Number.isFinite(at) || (windows.get(name)?.at ?? 0)>at) continue
    const headers=new Headers()
    for (const [k,v] of Object.entries(obj(response.headers))) if (typeof v==='string' && /^(x-ratelimit-|ratelimit-|retry-after$)/i.test(k)) headers.set(k,v)
    const q=readQuota(headers,at)
    if(Object.values(q).every(x=>x===null)) continue
    const blocked = q.remaining===0 || q.tokensRemaining===0
    const deadlines = [
      q.retryAt,
      q.remaining===0 ? providerReset(headers.get('x-ratelimit-reset-requests'),at) : null,
      q.tokensRemaining===0 ? providerReset(headers.get('x-ratelimit-reset-tokens'),at) : null,
      blocked ? q.resetAt : null
    ].filter((t):t is number=>t!==null)
    windows.set(name,{name,at,requests:q.limit,left:q.remaining,tokens:q.tokens,tokensLeft:q.tokensRemaining,
      until:deadlines.length ? Math.max(...deadlines) : null,limited:blocked || (q.retryAt ?? 0)>at})
  }
  if(!windows.size) throw new Error('These SDK steps contain no recognized provider quota headers.')
  return [...windows.values()]
}
export function isLimited(window:ProviderWindow,now:number) {
  return window.limited && (window.until===null || now<window.until)
}
export function orderedWindows(windows:ProviderWindow[],now:number) {
  return [...windows].sort((a,b)=>Number(isLimited(b,now))-Number(isLimited(a,now)) || a.name.localeCompare(b.name))
}
