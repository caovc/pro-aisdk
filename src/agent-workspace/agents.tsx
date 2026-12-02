import { Textarea } from '../ui/textarea'
import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { useState } from 'react'
import { Field, Panel, Segments, Spark, Toggle } from './ui'

const roster = [
  {
    name: 'Edition monitor',
    job: 'Checks each proof and flags missing signatures.',
    state: 'Needs attention',
  },
  { name: 'Dispatch clerk', job: 'Prepares the weekly delivery record.', state: 'Live' },
  { name: 'Archive guide', job: 'Finds passages in the studio archive.', state: 'Live' },
  { name: 'Workshop planner', job: 'Builds the binding session agenda.', state: 'Paused' },
]
export function AgentList() {
  const [agents, setAgents] = useState(roster),
    [query, setQuery] = useState(''),
    [selected, setSelected] = useState('')
  const [adding, setAdding] = useState(false),
    [name, setName] = useState('')
  return (
    <div className="aw-demo">
      <Panel
        title="Workspace agents"
        aside={
          <Button size="sm" variant="default" className="aw-primary" onClick={() => setAdding((v) => !v)}>
            New agent
          </Button>
        }
      >
        <strong>{agents.length} agents</strong>
        <p className="aw-muted">
          {agents.filter((a) => a.state === 'Needs attention').length} need attention
        </p>
        {adding && (
          <form
            className="aw-tools"
            onSubmit={(e) => {
              e.preventDefault()
              if (!name.trim() || agents.some((a) => a.name === name.trim())) return
              setAgents([...agents, { name: name.trim(), job: 'New studio assistant', state: 'Draft' }])
              setName('')
              setAdding(false)
            }}
          >
            <Input
              aria-label="New agent name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <Button type="submit" size="sm" variant="outline">Create draft</Button>
          </form>
        )}
        <Field label="Find an agent">
          <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
        </Field>
        {agents
          .filter((a) => (a.name + ' ' + a.job).toLowerCase().includes(query.toLowerCase()))
          .map((a) => (
            <div key={a.name} className="aw-row">
              <div>
                <strong>{a.name}</strong>
                <small>{a.job}</small>
                {selected === a.name && (
                  <p>
                    {a.state === 'Needs attention'
                      ? 'The latest proof scan failed. Inspect the paper intake before restarting.'
                      : 'Status: ' + a.state}
                  </p>
                )}
              </div>
              <Button size="sm" variant="outline"
                onClick={() => setSelected(selected === a.name ? '' : a.name)}
                aria-expanded={selected === a.name}
              >
                {a.state}
              </Button>
            </div>
          ))}
      </Panel>
    </div>
  )
}
export function AgentCreate() {
  const [prompt, setPrompt] = useState(''),
    [draft, setDraft] = useState<{ name: string; job: string; tool: string } | null>(null),
    [live, setLive] = useState(false)
  return (
    <div className="aw-demo">
      <Panel title={draft ? 'Review assistant' : 'Create an assistant'}>
        {draft ? (
          <>
            <Field label="Agent name">
              <Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </Field>
            <Field label="Instructions">
              <Textarea value={draft.job} onChange={(e) => setDraft({ ...draft, job: e.target.value })} />
            </Field>
            <strong>Tool</strong> <span className="aw-pill">{draft.tool}</span>
            <div className="aw-row">
              <Button size="sm" variant="outline"
                onClick={() => {
                  setDraft(null)
                  setLive(false)
                }}
              >
                Back to brief
              </Button>
              <Button size="sm" variant="default"
                className="aw-primary"
                disabled={live || !draft.name.trim() || !draft.job.trim()}
                onClick={() => setLive(true)}
              >
                {live ? 'Created' : 'Create agent'}
              </Button>
            </div>
          </>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (prompt.trim())
                setDraft({
                  name: prompt.trim().split(' ').slice(0, 3).join(' '),
                  job: prompt.trim(),
                  tool: /find|search|archive/i.test(prompt) ? 'archive.search' : 'studio.notes',
                })
            }}
          >
            <Field label="What should it do?">
              <Textarea rows={3} value={prompt} onChange={(e) => setPrompt(e.target.value)} required />
            </Field>
            <div className="aw-tools">
              {['Find missing proofs', 'Write a weekly handoff', 'Review paper samples'].map((t) => (
                <Button size="sm" variant="outline" type="button" key={t} onClick={() => setPrompt(t)}>
                  {t}
                </Button>
              ))}
            </div>
            <div className="aw-row">
              <small>Creates an editable local draft.</small>
              <Button type="submit" size="sm" variant="default" className="aw-primary" disabled={!prompt.trim()}>
                Build draft
              </Button>
            </div>
          </form>
        )}
      </Panel>
    </div>
  )
}
export function AgentSummary() {
  const [scene, setScene] = useState('Healthy'),
    [name, setName] = useState('Dispatch clerk'),
    [editing, setEditing] = useState(false),
    [enabled, setEnabled] = useState(true)
  const values = scene === 'Draft' ? Array(14).fill(0) : [8, 5, 6, 11, 12, 18, 15, 7, 9, 6, 12, 14, 13, 16]
  return (
    <div className="aw-demo">
      <Segments
        label="Agent snapshot"
        values={['Healthy', 'Draft', 'Failing']}
        value={scene}
        onChange={setScene}
      />
      <Panel
        title={name}
        aside={<Toggle label="Agent active" on={enabled} change={() => setEnabled(!enabled)} />}
      >
        <p>Checks paper orders and prepares dispatch notices.</p>
        <div className="aw-tools">
          <span className="aw-pill">{enabled ? scene : 'Paused'}</span>
          <small>v4 · Studio balanced · 3 tools</small>
        </div>
        <Spark values={values} label="Runs over the last fourteen days" />
        <small>
          {values.reduce((a, b) => a + b, 0)} runs in two weeks · {scene === 'Failing' ? 7 : 0} failed
        </small>
        <div className="aw-row">
          <Button size="sm" variant="outline" onClick={() => setEditing(!editing)}>{editing ? 'Done' : 'Rename agent'}</Button>
          {editing && (
            <Input aria-label="Agent name" value={name} onChange={(e) => setName(e.target.value)} />
          )}
        </div>
      </Panel>
    </div>
  )
}
const versions = [
  { id: 6, change: 'Reserve press time when a proof is approved.', author: 'Vale', tools: 'press.reserve' },
  { id: 5, change: 'Ask the editor before moving a press slot.', author: 'Reed', tools: 'press.lookup' },
  { id: 4, change: 'Summarize the next available press day.', author: 'Vale', tools: 'press.lookup' },
]
export function VersionHistory() {
  const [live, setLive] = useState(5),
    [selected, setSelected] = useState(6),
    [message, setMessage] = useState('')
  const version = versions.find((v) => v.id === selected)!,
    prior = versions.find((v) => v.id === live)!
  return (
    <div className="aw-demo">
      <Panel title="Version history" aside={<span className="aw-pill">v{live} live</span>}>
        {versions.map((v) => (
          <Button size="sm" variant="outline"
            className="aw-list-button"
            key={v.id}
            aria-pressed={v.id === selected}
            onClick={() => {
              setSelected(v.id)
              setMessage('')
            }}
          >
            v{v.id} · {v.id === live ? 'Live' : v.id > live ? 'Draft' : 'Previous'} · {v.change}
          </Button>
        ))}
        <section className="aw-code">
          <strong>
            v{selected} against v{live}
          </strong>
          <p>
            {version.id === live ? (
              'This version is live.'
            ) : (
              <>
                <del>{prior.change}</del>
                <br />
                <ins>{version.change}</ins>
              </>
            )}
          </p>
          Tool: {version.tools}
          <br />
          Author: {version.author}
        </section>
        <div className="aw-row">
          <small>{message || 'Changes affect this preview only.'}</small>
          <Button size="sm" variant="default"
            className="aw-primary"
            disabled={live === selected}
            onClick={() => {
              setLive(selected)
              setMessage('Live version updated.')
            }}
          >
            {selected < live ? 'Restore' : 'Publish'} v{selected}
          </Button>
        </div>
      </Panel>
    </div>
  )
}
export function SecretsManager() {
  const [env, setEnv] = useState('Preview'),
    [records, setRecords] = useState<Record<string, boolean>>({ 'Preview:PRINT_TOKEN': true })
  const [keys, setKeys] = useState(['ARCHIVE_TOKEN', 'PRINT_TOKEN']),
    [editing, setEditing] = useState('ARCHIVE_TOKEN'),
    [newName, setNewName] = useState(''),
    [value, setValue] = useState('')
  const activeKey = env + ':' + editing
  return (
    <div className="aw-demo">
      <Segments
        label="Environment"
        values={['Preview', 'Live']}
        value={env}
        onChange={(v) => {
          setEnv(v)
          setValue('')
        }}
      />
      <Panel
        title="Secret bindings"
        aside={
          <Button size="sm" variant="outline"
            onClick={() => {
              setEditing('new')
              setValue('')
            }}
          >
            Add binding
          </Button>
        }
      >
        <p>
          {keys.filter((k) => !records[env + ':' + k]).length} missing in {env.toLowerCase()}
        </p>
        {keys.map((k) => (
          <div className="aw-row" key={k}>
            <div>
              <strong>{k}</strong>
              <small>
                {records[env + ':' + k] ? 'Configured · ••••••••' : 'Missing · tool unavailable'}
              </small>
            </div>
            <Button size="sm" variant="outline"
              onClick={() => {
                setEditing(k)
                setValue('')
              }}
            >
              {records[env + ':' + k] ? 'Rotate' : 'Set value'}
            </Button>
          </div>
        ))}
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!value || !editing) return
            const key = editing === 'new' ? newName.trim().toUpperCase() : editing
            if (!/^[A-Z][A-Z0-9_]*$/.test(key)) return
            if (!keys.includes(key)) setKeys([...keys, key])
            setRecords({ ...records, [env + ':' + key]: true })
            setValue('')
            setEditing('')
            setNewName('')
          }}
        >
          {editing && (
            <>
              {editing === 'new' && (
                <Field label="Binding name">
                  <Input
                    value={newName}
                    pattern="[A-Za-z][A-Za-z0-9_]*"
                    required
                    onChange={(e) => setNewName(e.target.value)}
                  />
                </Field>
              )}
              <Field label={'Sample value · ' + (editing === 'new' ? 'new binding' : editing)}>
                <Input
                  type="password"
                  autoComplete="off"
                  value={value}
                  required
                  onChange={(e) => setValue(e.target.value)}
                  placeholder="Enter a made-up value"
                />
              </Field>
              <Button type="submit" size="sm" variant="outline" disabled={!value}>Save binding</Button>
              {records[activeKey] && (
                <Button size="sm" variant="outline"
                  type="button"
                  onClick={() => {
                    setRecords({ ...records, [activeKey]: false })
                    setValue('')
                  }}
                >
                  Remove binding
                </Button>
              )}
            </>
          )}
        </form>
        <small>Only the configured flag is retained. Sample values are discarded on save.</small>
      </Panel>
    </div>
  )
}
