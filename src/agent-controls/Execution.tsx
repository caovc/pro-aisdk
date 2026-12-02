import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Button } from '../ui/button'
import { NativeSelect } from '../ui/native-select'

type Source = 'browser' | 'service' | 'gateway'
type State<T> = {status:'idle'|'working'|'stopped'} | {status:'failed'; message:string} | {status:'ready'; data:T}
type Scenario = 'stop' | 'history' | 'customer' | 'choice' | 'array' | 'schedule'

export function Execution<T>({scenario, values, run, children, failure, manual = false}: {
  scenario:Scenario; values:Record<string,unknown>; run:(signal:AbortSignal)=>Promise<T>
  children:(result:T)=>ReactNode; failure?:string; manual?:boolean
}) {
  const [source,setSource] = useState<Source>('browser')
  const [state,setState] = useState<State<T>>({status:'idle'})
  const active = useRef<AbortController | null>(null)
  const runner = useRef(run)
  runner.current = run
  const payload = JSON.stringify({source,values})
  const local = ['127.0.0.1','localhost','[::1]'].includes(location.hostname)
  async function submit() {
    active.current?.abort()
    const controller = new AbortController()
    active.current = controller
    setState({status:'working'})
    try {
      let result:T
      if (source === 'browser') result = await runner.current(controller.signal)
      else {
        const response = await fetch('/api/chat/controls/'+scenario,{method:'POST',headers:{'Content-Type':'application/json'},
          body:payload,signal:controller.signal})
        if (!response.ok) throw new Error(response.headers.get('content-type')?.startsWith('text/plain') ? await response.text() : 'Start npm run dev:api, then retry.')
        if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('Start npm run dev:api, then retry.')
        result = (await response.json()).result
      }
      if (!controller.signal.aborted) setState({status:'ready',data:result})
    } catch (issue) {
      if (!controller.signal.aborted) setState({status:'failed',message:source === 'browser' && failure ? failure : issue instanceof Error ? issue.message : 'Unable to complete this run.'})
    }
  }
  useEffect(() => {
    if (source==='browser' && !manual) void submit()
    else setState({status:'idle'})
    return () => active.current?.abort()
  },[payload,scenario,manual])
  return <>
    <div className="agent-runbar" data-manual={manual}>
      <label>Execution model<NativeSelect value={source} onChange={event=>setSource(event.target.value as Source)}>
        <option value="browser">Browser fixture</option>
        {local && <option value="service">Local HTTP fixture</option>}
        {local && <option value="gateway">Configured Gateway model</option>}
      </NativeSelect></label>
      {(manual || source!=='browser') && (state.status==='working'
        ? <Button type="button" size="sm" variant="outline" onClick={()=>{active.current?.abort();setState({status:'stopped'})}}>Stop run</Button>
        : <Button type="button" size="sm" onClick={()=>void submit()}>{state.status==='failed' || state.status==='stopped' ? 'Retry run' : 'Generate result'}</Button>)}
    </div>
    {source !== 'browser' && <small>{source === 'gateway' ? 'Uses the server’s configured AI Gateway model. Each submission sends a model request.' : 'Start npm run dev:api to execute the SDK on the loopback service.'}</small>}
    <div className="agent-result" aria-live="polite" aria-busy={state.status==='working'}>
      {state.status==='ready' ? children(state.data) : state.status==='failed' ? <p role="alert">{state.message}</p>
        : <small>{state.status==='working' ? 'Running agent…' : state.status==='stopped' ? 'Run stopped.' : 'Ready to generate.'}</small>}
    </div>
  </>
}
