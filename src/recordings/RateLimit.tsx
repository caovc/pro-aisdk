import { useState } from 'react'
import { Notebook } from '../observability/surface'
import { consume, providerLimits, quotaAt, type Provider, type UsageEvent } from './records'

export function RateLimit() {
  const [provider,setProvider] = useState<Provider>('Cedar')
  const [now,setNow] = useState(0)
  const [tokens,setTokens] = useState('650')
  const [events,setEvents] = useState<UsageEvent[]>([])
  const [message,setMessage] = useState('')
  const used = quotaAt(events, provider, now)
  const limits = providerLimits[provider]
  return <Notebook title="Provider quotas" context={'Local clock · '+now+' s'}>
    <label>Provider<select value={provider} onChange={e=>{setProvider(e.target.value as Provider);setMessage('')}}>
      {Object.keys(providerLimits).map(item=><option key={item}>{item}</option>)}</select></label>
    <label>Requests · {used.requests} / {limits.requests}<progress max={limits.requests} value={used.requests}/></label>
    <label>Tokens · {used.tokens} / {limits.tokens}<progress max={limits.tokens} value={used.tokens}/></label>
    <label>Tokens per request<input type="number" min="1" step="1" value={tokens} onChange={e=>setTokens(e.target.value)}/></label>
    <div className="fwo-actions"><button onClick={()=>{
      const next = consume(events,provider,now,Number(tokens));setEvents(next.events);setMessage(next.message)
    }}>Send sample request</button><button onClick={()=>{setNow(n=>n+30);setMessage('Advanced the quota clock by 30 seconds.')}}>Advance 30 seconds</button></div>
    <p role="status">{message || 'Each provider has its own rolling 60-second window.'}</p>
  </Notebook>
}
