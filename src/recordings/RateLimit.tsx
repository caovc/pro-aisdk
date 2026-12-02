import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { useState } from 'react'
import { Notebook } from '../observability/surface'
import { consume, providerLimits, quotaAt, type Provider, type UsageEvent } from './records'

export function RateLimit() {
  const [provider,setProvider] = useState<Provider>('Cedar')
  const [now,setNow] = useState(0)
  const [tokens,setTokens] = useState('650')
  const [events,setEvents] = useState<UsageEvent[]>([])
  const [message,setMessage] = useState('')

  return <Notebook title="Provider quotas" context={'Local clock · '+now+' s'}>
    <label>Provider<select value={provider} onChange={e=>{setProvider(e.target.value as Provider);setMessage('')}}>
      {Object.keys(providerLimits).map(item=><option key={item}>{item}</option>)}</select></label>
    <table className="fwo-matrix rec-quotas"><thead><tr><th>Provider</th><th>Requests</th><th>Tokens</th></tr></thead><tbody>{(Object.keys(providerLimits) as Provider[]).map(name=>{
      const used=quotaAt(events,name,now)
      const limit=providerLimits[name]
      return <tr key={name}><th>{name}</th>{(['requests','tokens'] as const).map(k=><td key={k}>{used[k]} / {limit[k]}<progress aria-label={name+' '+k} max={limit[k]} value={used[k]}/></td>)}</tr>
    })}</tbody></table>
    <label>Tokens per request<Input type="number" min="1" step="1" value={tokens} onChange={e=>setTokens(e.target.value)}/></label>
    <div className="fwo-actions"><Button variant="outline" onClick={()=>{
      const next = consume(events,provider,now,Number(tokens));setEvents(next.events);setMessage(next.message)
    }}>Send sample request</Button><Button variant="outline" onClick={()=>{setNow(n=>n+30);setMessage('Advanced the quota clock by 30 seconds.')}}>Advance 30 seconds</Button></div>
    <p role="status">{message || 'Each provider has its own rolling 60-second window.'}</p>
  </Notebook>
}
