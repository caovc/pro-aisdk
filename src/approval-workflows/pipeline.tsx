import { Card, CardContent, CardHeader, CardTitle } from '../ui/card'
import { Button } from '../ui/button'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'

export interface StageResult {
  title: string
  summary: string
  evidence?: readonly string[]
}

export function usePipeline(planned: StageResult[] = []) {
  const [stages, setStages] = useState<StageResult[]>(planned)
  const [completed, setCompleted] = useState(0)
  const [phase, setPhase] = useState<'idle' | 'running' | 'paused' | 'complete' | 'cancelled'>('idle')

  useEffect(() => {
    if (phase !== 'running') return
    const timeout = window.setTimeout(() => {
      setCompleted(completed + 1)
      if (completed + 1 >= stages.length) setPhase('complete')
    }, 480)
    return () => window.clearTimeout(timeout)
  }, [completed, phase, stages.length])

  function begin(next: StageResult[]) {
    setStages(next)
    setCompleted(0)
    setPhase('running')
  }

  return { stages, completed, phase, begin, setPhase }
}

export function WorkflowPanel({ title, status, children }: { title: string; status: string; children: ReactNode }) {
  return <Card asChild><section className="fwa-panel" aria-label={title}>
    <CardHeader asChild><header className="fwa-head"><CardTitle asChild><h3>{title}</h3></CardTitle><p role="status">{status}</p></header></CardHeader>
    <CardContent className="fwa-content">{children}</CardContent>
  </section></Card>
}

export function PipelineControls({ flow }: { flow: ReturnType<typeof usePipeline> }) {
  return <div className="fwa-actions">
    {flow.phase === 'running' ? <Button variant="outline" type="button" onClick={() => flow.setPhase('paused')}>Pause</Button> : null}
    {flow.phase === 'paused' ? <Button variant="outline" type="button" className="fwa-primary" onClick={() => flow.setPhase('running')}>Resume</Button> : null}
    {flow.phase === 'running' || flow.phase === 'paused' ? <Button variant="outline" type="button" onClick={() => flow.setPhase('cancelled')}>Cancel</Button> : null}
  </div>
}

export function StageTimeline({ flow, label }: { flow: ReturnType<typeof usePipeline>; label: string }) {
  return <ol className="fwa-timeline" aria-label={label}>
    {flow.stages.map((stage, index) => {
      const complete = index < flow.completed
      const status = complete ? 'Complete' : index === flow.completed && flow.phase === 'running' ? 'Running'
        : index === flow.completed && flow.phase === 'paused' ? 'Paused' : index === flow.completed && flow.phase === 'cancelled' ? 'Cancelled' : 'Waiting'
      return <li key={stage.title} data-status={status}>
        <div className="fwa-row"><strong>{stage.title}</strong><small>{status}</small></div>
        {complete ? <details>
          <summary>Stage output</summary>
          <p>{stage.summary}</p>
          {stage.evidence?.length ? <ul>{stage.evidence.map(note => <li key={note}>{note}</li>)}</ul> : null}
        </details> : null}
      </li>
    })}
  </ol>
}
