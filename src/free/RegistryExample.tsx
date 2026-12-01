import { useEffect, useState } from 'react'
import { StarterPromptsVertical } from './StarterPromptsVertical'
import './registry.css'

export const names = {
  'starter-prompts': 'Starter prompts',
  markdown: 'Markdown',
  'chat-thread': 'Chat thread',
  'tool-call-card': 'Tool call card',
}
export type Item = keyof typeof names

const prompts = [
  {id:'one', text:'Plan a new research notebook.',recent:true},
  {id:'two', text:'Find a matching field note.',requires:'search'},
  {id:'three', text:'Draft an editorial outline.'},
]

function Prompts() {
  const [search, setSearch] = useState(false)
  const [message, setMessage] = useState('')
  return <div className="reg-prompts"><label><input type="checkbox" checked={search} onChange={e=>setSearch(e.target.checked)}/> Enable search tool</label>
    <StarterPromptsVertical prompts={prompts} title="Start a session" max={2} tools={search ? ['search'] : []} onSelect={p => setMessage(p.text)}/>
    {message && <p role="status">Selected prompt · {message}</p>}</div>
}
type Registry = {files:{path:string;content:string}[]; dependencies:string[]}
function Source({slug}:{slug:string}) {
  const [registry,setRegistry] = useState<Registry | null>(null)
  const [error,setError] = useState(false)
  useEffect(() => {
    const abort = new AbortController()
    fetch(import.meta.env.BASE_URL + 'free/' + slug + '.json', {signal:abort.signal})
      .then(r => { if (!r.ok) throw new Error('Load failed'); return r.json() })
      .then(setRegistry)
      .catch(() => { if (!abort.signal.aborted) setError(true) })
    return () => abort.abort()
  }, [slug])
  return <div>{error ? <p role="alert">The local registry file could not be loaded.</p> : registry ?
    <><p><b>Dependencies</b> · {registry.dependencies.join(', ')}</p>
      {registry.files.map(f => <details key={f.path}><summary>Read {f.path.split('/').pop()}</summary><pre tabIndex={0}><code>{f.content}</code></pre></details>)}</> : <p>Loading source…</p>}</div>
}
export function RegistryExample({item}:{item:Item}) {
  const [variant,setVariant] = useState('vertical')
  const slug = item === 'starter-prompts' ? item+'-'+variant : item
  const base = import.meta.env.BASE_URL+'free/'
  return <section className="registry-example" aria-label={names[item]+' source files'}>
    {item === 'starter-prompts' && <Prompts/>}
    {item === 'starter-prompts' && <label>Source variant <select value={variant} onChange={e=>setVariant(e.target.value)}><option>vertical</option><option>horizontal</option></select></label>}
    <Source key={slug} slug={slug}/>
    <div className="reg-links"><a href={base+slug+'.zip'} download>Download source + license</a><a href={'https://www.aisdkagents.com/ai-components/'+item}>Upstream component ↗</a></div>
    <small>Copyright (c) aisdkagents.com · <a href={base+'LICENSE.txt'}>MIT license</a></small>
  </section>
}
