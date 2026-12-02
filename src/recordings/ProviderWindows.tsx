import { useEffect, useRef, useState } from 'react'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { captureMeterSteps } from './meter-fixture'
import { isLimited, orderedWindows, sdkProviderWindows, type ProviderWindow } from './provider-windows'

function Counter({label,limit,left}:{label:string;limit:number|null;left:number|null}) {
  if(limit===null || left===null) return <span>Unreported</span>
  const used=Math.max(0,limit-left)
  return <><span>{used.toLocaleString('en-US')} / {limit.toLocaleString('en-US')}</span><progress aria-label={label} value={used} max={Math.max(1,limit)}/></>
}
export function ProviderWindows() {
  const [windows,setWindows]=useState<ProviderWindow[]>([])
  const [now,setNow]=useState(Date.now)
  const [message,setMessage]=useState('')
  const [busy,setBusy]=useState(false)
  const ticket=useRef(0)
  const deadline=Math.max(0,...windows.map(w=>w.until ?? 0))
  useEffect(()=>{
    if(deadline<=Date.now()) return
    const timer=window.setInterval(()=>{
      const current=Date.now()
      setNow(current)
      if(current>=deadline) window.clearInterval(timer)
    },200)
    return ()=>window.clearInterval(timer)
  },[deadline])
  async function read(file?:File) {
    const thisRead=++ticket.current
    setBusy(true)
    try {
      if(file && file.size>256*1024) throw new Error('Choose a JSON file under 256 KiB.')
      const data=file ? JSON.parse(await file.text()) : await captureMeterSteps()
      const observed=Date.now()
      const next=sdkProviderWindows(data,observed)
      if(thisRead===ticket.current){setWindows(next);setNow(observed);setMessage('Read '+next.length+' provider windows.')}
    }catch(error){if(thisRead===ticket.current)setMessage(error instanceof Error ? error.message : 'Could not load provider windows.')}
    finally{if(thisRead===ticket.current)setBusy(false)}
  }
  return <details className="fwo-details"><summary>Provider response windows</summary><div className="fwo-stack">
    <Button variant="outline" size="sm" disabled={busy} onClick={()=>void read()}>Read SDK response headers</Button>
    <label>SDK response steps<Input type="file" accept="application/json,.json" onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void read(file)}}/></label>
    {windows.length>0 && <ProviderWindowTable windows={windows} now={now}/>}
    {message && <small role="status">{message}</small>}
  </div></details>
}

export function ProviderWindowTable({windows,now}:{windows:ProviderWindow[];now:number}) {
  const sorted=orderedWindows(windows,now), blocked=sorted.find(window=>isLimited(window,now))
  return <><p role="status">{blocked ? blocked.until === null ? blocked.name+' is limited · reset unreported' : Math.ceil((blocked.until-now)/1000)+'s until '+blocked.name+' accepts requests' : 'No active limits in this snapshot'}</p>
      <table className="fwo-matrix rec-quotas" aria-label="SDK provider windows"><thead><tr><th>Provider</th><th>Requests / min</th><th>Tokens / min</th></tr></thead><tbody>
        {sorted.map(w=><tr key={w.name} data-limited={isLimited(w,now)}><th>{w.name}</th><td data-full={isLimited(w,now) && w.left===0}><Counter label={w.name+' request usage'} limit={w.requests} left={w.left}/></td><td data-full={isLimited(w,now) && w.tokensLeft===0}><Counter label={w.name+' token usage'} limit={w.tokens} left={w.tokensLeft}/></td></tr>)}</tbody></table></>
}
