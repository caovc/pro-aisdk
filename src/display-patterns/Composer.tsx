import { GatewayDraft } from '../templates/GatewayDraft'
import { MediaProvider } from '../free-blocks/previews/media-service'
import { RecordedTranscript } from './RecordedTranscript'
import { readStudioFile, type StudioFile } from './studio-file'
import { Card } from '../ui/card'
import { Textarea } from '../ui/textarea'
import { Button } from '../ui/button'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { synthesizeLandscape } from '../free-blocks/previews/images'
import { readImage } from '../media-patterns/tools'
import { gradeFromInstruction, gradePhoto, lake, grades, downloadPhoto } from '../image-interactions/photo'
import { Choice, Controls, Display, Status } from './common'
import callAudio from './trail-call.mp3?url'

const dictatedWords = ['Check', 'the', 'north', 'dock', 'before', 'the', 'volunteer', 'briefing.']

export function VoiceDictation() {
  const [source, setSource] = useState('Sample voice')
  const [draft, setDraft] = useState(() => {
    try { return localStorage.getItem('fieldwork:dictated-draft') ?? '' } catch { return '' }
  })
  useEffect(() => { try { localStorage.setItem('fieldwork:dictated-draft', draft) } catch { /* Editing also works without storage. */ } }, [draft])
  const [active, setActive] = useState(false)
  const [ticks, setTicks] = useState(0)
  const [audio, setAudio] = useState('')
  const [notice, setNotice] = useState('')
  const [sent, setSent] = useState('')
  const captured = useRef<{ stream: MediaStream; recorder: MediaRecorder } | null>(null)
  const canCapture = useRef(false)
  const promptId = useId()

  useEffect(() => {
    canCapture.current = true
    return () => {
      canCapture.current = false
      captured.current?.stream.getTracks().forEach(track => track.stop())
    }
  }, [])
  useEffect(() => () => { if (audio) URL.revokeObjectURL(audio) }, [audio])
  useEffect(() => {
    if (!active) return
    const timer = setTimeout(() => {
      if (source === 'Sample voice') {
        if (ticks >= dictatedWords.length) { setActive(false); setNotice('Sample transcription complete.'); return }
        setDraft(current => current.trimEnd() + (current.trim() ? ' ' : '') + dictatedWords[ticks])
      }
      setTicks(value => value + 1)
    }, source === 'Sample voice' ? 160 : 1000)
    return () => clearTimeout(timer)
  }, [active, source, ticks])

  async function begin() {
    setTicks(0); setNotice('')
    if (source === 'Sample voice') { setActive(true); return }
    let stream: MediaStream | undefined
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!canCapture.current) { stream.getTracks().forEach(track => track.stop()); return }
      const recorder = new MediaRecorder(stream)
      captured.current = { stream, recorder }
      const chunks: Blob[] = []
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data) }
      recorder.onstop = () => {
        stream?.getTracks().forEach(track => track.stop())
        captured.current = null
        if (canCapture.current) {
          setAudio(URL.createObjectURL(new Blob(chunks, { type: recorder.mimeType })))
          setNotice('Recording ready. Enter a transcript to send it as text.')
        }
      }
      recorder.start(); setActive(true)
    } catch {
      stream?.getTracks().forEach(track => track.stop())
      setNotice('Microphone access was unavailable. You can replay the sample.')
    }
  }

  return <Display title="Dictate a draft" className="fwd-composer fwd-dictate">
    <Controls label="Voice input">{['Sample voice', 'Microphone'].map(item => <Button variant="outline" size="sm" type="button" key={item}
      disabled={active} aria-pressed={source === item} onClick={() => { setSource(item); setNotice('') }}>{item}</Button>)}</Controls>
    <form className="fwd-form" onSubmit={event => { event.preventDefault(); if (draft.trim()) { setSent(draft.trim()); setNotice('Text sent locally.') } }}>
      <label htmlFor={promptId}>Draft transcript</label><Textarea id={promptId} rows={2} value={draft} onChange={event => setDraft(event.currentTarget.value)} />
      <Controls label="Dictation controls"><div className="fwd-wave" aria-hidden="true" data-live={active}>{[4,9,7,12,5,14,8,5,12,7].map((height, index) => <i key={index} style={{ height }} />)}</div>
        <span className="fwd-small">{source === 'Sample voice' ? `${ticks} words` : `${ticks} s`}</span>
        <Button variant="outline" size="sm" type="button" onClick={() => {
          if (active) { setActive(false); captured.current?.recorder.stop(); if (source === 'Sample voice') setNotice('Sample transcription stopped.') }
          else void begin()
        }}>{active ? 'Stop dictation' : 'Start dictation'}</Button><Button variant="default" size="sm" type="submit" className="fwi-primary" disabled={active || !draft.trim()}>Send text</Button></Controls>
    </form>
    {audio && <><audio controls src={audio} aria-label="Local microphone recording" />
      <RecordedTranscript key={audio} audio={audio} insert={content => setDraft(value => [value.trim(), content.trim()].filter(Boolean).join(' '))} /></>}
    {sent && <output className="fwd-card">{sent}</output>}
    <Status>{notice}</Status>
  </Display>
}

const turns = [
  { speaker: 'Volunteer', message: 'Is the south access trail still blocked?' },
  { speaker: 'Assistant', message: 'I’ll check the latest trail note.' },
  { speaker: 'Field log', message: '08:20 · Standing water at the south footbridge.' },
  { speaker: 'Assistant', message: 'Use the north entrance this morning. The footbridge is being inspected.' },
  { speaker: 'Volunteer', message: 'Thanks, I’ll tell the group.' },
]

export function VoiceSession() {
  const [state, setState] = useState<'idle' | 'live' | 'paused' | 'ended'>('idle')
  const [step, setStep] = useState(turns.length)
  const [muted, setMuted] = useState(false)
  const [audioUnavailable, setAudioUnavailable] = useState(false)
  const audio = useRef<HTMLAudioElement>(null)
  useEffect(() => {
    if (!audioUnavailable || state !== 'live' || step >= turns.length) return
    const timer = setTimeout(() => setStep(value => value + 1), 460)
    return () => clearTimeout(timer)
  }, [state, step, audioUnavailable])
  function start(reset = false) {
    const player = audio.current
    if (reset) { setStep(0); if (player) player.currentTime = 0 }
    setState('live')
    void player?.play().catch(() => setAudioUnavailable(true))
  }
  return <Display title="Voice session replay" className="fwd-voice-session">
    <audio ref={audio} src={callAudio} preload="metadata" muted={muted} onTimeUpdate={event => {
      const player = event.currentTarget
      if (player.duration > 0) setStep(Math.min(turns.length, Math.ceil(player.currentTime / player.duration * turns.length)))
    }} onEnded={() => { setStep(turns.length); setState('ended') }} />
    <div className="fwd-banner"><strong>{state === 'live' ? 'Listening' : state === 'paused' ? 'Paused' : state === 'ended' ? 'Call ended' : 'Ready to replay'}</strong>
      <span>{step} of {turns.length} turns</span></div>
    <ol className="fwd-voice-log" aria-label="Call transcript">{turns.slice(0, step).map(turn => <li key={turn.message}>
      <small>{turn.speaker}</small><p>{turn.message}</p></li>)}</ol>
    <Controls label="Call controls">
      {state === 'idle' || state === 'ended' ? <Button variant="default" size="sm" className="fwi-primary" type="button" onClick={() => start(true)}>Replay call</Button> : <>
        <Button variant="outline" size="sm" type="button" onClick={() => { if (state === 'paused') start(); else { audio.current?.pause(); setState('paused') } }}>{state === 'paused' ? 'Resume call' : 'Pause call'}</Button>
        <Button variant="outline" size="sm" type="button" onClick={() => { audio.current?.pause(); setState('ended') }}>End call</Button>
      </>}
      <Button variant="outline" size="sm" type="button" aria-pressed={muted} onClick={() => setMuted(!muted)}>{muted ? 'Unmute audio' : 'Mute audio'}</Button>
    </Controls>
    <p className="fwd-small">This replay uses a local recording and transcript.</p>
  </Display>
}

const promptTopics = [
  { name: 'Write', text: 'Write a short handoff for the next crew.' },
  { name: 'Learn', text: 'Explain how to read a weather map.' },
  { name: 'Code', text: 'Draft a function that groups trail notes by date.' },
  { name: 'Plan', text: 'Plan a 30-minute equipment check.' },
]

export function StudioComposer() {
  const [draft, setDraft] = useState('')
  const [model, setModel] = useState('Swift')
  const profiles: Record<string, string> = { Swift: 'Answer briefly.', Focus: 'Explain the relevant details and evidence.', Vista: 'Offer alternative interpretations.' }
  const [attachment, setAttachment] = useState<StudioFile>()
  const [reading, setReading] = useState(false)
  const [fileStatus, setFileStatus] = useState('')
  const [reply, setReply] = useState('')
  const fileSequence = useRef(0)
  const sentSequence = useRef(0)
  useEffect(() => () => { fileSequence.current++ }, [])
  async function attach(file: File) {
    const current = ++fileSequence.current
    setReading(true); setFileStatus(''); setAttachment(undefined)
    try {
      const next = await readStudioFile(file)
      if (fileSequence.current === current) setAttachment(next)
    } catch (error) {
      if (fileSequence.current === current) setFileStatus(error instanceof Error ? error.message : 'Could not read this file.')
    } finally { if (fileSequence.current === current) setReading(false) }
  }
  const [sent, setSent] = useState<{ id: number; draft: string; model: string; attachment?: StudioFile }>()
  const id = useId()
  function send(event: FormEvent) { event.preventDefault(); if (draft.trim() && !reading) { setReply(''); setSent({ id: ++sentSequence.current, draft: draft.trim(), model, attachment }) } }
  return <Display title="Studio composer" className="fwd-composer">
    <form className="fwd-form fwd-card" onSubmit={send}>
      <label htmlFor={id}>Message</label><Textarea id={id} rows={3} placeholder="What should the studio work on?" value={draft}
        onChange={event => setDraft(event.currentTarget.value)} />
      <Controls label="Composer tools">
        <label className="fwd-file">Attach file<input type="file" onChange={event => {
          const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''; if (file) void attach(file)
        }} /></label>
        {attachment && <Button variant="outline" size="sm" type="button" onClick={() => setAttachment(undefined)}>Remove {attachment.name}</Button>}
        <Choice label="Model" options={['Swift', 'Focus', 'Vista']} value={model} onChange={setModel}/>
        <Button variant="default" size="sm" className="fwi-primary" type="submit" disabled={reading || !draft.trim()}>Send prompt</Button>
      </Controls>
    </form>
    {fileStatus && <p role="alert">{fileStatus}</p>}
    {attachment && <details className="fwd-entity-index"><summary>Preview {attachment.name}</summary><small>{attachment.summary}</small>
      {attachment.text && <pre className="fwd-code">{attachment.text}</pre>}{attachment.image && <img className="fwd-result-picture" src={attachment.image} alt={attachment.name} />}</details>}
    <Controls label="Starter topics">{promptTopics.map(topic => <Button variant="outline" size="sm" type="button" key={topic.name} onClick={() => setDraft(topic.text)}>{topic.name}</Button>)}</Controls>
    {sent && <Card size="sm" className="fwd-card" aria-label="Sent prompt"><strong>{sent.model}</strong><p>{sent.draft}</p>{sent.attachment && <small>Attachment name: {sent.attachment.name}</small>}
      <GatewayDraft key={sent.id} label="Generate a model reply" prompt={profiles[sent.model] + '\n\n' + [sent.draft, sent.attachment?.text].filter(Boolean).join('\n\nAttachment excerpt:\n')} accept={setReply} />
      {reply && <p className="fwd-studio-reply">{reply}</p>}</Card>}
  </Display>
}

const photoIdeas = ['Warm sunrise', 'Glacier blue', 'Graphite', 'Soft mist']

export function ImageComposer() {
  const [draft, setDraft] = useState('')
  const [asset, setAsset] = useState('')
  const [picture, setPicture] = useState('')
  const [page, setPage] = useState(0)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const id = useId()
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!draft.trim() || busy) return
    setBusy(true)
    try {
      const grade = gradeFromInstruction(draft)
      if (asset && !grade) { setNotice('For an uploaded image, try warm, blue, graphite or mist.'); return }
      setPicture(asset && grade ? await gradePhoto(asset, grade) : synthesizeLandscape(draft))
      setNotice('Local image ready.')
    } catch { setNotice('The image could not be rendered.') }
    finally { setBusy(false) }
  }
  const ideas = page ? photoIdeas.slice(2, 4) : photoIdeas.slice(0, 2)
  return <Display title="Image message composer" className="fwd-composer">
    <form className="fwd-form fwd-card" onSubmit={event => { void submit(event) }}>
      <label htmlFor={id}>Describe or edit an image</label><Textarea id={id} value={draft} onChange={event => setDraft(event.currentTarget.value)} rows={2} />
      <Controls label="Image message tools">
        <label className="fwd-file">Upload a photo<input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={async event => {
          const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''; if (!file) return
          setBusy(true); try { setAsset(await readImage(file)); setNotice('Photo attached locally.') } catch (error) { setNotice((error as Error).message) }
          finally { setBusy(false) }
        }} /></label>
        {asset && <Button variant="outline" size="sm" type="button" disabled={busy} onClick={() => { setAsset(''); setNotice('Photo removed.') }}>Remove photo</Button>}
        <Button variant="default" size="sm" type="submit" className="fwi-primary" disabled={busy || !draft.trim()}>Send image prompt</Button>
      </Controls>
    </form>
    <div className="fwi-controls fwi-spread"><strong>Explore ideas</strong><Controls label="Ideas pages">
      <Button variant="outline" size="sm" type="button" disabled={page === 0} onClick={() => setPage(0)}>Previous ideas</Button>
      <Button variant="outline" size="sm" type="button" disabled={page === 1} onClick={() => setPage(1)}>Next ideas</Button></Controls></div>
    <div className="fwd-photo-ideas">{ideas.map(idea => <Button variant="outline" size="sm" type="button" key={idea} onClick={() => setDraft(idea + ' over a mountain lake')}>
      <img src={lake} alt="" width="1536" height="1024" style={{ filter: (gradeFromInstruction(idea) ?? grades[0]).filter }} />{idea}</Button>)}</div>
    {picture && <Card size="sm" className="fwd-card"><img className="fwd-result-picture" src={picture} alt="Local image response" />
      <Button variant="outline" size="sm" type="button" onClick={() => downloadPhoto(picture, 'fieldwork-image-message.png')}>Download response</Button></Card>}
    <Status>{notice}</Status>
    <MediaProvider slug="image-openai" initialText="A field station beside a lake in soft morning light." />
  </Display>
}
