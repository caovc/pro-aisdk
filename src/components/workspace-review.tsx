import { filePatch, type DiffFile } from './unified-diff'
export type { DiffFile, DiffLine } from './unified-diff'
import { Button } from '../ui/button'
import { Fragment, useEffect, useId, useState } from 'react'
import type { ReactNode } from 'react'
import './workspace-review.css'

export interface RunNode {
  id: string
  title: string
  state: 'queued' | 'running' | 'finished' | 'failed'
  duration: string
  note?: string
  tokens?: number
  evidence?: readonly { label: string; value: string }[]
  output?: string
  initiallyOpen?: boolean
  steps?: readonly RunNode[]
}

const tokensFormat = new Intl.NumberFormat('en-US')

function RunBranches({ nodes, active }: { nodes: readonly RunNode[]; active?: RunNode }) {
  return <ul className="aui-tree aui-review-tree">{nodes.map(node => {
    const label = <span className="aui-review-step-label">
      <strong>{node.title}</strong><span className="aui-status" data-state={node.state}>{node.state}</span>
      <small>{node.duration}{node.tokens !== undefined ? ` · ${tokensFormat.format(node.tokens)} tokens` : ''}</small>
    </span>
    const expandable = node.note || node.evidence?.length || node.output || node.steps?.length
    return <li key={node.id} data-replaying={active === node}>
      {expandable ? <details open={node.initiallyOpen}>
        <summary>{label}</summary>
        {node.note ? <p className="aui-tree-note">{node.note}</p> : null}
        {node.evidence?.length ? <dl className="aui-review-facts">{node.evidence.map(item =>
          <div key={item.label}><dt>{item.label}</dt><dd>{item.value}</dd></div>,
        )}</dl> : null}
        {node.output ? <p className="aui-review-output">{node.output}</p> : null}
        {node.steps?.length ? <RunBranches nodes={node.steps} active={active} /> : null}
      </details> : label}
    </li>
  })}</ul>
}

function replaySteps(nodes: readonly RunNode[]): RunNode[] {
  return nodes.flatMap(node => node.steps?.length ? replaySteps(node.steps) : [node])
}

export function RunTree({ runs, replay = false }: { runs: readonly RunNode[]; replay?: boolean }) {
  const sequence = replay ? replaySteps(runs) : []
  const [step, setStep] = useState<number>()
  const [playing, setPlaying] = useState(false)
  const current = step === undefined ? undefined : sequence[step]
  const frameCount = sequence.length

  useEffect(() => {
    if (!playing || step === undefined) return
    const timer = window.setTimeout(() => {
      if (step + 1 >= frameCount) setPlaying(false)
      else setStep(step + 1)
    }, 550)
    return () => window.clearTimeout(timer)
  }, [frameCount, playing, step])

  return <section className="aui-panel aui-stack aui-review" aria-label="Run tree">
    <RunBranches nodes={runs} active={playing ? current : undefined} />
    {replay && frameCount ? <div className="aui-row aui-wrap">
      {playing ? <Button variant="outline" type="button" onClick={() => { setPlaying(false); setStep(undefined) }}>Stop replay</Button>
        : <Button variant="outline" type="button" onClick={() => { setStep(0); setPlaying(true) }}>Replay trace</Button>}
      <p role="status">{current ? playing ? `Step ${step! + 1} of ${frameCount}: ${current.title}` : 'Trace replay complete.' : ''}</p>
    </div> : null}
  </section>
}

type FileDiffProps = DiffFile | {
  files: readonly DiffFile[]
  accepted?: readonly string[]
  onAccept?: (path: string) => void
}
const diffPrefixes = { same: ' ', added: '+', removed: '-' }

function DiffPanel({ file, changesOnly, initialOpen, accepted, onAccept }: {
  file: DiffFile; changesOnly: boolean; initialOpen: boolean; accepted?: boolean; onAccept?: (path: string) => void
}) {
  const id = useId()
  const [open, setOpen] = useState(initialOpen)
  const [copyStatus, setCopyStatus] = useState('')
  const added = file.lines.filter(line => line.type === 'added').length
  const removed = file.lines.filter(line => line.type === 'removed').length
  const beforeStart = file.startBefore ?? 1
  const afterStart = file.startAfter ?? 1
  let oldLine = beforeStart
  let newLine = afterStart
  const numbered = file.patch ? file.lines : file.lines.map(line => ({
    ...line,
    before: line.type === 'added' ? undefined : oldLine++,
    after: line.type === 'removed' ? undefined : newLine++,
  }))
  let pendingHunk: string | undefined
  const visible = numbered.flatMap(line => {
    if (line.hunk) pendingHunk = line.hunk
    if (changesOnly && line.type === 'same') return []
    const row = { ...line, hunk: pendingHunk }
    pendingHunk = undefined
    return [row]
  })

  async function copy() {
    const patch = filePatch(file)
    try {
      await navigator.clipboard.writeText(patch)
      setCopyStatus('Diff copied.')
    } catch {
      setCopyStatus('Clipboard unavailable.')
    }
  }

  return <article className="aui-panel aui-stack aui-diff-file" aria-label={file.path}>
    <div className="aui-row aui-between aui-wrap">
      <Button variant="outline" type="button" className="aui-diff-file-name" aria-controls={id} aria-expanded={open} onClick={() => setOpen(value => !value)}>
        <span aria-hidden="true">{open ? '▾' : '▸'}</span> {file.path}
      </Button>
      <div className="aui-row aui-wrap">
        <small aria-label={`${added} added, ${removed} removed`}><span className="aui-diff-add">+{added}</span> <span className="aui-diff-remove">−{removed}</span></small>
        {onAccept && <Button size="sm" variant="outline" aria-pressed={accepted} aria-label={'Accept ' + file.path}
          onClick={() => onAccept(file.path)}>{accepted ? 'Accepted' : 'Accept'}</Button>}
        <Button variant="outline" type="button" aria-label={`Copy diff for ${file.path}`} onClick={copy} disabled={!file.lines.length}>Copy diff</Button>
      </div>
    </div>
    <div id={id} hidden={!open}>
      {visible.length ? <pre className="aui-code aui-diff-code" aria-label={`Diff lines for ${file.path}`} tabIndex={0}><code>
        {visible.map(line => <Fragment key={line.id}>{line.hunk && <span className="aui-diff-hunk">{line.hunk}</span>}
          <span data-change={line.type}>
          <span className="aui-diff-num" aria-hidden="true">{line.before}</span>
          <span className="aui-diff-num" aria-hidden="true">{line.after}</span>
          <span className="aui-diff-mark">{diffPrefixes[line.type]}</span><span>{line.text}</span>
        </span></Fragment>)}
      </code></pre> : <p>No changed lines.</p>}
    </div>
    <p className="aui-copy-status" role="status">{copyStatus}</p>
  </article>
}

export function FileDiff(props: FileDiffProps) {
  const [changesOnly, setChangesOnly] = useState(false)
  const files = 'files' in props ? props.files : [props]
  return <section className="aui-stack aui-review" aria-label="File diff">
    <div className="aui-row aui-between aui-wrap">
      <strong>{files.length} {files.length === 1 ? 'file' : 'files'} in review</strong>
      <label className="aui-toggle"><input type="checkbox" checked={changesOnly} onChange={event => setChangesOnly(event.currentTarget.checked)} />Changes only</label>
    </div>
    {files.map((file, index) => <DiffPanel file={file} key={file.path} changesOnly={changesOnly} initialOpen={index < 2}
      accepted={'files' in props && props.accepted?.includes(file.path)} onAccept={'files' in props ? props.onAccept : undefined} />)}
    {!files.length ? <p>No files in this review.</p> : null}
  </section>
}

export interface TestCaseResult {
  id: string
  name: string
  status: 'passed' | 'failed' | 'skipped'
  durationMs?: number
  details?: ReactNode
  suite?: string
  location?: string
  expected?: string
  actual?: string
}

function resultCounts(results: readonly TestCaseResult[]) {
  const counts = { passed: 0, failed: 0, skipped: 0 }
  results.forEach(item => counts[item.status]++)
  return `${counts.passed} passed · ${counts.failed} failed · ${counts.skipped} skipped`
}

export function TestRunResult({ results, onRerun }: {
  results: readonly TestCaseResult[]
  onRerun?: (ids: readonly string[]) => void | Promise<void>
}) {
  const [failedOnly, setFailedOnly] = useState(false)
  const [running, setRunning] = useState(false)
  const [message, setMessage] = useState('')
  const visible = failedOnly ? results.filter(item => item.status === 'failed') : results
  const suites = new Map<string, TestCaseResult[]>()
  for (const result of visible) {
    const suite = result.suite || 'Test suite'
    const items = suites.get(suite) ?? []
    items.push(result)
    suites.set(suite, items)
  }
  const failed = results.filter(item => item.status === 'failed')

  async function rerun(ids: readonly string[]) {
    if (!onRerun || running) return
    setRunning(true)
    setMessage('Running checks…')
    try {
      await onRerun(ids)
      setMessage('Rerun complete.')
    } catch {
      setMessage('Rerun could not finish.')
    } finally {
      setRunning(false)
    }
  }

  return <section className="aui-stack aui-review" aria-label="Test results">
    <div className="aui-row aui-between aui-wrap">
      <strong>{resultCounts(results)}</strong>
      <label className="aui-toggle"><input type="checkbox" checked={failedOnly} onChange={event => setFailedOnly(event.currentTarget.checked)} />Failures only</label>
    </div>
    {onRerun ? <div className="aui-row aui-wrap">
      <Button variant="outline" type="button" disabled={running || !failed.length} onClick={() => rerun(failed.map(item => item.id))}>Rerun failed</Button>
      <p className="aui-copy-status" role="status">{message}</p>
    </div> : null}
    {[...suites].map(([suite, items]) => <article className="aui-panel aui-stack" key={suite} aria-label={suite}>
      <div className="aui-row aui-between aui-wrap"><strong>{suite}</strong><small>{resultCounts(items)}</small></div>
      {items.map(result => <details className="aui-details aui-test-case" key={result.id} open={result.status === 'failed' ? true : undefined}>
        <summary>{result.name} <span className="aui-status" data-state={result.status}>{result.status}</span></summary>
        <div className="aui-stack">
          {result.location || result.durationMs !== undefined ? <small className="aui-test-location">{[result.location, result.durationMs === undefined ? undefined : `${result.durationMs} ms`].filter(Boolean).join(' · ')}</small> : null}
          {result.expected !== undefined || result.actual !== undefined ? <dl className="aui-test-assertion">
            {result.expected !== undefined ? <div data-assertion="expected"><dt>Expected</dt><dd><pre>{result.expected}</pre></dd></div> : null}
            {result.actual !== undefined ? <div data-assertion="actual"><dt>Actual</dt><dd><pre>{result.actual}</pre></dd></div> : null}
          </dl> : result.details ?? 'No additional output.'}
          {(result.expected !== undefined || result.actual !== undefined) && result.details ? result.details : null}
          {onRerun && result.status === 'failed' ? <Button variant="outline" type="button" aria-label={`Rerun ${result.name}`} disabled={running} onClick={() => rerun([result.id])}>Rerun case</Button> : null}
        </div>
      </details>)}
    </article>)}
    {visible.length ? null : <p>No test results in this view.</p>}
  </section>
}
