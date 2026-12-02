import { useEffect, useState } from 'react'
import { Button } from '../ui/button'
import { readAdminUsageLog, sampleUsageData, isoDay } from './usage-log'
import { download } from './ui'

const storageKey='fieldwork:admin-usage:v1'
function readSaved() {
  try {
    const saved=localStorage.getItem(storageKey)
    if (saved) {
      const data:unknown=JSON.parse(saved)
      return {data,log:readAdminUsageLog(data)}
    }
  } catch { /* Fall back to the bundled ledger when storage is unavailable or outdated. */ }
  return {data:sampleUsageData as unknown,log:readAdminUsageLog(sampleUsageData)}
}
export function useAdminUsage() {
  const [{data,log},setSource]=useState(readSaved)
  const [message,setMessage]=useState('')
  useEffect(()=>{
    function synchronize(event:StorageEvent) {
      if(event.key===storageKey || event.key===null) setSource(readSaved())
    }
    window.addEventListener('storage',synchronize)
    return ()=>window.removeEventListener('storage',synchronize)
  },[])
  function replace(next:unknown,notice:string) {
    try {
      const parsed=readAdminUsageLog(next)
      localStorage.setItem(storageKey,JSON.stringify(next))
      setSource({data:next,log:parsed})
      setMessage(notice)
      return true
    } catch (error) {
      setMessage(error instanceof Error?error.message:'Could not load this usage log.')
      return false
    }
  }
  return {data,log,replace,message,setMessage}
}
export function UsageSource({source}:{source:ReturnType<typeof useAdminUsage>}) {
  return <details className="adm-usage-source">
    <summary>Usage log</summary>
    <p>{source.log.events.length} events through {isoDay(source.log.day)} UTC. Imported logs are shared by these three previews in this browser.</p>
    <label>Import usage JSON<input type="file" accept=".json,application/json" onChange={async e=>{
      const file=e.currentTarget.files?.[0]
      e.currentTarget.value=''
      if (!file) return
      try {
        if (file.size>1024*1024) throw Error('Choose a JSON file under 1 MiB.')
        source.replace(JSON.parse(await file.text()),'Usage log imported.')
      } catch(error){source.setMessage(error instanceof SyntaxError?'Invalid JSON file.':error instanceof Error?error.message:'Could not read the file.')}
    }}/></label>
    <div className="adm-line">
      <Button variant="ghost" size="sm" onClick={()=>download('workspace-usage.json',JSON.stringify(sampleUsageData,null,2))}>Download sample</Button>
      <Button variant="ghost" size="sm" onClick={()=>source.replace(sampleUsageData,'Example log restored.')}>Restore example log</Button>
    </div>
    {source.message&&<small role="status">{source.message}</small>}
  </details>
}
