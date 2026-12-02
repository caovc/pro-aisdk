import { LiveContext } from './live-context'
import { KnowledgeSources } from './knowledge-sources'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs'
import { Button } from '../ui/button'
import { Card } from '../ui/card'
import { Textarea } from '../ui/textarea'
import { Badge } from '../ui/badge'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import {
  AttachmentPicker, MessageThread, ModelPicker, PromptInput, ReasoningDisclosure,
  TokenMeter, ToolTimeline,
} from './conversation'
import type { Citation, MessageData, ModelOption, ToolCall } from './conversation'
import './conversation-workbench.css'

const checks = [
  { name: 'Import validation', passed: 24, total: 24 },
  { name: 'Duplicate handling', passed: 7, total: 9 },
  { name: 'Keyboard navigation', passed: 16, total: 16 },
] as const

const modelOptions: ModelOption[] = [
  { id: 'swift', name: 'Swift', description: 'Fast responses for sorting, summarization, and short follow-ups.', context: '32k', price: '$0.30 / 1M input', capabilities: ['Text', 'Tools'] },
  { id: 'focus', name: 'Focus', description: 'Extra analysis time for multi-step questions and long source material.', context: '128k', price: '$1.80 / 1M input', capabilities: ['Text', 'Files', 'Tools'] },
  { id: 'vista', name: 'Vista', description: 'Works with screenshots and image inputs alongside text.', context: '64k', price: '$0.90 / 1M input', capabilities: ['Text', 'Vision', 'Files'] },
  { id: 'atlas', name: 'Atlas', description: 'A larger context budget for comparing several long documents.', context: '256k', price: '$3.20 / 1M input', capabilities: ['Text', 'Files', 'Tools', 'Search'] },
]

const workSteps: ToolCall[] = [
  { id: 'plan', name: 'Scope the request', status: 'finished', result: 'Identify the audience and the required decision.' },
  { id: 'search', name: 'Find the release checklist', status: 'finished', result: 'Read the checklist and the latest validation summary.' },
  { id: 'draft', name: 'Prepare the next steps', status: 'finished', result: 'Keep the duplicate-row checks visible as the remaining blocker.' },
]

const sources: Citation[] = [
  { id: 'streaming', title: 'AI SDK conversation guide', excerpt: 'The SDK UI guide documents structured messages and tools for interactive conversations.', href: 'https://ai-sdk.dev/docs/ai-sdk-ui/chatbot' },
  { id: 'tools', title: 'AI SDK tool calls', excerpt: 'Tool invocations can provide typed inputs and produce outputs bound to each call.', href: 'https://ai-sdk.dev/docs/ai-sdk-core/tools-and-tool-calling' },
]

function ReleaseCheckTable() {
  return <div role="region" tabIndex={0} aria-label="Release checks" className="fw-thread-table">
    <table>
      <thead><tr><th scope="col">Check</th><th scope="col">Passed</th><th scope="col">Total</th></tr></thead>
      <tbody>{checks.map(({ name, passed, total }) => <tr key={name}><th scope="row">{name}</th><td>{passed}</td><td>{total}</td></tr>)}</tbody>
    </table>
  </div>
}

const initialThread: MessageData[] = [
  { id: 'user', role: 'user', content: 'What is still blocking the import screen release?' },
  {
    id: 'reply', role: 'assistant', content: <div className="aui-stack fw-thread-answer">
      <details><summary><span aria-hidden="true">✓</span> Checked the release log</summary><p>Read three test groups from the local import-screen checklist.</p></details>
      <p><strong>Two duplicate-handling checks are open.</strong> The remaining groups passed.</p>
      <ReleaseCheckTable />
      <p>Resolve both duplicate cases before scheduling the release.</p>
    </div>,
  },
]

export function ThreadDemo() {
  const [messages, setMessages] = useState(initialThread)
  const [draft, setDraft] = useState('')
  const sequence = useRef(0)
  const latest = useRef<HTMLDivElement>(null)
  const promptId = useId()

  function submit() {
    const prompt = draft.trim()
    if (!prompt) return
    const id = ++sequence.current
    const response = /(?:duplica|block|fail)/i.test(prompt)
      ? 'Duplicate handling passed 7 of 9 checks. Review the repeated-row and merge cases before release.'
      : /(?:pass|test|check|validat|keyboard)/i.test(prompt)
        ? 'Import validation passed 24 of 24 checks and keyboard navigation passed 16 of 16. Duplicate handling passed 7 of 9.'
        : 'The sample release log only covers validation, duplicate handling, and keyboard navigation. Ask about one of those checks.'
    setMessages((previous) => [
      ...previous,
      { id: `prompt-${id}`, role: 'user', content: prompt },
      { id: `response-${id}`, role: 'assistant', content: response },
    ])
    setDraft('')
    requestAnimationFrame(() => {
      const log = latest.current?.querySelector('[role="log"]')
      log?.scrollTo({ top: log.scrollHeight })
    })
  }

  return (
    <section className="aui-panel aui-stack fw-thread-demo" aria-label="Release check conversation">
      <div ref={latest}><MessageThread messages={messages} /></div>
      <form className="fw-thread-composer" onSubmit={(event) => { event.preventDefault(); submit() }}>
        <label htmlFor={promptId} className="aui-visually-hidden">Prompt</label>
        <Textarea id={promptId} rows={1} value={draft} placeholder="Ask about a release check…" onChange={event => setDraft(event.currentTarget.value)}
          onKeyDown={event => {
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); submit() }
          }} />
        <Button className="aui-primary" type="submit" disabled={!draft.trim()}>Send</Button>
      </form>
    </section>
  )
}

const composerSuggestions = [
  { trigger: '@', title: 'Project handbook', insert: '@handbook' },
  { trigger: '@', title: 'Interview notes', insert: '@interviews' },
  { trigger: '/', title: 'Summarize material', insert: '/summarize' },
  { trigger: '/', title: 'Draft next steps', insert: '/checklist' },
] as const

export function ComposerDemo() {
  const [prompt, setPrompt] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [sentFiles, setSentFiles] = useState<string[]>([])
  const [density, setDensity] = useState<'compact' | 'roomy'>('compact')
  const [pending, setPending] = useState(false)
  const [status, setStatus] = useState('')
  const attachmentTray = useRef<HTMLDetailsElement>(null)
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (timeout.current) clearTimeout(timeout.current)
  }, [])

  function stop() {
    if (timeout.current) clearTimeout(timeout.current)
    timeout.current = null
    setPending(false)
    setStatus('Stopped local processing.')
  }

  return (
    <div className="aui-stack aui-compose-demo">
      <p className="aui-muted">Type <kbd>@</kbd> to reference a source or <kbd>/</kbd> to insert an action.</p>
      <PromptInput
        pending={pending}
        onStop={stop}
        placeholder="Draft a task or ask a question…"
        suggestions={composerSuggestions}
        density={density}
        tools={(
          <details ref={attachmentTray} className="aui-composer-attachments">
            <summary>+ Attach{files.length ? ` (${files.length})` : ''}</summary>
            <Card className="aui-panel aui-stack">
              <AttachmentPicker files={files} onChange={setFiles} accept=".pdf,.txt,.md,.csv,image/*" limit={3} />
            </Card>
          </details>
        )}
        onSubmit={(value) => {
          setPrompt(value)
          setSentFiles(files.map((file) => file.name))
          setFiles([])
          if (attachmentTray.current) attachmentTray.current.open = false
          setStatus('Processing locally…')
          setPending(true)
          timeout.current = setTimeout(() => {
            timeout.current = null
            setPending(false)
            setStatus('Local prompt received.')
          }, 1600)
        }}
      />
      <div className="aui-segmented" role="group" aria-label="Composer density">
        {(['compact', 'roomy'] as const).map((variant) => (
          <Button variant="outline" key={variant} type="button" aria-pressed={density === variant} onClick={() => setDensity(variant)}>{variant}</Button>
        ))}
      </div>
      <p className="aui-demo-status" role="status">{status}</p>
      {prompt ? <output className="aui-panel aui-stack">
        <span>{prompt}</span>
        {sentFiles.length ? <small>{sentFiles.join(', ')}</small> : null}
      </output> : null}
    </div>
  )
}

const effortLevels = ['Fast', 'Balanced', 'Thorough'] as const

export function ModelPickerDemo() {
  const [selected, setSelected] = useState(modelOptions[0].id)
  const [effort, setEffort] = useState<typeof effortLevels[number]>('Balanced')
  return (
    <section className="aui-panel aui-stack fw-model-demo" aria-label="Model settings">
      <div className="aui-row aui-between aui-wrap">
        <strong>Model configuration</strong><small>Illustrative prices</small>
      </div>
      <ModelPicker models={modelOptions} selected={selected} onChange={setSelected} variant="list" />
      <div className="aui-row aui-between aui-wrap">
        <strong>Response effort</strong>
        <div className="aui-segmented" role="group" aria-label="Response effort">
          {effortLevels.map((item) => <Button variant="outline" key={item} type="button" aria-pressed={effort === item} onClick={() => setEffort(item)}>{item}</Button>)}
        </div>
      </div>
      <output className="fw-model-selection">{modelOptions.find((model) => model.id === selected)?.name} · {effort}</output>
    </section>
  )
}

const promptIdeas = [
  { text: 'Pick up yesterday’s validation review', source: 'Recent work' },
  { text: 'Summarize the decisions in the release handbook', source: 'Handbook' },
  { text: 'Find which assignments changed in the project log', source: 'Project log' },
  { text: 'Draft a release checklist', source: 'General' },
  { text: 'Turn open questions into a review agenda', source: 'General', extra: true },
  { text: 'Outline a compact status update for the team', source: 'Recent work', extra: true },
] as const
const promptSources = ['Handbook', 'Project log'] as const

export function SuggestionsDemo() {
  const [draft, setDraft] = useState('')
  const [enabled, setEnabled] = useState<string[]>([...promptSources])
  const [expanded, setExpanded] = useState(false)
  const target = useRef<HTMLTextAreaElement>(null)
  const id = useId()
  const ideas = promptIdeas.filter((idea) => (
    (!('extra' in idea) || expanded)
    && (idea.source === 'General' || idea.source === 'Recent work' || enabled.includes(idea.source))
  ))

  return (
    <section className="aui-panel aui-stack fw-starters-demo" aria-label="Starter ideas">
      <div className="aui-row aui-wrap fw-source-controls" role="group" aria-label="Available prompt sources">
        {promptSources.map((source) => (
          <Button variant="outline" key={source} type="button" aria-pressed={enabled.includes(source)} onClick={() => setEnabled((previous) => (
            previous.includes(source) ? previous.filter((item) => item !== source) : [...previous, source]
          ))}>{source}</Button>
        ))}
      </div>
      <strong>Pick a starting point</strong>
      <ul className="fw-prompt-list" aria-label="Suggested prompts">
        {ideas.map((idea) => <li key={idea.text}><Button variant="outline" type="button" onClick={() => {
          setDraft(idea.text)
          target.current?.focus({ preventScroll: true })
        }}><span>{idea.text}</span><small>{idea.source}</small></Button></li>)}
      </ul>
      <Button variant="outline" className="fw-more-prompts" type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? 'Fewer ideas' : 'More ideas'}</Button>
      <label htmlFor={id}>Draft prompt</label>
      <Textarea ref={target} id={id} value={draft} rows={2} onChange={(event) => setDraft(event.currentTarget.value)} />
    </section>
  )
}

const replayStepMs = 450

export function ReasoningDemo() {
  const [finished, setFinished] = useState(workSteps.length)
  const [playing, setPlaying] = useState(false)
  const allDone = finished === workSteps.length
  const elapsed = (finished * replayStepMs / 1000).toFixed(1)
  const visibleCalls = workSteps.map((call, index): ToolCall => index < finished ? call : {
    ...call, status: index === finished && playing ? 'running' : 'queued', result: undefined,
  })

  useEffect(() => {
    if (!playing) return
    const timer = setTimeout(() => {
      const next = finished + 1
      setFinished(next)
      if (next === workSteps.length) setPlaying(false)
    }, replayStepMs)
    return () => clearTimeout(timer)
  }, [finished, playing])

  const status = allDone ? `Completed in ${elapsed}s` : playing ? `${finished} of ${workSteps.length} steps complete` : 'Replay paused'
  return (
    <div className="aui-stack fw-reasoning-demo">
      <div className="aui-row aui-between aui-wrap">
        <Badge variant="outline" className="fw-work-badge" role="status">{status}</Badge>
        <div className="aui-row">
          {playing ? <Button variant="outline" type="button" onClick={() => setPlaying(false)}>Pause replay</Button> : null}
          <Button variant="outline" type="button" onClick={() => { setFinished(0); setPlaying(true) }}>{playing ? 'Restart replay' : 'Replay steps'}</Button>
        </div>
      </div>
      <ReasoningDisclosure title="Work timeline" initiallyOpen>
        <ToolTimeline calls={visibleCalls} />
      </ReasoningDisclosure>
    </div>
  )
}

export function SourcesDemo() {
  return <KnowledgeSources initial={sources} />
}

type AttachmentState = 'ready' | 'processing' | 'error'

interface TrayFile {
  file: File
  state: AttachmentState
  error?: string
}

const fileLimit = 6
const maxAttachmentBytes = 4 * 1024 * 1024
const previewTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/gif']

function attachmentKey(file: File) {
  return JSON.stringify([file.name, file.size, file.lastModified, file.type])
}

function initialAttachments(): TrayFile[] {
  return [
    { file: new File(['Release checklist\nKeep duplicate cases open.'], 'release-checklist.md', { type: 'text/markdown' }), state: 'ready' },
    { file: new File(['Check,Passed,Total\nValidation,24,24\nDuplicates,7,9'], 'check-results.csv', { type: 'text/csv' }), state: 'ready' },
    { file: new File(['Queued interview notes'], 'interview-notes.txt', { type: 'text/plain' }), state: 'processing' },
    { file: new File(['Sample archive'], 'capture.zip', { type: 'application/zip' }), state: 'error', error: 'Archive formats are unsupported.' },
  ]
}

function fileSize(bytes: number) {
  return bytes < 1024 ? `${bytes} B` : bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function AttachmentThumbnail({ file, ready }: { file: File; ready: boolean }) {
  const [url, setUrl] = useState('')
  const [failed, setFailed] = useState(false)
  const kind = file.name.split('.').at(-1)?.slice(0, 5).toUpperCase() || 'FILE'
  const isImage = ready && previewTypes.includes(file.type)

  useEffect(() => {
    if (!isImage) return
    const image = URL.createObjectURL(file)
    setUrl(image)
    setFailed(false)
    return () => URL.revokeObjectURL(image)
  }, [file, isImage])

  return (
    <div className="fw-attachment-thumb" data-kind={kind} aria-hidden="true">
      {isImage && url && !failed ? <img src={url} alt="" onError={() => setFailed(true)} /> : <span>{kind}</span>}
    </div>
  )
}

function AttachmentProcessing({ file, onComplete }: {
  file: File
  onComplete: (file: File, error?: string) => void
}) {
  useEffect(() => {
    let active = true
    const timer = setTimeout(async () => {
      if (file.size > maxAttachmentBytes) {
        if (active) onComplete(file, 'File exceeds the 4 MB preview limit.')
        return
      }
      if (!/\.(pdf|txt|md|csv|png|jpe?g|webp|gif)$/i.test(file.name)) {
        if (active) onComplete(file, 'File format is unsupported.')
        return
      }
      try {
        await file.arrayBuffer()
        if (active) onComplete(file)
      } catch {
        if (active) onComplete(file, 'Unable to read this local file.')
      }
    }, 750)
    return () => { active = false; clearTimeout(timer) }
  }, [file, onComplete])
  return null
}

function AttachmentTile({ entry, readOnly = false, onRemove }: {
  entry: TrayFile
  readOnly?: boolean
  onRemove: (file: File) => void
}) {
  const { file, state } = entry
  return (
    <li className="fw-attachment-tile" data-state={state}>
      <AttachmentThumbnail file={file} ready={state === 'ready'} />
      <div className="fw-attachment-meta">
        <strong>{file.name}</strong>
        <small>{state === 'ready' ? `Ready · ${fileSize(file.size)}` : state === 'processing' ? 'Processing locally' : entry.error}</small>
      </div>
      {!readOnly ? <Button variant="outline" type="button" className="aui-compact" aria-label={`Remove ${file.name}`} onClick={() => onRemove(file)}>Remove</Button> : null}
    </li>
  )
}

export function AttachmentDemo() {
  const [items, setItems] = useState(initialAttachments)
  const [view, setView] = useState<'draft' | 'sent'>('draft')
  const ready = items.filter((item) => item.state === 'ready')
  const processing = items.filter((item) => item.state === 'processing').length
  const errors = items.length - ready.length - processing
  const shown = view === 'draft' ? items : ready
  const complete = useCallback((file: File, error?: string) => {
    setItems((previous) => previous.map((item): TrayFile => item.file === file ? {
      file, state: error ? 'error' : 'ready', error,
    } : item))
  }, [])
  function remove(file: File) {
    setItems((previous) => previous.filter((item) => item.file !== file))
  }

  return (
    <Tabs className="aui-stack fw-attachments-demo" value={view} onValueChange={next => setView(next === 'sent' ? 'sent' : 'draft')}>
      {items.filter((item) => item.state === 'processing').map((item) => (
        <AttachmentProcessing key={attachmentKey(item.file)} file={item.file} onComplete={complete} />
      ))}
      <TabsList aria-label="Attachment view">
        <TabsTrigger value="draft">Draft</TabsTrigger>
        <TabsTrigger value="sent">Sent preview</TabsTrigger>
      </TabsList>
      <TabsContent value={view}>
      <Card className="aui-panel aui-stack" role="region" aria-label="Attachment tray">
        <div className="aui-row aui-between aui-wrap">
          <strong>{view === 'draft' ? 'Attachments' : 'Ready to include'}</strong>
          <small role="status">{view === 'draft' ? `${ready.length} ready · ${processing} processing · ${errors} failed` : `${ready.length} files`}</small>
        </div>
        {view === 'draft' ? <AttachmentPicker
          files={items.map((item) => item.file)}
          onChange={(next) => setItems((previous) => next.map((file): TrayFile => (
            previous.find((item) => attachmentKey(item.file) === attachmentKey(file)) ?? { file, state: 'processing' }
          )))}
          accept=".pdf,.txt,.md,.csv,.png,.jpeg,.jpg,.webp,.gif"
          limit={fileLimit}
          showFiles={false}
        /> : null}
        {shown.length ? <ul className="fw-attachment-tiles">
          {shown.map((item) => <AttachmentTile key={attachmentKey(item.file)} entry={item} readOnly={view === 'sent'} onRemove={remove} />)}
        </ul> : <small>Nothing attached.</small>}
      </Card>
      </TabsContent>
    </Tabs>
  )
}

export { FeedbackDemo } from './answer-actions-demo'

const contextLimit = 64000
const contextScenarios = [
  { id: 'new', label: 'New task', attachments: 3100, history: 1800 },
  { id: 'active', label: 'Active session', attachments: 6500, history: 15900 },
  { id: 'near', label: 'Near capacity', attachments: 11400, history: 37300 },
] as const

export function ContextDemo() {
  const [scenario, setScenario] = useState<typeof contextScenarios[number]['id'] | 'measured'>('active')
  const [attachments, setAttachments] = useState<number>(contextScenarios[1].attachments)
  const [history, setHistory] = useState<number>(contextScenarios[1].history)
  const [status, setStatus] = useState('')
  const id = useId()
  const base = 3600 + 8100 + 1800
  const remaining = Math.max(0, contextLimit - base - attachments - history)
  const guide = Math.floor(attachments * .38)
  const notes = Math.floor(attachments * .27)

  return (
    <div className="aui-stack aui-context-demo">
      <div className="aui-segmented" role="group" aria-label="Context scenarios">
        {contextScenarios.map((example) => (
          <Button variant="outline"
            key={example.id}
            type="button"
            aria-pressed={scenario === example.id}
            onClick={() => {
              setScenario(example.id)
              setAttachments(example.attachments)
              setHistory(example.history)
              setStatus('')
            }}
          >{example.label}</Button>
        ))}
        <Button variant="outline" aria-pressed={scenario==='measured'} onClick={()=>setScenario('measured')}>Measure my context</Button>
      </div>
      {scenario==='measured' ? <LiveContext/> : <Card className="aui-panel aui-stack aui-context-panel">
        <TokenMeter variant="matrix" model="Demo model · 64K" limit={contextLimit} segments={[
          { label: 'Instructions', tokens: 3600 },
          { label: 'Tools', tokens: 8100 },
          { label: 'Files', tokens: attachments, details: [
            { label: 'handbook.md', tokens: guide },
            { label: 'interviews.txt', tokens: notes },
            { label: 'questions.csv', tokens: attachments - guide - notes },
          ] },
          { label: 'Conversation', tokens: history },
          { label: 'Memory', tokens: 1800 },
        ]} />
        <div className="aui-context-actions aui-row aui-between aui-wrap">
          <small>{remaining.toLocaleString('en')} tokens available</small>
          <div className="aui-row aui-wrap">
            <Button variant="outline" type="button" disabled={!history} onClick={() => {
              setHistory(0)
              setStatus('Conversation cleared.')
            }}>Clear history</Button>
            <Button type="button" className="aui-primary" disabled={history <= 1200} onClick={() => {
              const compacted = Math.max(1200, Math.floor(history * .45))
              setHistory(compacted)
              setStatus(`Reclaimed ${(history - compacted).toLocaleString('en')} tokens from the conversation.`)
            }}>Compact</Button>
          </div>
        </div>
        <details className="aui-context-adjust">
          <summary>Adjust file tokens</summary>
          <label htmlFor={id}>File tokens · {attachments.toLocaleString('en')}</label>
          <input id={id} className="aui-slider" type="range" min={0} max={22000} step={100} value={attachments} onChange={(event) => {
            setAttachments(event.currentTarget.valueAsNumber)
            setStatus('')
          }} />
        </details>
      </Card>}
      {scenario!=='measured' && <p className="aui-demo-status" role="status">{status}</p>}
    </div>
  )
}
