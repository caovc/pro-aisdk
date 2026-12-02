import { useEffect, useRef, useState } from 'react'
import { roster, type Member } from './membership'

const prefix = 'fieldwork.members.v2.'
const globalKeys=new Set(['spaces','active-space','space-invited'])
function currentSpace(){
  try{const row=JSON.parse(localStorage.getItem(prefix+'active-space')||'null');return typeof row?.data==='string'?row.data:'Print studio'}
  catch{return 'Print studio'}
}
export function useLocalRecord<T>(name:string, initial:T,space=currentSpace()) {
  const key = prefix+(globalKeys.has(name)?'':encodeURIComponent(space)+'/')+name
  function read(fallback: T = initial): T {
    try {
      const value = JSON.parse(localStorage.getItem(key) || 'null')
      if (value && value.version === 1 && value.data !== undefined) return value.data
    } catch { /* Storage can be unavailable. */ }
    return fallback
  }
  const [value,setValue] = useState(() => read())
  const current=useRef(value)
  useEffect(() => {
    const update = (event:StorageEvent) => { if(event.key === key) { current.current=read();setValue(current.current) } }
    window.addEventListener('storage',update)
    return () => window.removeEventListener('storage',update)
  },[key])
  function save(next:T, requireStorage=false) {
    try { localStorage.setItem(key,JSON.stringify({version:1,data:next})) }
    catch(error){if(requireStorage)throw error}
    current.current=next
    setValue(next)
  }
  const latest=()=>read(current.current)
  return [value,save,latest] as const
}
export const maxSeats = 8
export const inviteDuration = 24 * 3600_000
export type StudioMember = Member & {token?:string;expires?:number}
export function useRoster(space=currentSpace()) {
  const initial=space==='Print studio'?roster:[{email:'lee@studio.example',role:'Owner' as const,pending:false,active:'Today'}]
  const [rows,save,latest]=useLocalRecord<StudioMember[]>('roster',initial,space)
  async function change(transform:(rows:StudioMember[])=>StudioMember[], requireStorage=false){
    const update=()=>save(transform(latest()),requireStorage)
    if(navigator.locks)await navigator.locks.request(prefix+'roster-lock/'+space,update)
    else update()
  }
  return [rows,change] as const
}
export function inviteUrl(token:string) {
  const url = new URL(location.href)
  url.search = ''
  url.searchParams.set('studioInvite',token)
  url.searchParams.set('studioSpace',currentSpace())
  url.hash = 'invite-accept'
  return url.href
}
