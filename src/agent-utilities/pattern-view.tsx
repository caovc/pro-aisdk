import { Button } from '../ui/button'
import { useEffect, useState, type ReactNode } from 'react'
import { Panel, Prompt } from './shared'
import type { Note } from '../free-blocks/previews/web-corpus'
import './pattern-view.css'

export type PatternKind = keyof typeof patternViews
type Row = { label: string; value: string }
type Transcript = { rows: Row[]; output: string }
const patternViews = {
  'ai-agents-routing': {
    summary: 'Choose a service desk, then use its playbook to answer the request.',
    examples: ['Track my delivery', 'Review an invoice', 'Help with a cover design'],
    trace: 'Routing decision',
    result: 'Desk response',
  },
  'ai-agents-parallel-processing': {
    summary:
      'Review the same proposal from the market, product and operations desks. Each desk works independently before the findings are collected.',
    examples: ['Offer next-day delivery', 'Test recycled paper', 'Build a proof tracker'],
    trace: 'Parallel reviews',
    result: 'Combined review',
  },
  'ai-chat-agent-multi-step-tool-pattern': {
    summary: 'Follow a question from the studio index to the source document and its first finding.',
    examples: ['proof', 'binding', 'delivery'],
    trace: 'Research steps',
    result: 'Research finding',
  },
  'ai-chat-agent-orchestrater-pattern': {
    summary:
      'Split a brief into assignments, send each one to a specialist, and collect their next actions in one plan.',
    examples: [
      'Design the cover; ship the parcel',
      'Check the invoice; review the layout',
      'Track a delivery; fix a print error',
    ],
    trace: 'Worker assignments',
    result: 'Studio action plan',
  },
  'ai-chat-agent-evaluator-optimizer-pattern': {
    summary:
      'Score an edition proposal for ownership, timing and acceptance, then review the revised draft.',
    examples: [
      'Produce a proof of the new edition',
      'Owner: Fern. Review by Friday.',
      'Approve a new cover stock',
    ],
    trace: 'Evaluation and revision',
    result: 'Revised proposal',
  },
  'sub-agent-orchestrator': {
    summary: 'Send a topic to source-specific researchers and inspect the findings they return.',
    examples: ['binding', 'delivery', 'edition'],
    trace: 'Delegated source work',
    result: 'Research brief',
  },
} as const
export function hasPatternView(value: string): value is PatternKind {
  return value in patternViews
}
const toolNames: Record<string, string> = {
  classifyRequest: 'Classify request',
  dispatchToDesk: 'Dispatch to specialist',
  marketReview: 'Market review',
  productReview: 'Product review',
  operationsReview: 'Operations review',
  searchIndex: 'Search the index',
  readDocument: 'Read source document',
  extractFinding: 'Extract finding',
  planAssignments: 'Plan assignments',
  evaluateDraft: 'Evaluate proposal',
  reviseDraft: 'Revise proposal',
  verifyRevision: 'Verify the revision',
  selectSources: 'Select sources',
}
function toolTitle(name: string) {
  return (
    toolNames[name] ||
    name.replace(
      /(researcher|worker)(\d+)/,
      (_, role, number) => role[0].toUpperCase() + role.slice(1) + ' ' + number,
    )
  )
}
type Props = {
  kind: PatternKind
  title: string
  label: string
  initial: string
  action: string
  input: string
  setInput: (s: string) => void
  notes: Note[]
  notice: ReactNode
  rows: Row[]
  output: string
  busy: boolean
  run: () => void
  stop: () => void
  execute: (
    kind: PatternKind,
    input: string,
    notes: Note[],
    signal: AbortSignal,
    log: (row: Row) => void,
    delay: number,
  ) => Promise<string>
}
export function PatternView({
  kind,
  title,
  label,
  initial,
  action,
  input,
  setInput,
  notes,
  notice,
  rows,
  output,
  busy,
  run,
  stop,
  execute,
}: Props) {
  const spec = patternViews[kind]
  const landing =
    kind === 'ai-agents-parallel-processing' || kind === 'ai-chat-agent-orchestrater-pattern'
  const [submitted, setSubmitted] = useState<string | null>(null)
  const [example, setExample] = useState<Transcript | null>(null)
  useEffect(() => {
    if (landing || !notes.length) return
    const controller = new AbortController()
    const initialRows: Row[] = []
    execute(kind, initial, notes, controller.signal, (row) => initialRows.push(row), 0)
      .then((answer) => {
        if (!controller.signal.aborted) setExample({ rows: initialRows, output: answer })
      })
      .catch(() => {
        if (!controller.signal.aborted) setExample(null)
      })
    return () => controller.abort()
  }, [kind, initial, notes, landing, execute])
  const active = submitted !== null
  const transcript = active ? { rows, output } : example
  return (
    <Panel title={title} subtitle="Local AI SDK tools">
      <div className="au-pattern" data-pattern={kind}>
        {landing && !active ? (
          <div className="au-pattern-intro">
            <div className="au-pattern-symbols" aria-hidden="true">
              <i />
              <i />
              <i />
            </div>
            <h4>
              {kind === 'ai-agents-parallel-processing'
                ? 'Three independent reviews'
                : 'One brief, a team of workers'}
            </h4>
            <p>{spec.summary}</p>
            <div className="au-pattern-desks">
              {(kind === 'ai-agents-parallel-processing'
                ? ['Market', 'Product', 'Operations']
                : ['Planner', 'Specialists', 'Coordinator']
              ).map((desk) => (
                <span key={desk}>{desk}</span>
              ))}
            </div>
          </div>
        ) : (
          <div className="au-pattern-history" aria-live="polite">
            <div className="au-pattern-request">
              <small>{active ? 'Submitted request' : 'Example request'}</small>
              <p>{submitted || initial}</p>
            </div>
            {transcript && (
              <>
                <section className="au-pattern-trace" aria-label="Worker trace">
                  <h4>{spec.trace}</h4>
                  {transcript.rows.map((row, i) => (
                    <details
                      key={row.label + '-' + i}
                      open={kind === 'sub-agent-orchestrator' && i === 1}
                    >
                      <summary>
                        <i aria-hidden="true" />
                        <span>{toolTitle(row.label)}</span>
                        <small>Completed</small>
                      </summary>
                      <pre>{row.value}</pre>
                    </details>
                  ))}
                  {busy && <small role="status">Running local tools…</small>}
                </section>
                {transcript.output && (
                  <output className="au-result au-pattern-output">
                    <strong>{spec.result}</strong>
                    <pre>{transcript.output}</pre>
                  </output>
                )}
              </>
            )}
            {!transcript && notice}
          </div>
        )}
        <div className="au-pattern-compose">
          <div className="au-presets" aria-label="Suggested prompts">
            {spec.examples.map((value) => (
              <Button variant="outline" key={value} type="button" disabled={busy} onClick={() => setInput(value)}>
                {value}
              </Button>
            ))}
          </div>
          <Prompt
            label={label}
            value={input}
            set={setInput}
            action={action}
            disabled={busy || !notes.length}
            onRun={() => {
              setSubmitted(input.trim())
              run()
            }}
          />
          {busy && <Button variant="outline" onClick={stop}>Stop agents</Button>}
        </div>
      </div>
    </Panel>
  )
}
