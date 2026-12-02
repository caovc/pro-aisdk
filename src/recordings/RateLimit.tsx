import { ProviderWindows } from './ProviderWindows'
import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { useEffect, useState } from 'react'
import { Textarea } from '../ui/textarea'
import { localDiagnostics, parseHeaderText, readQuota } from './http'
import { retryDeadline, useRecordings } from './live'
import { Notebook } from '../observability/surface'
import { consume, providerLimits, quotaAt, type Provider, type UsageEvent } from './records'

export function RateLimit() {
  const [provider,setProvider] = useState<Provider>('Cedar')
  const [now,setNow] = useState(0)
  const [tokens,setTokens] = useState('650')
  const [events,setEvents] = useState<UsageEvent[]>([{provider:'Linden',time:-38,tokens:940},{provider:'Linden',time:-38,tokens:2060}])
  const [message,setMessage] = useState('')

  const live = useRecordings()
  const last = live.runs.flatMap(run => run.spans).find(span => span.request?.http?.target === 'diagnostics')
  const lastHttp = last?.request?.http
  const [source,setSource] = useState(lastHttp ? 'local' : 'sample')
  const [headerText,setHeaderText] = useState('')
  const [imported,setImported] = useState<ReturnType<typeof readQuota> | null>(null)
  const [importMessage,setImportMessage] = useState('')
  const [time,setTime] = useState(Date.now)
  const [retryQueued,setRetryQueued] = useState(false)
  const capturedQuota = lastHttp && readQuota(new Headers(lastHttp.headers), Date.parse(lastHttp.startedAt) + (last?.durationMs ?? 0))
  const quota = source === 'headers' ? imported : source === 'local' ? capturedQuota : null
  useEffect(()=>{
    if(source!=='sample') return
    const timer=window.setInterval(()=>setNow(t=>t+1),1000)
    return ()=>window.clearInterval(timer)
  },[source])
  const until = quota?.retryAt ?? quota?.resetAt ?? 0
  const wait = Math.max(0, Math.ceil((until - time) / 1000))
  const localUntil = retryDeadline(live.runs)
  const localWait = Math.max(0, Math.ceil((localUntil - time) / 1000))
  useEffect(() => {
    if (time >= Math.max(until, localUntil)) return
    const timer = setTimeout(() => setTime(Date.now()), 200)
    return () => clearTimeout(timer)
  }, [time, until, localUntil])
  useEffect(() => {
    if (!retryQueued || localWait > 0) return
    setRetryQueued(false)
    void sendLocal()
  }, [localWait, retryQueued])
  async function sendLocal() {
    setSource('local'); setImported(null)
    await live.record('diagnostics')
    setTime(Date.now())
  }
  function applyHeaders() {
    try {
      const now = Date.now()
      const parsed = readQuota(parseHeaderText(headerText), now)
      if (Object.values(parsed).every(value => value === null)) throw new Error()
      setSource('headers'); setImported(parsed); setTime(now); setImportMessage('Header snapshot applied.')
    } catch { setImportMessage('Paste a recognized numeric quota or Retry-After header.') }
  }
  const sampleLimit = providerLimits[provider]
  const limitedProvider = (Object.keys(providerLimits) as Provider[]).find(name=>{
    const used = quotaAt(events, name, now)
    return used.requests >= providerLimits[name].requests || used.tokens >= providerLimits[name].tokens
  })
  const nextSlot = Math.min(...events.filter(event=>event.provider === limitedProvider && event.time > now - 60).map(event=>event.time + 60 - now))
  return <Notebook title="Provider quotas" context="Requests per window">
    {quota && <div className="rec-quota-state"><strong>{wait ? wait + 's' : 'Ready'}</strong><span>{wait ? (quota.retryAt ? 'until retry is permitted' : 'until the quota resets') : 'Quota snapshot'} · {imported ? 'imported headers' : 'local HTTP'}</span>
      <p>{quota.remaining ?? '—'} / {quota.limit ?? '—'} requests remaining{quota.tokens !== null && ` · ${quota.tokensRemaining ?? '—'} / ${quota.tokens} tokens remaining`}</p></div>}
    {!quota && <div className="rec-quota-state"><strong>{limitedProvider ? nextSlot + 's' : 'All clear'}</strong><span>{limitedProvider ? `until the next ${limitedProvider} quota update` : 'Sample provider windows'}</span></div>}
    <div className="rec-segments" aria-label="Sample quota scenario">{['Limited','Near limit','All clear'].map(scenario=><Button variant="ghost" size="xs" key={scenario} onClick={()=>{
      setSource('sample');setImported(null)
      const kept: UsageEvent[] = []
      if (scenario !== 'All clear') kept.push({provider,time:now,tokens:scenario === 'Limited' ? sampleLimit.tokens : Math.floor(sampleLimit.tokens * .9)})
      setEvents(kept);setMessage(`${provider} sample window updated.`)
    }}>{scenario}</Button>)}</div>
    <table className="fwo-matrix rec-quotas"><thead><tr><th>Provider</th><th>Requests</th><th>Tokens</th></tr></thead><tbody>{(Object.keys(providerLimits) as Provider[]).sort((a,b)=>Number(b===limitedProvider)-Number(a===limitedProvider)).map(name=>{
      const used=quotaAt(events,name,now)
      const limit=providerLimits[name]
      return <tr key={name}><th>{name}</th>{(['requests','tokens'] as const).map(k=><td key={k} data-full={used[k]>=limit[k]}>{used[k]} / {limit[k]}<progress aria-label={name+' '+k} max={limit[k]} value={used[k]}/></td>)}</tr>
    })}</tbody></table>
    <div className="rec-filters"><label>Provider<select value={provider} onChange={e=>{setProvider(e.target.value as Provider);setMessage('')}}>
      {Object.keys(providerLimits).map(item=><option key={item}>{item}</option>)}</select></label>
    <label>Tokens per request<Input type="number" min="1" step="1" value={tokens} onChange={e=>setTokens(e.target.value)}/></label></div>
    <div className="fwo-actions"><Button variant="outline" onClick={()=>{
      setSource('sample')
      const next = consume(events,provider,now,Number(tokens));setEvents(next.events);setMessage(next.message)
    }}>Send sample request</Button><Button variant="outline" onClick={()=>{setSource('sample');setNow(n=>n+30);setMessage('Advanced the quota clock by 30 seconds.')}}>Advance 30 seconds</Button></div>
    <p role="status">{message || `Sample clock ${now}s · independent 60-second windows.`}</p>
    <details className="fwo-details"><summary>Inspect response headers</summary><div className="fwo-stack">
      <label>Response headers<Textarea value={headerText} onChange={e=>setHeaderText(e.target.value)} maxLength={12000} placeholder={'RateLimit-Limit: 100\nRateLimit-Remaining: 74'}/></label>
      <Button variant="outline" onClick={applyHeaders}>Apply header snapshot</Button><p role="status">{importMessage}</p></div></details>
    <ProviderWindows/>
    {localDiagnostics() && <div className="rec-capture"><div className="fwo-actions"><Button variant="outline" disabled={live.pending || localWait > 0} onClick={sendLocal}>Send local HTTP request</Button>
      {localWait > 0 && <Button variant="ghost" aria-pressed={retryQueued} onClick={()=>setRetryQueued(!retryQueued)}>{retryQueued ? 'Cancel retry' : 'Retry when ready'}</Button>}</div>
      {live.message && <small role="status">{live.message}</small>}</div>}
  </Notebook>
}
