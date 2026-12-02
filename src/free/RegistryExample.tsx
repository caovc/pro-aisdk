import { lazy, Suspense, useEffect, useState } from 'react'
import { NativeSelect } from '../ui/native-select'
import './registry.css'

const LiveExamples = lazy(() => import('./LiveExamples'))

export const names = {
  'starter-prompts': 'Starter prompts',
  markdown: 'Markdown',
  'chat-thread': 'Chat thread',
  'tool-call-card': 'Tool call card',
}
export type Item = keyof typeof names

type Registry = {files:{path:string;content:string}[]; dependencies:string[]; registryDependencies?: string[]}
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
      {registry.registryDependencies && registry.registryDependencies.length > 0 && <p><b>Registry dependencies</b> · {registry.registryDependencies.join(', ')}</p>}
      <p><code>npx shadcn@latest add https://www.aisdkagents.com/r/styles/new-york-v4/{slug}.json</code></p>
      {registry.files.map(f => <details key={f.path}><summary>Read {f.path.split('/').pop()}</summary><pre tabIndex={0}><code>{f.content}</code></pre></details>)}</> : <p>Loading source…</p>}</div>
}
export function RegistryExample({item}:{item:Item}) {
  const [variant,setVariant] = useState('vertical')
  const slug = item === 'starter-prompts' ? item+'-'+variant : item
  const base = import.meta.env.BASE_URL+'free/'
  return <section className="registry-example" aria-label={names[item]+' source files'}>
    <Suspense fallback={<p>Loading preview…</p>}><LiveExamples item={item} variant={variant}/></Suspense>
    {item === 'starter-prompts' && <label>Layout <NativeSelect aria-label="Layout" value={variant} onChange={e=>setVariant(e.target.value)}><option>vertical</option><option>horizontal</option></NativeSelect></label>}
    <details className="registry-files"><summary>Licensed source files</summary><Source key={slug} slug={slug}/></details>
    <div className="reg-links"><a href={base+slug+'.zip'} download>Download source + license</a><a href={base+slug+'.json'} download>Registry JSON</a><a href={'https://www.aisdkagents.com/ai-components/'+item}>Upstream component ↗</a></div>
    <small>Copyright (c) aisdkagents.com · <a href={base+'LICENSE.txt'}>MIT license</a></small>
  </section>
}
