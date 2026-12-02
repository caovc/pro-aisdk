import { useEffect, useRef, useState } from 'react'
import type { LanguageModel } from 'ai'
import { basicFailure, gatewayBasics, generateBasics, type Frame, type Mode, type ModelProfile } from './basic-generation'
import type { BasicOptions } from './basic-settings'

export function useBasicRun(profile:ModelProfile) {
  const [options,setOptions]=useState<BasicOptions>({source:'browser',profile,fixture:'valid'})
  const [status,setStatus]=useState<'initial'|'working'|'done'|'stopped'|'error'>('initial'),[error,setError]=useState('')
  const active=useRef<AbortController|null>(null)
  useEffect(()=>()=>{active.current?.abort();active.current=null},[])
  async function start(mode:Mode,prompt:string,model:LanguageModel,update:(event:Frame)=>void) {
    if(active.current||!prompt.trim())return
    const job=new AbortController()
    active.current=job;setStatus('working');setError('')
    try {
      const events=options.source==='gateway'?gatewayBasics(mode,options.profile,prompt,job.signal):generateBasics(mode,model,prompt,job.signal)
      for await(const event of events)if(active.current===job)update(event)
      if(active.current===job)setStatus('done')
    } catch(issue) {
      if(active.current===job){setStatus('error');setError(options.source==='gateway'&&issue instanceof Error?issue.message:basicFailure(issue))}
    } finally {if(active.current===job)active.current=null}
  }
  function stop(){active.current?.abort();active.current=null;setStatus('stopped')}
  return {options,setOptions,status,error,start,stop,busy:status==='working'}
}
