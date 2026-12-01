import { useEffect, useRef, useState } from 'react'
import { PromptInput } from './conversation'
import { ComposerMenu, ContextPicker, MessageQueue, ModeSwitcher, PromptEnhancer } from './composer-tools'
import type { QueuedPrompt } from './composer-tools'

const mentionChoices = [
  { id: 'brief', label: 'Project brief', description: 'File · product planning', insert: '@project-brief' },
  { id: 'lena', label: 'Lena Ito', description: 'Person · project owner', insert: '@lena-ito' },
  { id: 'tracker', label: 'Issue tracker', description: 'Tool · workspace tickets', insert: '@issue-tracker' },
]
const commandChoices = [
  { id: 'summarize', label: 'Summarize', description: 'Usage: /summarize <document>', insert: '/summarize' },
  { id: 'checklist', label: 'Checklist', description: 'Usage: /checklist <milestone>', insert: '/checklist' },
  { id: 'compare', label: 'Compare', description: 'Usage: /compare <first> <second>', insert: '/compare' },
]
const agentChoices = [
  { id: 'research', label: 'Researcher', description: 'Available · searches project sources', insert: '@researcher' },
  { id: 'editor', label: 'Editor', description: 'Busy · drafting the weekly digest', insert: '@editor', unavailable: true },
  { id: 'planner', label: 'Planner', description: 'Available · decomposes a project into tasks', insert: '@planner' },
]
const contextItems = [
  { id: 'brief', label: 'Product brief', type: 'Document', tokens: 1700 },
  { id: 'notes', label: 'Interview notes', type: 'Document', tokens: 5700 },
  { id: 'issues', label: 'Open issues', type: 'Page', tokens: 3400 },
]
const workModes = [
  { id: 'explain', label: 'Explain', description: 'Answer from the conversation and included context.', capabilities: ['Read context'] },
  { id: 'research', label: 'Research', description: 'Look up linked sources and return references.', capabilities: ['Read context', 'Search sources'] },
  { id: 'review', label: 'Review', description: 'Draft proposed changes for human review.', capabilities: ['Read context', 'Search sources', 'Propose changes'] },
]

export function MentionDemo() { return <ComposerMenu choices={mentionChoices} trigger="@" label="Mention workspace context" initial="Review @" /> }
export function SlashCommandDemo() { return <ComposerMenu choices={commandChoices} trigger="/" label="Run a prompt command" initial="/" /> }
export function AgentMentionDemo() { return <ComposerMenu choices={agentChoices} trigger="@" label="Choose a teammate" initial="Ask @" /> }
export function PromptEnhancerDemo() {
  return <PromptEnhancer initial="Help me summarize the launch feedback." enhance={(draft) => (
    `Task: ${draft}\n\nContext: use the launch feedback provided in the conversation.\nDeliverable: list three insights and two next actions.\nCheck: cite the feedback behind each insight.`
  )} />
}

export function ContextPickerDemo() {
  const [selected, setSelected] = useState(['brief'])
  return <ContextPicker items={contextItems} selected={selected} onChange={setSelected} tokenLimit={8000} />
}

export function ModeDemo() {
  const [mode, setMode] = useState('explain')
  return <ModeSwitcher modes={workModes} value={mode} onChange={setMode} />
}

export function QueueDemo() {
  const [items, setItems] = useState<QueuedPrompt[]>([
    { id: '1', content: 'Extract the next actions' },
    { id: '2', content: 'Write a one-paragraph summary' },
  ])
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const sequence = useRef(2)
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (timeout.current) clearTimeout(timeout.current)
  }, [])

  function dispatch() {
    const next = items[0]
    if (!next || busy) return
    setItems((previous) => previous.slice(1))
    setBusy(true)
    setStatus(`Processing “${next.content}”.`)
    timeout.current = setTimeout(() => {
      setBusy(false)
      setStatus(`Finished “${next.content}” in the local demo.`)
      timeout.current = null
    }, 1000)
  }

  return (
    <div className="aui-stack">
      <PromptInput label="Queue a follow-up" onSubmit={(content) => {
        sequence.current += 1
        const id = String(sequence.current)
        setItems((previous) => [...previous, { id, content }])
      }} />
      <MessageQueue
        items={items} busy={busy} onDispatch={dispatch}
        onRemove={(id) => setItems((previous) => previous.filter((item) => item.id !== id))}
        onMove={(id, offset) => setItems((previous) => {
          const from = previous.findIndex((item) => item.id === id)
          const to = from + offset
          if (from === -1 || to < 0 || to >= previous.length) return previous
          const next = [...previous]
          const [item] = next.splice(from, 1)
          next.splice(to, 0, item)
          return next
        })}
      />
      <p role="status">{status}</p>
    </div>
  )
}

