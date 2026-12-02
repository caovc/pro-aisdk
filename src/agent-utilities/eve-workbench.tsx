import { Button } from '../ui/button'
import { useEffect, useRef, useState } from 'react'
import './eve-workbench.css'

type ListItem = { name: string; description: string; excerpt?: string }

export type VerificationCheck = {
  label: string
  passed: boolean
  detail?: string
}

export type VerificationSpec = {
  description: string
  listTitle: string
  items: readonly ListItem[]
  command: string
  checks: readonly string[]
  verify: (signal: AbortSignal) => Promise<VerificationCheck[]> | VerificationCheck[]
}

export function VerificationWorkbench({ spec }: { spec: VerificationSpec }) {
  const [running, setRunning] = useState(false)
  const [result, setResult] = useState<VerificationCheck[] | null>(null)
  const runController = useRef<AbortController | null>(null)
  useEffect(() => () => runController.current?.abort(), [])

  async function runSample() {
    if (runController.current) return
    const controller = new AbortController()
    runController.current = controller
    setRunning(true)
    setResult(null)
    try {
      const checks = await spec.verify(controller.signal)
      if (!controller.signal.aborted) setResult(checks)
    } catch {
      if (!controller.signal.aborted) setResult([{ label: 'The sample could not complete', passed: false }])
    } finally {
      if (!controller.signal.aborted) {
        runController.current = null
        setRunning(false)
      }
    }
  }

  const passed = result?.filter(check => check.passed).length ?? 0
  const status = running ? 'Running in this browser…' : result
    ? passed + ' of ' + result.length + ' checks passed'
    : spec.checks.length + ' checks ready'

  return <div className="au-verification">
    <p>{spec.description}</p>
    <small className="au-verification-runtime"><span aria-hidden="true" /> Runs locally in your browser</small>
    <div className="au-verification-grid">
      <div>
        <h4>{spec.listTitle}</h4>
        <ul className="au-verification-items">
          {spec.items.map(item => <li key={item.name}>
            {item.excerpt ? <details>
              <summary><code>{item.name}</code></summary>
              <pre>{item.excerpt}</pre>
            </details> : <strong>{item.name}</strong>}
            <p>{item.description}</p>
          </li>)}
        </ul>
      </div>
      <section className="au-terminal" aria-label="Verification terminal">
        <header>
          <h4>Verification</h4>
          <Button variant="outline" type="button" onClick={() => void runSample()} disabled={running}>Run sample</Button>
        </header>
        <div className="au-terminal-display" aria-busy={running}>
          <code className="au-terminal-command">&gt; {spec.command}</code>
          <ul>
            {result ? result.map(check => <li key={check.label} data-passed={check.passed}>
              <span className="au-terminal-mark">{check.passed ? '✓' : '×'}</span>
              <span>{check.label}{check.detail && <span className="au-terminal-detail">{check.detail}</span>}</span>
            </li>) : spec.checks.map(check => <li key={check}><span className="au-terminal-mark">·</span><span>{check}</span></li>)}
          </ul>
          <small role="status">{status}</small>
        </div>
      </section>
    </div>
  </div>
}
