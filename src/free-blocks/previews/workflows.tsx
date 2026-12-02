import { Button } from '../../ui/button'
import { Textarea } from '../../ui/textarea'
import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { patterns, translationExamples } from './workflow-model'
import type { Pattern, StageEvent, WorkflowNode } from './workflow-model'
import { WorkflowCanvas } from './workflows-canvas'
import { WorkflowWorker } from './workflows-worker'
import './workflows.css'

const labels = { running: 'Running', done: 'Complete', skipped: 'Skipped', stopped: 'Stopped' }

function pause(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason)
      return
    }
    function abort() {
      window.clearTimeout(timer)
      reject(signal.reason)
    }
    const timer = window.setTimeout(() => {
      signal.removeEventListener('abort', abort)
      resolve()
    }, ms)
    signal.addEventListener('abort', abort, { once: true })
  })
}

function Stage({ node, state, selected, onSelect }: {
  node: WorkflowNode
  state?: StageEvent['state']
  selected: boolean
  onSelect: (id: string) => void
}) {
  return <Button variant="ghost" type="button" className="fwk-node" data-state={state} aria-pressed={selected} onClick={() => onSelect(node.id)}>
    <strong>{node.title}</strong>
    <span>{node.description}</span>
    <small>{state ? labels[state] : 'Waiting'}</small>
  </Button>
}

function WorkflowSurface({ pattern, slug }: { pattern: Pattern; slug: string }) {
  const id = useId()
  const controller = useRef<AbortController | null>(null)
  const [input, setInput] = useState(pattern.input)
  const [language, setLanguage] = useState<'es' | 'fr'>('es')
  const [firstDraftAction, setFirstDraftAction] = useState(false)
  const [completeGlossary, setCompleteGlossary] = useState(false)
  const [events, setEvents] = useState<StageEvent[]>([])
  const [phase, setPhase] = useState<'idle' | 'running' | 'complete' | 'stopped' | 'failed'>('idle')
  const [selected, setSelected] = useState('start')
  const nodeList = [...pattern.lanes.flatMap(lane => lane.nodes), ...(pattern.loop ? [pattern.loop.node] : [])]
  const nodes = new Map(nodeList.map(node => [node.id, node]))
  const latest = new Map(events.map(item => [item.node, item]))
  const inspection = nodes.get(selected)
  const inspectedEvents = events.filter(item => item.node === selected && item.detail)
  const output = latest.get('finish')?.detail
  const isEvaluator = slug === 'wdk-workflows-evaluator-workflow'
  const isSequential = slug === 'wdk-workflows-sequential-worfklow'

  useEffect(() => () => controller.current?.abort(), [])

  async function run(event: FormEvent) {
    event.preventDefault()
    if (controller.current || !input.trim()) return
    const active = new AbortController()
    controller.current = active
    setEvents([])
    setPhase('running')
    setSelected('start')

    const publish = (detail: StageEvent) => {
      if (!active.signal.aborted) setEvents(items => [...items, detail])
    }
    try {
      await pattern.run({ input: input.trim(), language, firstDraftAction, completeGlossary }, async (node, detail, delay = 330) => {
        if (active.signal.aborted) throw active.signal.reason
        publish({ node, state: 'running' })
        await pause(delay, active.signal)
        publish({ node, state: 'done', detail })
      }, node => publish({ node, state: 'skipped', detail: 'This path was not needed.' }))
      if (controller.current === active) setPhase('complete')
    } catch {
      if (controller.current === active && !active.signal.aborted) setPhase('failed')
    } finally {
      if (controller.current === active) controller.current = null
    }
  }

  function stop() {
    controller.current?.abort()
    controller.current = null
    setEvents(items => {
      const current = new Map(items.map(item => [item.node, item]))
      const stopped = [...current.values()].filter(item => item.state === 'running')
      return [...items, ...stopped.map(item => ({ node: item.node, state: 'stopped' as const }))]
    })
    setPhase('stopped')
  }

  return <section className="fwk-preview" aria-labelledby={id + '-title'}>
    <WorkflowCanvas topology={pattern.loop ? 'loop' : 'branch'} caption={<header className="fwk-title">
      <div><h3 id={id + '-title'}>{pattern.title}</h3><p>{pattern.description}</p></div>
      <p className="fwk-run-state" role="status">
        {phase === 'running' ? 'Workflow running' : phase === 'complete' ? 'Workflow complete' : phase === 'stopped' ? 'Workflow stopped' : phase === 'failed' ? 'Workflow failed' : 'Ready to run'}
      </p>
    </header>}>
      {pattern.loop && <div className="fwk-loop">
        <span>{pattern.loop.title}</span>
        <Stage node={pattern.loop.node} state={latest.get(pattern.loop.node.id)?.state} selected={selected === pattern.loop.node.id} onSelect={setSelected} />
        <span className="fwk-loop-direction">{isEvaluator ? 'From quality gate · back to evaluation' : 'From quality gate · back to inspection'}</span>
      </div>}
      <ol className="fwk-graph" style={{ '--lanes': pattern.lanes.length } as React.CSSProperties}>
        {pattern.lanes.map((lane, index) => <li key={lane.title} className="fwk-lane" data-grouped={lane.nodes.length > 1}>
          {lane.nodes.length > 1 && <h4>{lane.title}</h4>}
          <div className="fwk-nodes">
            {lane.nodes.length > 1 && <span className="fwk-worker-links" aria-hidden="true" />}
            {lane.nodes.map(node => <Stage key={node.id}
              node={node} state={latest.get(node.id)?.state} selected={selected === node.id} onSelect={setSelected} />)}
          </div>
          {index + 1 < pattern.lanes.length && <span className="fwk-edge" aria-hidden="true">→</span>}
        </li>)}
      </ol>
    </WorkflowCanvas>
    <form className="fwk-input" onSubmit={run}>
      {isEvaluator ? <div className="fwk-form-row">
        <label htmlFor={id + '-input'}>{pattern.inputLabel}</label>
        <select id={id + '-input'} aria-describedby={id + '-source'} value={input} disabled={phase === 'running'} onChange={event => setInput(event.target.value)}>
          {translationExamples.map(example => <option key={example.source} value={example.source}>{example.label}</option>)}
        </select>
        <p id={id + '-source'} className="fwk-source-sentence">{input}</p>
        <label htmlFor={id + '-language'}>Target language</label>
        <select id={id + '-language'} value={language} disabled={phase === 'running'} onChange={event => setLanguage(event.target.value === 'fr' ? 'fr' : 'es')}>
          <option value="es">Spanish</option><option value="fr">French</option>
        </select>
      </div> : <label>{pattern.inputLabel}
        <Textarea rows={3} maxLength={1600} value={input} disabled={phase === 'running'} onChange={event => setInput(event.target.value)} />
      </label>}
      {isEvaluator && <label className="fwk-checkbox">
        <input type="checkbox" checked={completeGlossary} disabled={phase === 'running'} onChange={event => setCompleteGlossary(event.target.checked)} />
        Include all glossary terms in the first draft
      </label>}
      {isSequential ? <label className="fwk-checkbox">
        <input type="checkbox" checked={firstDraftAction} disabled={phase === 'running'} onChange={event => setFirstDraftAction(event.target.checked)} />
        Include a registration instruction in the first draft
      </label> : null}
      <div className="fwk-actions">
        {phase === 'running' ? <Button variant="outline" key="stop" type="button" onClick={stop}>Stop workflow</Button>
          : <Button key="start" type="submit" className="fwk-primary" disabled={!input.trim()}>{phase === 'idle' ? 'Run workflow' : 'Run again'}</Button>}
      </div>
    </form>

    {inspection ? <section className="fwk-inspector" aria-label="Step details">
      <h4>{inspection.title}</h4>
      <p>{inspection.description}</p>
      {inspectedEvents.length ? <ol aria-label="Step outcomes">
        {inspectedEvents.map((item, index) => <li key={index}>{item.detail}</li>)}
      </ol> : null}
    </section> : null}

    {events.length ? <details className="fwk-trace" open>
      <summary>Execution trace · {events.length} events</summary>
      <ol>{events.map((item, index) => <li key={index}>
        <strong>{nodes.get(item.node)?.title}</strong><span>{labels[item.state]}</span>
        {item.detail ? <p>{item.detail}</p> : null}
      </li>)}</ol>
    </details> : null}

    <WorkflowWorker slug={slug} options={{ input, language, firstDraftAction, completeGlossary }} nodes={nodes} />
    {output ? <section className="fwk-inspector" aria-label="Workflow output"><h4>Handoff output</h4><p>{output}</p></section> : null}
  </section>
}

export default function WorkflowPreview({ slug }: { slug: string }) {
  const pattern = patterns[slug]
  return pattern ? <WorkflowSurface key={slug} pattern={pattern} slug={slug} /> : <p>Workflow preview unavailable.</p>
}
