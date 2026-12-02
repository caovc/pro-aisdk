import { Textarea } from '../../ui/textarea'
import { Button } from '../../ui/button'
import { describePhoto, takeScreenshot } from './chat-images'
import { NativeSelect } from '../../ui/native-select'
import { conversations, gatewayMessages, matchingPassages, openConversation, saveConversation, selectConversation, turnText } from './chat-history'
import type { ChatDocument, ChatTurn, SavedChat, TurnOptions } from './chat-history'
import { useChat } from '@ai-sdk/react'
import { DefaultChatTransport, DirectChatTransport, ToolLoopAgent, generateText } from 'ai'
import type { ChatTransport } from 'ai'
import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { fixtureModel, latestUserText } from '../../agent-controls/model'
import { AttachmentPicker } from '../../components/conversation'
import './chat.css'

const maxPromptLength = 4000
const maxLocalFileBytes = 8192

const chatProfiles = {
  'chat-gpt': { style: 'workbench', name: 'Project chat', placeholder: 'Ask about the release plan…' },
  'chat-claude': { style: 'notebook', name: 'Notebook chat', placeholder: 'Continue the working notes…' },
  'chat-grok': { style: 'investigation', name: 'Investigation chat', placeholder: 'Explore the project evidence…' },
} as const
type ChatSlug = keyof typeof chatProfiles

const notes = [
  { title: 'Validation checklist', vocabulary: /import|duplicate|test|check|release|risk/i, detail: 'Merge and repeated-row inputs are the two open checks. All keyboard checks are complete.' },
  { title: 'Handoff note', vocabulary: /handoff|day|schedul|release|owner/i, detail: 'The release owner should confirm tomorrow’s review after the two remaining validations pass.' },
]
const starters = ['Summarize the release plan', 'Find open checks', 'Draft a handoff note', 'Explain stopping a stream']

const seedMessages: ChatTurn[] = [
  { id: 'seed-question', role: 'user', parts: [{ type: 'text', text: 'What should we review before the import screen ships?' }] },
  { id: 'seed-answer', role: 'assistant', parts: [{ type: 'text', text: 'Check the last two duplicate cases, then hand the results to the release owner.' }] },
]

interface FixtureOptions {
  references?: boolean
  detailed?: boolean
  concise?: boolean
  documents?: ChatDocument[]
}

const textFixtures = [
  {
    match: /stop|abort|cancel/i,
    answer: 'Stop interrupts the local stream. The conversation keeps the text already received, so you can ask a new question without losing the earlier reply.',
  },
  {
    match: /retry|regenerat/i,
    answer: 'Regenerate sends the most recent user turn again and replaces the last assistant response with a new stream.',
  },
  {
    match: /stream|generat|text-delta/i,
    answer: 'A streaming response arrives in text deltas. An atomic generation waits until the reply is finished before revealing the entire text.',
  },
  {
    match: /handoff|owner|review/i,
    answer: 'Send the release owner a short update with the validation status, the remaining duplicate cases, and who will confirm the next review.',
  },
  {
    match: /release|duplicate|check|risk|test/i,
    answer: 'Two duplicate-handling checks are still open. Verify how repeated rows merge, then record the outcome before approving the release. Import validation and keyboard navigation already passed.',
  },
]

function responseFor(prompt: string, options: FixtureOptions = {}) {
  const key = prompt.trim().slice(0, 100)
  const fixture = textFixtures.find(({ match }) => match.test(prompt))
  let body = fixture?.answer ?? `For “${key}”, start by defining the result you need. List the evidence you already have, then pick one concrete action you can verify. This is a deterministic browser fixture.`

  if (options.concise) body = body.split(/(?<=[.!?])\s/)[0]
  if (options.references) {
    const matches = notes.filter((note) => note.vocabulary.test(prompt))
    body += matches.length
      ? '\n\nLocal references\n' + matches.map((note) => `• ${note.title} — ${note.detail}`).join('\n')
      : '\n\nNo matching terms appeared in the sample notes.'
  }
  if (options.detailed) body += '\n\nReview checklist\n• Name the owner.\n• Record a completion check.\n• Revisit any result that still depends on an assumption.'
  if (options.documents?.length) body += '\n\nAttached text passages\n' + matchingPassages(prompt, options.documents).map(entry => '• ' + entry).join('\n')
  return body
}

function waitForFixture(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) { reject(signal.reason); return }
    const abort = () => {
      clearTimeout(timer)
      reject(signal?.reason ?? new DOMException('Preview stopped', 'AbortError'))
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', abort)
      resolve()
    }, ms)
    signal?.addEventListener('abort', abort, { once: true })
  })
}

type LocalModel = ReturnType<typeof fixtureModel>
type ModelStream = Awaited<ReturnType<LocalModel['doStream']>>['stream']
type ModelPart = ModelStream extends ReadableStream<infer Part> ? Part : never

function previewModel(settings: () => FixtureOptions = () => ({})): LocalModel {
  const base = fixtureModel((call) => ({ type: 'text', text: responseFor(latestUserText(call), settings()) }))
  return {
    ...base,
    modelId: 'text-fixture',
    async doGenerate(call) {
      await waitForFixture(1200, call.abortSignal)
      return base.doGenerate(call)
    },
    async doStream(call) {
      const output = responseFor(latestUserText(call), settings())
      const pieces = output.match(/\s*\S+\s*/g) ?? []
      const signal = call.abortSignal
      const id = 'local-text'
      let timer: ReturnType<typeof setTimeout> | undefined
      let cleanup = () => {}

      return {
        stream: new ReadableStream<ModelPart>({
          start(controller) {
            if (signal?.aborted) { controller.error(signal.reason); return }
            let offset = 0
            const abort = () => {
              cleanup()
              controller.error(signal?.reason ?? new DOMException('Preview stopped', 'AbortError'))
            }
            cleanup = () => {
              clearTimeout(timer)
              signal?.removeEventListener('abort', abort)
            }
            signal?.addEventListener('abort', abort, { once: true })
            controller.enqueue({ type: 'stream-start', warnings: [] })
            controller.enqueue({ type: 'text-start', id })

            function tick() {
              if (offset < pieces.length) {
                controller.enqueue({ type: 'text-delta', id, delta: pieces[offset++] })
                timer = setTimeout(tick, 26)
                return
              }
              controller.enqueue({ type: 'text-end', id })
              controller.enqueue({
                type: 'finish',
                finishReason: { unified: 'stop', raw: 'fixture-complete' },
                usage: {
                  inputTokens: { total: undefined, noCache: undefined, cacheRead: undefined, cacheWrite: undefined },
                  outputTokens: { total: undefined, text: undefined, reasoning: undefined },
                },
              })
              cleanup()
              controller.close()
            }
            timer = setTimeout(tick, 75)
          },
          cancel() { cleanup() },
        }),
      }
    },
  }
}

function usePreviewStream() {
  const [transport] = useState(() => new DirectChatTransport({
    agent: new ToolLoopAgent({ model: previewModel(), maxRetries: 0 }),
    onError: () => 'The local stream stopped unexpectedly.',
  }))
  const chat = useChat({ transport })
  const { stop } = chat
  useEffect(() => () => { void stop() }, [stop])
  return { ...chat, busy: chat.status === 'submitted' || chat.status === 'streaming' }
}

function Composer({ draft, setDraft, submit, busy, onStop, tools, placeholder, action = 'Send', blocked = false, allowEmpty = false }: {
  draft: string
  setDraft: (text: string) => void
  submit: () => void
  busy: boolean
  onStop: () => void
  tools?: ReactNode
  placeholder: string
  action?: string
  blocked?: boolean
  allowEmpty?: boolean
}) {
  const id = useId()
  function send() {
    if (!busy && !blocked && (allowEmpty || draft.trim())) submit()
  }

  return <form className="fw-free-compose" onSubmit={(event) => { event.preventDefault(); send() }}>
    <label className="fw-free-sr" htmlFor={id}>Prompt</label>
    <Textarea id={id} value={draft} onChange={(event) => setDraft(event.currentTarget.value)}
      onKeyDown={(event) => {
        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && !event.nativeEvent.isComposing) {
          event.preventDefault()
          send()
        }
      }}
      rows={3} maxLength={maxPromptLength} placeholder={placeholder} />
    <div className="fw-free-compose-toolbar">
      <div className="fw-free-tools">{tools}</div>
      <div className="fw-free-actions">
        <span className="fw-free-count">{draft.length}/{maxPromptLength}</span>
        {busy ? <Button variant="outline" key="stop" type="button" onClick={onStop}>Stop</Button> :
          <Button key="send" type="submit" className="fw-free-primary" disabled={blocked || (!allowEmpty && !draft.trim())}>{action}</Button>}
      </div>
    </div>
  </form>
}

function SeedAnswer({ code }: { code: boolean }) {
  const [version,setVersion] = useState(0)
  return <div className="fw-free-seed">
    <details><summary>2 project notes</summary>
      <ul>{notes.map((note) => <li key={note.title}><a download={note.title+'.txt'} href={'data:text/plain;charset=utf-8,'+encodeURIComponent(note.title+'\n'+note.detail)}>{note.title}</a> {note.detail}</li>)}</ul>
    </details>
    {version === 0 ? <>
    <h4>Review the import handoff</h4>
    <p>Two duplicate cases are open. Confirm both outcomes before scheduling the release.</p>
    <h5>Validation steps</h5>
    <ul><li>Import the same row twice and compare the record IDs.</li><li>Merge two rows with conflicting values and check the review log.</li></ul>
    <h5>Before the handoff</h5>
    <p>Record the expected result for each case and send the reviewed checklist to the release owner.</p>
    {code ? <pre><code>{'checks.filter(check => check.status === "open")'}</code></pre> : null}
    </> : <><h4>Prepare a review packet</h4><p>Attach examples of both repeated rows, identify the reviewer and schedule a final verification.</p></>}
    <details><summary>Review rationale</summary><p>Both cases affect existing records, so verify merge behavior before assigning the handoff.</p></details>
    <nav aria-label="Response versions">
      <Button variant="ghost" aria-label="Previous version" disabled={!version} onClick={()=>setVersion(0)}>‹</Button>
      <span>{version+1} / 2</span>
      <Button variant="ghost" aria-label="Next version" disabled={Boolean(version)} onClick={()=>setVersion(1)}>›</Button>
    </nav>
  </div>
}

function ConversationSet({slug}:{slug:ChatSlug}) {
  const [current, setCurrent] = useState(() => openConversation(slug, seedMessages))
  function open(chat:SavedChat) {
    selectConversation(slug, chat.id)
    setCurrent(chat)
  }
  return <LocalConversation key={current.id} slug={slug} session={current} open={open}/>
}

function LocalConversation({ slug, session, open }: { slug: ChatSlug; session:SavedChat; open:(chat:SavedChat)=>void }) {
  const profile = chatProfiles[slug]
  const [mode,setMode] = useState<'browser'|'gateway'>('browser')
  const modeRef = useRef(mode)
  const local = ['localhost','127.0.0.1','[::1]'].includes(location.hostname)
  const [history, setHistory] = useState(() => conversations(slug))
  const [durable,setDurable] = useState(true)
  const [transport] = useState<ChatTransport<ChatTurn>>(() => {
    let settings: TurnOptions = {}
    const offline = new DirectChatTransport({agent:new ToolLoopAgent({model:previewModel(() => settings),maxRetries:0})})
    const online = new DefaultChatTransport<ChatTurn>({api:'/api/chat',prepareSendMessagesRequest:({messages}) => ({body:{messages:gatewayMessages(messages)}})})
    return {
      sendMessages(request) {
        if (modeRef.current === 'gateway') return online.sendMessages(request)
        const userTurns = request.messages.filter(m=>m.role === 'user')
        const documents = new Map<string,ChatDocument>()
        for (const m of userTurns) for (const doc of m.metadata?.documents ?? []) documents.set(doc.name,doc)
        settings = {...userTurns.at(-1)?.metadata,documents:[...documents.values()]}
        return offline.sendMessages(request)
      },
      async reconnectToStream() {return null},
    }
  })
  const {messages,sendMessage,stop,regenerate,clearError,error,status} = useChat<ChatTurn>({transport,id:session.id,messages:session.messages})
  const busy = status === 'submitted' || status === 'streaming'
  const saved = useRef(session)
  const snapshot = useRef(messages)
  snapshot.current = messages
  useEffect(() => {
    const record = () => {
      const result = saveConversation(slug, {...saved.current,messages:snapshot.current}, saved.current.updated)
      saved.current = result.chat
      setDurable(result.durable)
    }
    if (!busy) record()
    const timer = busy ? window.setTimeout(record,250) : undefined
    window.addEventListener('pagehide',record)
    return () => {window.clearTimeout(timer); window.removeEventListener('pagehide',record)}
  }, [messages, busy, slug])
  useEffect(() => () => {
    void stop()
    saveConversation(slug, {...saved.current,messages:snapshot.current}, saved.current.updated)
  }, [slug,stop])
  const [draft, setDraft] = useState('')
  const [files, setFiles] = useState<{ file: File; text: string }[]>([])
  const [attachmentNotice, setAttachmentNotice] = useState('')
  const [picture,setPicture] = useState<ChatDocument>()
  const imageInput = useRef<HTMLInputElement>(null)
  const cameraInput = useRef<HTMLInputElement>(null)
  const [voice,setVoice] = useState(false)
  const [style,setStyle] = useState('balanced')
  async function pictureAction(read:()=>Promise<ChatDocument>) {
    setReadingFiles(true)
    try {
      setPicture(await read())
      setAttachmentNotice('Image preview ready. The model receives its name and dimensions.')
    } catch (cause) {
      setAttachmentNotice(cause instanceof Error && cause.name !== 'NotAllowedError' ? cause.message : 'Screen sharing was cancelled or unavailable.')
    } finally {setReadingFiles(false)}
  }
  const [references, setReferences] = useState(false)
  const [detailed, setDetailed] = useState(false)
  const [readingFiles, setReadingFiles] = useState(false)
  const fileRevision = useRef(0)
  const transcript = useRef<HTMLOListElement>(null)

  const follow = useRef(true)
  const [away,setAway] = useState(false)
  function checkScroll() {
    const log = transcript.current
    if (!log) return
    const behind = log.scrollHeight - log.scrollTop - log.clientHeight > 24
    follow.current = !behind
    setAway(behind)
  }
  useEffect(() => {
    const log = transcript.current
    if (log && messages.length > 2 && follow.current) log.scrollTop = log.scrollHeight
    checkScroll()
  }, [messages])

  async function attach(next: File[]) {
    const revision = ++fileRevision.current
    setReadingFiles(true)
    try {
      const eligible = next.filter((file) => /\.(txt|md|csv)$/i.test(file.name) && file.size <= maxLocalFileBytes)
      const prepared = await Promise.all(eligible.map(async (file) => ({
        file, text: await file.text(),
      })))
      if (revision !== fileRevision.current) return
      setFiles(prepared)
      setAttachmentNotice(prepared.length < next.length ? 'Choose text, Markdown, or CSV files up to 8 KB.' : '')
    } catch {
      if (revision === fileRevision.current) setAttachmentNotice('The selected text file could not be read.')
    } finally {
      if (revision === fileRevision.current) setReadingFiles(false)
    }
  }

  function send(suggestion?:string) {
    if (readingFiles) return
    const documents:ChatDocument[] = files.map(({file,text})=>({name:file.name,text}))
    if (picture) documents.push(picture)
    const metadata:TurnOptions = {references, detailed:detailed || style === 'thorough', concise:voice || style==='brief', documents}
    const text = suggestion ?? (draft.trim() || (documents.length ? 'Review the attached material.' : ''))
    if (!text || busy) return
    setDraft('')
    setFiles([])
    setPicture(undefined)
    setAttachmentNotice('')
    clearError()
    follow.current = true
    void sendMessage({text,metadata})
  }

  return <section className="fw-free-chat" data-chat-style={profile.style} aria-label={profile.name}>
    <header className="fw-free-chat-header">
      <div><strong>{profile.name}</strong><small role="status">{busy ? 'Streaming reply' : mode === 'browser' ? 'Browser fixture' : 'Local Gateway API'}</small></div>
      <div className="fw-free-sessions">
        <details onToggle={e=>{if(e.currentTarget.open) setHistory(conversations(slug))}}>
          <summary>Conversations</summary>
          <div>{history.map(row => <Button variant="ghost" key={row.id} type="button" disabled={busy || row.id === session.id}
            onClick={()=>open(row)}>{row.messages.find(m=>m.role==='user')?.parts.flatMap(p=>p.type==='text'?[p.text]:[]).join('').slice(0,54) || 'Untitled conversation'}</Button>)}</div>
        </details>
        <Button variant="ghost" type="button" disabled={busy || readingFiles} onClick={()=>open({id:crypto.randomUUID(),updated:0,messages:[]})}>New conversation</Button>
      </div>
    </header>
    {!durable && <p role="status">Browser storage is full or unavailable. This tab still holds the conversation.</p>}
    <ol ref={transcript} tabIndex={0} onScroll={checkScroll} className="fw-free-transcript" aria-label="Conversation" aria-live="polite">
      {messages.length === 0 ? <li className="fw-free-empty">Start with a question about the sample release.</li> : messages.map((message) => (
        <li key={message.id} data-author={message.role}>
          <small className="fw-free-sr">{message.role === 'user' ? 'You' : 'Assistant'}</small>
          {message.metadata?.documents?.map((doc,index)=><details key={index} className="fw-free-document">
            <summary>{doc.name}</summary>{doc.preview && <img src={doc.preview} alt={doc.name}/>}<pre>{doc.text}</pre></details>)}
          {message.id === 'seed-answer' ? <SeedAnswer code={slug === 'chat-gpt'} /> :
            <p>{turnText(message)}</p>}
        </li>
      ))}
    </ol>
    {away && <Button variant="ghost" className="fw-free-regenerate" onClick={()=>{
      const log=transcript.current
      if (log) log.scrollTop=log.scrollHeight
      checkScroll()
    }}>Jump to latest</Button>}
    {error ? <p className="fw-free-error" role="alert">{error.message}</p> : null}
    {messages.some(m=>m.role==='user' && m.id!=='seed-question') && !busy &&
      <Button variant="ghost" className="fw-free-regenerate" onClick={()=>{clearError(); void regenerate()}}>Regenerate reply</Button>}
    <Composer draft={draft} setDraft={setDraft} submit={send} busy={busy} blocked={readingFiles} allowEmpty={Boolean(files.length || picture)} onStop={() => void stop()} placeholder={voice ? 'Type a spoken question…' : profile.placeholder} tools={<>
      <details className="fw-free-file">
        <summary>Attach{files.length || picture ? ` · ${files.length+Number(Boolean(picture))}` : ''}</summary>
        <div>
          <AttachmentPicker files={files.map((item) => item.file)} onChange={(next) => { void attach(next) }} accept=".txt,.md,.csv" limit={2} />
          <div className="fw-free-picture-actions">
            <Button variant="ghost" disabled={readingFiles} onClick={()=>imageInput.current?.click()}>Upload photo</Button>
            <Button variant="ghost" disabled={readingFiles} onClick={()=>{void pictureAction(takeScreenshot)}}>Take screenshot</Button>
            <Button variant="ghost" disabled={readingFiles} onClick={()=>cameraInput.current?.click()}>Take photo</Button>
          </div>
          <input ref={imageInput} aria-label="Upload image" type="file" accept="image/*" hidden
            onChange={e=>{const f=e.currentTarget.files?.[0];e.currentTarget.value='';if(f) void pictureAction(()=>describePhoto(f))}}/>
          <input ref={cameraInput} aria-label="Camera image" type="file" accept="image/*" capture="environment" hidden
            onChange={e=>{const f=e.currentTarget.files?.[0];e.currentTarget.value='';if(f) void pictureAction(()=>describePhoto(f))}}/>
          {picture && <div className="fw-free-picture"><img src={picture.preview} alt={picture.name}/><Button variant="ghost" onClick={()=>setPicture(undefined)}>Remove photo</Button></div>}
          <small role="status">{readingFiles ? 'Reading local files…' : attachmentNotice}</small>
        </div>
      </details>
      {slug !== 'chat-claude' ? <Button variant="ghost" type="button" aria-pressed={references} onClick={() => setReferences(!references)}>Sample sources</Button> : null}
      {slug !== 'chat-claude' && <Button variant="ghost" aria-pressed={voice} onClick={()=>setVoice(!voice)}>Voice mode</Button>}
      {slug !== 'chat-gpt' && <NativeSelect aria-label="Response profile" value={style} onChange={e=>setStyle(e.target.value)}>
        <option value="balanced">Balanced</option><option value="brief">Brief</option>
        {slug==='chat-claude' && <option value="thorough">Thorough</option>}
      </NativeSelect>}
      {slug !== 'chat-gpt' ? <Button variant="ghost" type="button" aria-pressed={detailed} onClick={() => setDetailed(!detailed)}>
        {slug === 'chat-claude' ? 'Detailed notes' : 'Review steps'}
      </Button> : null}
    </>} />
    {slug === 'chat-gpt' ? <div className="fw-free-starters" role="group" aria-label="Sample prompts">
      {starters.map((starter) => <Button variant="outline" key={starter} type="button" disabled={busy || readingFiles} onClick={() => send(starter)}>{starter}</Button>)}
    </div> : null}
    <details className="fw-free-connection"><summary>Model connection</summary>
      <label>Reply source <NativeSelect aria-label="Reply source" value={mode} disabled={busy}
        onChange={e=>{const next = e.target.value === 'gateway' ? 'gateway' : 'browser'; modeRef.current=next; setMode(next); clearError()}}>
        <option value="browser">Browser fixture</option><option value="gateway" disabled={!local}>Local Gateway API</option>
      </NativeSelect></label>
      <p>Run the gallery locally with <code>npm run dev</code> and <code>npm run dev:api</code>.
        Configure <code>AI_GATEWAY_API_KEY</code> and <code>AI_GATEWAY_MODEL</code> on the server.
        Gateway mode sends conversation text, complete text attachments, and image descriptions to the selected model.</p>
    </details>
  </section>
}

const atomicModel = previewModel()

export function BasicText({ stream, examplePrompts }: { stream: boolean; examplePrompts?: readonly string[] }) {
  const [draft, setDraft] = useState('')
  const [output, setOutput] = useState('')
  const [working, setWorking] = useState(false)
  const [status, setStatus] = useState('')
  const active = useRef<AbortController | null>(null)
  const chat = usePreviewStream()
  const busy = stream ? chat.busy : working
  const latest = chat.messages.at(-1)
  const streamed = latest?.role === 'assistant'
    ? latest.parts.flatMap((part) => part.type === 'text' ? [part.text] : []).join('')
    : ''
  const text = stream ? streamed : output

  useEffect(() => () => active.current?.abort(), [])

  async function submit() {
    const prompt = draft.trim()
    if (stream) {
      await chat.sendMessage({ text: prompt })
      return
    }
    const controller = new AbortController()
    active.current = controller
    setWorking(true)
    setOutput('')
    setStatus('Generating local reply')
    try {
      const generated = await generateText({ model: atomicModel, prompt, abortSignal: controller.signal, maxRetries: 0 })
      if (!controller.signal.aborted) {
        setOutput(generated.text)
        setStatus('Generation complete')
      }
    } catch {
      if (!controller.signal.aborted) setStatus('The local fixture could not finish.')
    } finally {
      if (active.current === controller) {
        active.current = null
        setWorking(false)
      }
    }
  }

  function stop() {
    if (stream) {
      void chat.stop()
      return
    }
    active.current?.abort()
    setStatus('Generation stopped')
  }

  return <section className="fw-free-basic" aria-label={stream ? 'Text streaming example' : 'Text generation example'}>
    <header>
      {examplePrompts && <div className="sdk-prompt-tools" aria-label="Example prompts">
        {examplePrompts.map((prompt, i) => <Button variant="ghost" key={prompt} type="button" title={prompt}
          aria-label={'Use prompt: ' + prompt} disabled={busy} onClick={() => setDraft(prompt)}>
          <span aria-hidden="true">{['✦', '◌', '⌁'][i]}</span>
        </Button>)}
      </div>}
      <h3>{stream ? 'Stream a reply' : 'Generate a reply'}</h3>
      <p>{stream ? 'Read each piece of the response as it arrives.' : 'Receive the complete response after generation finishes.'}</p>
    </header>
    <Composer draft={draft} setDraft={setDraft} submit={() => { void submit() }} busy={busy} onStop={stop}
      placeholder="Ask about local generation or a release check…" action={stream ? 'Stream' : 'Generate'} />
    <p className="fw-free-basic-status" role="status">{stream ? chat.error ? 'The local stream could not finish.' : busy ? 'Streaming local reply' : text ? 'Stream closed' : '' : status}</p>
    {text ? <output className="fw-free-text-output" aria-label="Result">{text}</output> : null}
  </section>
}

export default function ChatPreview({ slug }: { slug: string }) {
  if (slug === 'basics-generate-text' || slug === 'basics-stream-text') {
    return <BasicText stream={slug === 'basics-stream-text'} />
  }
  if (slug === 'chat-gpt' || slug === 'chat-claude' || slug === 'chat-grok') {
    return <ConversationSet key={slug} slug={slug} />
  }
  return null
}
