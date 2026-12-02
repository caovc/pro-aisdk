import { NativeSelect, NativeSelectOption } from '../ui/native-select'
import { Textarea } from '../ui/textarea'
import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { useState } from 'react'
import { Field, Panel, Segments, Toggle } from './ui'

export function TriggerList() {
  const [items, setItems] = useState([
    { name: 'Tuesday proof review', on: true, state: 'Next Tuesday · 09:00' },
    { name: 'Delivery received', on: true, state: 'Last run failed' },
    { name: 'Release approved', on: false, state: 'Paused' },
  ])
  const [adding, setAdding] = useState(false),
    [label, setLabel] = useState(''),
    [runs, setRuns] = useState(0)
  const edit = (index: number, change: Partial<(typeof items)[number]>) =>
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, ...change } : item)))
  return (
    <div className="aw-demo">
      <Panel title="Triggers" aside={<Button size="sm" variant="outline" onClick={() => setAdding(!adding)}>Add trigger</Button>}>
        <p>{items.filter((i) => i.on).length} enabled</p>
        {items.map((t, i) => (
          <div className="aw-row" key={i}>
            <div>
              <strong>{t.name}</strong>
              <small>{t.state}</small>
            </div>
            {t.state.includes('failed') && (
              <Button size="sm" variant="outline" onClick={() => edit(i, { state: 'Retried successfully' })}>Retry</Button>
            )}
            <Toggle
              label={t.name}
              on={t.on}
              change={() => edit(i, { on: !t.on, state: t.on ? 'Paused' : 'Listening' })}
            />
          </div>
        ))}
        {adding && (
          <form
            className="aw-tools"
            onSubmit={(e) => {
              e.preventDefault()
              if (label.trim()) {
                setItems([...items, { name: label.trim(), on: true, state: 'Listening' }])
                setLabel('')
                setAdding(false)
              }
            }}
          >
            <Input
              aria-label="Trigger name"
              required
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
            <Button type="submit" size="sm" variant="outline">Create trigger</Button>
          </form>
        )}
        <div className="aw-row">
          <span>{runs ? 'Manual runs: ' + runs : 'Manual trigger'}</span>
          <Button size="sm" variant="outline" onClick={() => setRuns(runs + 1)}>Run now</Button>
        </div>
      </Panel>
    </div>
  )
}
export function WebhookTrigger() {
  const [on, setOn] = useState(true),
    [key, setKey] = useState(1),
    [show, setShow] = useState(false),
    [prompt, setPrompt] = useState('Prepare the handoff for {{edition}}.')
  const [attempts, setAttempts] = useState([
      { id: 3, code: 200 },
      { id: 2, code: 422 },
      { id: 1, code: 200 },
    ]),
    [filter, setFilter] = useState('All'),
    [copy, setCopy] = useState('')
  const address = 'https://studio.example/hooks/proof-' + key
  return (
    <div className="aw-demo">
      <Panel
        title="Proof webhook"
        aside={<Toggle label="Webhook enabled" on={on} change={() => setOn(!on)} />}
      >
        <div className="aw-row">
          <code>POST {address}</code>
          <Button size="sm" variant="outline"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(address)
                setCopy('Copied sample URL')
              } catch {
                setCopy(address)
              }
            }}
          >
            Copy
          </Button>
        </div>
        <small>{copy}</small>
        <div className="aw-row">
          <span>Sample signing key · {show ? 'demo-' + key : '••••••'}</span>
          <Button size="sm" variant="outline" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</Button>
          <Button size="sm" variant="outline" onClick={() => setKey(key + 1)}>Rotate</Button>
        </div>
        <Field label="Prompt">
          <Textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} />
        </Field>
        <div className="aw-row">
          <Segments
            label="Delivery filter"
            values={['All', 'Failed']}
            value={filter}
            onChange={setFilter}
          />
          <Button size="sm" variant="outline"
            disabled={!on}
            onClick={() =>
              setAttempts([{ id: attempts[0].id + 1, code: prompt.trim() ? 200 : 422 }, ...attempts])
            }
          >
            Send test
          </Button>
        </div>
        {attempts
          .filter((a) => filter === 'All' || a.code !== 200)
          .map((a) => (
            <div className="aw-row" key={a.id}>
              <code>{a.code}</code>
              <span>{a.code === 200 ? 'Started local run' : 'Invalid prompt'}</span>
              <small>#{a.id}</small>
            </div>
          ))}
      </Panel>
    </div>
  )
}
const events = [
  { team: 'Press', type: 'Approved', label: 'Proof A4' },
  { team: 'Studio', type: 'Received', label: 'Paper stock' },
  { team: 'Press', type: 'Received', label: 'Binding kit' },
  { team: 'Press', type: 'Approved', label: 'Proof B2' },
]
export function EventTrigger() {
  const [on, setOn] = useState(true),
    [team, setTeam] = useState('Press'),
    [kind, setKind] = useState('Approved'),
    [extra, setExtra] = useState(false),
    [phrase, setPhrase] = useState('proof'),
    [prompt, setPrompt] = useState('Add {{event}} to the handoff.'),
    [open, setOpen] = useState(false)
  const matches = events.filter(
    (e) =>
      e.team === team &&
      e.type === kind &&
      (!extra || e.label.toLowerCase().includes(phrase.toLowerCase())),
  )
  return (
    <div className="aw-demo">
      <Panel
        title="Studio event rule"
        aside={<Toggle label="Event rule enabled" on={on} change={() => setOn(!on)} />}
      >
        <div className="aw-row">
          When an item is{' '}
          <NativeSelect size="sm" aria-label="Event state" value={kind} onChange={(e) => setKind(e.target.value)}>
            <NativeSelectOption>Approved</NativeSelectOption>
            <NativeSelectOption>Received</NativeSelectOption>
          </NativeSelect>
        </div>
        <div className="aw-row">
          And team is{' '}
          <NativeSelect size="sm" aria-label="Event team" value={team} onChange={(e) => setTeam(e.target.value)}>
            <NativeSelectOption>Press</NativeSelectOption>
            <NativeSelectOption>Studio</NativeSelectOption>
          </NativeSelect>
        </div>
        {extra && (
          <Field label="Label contains">
            <Input value={phrase} onChange={(e) => setPhrase(e.target.value)} />
          </Field>
        )}
        <Button size="sm" variant="outline" onClick={() => setExtra(!extra)}>{extra ? 'Remove condition' : 'Add condition'}</Button>
        <div className="aw-row">
          <span>{on ? matches.length : 0} matching recent events</span>
          <Button size="sm" variant="outline" onClick={() => setOpen(!open)}>{open ? 'Hide' : 'Show'}</Button>
        </div>
        {open && <ul>{on && matches.map((e) => <li key={e.label}>{e.label}</li>)}</ul>}
        <Field label="Prompt">
          <Textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} />
        </Field>
        {open && on && matches[0] && <p>{prompt.replaceAll('{{event}}', matches[0].label)}</p>}
      </Panel>
    </div>
  )
}
export function PublishReview() {
  const [state, setState] = useState('Ready'),
    [note, setNote] = useState(''),
    [published, setPublished] = useState(false),
    [issue, setIssue] = useState(false)
  return (
    <div className="aw-demo">
      <Segments
        values={['Ready', 'Regression', 'Blocked']}
        value={state}
        onChange={(v) => {
          setState(v)
          setPublished(false)
          setIssue(false)
        }}
        label="Release check"
      />
      <Panel title={published ? 'Draft 7 is live' : 'Publish draft 7'} aside={<small>Replaces v6</small>}>
        <h4>Changes</h4>
        {['Instructions · 2 lines added', 'Model · Studio balanced', 'Tool · archive.search'].map((v) => (
          <div className="aw-row" key={v}>
            <span>{v}</span>
            <span className="aw-pill">Changed</span>
          </div>
        ))}
        <h4>Release checks</h4>
        <p>
          {state === 'Ready' || issue
            ? '✓ 16 checks passed'
            : state === 'Regression'
              ? 'Two evaluation cases regressed.'
              : 'Archive connector is unavailable.'}
        </p>
        {state !== 'Ready' && !issue && (
          <Button size="sm" variant="outline" onClick={() => setIssue(true)}>
            {state === 'Regression' ? 'Acknowledge regression' : 'Reconnect sample connector'}
          </Button>
        )}
        <h4>Goes live on</h4>
        <p>Studio site · Dispatch channel</p>
        <Field label="Release note">
          <Input value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <Button size="sm" variant="default"
          className="aw-primary"
          disabled={published || (state !== 'Ready' && !issue)}
          onClick={() => setPublished(true)}
        >
          Publish locally
        </Button>
        {published && <p role="status">{note || 'Version 7 published.'}</p>}
      </Panel>
    </div>
  )
}
export function DeployChannels() {
  const [rows, setRows] = useState([
    { name: 'Studio chat', state: 'Live' },
    { name: 'Website', state: 'Live' },
    { name: 'API', state: 'Paused' },
    { name: 'Email', state: 'Failed' },
    { name: 'Inbox', state: 'Unconfigured' },
  ])
  const change = (i: number, state: string) => setRows(rows.map((r, j) => (j === i ? { ...r, state } : r)))
  return (
    <div className="aw-demo">
      <Panel title="Deployment channels">
        <p>Choose where the editor assistant is available.</p>
        {rows.map((r, i) => (
          <div key={r.name} className="aw-row">
            <div>
              <strong>{r.name}</strong>
              <small>{r.state === 'Failed' ? 'Delivery failed for the test address.' : r.state}</small>
            </div>
            {['Live', 'Paused'].includes(r.state) ? (
              <Toggle
                label={r.name}
                on={r.state === 'Live'}
                change={() => change(i, r.state === 'Live' ? 'Paused' : 'Live')}
              />
            ) : (
              <Button size="sm" variant="outline" onClick={() => change(i, 'Live')}>
                {r.state === 'Failed' ? 'Repair' : 'Set up'}
              </Button>
            )}
          </div>
        ))}
      </Panel>
    </div>
  )
}
export function ChannelSetup() {
  const [connected, setConnected] = useState(true),
    [policy, setPolicy] = useState('When mentioned'),
    [rooms, setRooms] = useState(['proof-review']),
    [saved, setSaved] = useState('')
  const choices = ['proof-review', 'dispatch', 'studio-lobby', 'paper-orders']
  return (
    <div className="aw-demo">
      <Panel title="Studio chat setup">
        <div className="aw-row">
          <div>
            <strong>Studio workspace</strong>
            <small>{connected ? 'Connected' : 'Disconnected'}</small>
          </div>
          <Button size="sm" variant="outline"
            onClick={() => {
              setConnected(!connected)
              setSaved('')
            }}
          >
            {connected ? 'Disconnect' : 'Connect'}
          </Button>
        </div>
        <h4>Reply behavior</h4>
        {['When mentioned', 'Every message', 'Direct messages'].map((p) => (
          <label className="aw-row" key={p}>
            <span>{p}</span>
            <input
              type="radio"
              checked={p === policy}
              onChange={() => {
                setPolicy(p)
                setSaved('')
              }}
            />
          </label>
        ))}
        <h4>Allowed channels</h4>
        {choices.map((c) => (
          <label className="aw-row" key={c}>
            <span>#{c}</span>
            <input
              type="checkbox"
              checked={rooms.includes(c)}
              onChange={() => {
                setRooms(rooms.includes(c) ? rooms.filter((r) => r !== c) : [...rooms, c])
                setSaved('')
              }}
            />
          </label>
        ))}
        <Button size="sm" variant="outline"
          disabled={!connected || !rooms.length}
          onClick={() => setSaved(policy + ' in ' + rooms.join(', '))}
        >
          Save settings
        </Button>
        <p role="status">{saved}</p>
      </Panel>
    </div>
  )
}

function Widget({ title, hello, color }: { title: string; hello: string; color: string }) {
  const [open, setOpen] = useState(true),
    [question, setQuestion] = useState(''),
    [messages, setMessages] = useState<string[]>([])
  function send(value: string) {
    if (!value.trim()) return
    setMessages((prev) => [
      ...prev,
      value.trim(),
      /proof/i.test(value)
        ? 'Your proofs are at the editing desk.'
        : 'The studio can help with a new proof, a shipment or paper stock.',
    ])
    setQuestion('')
  }
  return (
    <div className="aw-widget">
      {open && (
        <section>
          <header style={{ borderTop: '3px solid ' + color }}>
            <div className="aw-widget-identity"><i aria-hidden="true" style={{ background: color }} />
              <div><strong>{title}</strong><small>Edition support</small></div></div>
            <Button size="sm" variant="outline" aria-label="Close widget" onClick={() => setOpen(false)}>
              ×
            </Button>
          </header>
          <div className="aw-messages">
            <p>{hello}</p>
            {messages.map((m, i) => (
              <p key={i} data-user={i % 2 === 0}>
                {m}
              </p>
            ))}
          </div>
          {!messages.length && (
            <div className="aw-tools">
              {['Where are my proofs?', 'Check a shipment'].map((q) => (
                <Button size="sm" variant="outline" key={q} onClick={() => send(q)}>
                  {q}
                </Button>
              ))}
            </div>
          )}
          <form
            className="aw-tools"
            onSubmit={(e) => {
              e.preventDefault()
              send(question)
            }}
          >
            <Input
              aria-label="Widget message"
              placeholder="Write a message…"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
            />
            <Button type="submit" size="sm" variant="outline" disabled={!question.trim()}>Send</Button>
          </form>
        </section>
      )}
      <Button size="sm" variant="outline"
        aria-label={open ? 'Minimize chat' : 'Open chat'}
        style={{ background: color, color: 'white' }}
        onClick={() => setOpen(!open)}
      >
        <span aria-hidden="true" className={open ? 'aw-chat-chevron' : 'aw-chat-bubble'} />
      </Button>
    </div>
  )
}
export function Embed({ configure = false }: { configure?: boolean }) {
  const [name, setName] = useState('Studio desk'),
    [greeting, setGreeting] = useState('Welcome. How can we help with your edition?'),
    [color, setColor] = useState('#3e776e'),
    [side, setSide] = useState('Right')
  return (
    <div className={'aw-demo' + (configure ? ' aw-wide-demo' : '')}>
      <Panel title={configure ? 'Website widget' : 'Studio help'}>
        <div className={configure ? 'aw-split' : ''}>
          {configure && (
            <div>
              <Field label="Assistant name">
                <Input value={name} onChange={(e) => setName(e.target.value)} />
              </Field>
              <Field label="First message">
                <Textarea value={greeting} onChange={(e) => setGreeting(e.target.value)} />
              </Field>
              <Field label="Accent color">
                <input type="color" value={color} onChange={(e) => setColor(e.target.value)} />
              </Field>
              <div className="aw-color-presets" role="group" aria-label="Accent presets">
                {[['Pine', '#3e776e'], ['Ink', '#282a32'], ['Blue', '#496bca'], ['Violet', '#7962a9'], ['Berry', '#af5174'], ['Amber', '#ad7129']].map(([label, value]) =>
                  <Button size="sm" variant="outline" key={value} aria-label={label} aria-pressed={color === value} style={{ background: value }} onClick={() => setColor(value)} />)}
              </div>
              <Segments label="Widget corner" values={['Left', 'Right']} value={side} onChange={setSide} />
              <h4>Embed configuration</h4>
              <pre className="aw-code">
                {JSON.stringify({ name, greeting, accent: color, corner: side.toLowerCase() }, null, 2)}
              </pre>
            </div>
          )}
          <div style={{ display: 'grid', justifyItems: side === 'Right' ? 'end' : 'start' }}>
            <Widget title={name || 'Assistant'} hello={greeting} color={color} />
          </div>
        </div>
      </Panel>
    </div>
  )
}
