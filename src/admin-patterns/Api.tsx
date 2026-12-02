import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { useState } from 'react'
import { Copy, Panel, Row, Tabs, download, entry } from './ui'
const paths = [
  { method: 'GET', path: '/v1/runs/{id}', group: 'Runs', name: 'Read run' },
  { method: 'POST', path: '/v1/runs', group: 'Runs', name: 'Create run' },
  { method: 'DELETE', path: '/v1/runs/{id}', group: 'Runs', name: 'Cancel run' },
  { method: 'GET', path: '/v1/files/{id}', group: 'Files', name: 'Read file' },
  { method: 'POST', path: '/v1/files', group: 'Files', name: 'Register file' },
]

export function ApiKeyManager() {
  const [keys, setKeys] = useState([{ id: 1, name: 'Print room', scope: 'Read', last: '2 hours ago' }]),
    [name, setName] = useState(''),
    [scope, setScope] = useState('Read'),
    [once, setOnce] = useState(''),
    [pending, setPending] = useState<number | null>(null),
    [next, setNext] = useState(2)
  return (
    <Panel title="Workspace keys">
      <p>Create a demonstration identifier for a local service fixture.</p>
      {keys.map((k) => (
        <Row
          key={k.id}
          left={
            <>
              <b>{k.name}</b>{' '}
              <small>
                {k.scope} · {k.last}
              </small>
            </>
          }
          right={
            <Button variant="outline"
              onClick={() => {
                if (pending === k.id) {
                  setKeys(keys.filter((v) => v.id !== k.id))
                  setPending(null)
                  setOnce('')
                } else setPending(k.id)
              }}
            >
              {pending === k.id ? 'Confirm revoke' : 'Revoke ' + k.name}
            </Button>
          }
        />
      ))}
      <form
        className="adm-box"
        onSubmit={(e) => {
          e.preventDefault()
          if (!name.trim()) return
          setKeys([...keys, { id: next, name: name.trim(), scope, last: 'Never used' }])
          setOnce('demo-only-' + next + '-' + crypto.randomUUID().slice(0, 8))
          setNext(next + 1)
          setName('')
        }}
      >
        <label>
          Key name
          <Input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          Scope
          <select value={scope} onChange={(e) => setScope(e.target.value)}>
            <option>Read</option>
            <option>Read and write</option>
          </select>
        </label>
        <Button type="submit" disabled={!name.trim()}>Create sample key</Button>
      </form>
      {once && (
        <div className="adm-box">
          <code>{once}</code>
          <Copy text={once} />
          <Button variant="outline" onClick={() => setOnce('')}>Hide value</Button>
        </div>
      )}
    </Panel>
  )
}
const snippets: Record<string, string> = {
  cURL: 'curl https://studio.example/v1/runs/press-7',
  TypeScript: "const result = await fetch('https://studio.example/v1/runs/press-7')",
  Python: "result = requests.get('https://studio.example/v1/runs/press-7')",
}
export function Quickstart() {
  const [language, setLanguage] = useState('cURL'),
    [mode, setMode] = useState('On this page'),
    [status, setStatus] = useState('')
  return (
    <Panel title="Your first request">
      <Tabs
        values={['Terminal', 'On this page', 'No key']}
        value={mode}
        onChange={(v) => {
          setMode(v)
          setStatus('')
        }}
      />
      <Tabs
        label="Snippet language"
        values={Object.keys(snippets)}
        value={language}
        onChange={setLanguage}
      />
      <pre>{snippets[language]}</pre>
      <Copy text={snippets[language]} label="Copy snippet" />
      <Button variant="outline"
        onClick={() => {
          if (mode === 'No key') {
            setMode('On this page')
            setStatus('Sample access enabled.')
            return
          }
          setStatus('200 OK · press-7 · proof ready')
        }}
      >
        {mode === 'No key'
          ? 'Enable sample access'
          : mode === 'Terminal'
            ? 'Replay sample response'
            : 'Send local request'}
      </Button>
      {status && <output>{status}</output>}
    </Panel>
  )
}
export function EndpointBar() {
  const [index, setIndex] = useState(0),
    [key, setKey] = useState('press-7'),
    [result, setResult] = useState(''),
    [runs, setRuns] = useState<Record<string, string>>({ 'press-7': 'complete' })
  const item = paths[index]
  function send() {
    const id = key.trim()
    if (!id) return
    const exists = Object.hasOwn(runs, id)
    if (item.method === 'POST') {
      if (exists) {
        setResult('409 · identifier already exists')
        return
      }
      setRuns({ ...runs, [id]: 'queued' })
      setResult('201 · ' + id + ' queued')
    } else if (!exists) setResult('404 · no such local run')
    else if (item.method === 'DELETE') {
      setRuns({ ...runs, [id]: 'cancelled' })
      setResult('200 · ' + id + ' cancelled')
    } else setResult('200 · ' + id + ' · ' + runs[id])
  }
  return (
    <Panel title="Endpoint explorer">
      {paths.slice(0, 3).map((p, i) => (
        <div key={p.name}>
          <Button variant="ghost"
            className="adm-list-button"
            aria-pressed={i === index}
            onClick={() => {
              setIndex(i)
              setResult('')
            }}
          >
            <b>{p.method}</b> <code>{p.path}</code>
          </Button>
          {i === index && (
            <div className="adm-box">
              <label>
                Run ID
                <Input
                  value={key}
                  onChange={(e) => {
                    setKey(e.target.value)
                    setResult('')
                  }}
                />
              </label>
              <small>{p.path.replace('{id}', key)}</small>
              <Button variant="outline" disabled={!key.trim()} onClick={send}>
                Send local request
              </Button>
              {result && <output>{result}</output>}
            </div>
          )}
        </div>
      ))}
    </Panel>
  )
}
const schema = [
  { name: 'title', type: 'string', required: true, description: 'Printable title for this review.' },
  { name: 'inputs', type: 'object', required: true, description: 'Fields that identify source documents.' },
  {
    name: 'delivery',
    type: 'one of',
    required: false,
    description: 'Choose an inbox or a downloadable artifact.',
  },
  { name: 'tags', type: 'string[]', required: false, description: 'Labels for filtering the review.' },
]
export function SchemaFields() {
  const [required, setRequired] = useState(false),
    [delivery, setDelivery] = useState('Inbox')
  return (
    <Panel title="Request schema">
      <label>
        <input type="checkbox" checked={required} onChange={(e) => setRequired(e.target.checked)} />{' '}
        Required fields only
      </label>
      {schema
        .filter((r) => !required || r.required)
        .map((f) => (
          <div key={f.name}>
            <Row
              left={<code>{f.name}</code>}
              right={
                <small>
                  {f.type} · {f.required ? 'required' : 'optional'}
                </small>
              }
            />
            <p>{f.description}</p>
            {f.name === 'inputs' && (
              <details>
                <summary>Nested fields</summary>
                <code>document_id · string · required</code>
                <p>Stable identifier from the local source collection.</p>
              </details>
            )}
            {f.name === 'delivery' && (
              <details>
                <summary>Delivery variants</summary>
                <Tabs values={['Inbox', 'Artifact']} value={delivery} onChange={setDelivery} />
                <code>{delivery === 'Inbox' ? 'inbox_id: string' : 'format: "markdown" | "text"'}</code>
              </details>
            )}
          </div>
        ))}
    </Panel>
  )
}
const examples: Record<string, object> = {
  '200': { run: 'press-7', status: 'complete', usage: { input: 200, output: 44 } },
  '201': { run: 'press-8', status: 'queued' },
  '400': { error: 'invalid_input', field: 'title' },
  '404': { error: 'unknown_run', id: 'press-99' },
  '429': { error: 'rate_limited', retry_after_seconds: 20 },
}
export function ResponseExamples() {
  const [code, setCode] = useState('200'),
    [nested, setNested] = useState(false)
  const body = examples[code]
  return (
    <Panel title="Response examples">
      <Tabs
        label="Response code"
        values={Object.keys(examples)}
        value={code}
        onChange={(v) => {
          setCode(v)
          setNested(false)
        }}
      />
      <strong>
        {Number(code) < 300 ? 'Success' : 'Request error'} · {code}
      </strong>
      <div className="adm-box">
        {Object.entries(body).map(([k, v]) => (
          <div key={k}>
            <code>{k} · </code>
            {typeof v === 'object' ? (
              <>
                <Button variant="outline" onClick={() => setNested(!nested)}>{nested ? 'Fold usage' : '2 fields'}</Button>
                {nested && <pre>{JSON.stringify(v, null, 2)}</pre>}
              </>
            ) : (
              <code>{String(v)}</code>
            )}
          </div>
        ))}
      </div>
      <Copy text={JSON.stringify(body, null, 2)} label="Copy full response" />
    </Panel>
  )
}
export function ApiReferenceNav() {
  const [filter, setFilter] = useState(''),
    [selected, setSelected] = useState(paths[0])
  const items = paths.filter((p) =>
    (p.name + ' ' + p.method + ' ' + p.path).toLowerCase().includes(filter.toLowerCase()),
  )
  return (
    <Panel title="API reference">
      <label>
        Filter endpoints
        <Input type="search" value={filter} onChange={(e) => setFilter(e.target.value)} />
      </label>
      <div className="adm-columns">
        <nav aria-label="Endpoint navigation">
          {['Runs', 'Files'].map(
            (g) =>
              items.some((p) => p.group === g) && (
                <div key={g}>
                  <small>{g}</small>
                  {items
                    .filter((p) => p.group === g)
                    .map((p) => (
                      <Button variant="ghost"
                        key={p.name}
                        aria-pressed={p === selected}
                        className="adm-list-button"
                        onClick={() => setSelected(p)}
                        onKeyDown={(e) => {
                          if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return
                          e.preventDefault()
                          const next =
                            items[
                              (items.indexOf(p) + (e.key === 'ArrowDown' ? 1 : items.length - 1)) %
                                items.length
                            ]
                          setSelected(next)
                          const buttons = e.currentTarget.closest('nav')?.querySelectorAll('button')
                          buttons?.[items.indexOf(next)]?.focus()
                        }}
                      >
                        {p.method} · {p.name}
                      </Button>
                    ))}
                </div>
              ),
          )}
          {!items.length && <p>No matching endpoints.</p>}
        </nav>
        <article className="adm-box">
          <h4>{selected.name}</h4>
          <code>
            {selected.method} {selected.path}
          </code>
          <p>Resource group: {selected.group}</p>
        </article>
      </div>
    </Panel>
  )
}
const article =
  '# Create a review\n\nSubmit a studio brief, assign sources, and read the resulting review.\n\nPOST /v1/runs\n\nRequired fields: title, inputs.document_id.'
export function CopyPageMenu() {
  const [open, setOpen] = useState(true),
    [view, setView] = useState('Article')
  return (
    <Panel
      title="Create a review"
      aside={
        <Button variant="outline" aria-expanded={open} onClick={() => setOpen(!open)}>
          Page options
        </Button>
      }
    >
      <p>Submit a brief with its source documents, then check the report.</p>
      {open && (
        <div className="adm-box">
          <Copy text={article} label="Copy page as Markdown" />
          <Button variant="outline"
            onClick={() => {
              setView('Markdown')
              setOpen(false)
            }}
          >
            Read as Markdown
          </Button>
          <Button variant="outline"
            onClick={() => {
              setView('Assistant context')
              setOpen(false)
            }}
          >
            Prepare assistant context
          </Button>
          <Button variant="outline" onClick={() => download('studio-reference.txt', article)}>Download reference text</Button>
        </div>
      )}
      {view !== 'Article' && (
        <>
          <pre>
            {view === 'Markdown'
              ? article
              : 'Use this reference to answer questions about the studio review API.\n\n' + article}
          </pre>
          <Button variant="outline" onClick={() => setView('Article')}>Return to article</Button>
        </>
      )}
    </Panel>
  )
}
export const apiEntries = [
  entry(
    'api-key-manager',
    'API key manager',
    'Create a scoped demonstration identifier, view it once and confirm revocation.',
    'ApiKeyManager',
    ApiKeyManager,
  ),
  entry(
    'quickstart',
    'Quickstart',
    'Switch language snippets and exercise a local first-request fixture.',
    'Quickstart',
    Quickstart,
  ),
  entry(
    'endpoint-bar',
    'Endpoint bar',
    'Read, create and cancel sample runs with parameterized routes and status responses.',
    'EndpointBar',
    EndpointBar,
  ),
  entry(
    'schema-fields',
    'Schema fields',
    'Explore nested fields, required inputs and alternative shapes.',
    'SchemaFields',
    SchemaFields,
  ),
  entry(
    'response-examples',
    'Response examples',
    'Inspect success and error examples, expand usage and copy the full body.',
    'ResponseExamples',
    ResponseExamples,
  ),
  entry(
    'api-reference-nav',
    'API reference navigation',
    'Filter grouped endpoints and navigate their summaries by keyboard.',
    'ApiReferenceNav',
    ApiReferenceNav,
  ),
  entry(
    'copy-page-menu',
    'Copy page menu',
    'Read or copy Markdown and prepare context for an assistant.',
    'CopyPageMenu',
    CopyPageMenu,
  ),
]
