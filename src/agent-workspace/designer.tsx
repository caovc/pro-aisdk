import { NativeSelect, NativeSelectOption } from '../ui/native-select'
import { Textarea } from '../ui/textarea'
import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { useState } from 'react'
import { Field, Output, Panel, Segments } from './ui'
export { FlowDiagram } from './flow-diagram'

const nodeTypes = ['Model call', 'Condition', 'Handoff', 'Search archive', 'Send notice']
const instructions: Record<string, string> = {
  'Model call': 'Summarize a proof',
  Condition: 'Check edition size',
  Handoff: 'Ask the editor',
  'Search archive': 'Retrieve matching notes',
  'Send notice': 'Notify the press',
}
export function StepPicker() {
  const [query, setQuery] = useState(''),
    [steps, setSteps] = useState<string[]>([]),
    [open, setOpen] = useState(true)
  const options = nodeTypes.filter((n) =>
    (n + ' ' + instructions[n]).toLowerCase().includes(query.toLowerCase()),
  )
  return (
    <div className="aw-demo">
      <Panel title="Workflow steps" aside={<Button size="sm" variant="outline" onClick={() => setOpen(!open)}>Add step</Button>}>
        {steps.length ? (
          <ol>
            {steps.map((s, i) => (
              <li key={i}>
                {s}{' '}
                <Button size="sm" variant="outline"
                  aria-label={'Remove step ' + (i + 1)}
                  onClick={() => setSteps(steps.filter((_, j) => j !== i))}
                >
                  Remove
                </Button>
              </li>
            ))}
          </ol>
        ) : (
          <p>No steps added.</p>
        )}
        {open && (
          <>
            <Field label="Find steps and tools">
              <Input
                autoComplete="off"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </Field>
            {['Steps', 'Tools'].map((group, i) => (
              <section key={group}>
                <h4>{group}</h4>
                {options
                  .filter((n) => (i === 0 ? nodeTypes.indexOf(n) < 3 : nodeTypes.indexOf(n) >= 3))
                  .map((n) => (
                    <Button size="sm" variant="outline"
                      className="aw-list-button"
                      key={n}
                      onClick={() => {
                        setSteps([...steps, n])
                        setQuery('')
                        setOpen(false)
                      }}
                    >
                      <strong>{n}</strong> · {instructions[n]}
                    </Button>
                  ))}
              </section>
            ))}
            {!options.length && <p>No matching step.</p>}
          </>
        )}
      </Panel>
    </div>
  )
}
export function StepInspector() {
  const [kind, setKind] = useState('Tool'),
    [source, setSource] = useState('Previous step'),
    [text, setText] = useState('Prepare the handoff for the next edition.'),
    [target, setTarget] = useState('Editor desk'),
    [tested, setTested] = useState<unknown>()
  return (
    <div className="aw-demo">
      <Segments
        label="Node type"
        values={['Tool', 'Model', 'Condition', 'Handoff']}
        value={kind}
        onChange={(v) => {
          setKind(v)
          setTested(undefined)
        }}
      />
      <Panel title={kind + ' configuration'}>
        <Field
          label={kind === 'Condition' ? 'Match value' : kind === 'Model' ? 'Prompt template' : 'Message'}
        >
          <Textarea
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              setTested(undefined)
            }}
          />
        </Field>
        <Field label="Input binding">
          <NativeSelect size="sm" value={source} onChange={(e) => setSource(e.target.value)}>
            <NativeSelectOption>Previous step</NativeSelectOption>
            <NativeSelectOption>Trigger payload</NativeSelectOption>
            <NativeSelectOption>Manual input</NativeSelectOption>
          </NativeSelect>
        </Field>
        <Field label={kind === 'Handoff' ? 'Assign to' : 'Destination'}>
          <NativeSelect size="sm" value={target} onChange={(e) => setTarget(e.target.value)}>
            <NativeSelectOption>Editor desk</NativeSelectOption>
            <NativeSelectOption>Archive</NativeSelectOption>
            <NativeSelectOption>Press room</NativeSelectOption>
          </NativeSelect>
        </Field>
        <Button size="sm" variant="outline"
          disabled={!text.trim()}
          onClick={() =>
            setTested({
              kind,
              input: source,
              text: text.trim(),
              target,
              testResult: kind === 'Condition' ? text.length < 64 : 'Valid binding',
            })
          }
        >
          Test step
        </Button>
        {tested !== undefined && <Output value={tested} />}
      </Panel>
    </div>
  )
}
type SourceRow = { id: number; name: string; text: string; state: string }
const initial: SourceRow[] = [
  {
    id: 1,
    name: 'Edition handbook',
    text: 'Keep two paper samples for the binding test.',
    state: 'Indexed',
  },
  { id: 2, name: 'Studio schedule', text: 'Press review starts on Tuesday.', state: 'Failed' },
]
export function SourceIngest() {
  const [rows, setRows] = useState<SourceRow[]>(initial),
    [draft, setDraft] = useState(''),
    [name, setName] = useState('')
  const [message, setMessage] = useState('')
  function add(label: string, text: string) {
    setRows((prev) => [
      ...prev,
      { id: Math.max(0, ...prev.map((r) => r.id)) + 1, name: label, text, state: 'Waiting' },
    ])
    setMessage('Added ' + label)
  }
  function process(id: number) {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, state: 'Indexed' } : r)))
  }
  return (
    <div className="aw-demo">
      <Panel
        title="Knowledge sources"
        aside={
          <small>
            {rows.filter((r) => r.state === 'Indexed').length} of {rows.length} indexed
          </small>
        }
      >
        <Field label="Browse text files">
          <input
            type="file"
            accept=".md,.txt,.csv"
            onChange={async (e) => {
              const file = e.target.files?.[0]
              if (!file) return
              try {
                if (file.size > 512000) throw Error()
                add(file.name, await file.text())
              } catch {
                setMessage('Choose a readable text file smaller than 500 KB.')
              }
            }}
          />
        </Field>
        <details>
          <summary>Paste a note</summary>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (draft.trim()) {
                add(name.trim() || 'Untitled source', draft)
                setDraft('')
                setName('')
              }
            }}
          >
            <Field label="Source title">
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Passage">
              <Textarea required value={draft} onChange={(e) => setDraft(e.target.value)} />
            </Field>
            <Button type="submit" size="sm" variant="outline">Add source</Button>
          </form>
        </details>
        {rows.map((row) => (
          <div className="aw-row" key={row.id}>
            <div>
              <strong>{row.name}</strong>
              <small>{row.state === 'Indexed' ? row.text.slice(0, 70) : row.state}</small>
            </div>
            {row.state === 'Indexed' ? (
              <span className="aw-pill">{row.text.trim().split(/\s+/).length} words</span>
            ) : (
              <Button size="sm" variant="outline" onClick={() => process(row.id)}>{row.state === 'Failed' ? 'Retry' : 'Index'}</Button>
            )}
          </div>
        ))}
        <output>{message}</output>
      </Panel>
    </div>
  )
}
const passages = [
  {
    title: 'Paper handling',
    text: 'Two untrimmed samples accompany every new paper order.',
    tags: ['paper', 'sample', 'order'],
  },
  {
    title: 'Binding setup',
    text: 'Thread the signature before trimming the sample cover.',
    tags: ['sample', 'binding', 'cover'],
  },
  {
    title: 'Delivery record',
    text: 'The studio received twelve proofs and ten paper samples.',
    tags: ['paper', 'delivery', 'proof'],
  },
]
export function RetrievalInspector() {
  const [draft, setDraft] = useState('paper sample'),
    [query, setQuery] = useState(draft),
    [selected, setSelected] = useState('Paper handling')
  const [threshold, setThreshold] = useState(0)
  const tokens = query.toLowerCase().split(/\W+/).filter(Boolean)
  const results = passages
    .map((p) => ({
      ...p,
      score:
        p.tags.filter((t) => tokens.some((q) => q.includes(t) || t.includes(q))).length /
        Math.max(1, tokens.length),
    }))
    .sort((a, b) => b.score - a.score)
  return (
    <div className="aw-demo">
      <Panel title="Retrieval inspector" aside={<small>{results.length} passages</small>}>
        <form
          className="aw-tools"
          onSubmit={(e) => {
            e.preventDefault()
            setQuery(draft)
          }}
        >
          <Input
            type="search"
            aria-label="Search passages"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <Button type="submit" size="sm" variant="outline">Retrieve</Button>
        </form>
        <Field label={'Minimum score · ' + threshold.toFixed(2)}>
          <input
            type="range"
            min="0"
            max="1"
            step=".1"
            value={threshold}
            onChange={(e) => setThreshold(+e.target.value)}
          />
        </Field>
        {results.map((p, i) => (
          <div key={p.title}>
            <Button size="sm" variant="outline"
              className="aw-list-button"
              aria-pressed={selected === p.title}
              onClick={() => setSelected(p.title)}
            >
              {i + 1}. {p.title} · {p.score.toFixed(2)} ·{' '}
              {p.score >= threshold && p.score > 0 ? 'Used' : 'Passed over'}
            </Button>
            {selected === p.title && <blockquote>{p.text}</blockquote>}
          </div>
        ))}
      </Panel>
    </div>
  )
}
