import { useEffect, useRef, useState } from 'react'
import { CitedAnswer, CodeSnippet, MessageBranches, ModelComparison, ReplyRecovery, ReportOutput } from './answers'
import type { AnswerPart, OutputReport } from './answers'
import { MessageThread, ModelPicker, PromptSuggestions } from './conversation'
import type { MessageData } from './conversation'

const answer: AnswerPart[] = [
  { id: 'a', text: 'The conversation interface accepts typed messages that can carry tool output.', source: {
    id: 'chat', title: 'AI SDK UI chat guide', href: 'https://ai-sdk.dev/docs/ai-sdk-ui/chatbot',
    excerpt: 'Use the UI guide to find message types, state hooks, and common rendering patterns.',
  } },
  { id: 'b', text: 'A tool should describe its inputs and what kind of operation it performs.', source: {
    id: 'tools', title: 'AI SDK Core tool guide', href: 'https://ai-sdk.dev/docs/ai-sdk-core/tools-and-tool-calling',
    excerpt: 'The tool guide describes schemas, execution, and tool-call lifecycle in SDK calls.',
  } },
]
const branches = [
  { id: '1', label: 'Brief version', content: 'Review the list of open changes with the release owner.' },
  { id: '2', label: 'Detailed version', content: 'Ask the release owner to tag each open change as a blocker, a follow-up, or ready to release.' },
  { id: '3', label: 'Checklist version', content: <ol className="aui-ordered-list"><li>Identify blockers.</li><li>Assign follow-ups.</li><li>Confirm release changes.</li></ol> },
]
const sampleCode = 'export function formatBudget(used: number, limit: number) {\n  if (limit === 0) return "No budget";\n  const percent = Math.round(100 * used / limit);\n  return percent + "% used";\n}'
const reasons = ['Incorrect information', 'Inappropriate output', 'Exposed sensitive information', 'Other']
const comparison = [
  { id: 'swift', model: 'Swift', response: 'Schedule a short review and assign an owner to each open action.', timeMs: 310 },
  { id: 'focus', model: 'Focus', response: 'Collect the remaining questions first, then invite only decision-makers to a focused review.', timeMs: 970 },
]
const models = [
  { id: 'swift', name: 'Swift', description: 'Available · optimized for quick responses.' },
  { id: 'focus', name: 'Focus', description: 'Available · suited for longer analysis.' },
]
const followUps = ['Give me a worked example', 'Make this a checklist', 'List possible risks']

export function AnswerDemo() { return <CitedAnswer parts={answer} /> }
export function CodeDemo() { return <CodeSnippet code={sampleCode} language="TypeScript" /> }

export function BranchesDemo() {
  const [id, setId] = useState('1')
  return <MessageBranches branches={branches} selected={id} onSelect={setId} />
}

export function RecoveryDemo() {
  const [state, setState] = useState<'stopped' | 'running' | 'done'>('stopped')
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => {
    if (timeout.current) clearTimeout(timeout.current)
  }, [])

  const draft = 'Before the rollout, confirm the destination, backup plan, and the people who can approve changes.'
  if (state === 'done') {
    return <div className="aui-panel aui-stack">
      <p>{draft} Then hold a dry run on a representative dataset.</p>
      <button type="button" onClick={() => setState('stopped')}>Reset demonstration</button>
    </div>
  }

  return <ReplyRecovery
    draft={<p>{draft}</p>} title={state === 'running' ? 'Continuing reply' : 'Reply paused'}
    explanation="The partial reply is still available."
    pending={state === 'running'}
    onResume={() => {
      setState('running')
      timeout.current = setTimeout(() => {
        setState('done')
        timeout.current = null
      }, 650)
    }}
  />
}

export function UnavailableDemo() {
  const [model, setModel] = useState('swift')
  const [status, setStatus] = useState('')
  return <div className="aui-stack">
    <ModelPicker models={models} selected={model} onChange={setModel} />
    <ReplyRecovery
      title="Current model is busy" explanation="Choose an available fallback to continue in this local demo."
      pending={false} resumeLabel="Use selected model"
      onResume={() => setStatus(`Switched to ${models.find((item) => item.id === model)?.name ?? 'the selected model'}.`)}
    />
    <p role="status">{status}</p>
  </div>
}

export function ReportDemo() {
  const [report, setReport] = useState<OutputReport>()
  return <div className="aui-stack">
    <p className="aui-panel">The answer cites a meeting summary that the project archive cannot locate.</p>
    <ReportOutput reasons={reasons} onSubmit={setReport} />
    {report ? <p role="status">Local report received · {report.reason}{report.notes ? ` · ${report.notes}` : ''}</p> : null}
  </div>
}

export function CompareDemo() {
  const [choice, setChoice] = useState<string>()
  return <div className="aui-stack">
    <p>Prompt: How should I run the release review?</p>
    <ModelComparison results={comparison} selected={choice} onSelect={setChoice} />
    {choice ? <p role="status">Preferred response recorded.</p> : null}
  </div>
}

export function FollowUpDemo() {
  const [messages, setMessages] = useState<MessageData[]>([
    { id: 'answer', role: 'assistant', content: 'A release brief usually includes the customer impact, validation steps, and rollback criteria.' },
  ])
  const sequence = useRef(0)
  return (
    <div className="aui-stack">
      <MessageThread messages={messages} />
      <PromptSuggestions prompts={followUps} onSelect={(content) => {
        sequence.current += 1
        const id = String(sequence.current)
        setMessages((previous) => [...previous, { id, role: 'user', content }])
      }} />
    </div>
  )
}
