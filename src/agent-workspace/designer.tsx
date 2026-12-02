import { useLayoutEffect, useRef, useState } from 'react'
import { Field, Output, Panel, Segments, usePlayback } from './ui'
import './workflow-specific.css'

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
      <Panel title="Workflow steps" aside={<button onClick={() => setOpen(!open)}>Add step</button>}>
        {steps.length ? (
          <ol>
            {steps.map((s, i) => (
              <li key={i}>
                {s}{' '}
                <button
                  aria-label={'Remove step ' + (i + 1)}
                  onClick={() => setSteps(steps.filter((_, j) => j !== i))}
                >
                  Remove
                </button>
              </li>
            ))}
          </ol>
        ) : (
          <p>No steps added.</p>
        )}
        {open && (
          <>
            <Field label="Find steps and tools">
              <input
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
                    <button
                      className="aw-list-button"
                      key={n}
                      onClick={() => {
                        setSteps([...steps, n])
                        setQuery('')
                        setOpen(false)
                      }}
                    >
                      <strong>{n}</strong> · {instructions[n]}
                    </button>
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
          <textarea
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              setTested(undefined)
            }}
          />
        </Field>
        <Field label="Input binding">
          <select value={source} onChange={(e) => setSource(e.target.value)}>
            <option>Previous step</option>
            <option>Trigger payload</option>
            <option>Manual input</option>
          </select>
        </Field>
        <Field label={kind === 'Handoff' ? 'Assign to' : 'Destination'}>
          <select value={target} onChange={(e) => setTarget(e.target.value)}>
            <option>Editor desk</option>
            <option>Archive</option>
            <option>Press room</option>
          </select>
        </Field>
        <button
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
        </button>
        {tested !== undefined && <Output value={tested} />}
      </Panel>
    </div>
  )
}
export function FlowDiagram({ single = false }: { single?: boolean }) {
  const [reviews, setReviews] = useState(0)
  const [outcome, setOutcome] = useState<'Approved' | 'Escalated' | 'Failed'>('Approved')
  const [focus, setFocus] = useState('decision')
  const [zoom, setZoom] = useState(false)
  const total = 3 + reviews
  const trace = usePlayback(total)
  const issued = outcome === 'Approved' ? 120 : outcome === 'Escalated' ? 720 : 0
  const fallback =
    outcome === 'Failed'
      ? {
          id: 'error',
          label: 'Record error',
          kind: 'Error handler',
          value: 'Missing quantity',
          detail: 'The intake omitted its edition size. Save the validation error for the operator.',
        }
      : {
          id: 'handoff',
          label: 'Hand off to editor',
          kind: 'Handoff',
          value: 'Editorial review',
          detail: 'Send the request and current paper balance to the editor for a new stock allocation.',
        }
  const input = {
    id: 'input',
    label: 'Receive request',
    kind: 'Order form',
    value: 'Order FW-118',
    detail: 'Read the local order form and pass the requested edition size to the stock check.',
  }
  const decision = {
    id: 'decision',
    label: 'Inspect edition',
    kind: 'Condition',
    value: issued ? issued + ' of 480 sheets' : 'Quantity unavailable',
    detail:
      'Compare the requested quantity with 480 available sheets. Missing quantities follow the error path.',
  }
  const reserve = {
    id: 'reserve',
    label: 'Reserve paper',
    kind: 'Action',
    value: 'Paper ledger',
    detail: 'Reserve the requested sheets from the paper ledger and record the allocation.',
  }
  const extra = Array.from({ length: reviews }, (_, i) => ({
    id: 'review-' + i,
    label: 'Review ' + (i + 1),
    kind: 'Review',
    value: 'Journal entry ' + (i + 1),
    detail: 'Record a review of the previous action in the workflow journal.',
  }))
  const selected = [input, decision, reserve, fallback, ...extra].find((n) => n.id === focus) || decision
  const approved = outcome === 'Approved'

  const graph = useRef<HTMLDivElement>(null)
  const [wires, setWires] = useState<{ d: string; routed: boolean }[]>([])
  useLayoutEffect(() => {
    const board = graph.current
    if (!board) return
    const draw = () => {
      const bounds = board.getBoundingClientRect()
      const position = (id: string) =>
        board.querySelector<HTMLElement>('[data-node="' + id + '"]')!.getBoundingClientRect()
      const connect = (from: string, to: string, routed = true, vertical = false) => {
        const start = position(from),
          end = position(to)
        const x1 = start.right - bounds.left,
          y1 = start.top + start.height / 2 - bounds.top
        const x2 = end.left - bounds.left,
          y2 = end.top + end.height / 2 - bounds.top
        const middleX = (x1 + x2) / 2
        const d = vertical
          ? `M ${end.left + end.width / 2 - bounds.left} ${start.bottom - bounds.top} V ${end.top - bounds.top}`
          : `M ${x1} ${y1} C ${middleX} ${y1}, ${middleX} ${y2}, ${x2} ${y2}`
        return { d, routed }
      }
      const lines = [
        connect('input', 'decision'),
        connect('decision', 'reserve', approved),
        connect('decision', fallback.id, !approved),
      ]
      for (let i = 0; i < reviews; i++) {
        const previous = i > 0 ? 'review-' + (i - 1) : approved ? 'reserve' : fallback.id
        lines.push(connect(previous, 'review-' + i, true, true))
      }
      setWires(lines)
    }
    draw()
    const observer = new ResizeObserver(draw)
    observer.observe(board)
    board.querySelectorAll('[data-node]').forEach((item) => observer.observe(item))
    return () => observer.disconnect()
  }, [approved, fallback.id, reviews])

  function node(item: typeof input, position: number, routed = true) {
    const state = !routed
      ? 'Bypassed'
      : trace.index < position
        ? 'Waiting'
        : trace.index === position && trace.playing
          ? 'Running'
          : 'Processed'
    return (
      <button
        type="button"
        className="aw-graph-node"
        data-node={item.id}
        data-kind={item.kind}
        data-state={state}
        aria-pressed={focus === item.id}
        onClick={() => setFocus(item.id)}
      >
        <span className="aw-graph-kicker">
          <i aria-hidden="true" />
          {item.kind}
        </span>
        <strong>{item.label}</strong>
        <span className="aw-graph-value">{item.value}</span>
        <span className="aw-graph-state">{state}</span>
      </button>
    )
  }

  function branch(item: typeof input, routed: boolean, caption: string) {
    return (
      <div className="aw-graph-branch" data-routed={routed}>
        <span className="aw-graph-port-label">{caption}</span>
        {node(item, 2, routed)}
        {routed &&
          extra.map((review, i) => (
            <div className="aw-graph-review" key={review.id}>
              {node(review, 3 + i)}
            </div>
          ))}
      </div>
    )
  }
  return (
    <div className="aw-demo aw-wide-demo aw-workflow">
      <Segments
        label="Run path"
        values={['Approved', 'Escalated', 'Failed'] as const}
        value={outcome}
        onChange={(v) => {
          setOutcome(v)
          setFocus('decision')
          trace.reset()
        }}
      />
      <Panel
        title={single ? 'Workflow step' : 'Edition workflow'}
        aside={
          <small className="aw-graph-trace">
            {trace.playing ? 'Running' : trace.index >= 0 ? 'Trace available' : 'Ready'}
          </small>
        }
      >
        <div className="aw-graph-viewport" data-expanded={zoom} data-detail={single}>
          <div className="aw-graph" ref={graph} role="group" aria-label="Edition request workflow">
            <svg className="aw-graph-wires" aria-hidden="true">
              {wires.map((wire, i) => (
                <path key={i} d={wire.d} data-routed={wire.routed} />
              ))}
            </svg>
            <div className="aw-graph-trunk">{node(input, 0)}</div>
            <div className="aw-graph-trunk">{node(decision, 1)}</div>
            <div className="aw-graph-fork">
              {branch(reserve, approved, 'In stock')}
              {branch(fallback, !approved, outcome === 'Failed' ? 'Invalid' : 'Over limit')}
            </div>
          </div>
        </div>
        <div className="aw-graph-inspector" aria-live="polite">
          <strong>
            {selected.kind} · {selected.label}
          </strong>
          <span>Path: {outcome}</span>
          {single && <p>{selected.detail}</p>}
        </div>
        {!single && (
          <div className="aw-tools">
            <button
              disabled={trace.playing}
              onClick={() => {
                setReviews(reviews + 1)
                trace.reset()
              }}
            >
              Add step
            </button>
            <button aria-pressed={zoom} onClick={() => setZoom(!zoom)}>
              {zoom ? 'Fit' : 'Zoom in'}
            </button>
            {reviews > 0 && (
              <button
                disabled={trace.playing}
                onClick={() => {
                  setReviews(reviews - 1)
                  setFocus('decision')
                  trace.reset()
                }}
              >
                Remove last step
              </button>
            )}
          </div>
        )}
        <div className="aw-row">
          <small>
            {trace.index >= 0
              ? 'Step ' + (trace.index + 1) + ' of ' + total
              : 'Select a node to inspect it.'}
          </small>
          <button className="aw-primary" onClick={() => (trace.playing ? trace.stop() : trace.start())}>
            {trace.playing ? 'Stop' : 'Run example'}
          </button>
        </div>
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
              <input value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Passage">
              <textarea required value={draft} onChange={(e) => setDraft(e.target.value)} />
            </Field>
            <button>Add source</button>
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
              <button onClick={() => process(row.id)}>{row.state === 'Failed' ? 'Retry' : 'Index'}</button>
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
          <input
            type="search"
            aria-label="Search passages"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <button>Retrieve</button>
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
            <button
              className="aw-list-button"
              aria-pressed={selected === p.title}
              onClick={() => setSelected(p.title)}
            >
              {i + 1}. {p.title} · {p.score.toFixed(2)} ·{' '}
              {p.score >= threshold && p.score > 0 ? 'Used' : 'Passed over'}
            </button>
            {selected === p.title && <blockquote>{p.text}</blockquote>}
          </div>
        ))}
      </Panel>
    </div>
  )
}
