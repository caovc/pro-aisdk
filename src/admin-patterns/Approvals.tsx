import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Textarea } from '../ui/textarea'
import { useEffect, useState } from 'react'
import { Panel, Row, Tabs, entry } from './ui'

const gates: Record<string, { prompt: string; options: string[] }> = {
  Questions: {
    prompt: 'How should the next proof be reviewed?',
    options: ['Read only', 'Suggest edits', 'Ask the editor'],
  },
  Plugin: {
    prompt: 'Connect the sample catalog lookup?',
    options: ['Allow this run', 'Leave disconnected'],
  },
  Plan: {
    prompt: 'Review the catalog, draft notes and request sign-off?',
    options: ['Approve steps', 'Return for revision'],
  },
  Permission: {
    prompt: 'Allow the agent to update its studio note?',
    options: ['Allow once', 'Keep read-only'],
  },
  Evaluation: {
    prompt: 'Release the draft with a sample score of 82/100?',
    options: ['Accept draft', 'Request changes'],
  },
  Secret: {
    prompt: 'Allow the fixture to reference its demo connection?',
    options: ['Use sample connection', 'Skip connection'],
  },
  Handoff: {
    prompt: 'Who should review the final proof?',
    options: ['Desk agent', 'Archive agent', 'Studio editor'],
  },
  Schedule: {
    prompt: 'When should this sample task run?',
    options: ['Next working day', 'Next week', 'Keep manual'],
  },
}
export function AgentGate() {
  const [mode, setMode] = useState('Questions'),
    [choice, setChoice] = useState(''),
    [log, setLog] = useState<Record<string, string>>({})
  return (
    <Panel title="Agent gate">
      <Tabs
        label="Gate type"
        values={Object.keys(gates)}
        value={mode}
        onChange={(v) => {
          setMode(v)
          setChoice('')
        }}
      />
      <small>{mode}</small>
      <h4>{gates[mode].prompt}</h4>
      {gates[mode].options.map((x) => (
        <Button variant="ghost"
          key={x}
          className="adm-list-button"
          aria-pressed={choice === x}
          onClick={() => setChoice(x)}
        >
          {x}
        </Button>
      ))}
      <div className="adm-line">
        <Button variant="outline" disabled={!choice} onClick={() => setLog({ ...log, [mode]: choice })}>
          Record decision
        </Button>
        <Button variant="outline" onClick={() => setLog({ ...log, [mode]: 'Skipped' })}>Skip gate</Button>
      </div>
      {log[mode] && (
        <output>
          {mode} · {log[mode]}
        </output>
      )}
    </Panel>
  )
}
export function GenerativeForm() {
  const [scene, setScene] = useState('Workshop transfer'),
    [customer, setCustomer] = useState('Avery'),
    [ref, setRef] = useState('WK-021'),
    [items, setItems] = useState(1),
    [reason, setReason] = useState('Move to the morning session'),
    [email, setEmail] = useState(true),
    [receipt, setReceipt] = useState('')
  const [filling, setFilling] = useState(false)
  function extract(v: string) {
    setScene(v)
    setCustomer('')
    setRef('')
    setReason('')
    setItems(0)
    setReceipt('')
    setFilling(true)
  }
  useEffect(() => {
    if (!filling) return
    const isTransfer = scene === 'Workshop transfer'
    const tasks = [
      setTimeout(() => setCustomer(isTransfer ? 'Avery' : 'Noor'), 100),
      setTimeout(() => setRef(isTransfer ? 'WK-021' : 'PR-044'), 220),
      setTimeout(() => {
        setItems(isTransfer ? 1 : 3)
        setReason(isTransfer ? 'Move to the morning session' : 'Collect three new proof sheets')
        setFilling(false)
      }, 340),
    ]
    return () => tasks.forEach(clearTimeout)
  }, [scene, filling])
  return (
    <Panel title="Request form">
      <Tabs values={['Workshop transfer', 'Proof replacement']} value={scene} onChange={extract} />
      <blockquote>
        {scene === 'Workshop transfer'
          ? 'Avery needs to transfer one workshop place to the morning studio.'
          : 'Noor requested three fresh proof sheets for the print room.'}
      </blockquote>
      <form
        className="adm-stack"
        aria-busy={filling}
        onSubmit={(e) => {
          e.preventDefault()
          setReceipt(
            customer.trim() +
              ' · ' +
              ref.trim() +
              ' · ' +
              items +
              ' item(s) · ' +
              (email ? 'reply requested' : 'no reply'),
          )
        }}
      >
        <div className="adm-columns">
          <label>
            Contact
            <Input
              disabled={filling}
              required
              value={customer}
              onChange={(e) => {
                setCustomer(e.target.value)
                setReceipt('')
              }}
            />
          </label>
          <label>
            Reference
            <Input
              disabled={filling}
              required
              value={ref}
              onChange={(e) => {
                setRef(e.target.value)
                setReceipt('')
              }}
            />
          </label>
        </div>
        <label>
          Items
          <Input
            type="number"
            min={1}
            max={20}
            disabled={filling}
            required
            value={items || ''}
            onChange={(e) => {
              setItems(+e.target.value)
              setReceipt('')
            }}
          />
        </label>
        <label>
          Request note
          <Textarea
            disabled={filling}
            required
            value={reason}
            onChange={(e) => {
              setReason(e.target.value)
              setReceipt('')
            }}
          />
        </label>
        <label>
          <input
            type="checkbox"
            checked={email}
            onChange={(e) => {
              setEmail(e.target.checked)
              setReceipt('')
            }}
          />{' '}
          Include a reply request
        </label>
        <Button type="submit"
          disabled={filling || !customer.trim() || !ref.trim() || !reason.trim() || items < 1 || items > 20}
        >
          Record request
        </Button>
      </form>
      {receipt && <output>{receipt}</output>}
    </Panel>
  )
}
const cautions: Record<string, { heading: string; line: string; detail: string }> = {
  Instructions: {
    heading: 'Source instruction held',
    line: 'A source note tried to change the review task.',
    detail: 'The local reader separated the note from the assigned checklist.',
  },
  Privacy: {
    heading: 'Private field withheld',
    line: 'The draft included a private roster field.',
    detail: 'The fixture replaced the personal contact line with a role label.',
  },
  Policy: {
    heading: 'Publication paused',
    line: 'The draft requires an editor before release.',
    detail: 'The studio publication policy requires a sign-off on source quotes.',
  },
}
export function GuardrailNotice() {
  const [kind, setKind] = useState('Instructions'),
    [status, setStatus] = useState('Held')
  return (
    <Panel title="Guardrail notice">
      <Tabs
        values={Object.keys(cautions)}
        value={kind}
        onChange={(v) => {
          setKind(v)
          setStatus('Held')
        }}
      />
      <Row left={<strong>{cautions[kind].heading}</strong>} right={kind} />
      <p>{cautions[kind].line}</p>
      <details>
        <summary>Review the finding</summary>
        <p>{cautions[kind].detail}</p>
      </details>
      {status === 'Held' ? (
        <div className="adm-line">
          <Button variant="outline" onClick={() => setStatus('Review requested')}>Request local review</Button>
          <Button variant="outline" onClick={() => setStatus('Confirm override')}>Review exception</Button>
        </div>
      ) : status === 'Confirm override' ? (
        <>
          <p>Record an exception for this fixture?</p>
          <div className="adm-line">
            <Button variant="outline" onClick={() => setStatus('Exception recorded')}>Confirm exception</Button>
            <Button variant="outline" onClick={() => setStatus('Held')}>Keep held</Button>
          </div>
        </>
      ) : (
        <output>{status}</output>
      )}
    </Panel>
  )
}
const initialSteps = [
  'Inspect source list',
  'Draft a proof sheet',
  'Review margin notes',
  'Prepare a sign-off note',
]
export function AgentPlan() {
  const [steps, setSteps] = useState(initialSteps),
    [phase, setPhase] = useState('Review'),
    [index, setIndex] = useState(0),
    [failure, setFailure] = useState(true),
    [add, setAdd] = useState('')
  const editable = phase === 'Review'
  function advance() {
    if (index === 1 && failure) {
      setFailure(false)
      setPhase('Paused')
      return
    }
    const next = index + 1
    setIndex(next)
    if (next === steps.length) setPhase('Finished')
  }
  return (
    <Panel
      title="Review plan"
      aside={
        <small>
          {phase} · {index}/{steps.length}
        </small>
      }
    >
      {steps.map((s, i) => (
        <Row
          key={i}
          left={
            editable ? (
              <Input
                aria-label={'Step ' + (i + 1)}
                value={s}
                onChange={(e) => setSteps(steps.map((x, j) => (i === j ? e.target.value : x)))}
              />
            ) : (
              s
            )
          }
          right={
            <small>
              {i < index
                ? 'Complete'
                : i === index
                  ? phase === 'Paused'
                    ? 'Needs retry'
                    : editable
                      ? 'Planned'
                      : 'Current'
                  : 'Pending'}
            </small>
          }
        />
      ))}
      {editable ? (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (add.trim()) {
                setSteps([...steps, add.trim()])
                setAdd('')
              }
            }}
          >
            <label>
              Add a step
              <Input value={add} onChange={(e) => setAdd(e.target.value)} />
            </label>
            <Button type="submit" disabled={!add.trim()}>Add step</Button>
          </form>
          <Button variant="outline" disabled={steps.some((s) => !s.trim())} onClick={() => setPhase('Running')}>
            Approve plan
          </Button>
        </>
      ) : phase === 'Running' ? (
        <Button variant="outline" onClick={advance}>Run next step</Button>
      ) : phase === 'Paused' ? (
        <>
          <p>Sample interruption while preparing the proof sheet.</p>
          <Button variant="outline" onClick={() => setPhase('Running')}>Resume failed step</Button>
        </>
      ) : (
        <>
          <output>All {steps.length} steps completed.</output>
          <Button variant="outline"
            onClick={() => {
              setPhase('Review')
              setIndex(0)
              setFailure(true)
            }}
          >
            Edit again
          </Button>
        </>
      )}
    </Panel>
  )
}
const questions = [
  { prompt: 'Who signs off a printed proof?', options: ['Editor', 'Print lead', 'No sign-off'] },
  { prompt: 'Which checks should run?', options: ['References', 'Spelling', 'Page order'] },
  { prompt: 'What should the handoff note say?', options: [] },
]
export function CursorQuestionsPanel() {
  const [index, setIndex] = useState(0),
    [answers, setAnswers] = useState<string[][]>([[], [], []])
  const q = questions[index]
  function select(value: string) {
    setAnswers(
      answers.map((a, i) =>
        i !== index
          ? a
          : index === 1
            ? a.includes(value)
              ? a.filter((x) => x !== value)
              : [...a, value]
            : [value],
      ),
    )
  }
  return (
    <Panel
      title="Questions"
      aside={
        <small>
          {Math.min(index + 1, questions.length)} of {questions.length}
        </small>
      }
    >
      {q ? (
        <div
          className="adm-stack"
          onKeyDown={(e) => {
            if ((e.target as HTMLElement).matches('input,textarea')) return
            const n = Number(e.key)
            if (Number.isInteger(n) && n >= 1 && n <= q.options.length) {
              e.preventDefault()
              select(q.options[n - 1])
            }
          }}
        >
          <h4>{q.prompt}</h4>
          {q.options.map((o, i) => (
            <Button variant="ghost"
              key={o}
              className="adm-list-button"
              aria-pressed={answers[index].includes(o)}
              onClick={() => select(o)}
            >
              {i + 1} · {o}
            </Button>
          ))}
          {!q.options.length && (
            <label>
              Handoff note
              <Textarea value={answers[index][0] || ''} onChange={(e) => select(e.target.value)} />
            </label>
          )}
          <div className="adm-line">
            <Button variant="outline" onClick={() => setIndex(questions.length)}>Skip remaining</Button>
            <Button variant="outline" disabled={!index} onClick={() => setIndex(index - 1)}>
              Back
            </Button>
            <Button variant="outline" disabled={!answers[index].some((s) => s.trim())} onClick={() => setIndex(index + 1)}>
              {index === 2 ? 'Finish' : 'Next'}
            </Button>
          </div>
        </div>
      ) : (
        <>
          <h4>Handoff answers</h4>
          {questions.map((x, i) => (
            <Row key={x.prompt} left={x.prompt} right={answers[i].join(', ') || 'Skipped'} />
          ))}
          <Button variant="outline" onClick={() => setIndex(0)}>Review answers</Button>
        </>
      )}
    </Panel>
  )
}
export const approvalEntries = [
  entry(
    'agent-gate',
    'Agent gate',
    'Record different human decisions across eight local gate types.',
    'AgentGate',
    AgentGate,
  ),
  entry(
    'generative-form',
    'Generative form',
    'Review extracted fields, correct quantities and submit a local request.',
    'GenerativeForm',
    GenerativeForm,
  ),
  entry(
    'guardrail-notice',
    'Guardrail notice',
    'Inspect why an action paused, request review or confirm a local exception.',
    'GuardrailNotice',
    GuardrailNotice,
  ),
  entry(
    'agent-plan',
    'Agent plan',
    'Edit a plan before approval and resume its interrupted sample run.',
    'AgentPlan',
    AgentPlan,
  ),
  entry(
    'cursor-questions-panel',
    'Questions panel',
    'Navigate single-choice, multiple-choice and free-text questions.',
    'CursorQuestionsPanel',
    CursorQuestionsPanel,
  ),
]
