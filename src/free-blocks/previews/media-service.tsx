import { Textarea } from '../../ui/textarea'
import { Button } from '../../ui/button'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import './media-service.css'

const providers: Record<string, string> = { openai: 'OpenAI', elevenlabs: 'ElevenLabs', fal: 'FLUX', grok: 'Grok', google: 'Gemini' }
const fileTypes: Record<string, string> = { mp3: 'audio/mpeg', wav: 'audio/wav', webm: 'audio/webm', ogg: 'audio/ogg', m4a: 'audio/mp4', flac: 'audio/flac' }
const extensions: Record<string, string> = { 'audio/mpeg': 'mp3', 'audio/mp3': 'mp3', 'audio/mp4': 'm4a', 'audio/x-wav': 'wav', 'image/jpeg': 'jpg' }
interface Result { url?: string; type?: string; text?: string; language?: string }

export function MediaProvider({ slug, initialText = '' }: { slug: string; initialText?: string }) {
  const provider = slug.split('-').at(-1) ?? ''
  const kind = slug.includes('transcribe') ? 'transcribe' : slug.includes('speech') ? 'speech' : 'image'
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname)
  const [text, setText] = useState(initialText)
  const [file, setFile] = useState<File>()
  const [result, setResult] = useState<Result>()
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const active = useRef<AbortController | null>(null)
  useEffect(() => () => active.current?.abort(), [])
  useEffect(() => () => { if (result?.url) URL.revokeObjectURL(result.url) }, [result])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (active.current || (kind === 'transcribe' ? !file : !text.trim())) return
    setResult(undefined)
    if (file && (!file.size || file.size > 8 * 1024 * 1024)) {
      setStatus('Choose a nonempty recording up to 8 MiB.')
      return
    }
    const controller = new AbortController()
    active.current = controller
    setBusy(true)
    setStatus('Waiting for the provider…')
    try {
      const type = file?.type || fileTypes[file?.name.split('.').at(-1)?.toLowerCase() ?? '']
      const response = await fetch('/api/media/' + kind + '/' + provider, {
        method: 'POST', headers: { 'Content-Type': file ? type || 'application/octet-stream' : 'application/json' },
        body: file ?? JSON.stringify({ text: text.trim() }), signal: controller.signal,
      })
      if (!response.ok) {
        const message = response.headers.get('content-type')?.startsWith('text/plain') ? await response.text() : ''
        throw new Error(message || 'The local media API is unavailable. Start npm run dev:api, then try again.')
      }
      if (kind === 'transcribe') {
        const data = await response.json()
        if (typeof data.text !== 'string') throw new Error('The response contained no transcript.')
        setResult({ text: data.text, language: data.language })
      } else {
        const asset = await response.blob()
        if (!asset.size || !asset.type.startsWith(kind === 'speech' ? 'audio/' : 'image/')) throw new Error('The response contained no playable media.')
        setResult({ url: URL.createObjectURL(asset), type: asset.type })
      }
      setStatus('Provider response received.')
    } catch (error) {
      setStatus(controller.signal.aborted ? 'Request stopped.' : error instanceof Error ? error.message : 'The media request failed.')
    } finally {
      active.current = null
      setBusy(false)
    }
  }

  return <details className="fw-media-provider">
    <summary>{providers[provider]} model</summary>
    {local ? <form onSubmit={submit}>
      <p>Your local server sends this {kind === 'transcribe' ? 'recording' : 'text'} to {providers[provider]} through AI Gateway.</p>
      {kind === 'transcribe' ? <label>Audio recording <small>Up to 8 MiB</small>
        <input type="file" accept="audio/*,.m4a,.flac" disabled={busy} onChange={event => { setFile(event.target.files?.[0]); setResult(undefined); setStatus('') }}/>
      </label> : <label>{kind === 'speech' ? 'Text to speak' : 'Model prompt'}
        <Textarea maxLength={4000} required value={text} disabled={busy} onChange={event => { setText(event.target.value); setResult(undefined); setStatus('') }}/>
      </label>}
      <div><Button type="submit" disabled={busy || (kind === 'transcribe' ? !file : !text.trim())}>Send to {providers[provider]}</Button>
        {busy && <Button variant="outline" type="button" onClick={() => active.current?.abort()}>Stop request</Button>}</div>
      <output>{status}</output>
      {result?.url && <>{kind === 'speech' ? <audio src={result.url} controls aria-label="Provider speech"/> : <img src={result.url} alt="Generated from the submitted model prompt"/>}
        <a href={result.url} download={'fieldwork-' + provider + '.' + (extensions[result.type!] ?? result.type?.split('/')[1])}>Download result</a></>}
      {result?.text !== undefined && <div className="fwa-transcript"><strong>Transcript {result.language && '· ' + result.language}</strong><p>{result.text || 'No speech detected.'}</p></div>}
    </form> : <p>To use this model locally, set <code>AI_GATEWAY_API_KEY</code> on the server. Run <code>npm run dev:api</code> and <code>npm run dev</code>, then open this example on localhost.</p>}
  </details>
}

export function DeviceSpeech({ text }: { text: string }) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  const [selected, setSelected] = useState('')
  const [speaking, setSpeaking] = useState(false)
  const [issue, setIssue] = useState('')
  const current = useRef<SpeechSynthesisUtterance | null>(null)
  useEffect(() => {
    const synth = window.speechSynthesis
    if (!synth) return
    const update = () => setVoices(synth.getVoices().filter(voice => voice.localService))
    update()
    synth.addEventListener('voiceschanged', update)
    return () => {
      synth.removeEventListener('voiceschanged', update)
      if (current.current) { current.current = null; synth.cancel() }
    }
  }, [])
  if (!voices.length) return null
  function play() {
    if (speaking) {
      window.speechSynthesis.cancel()
      current.current = null
      setSpeaking(false)
      return
    }
    const voice = voices.find(voice => voice.voiceURI === selected) ?? voices[0]
    const utterance = new SpeechSynthesisUtterance(text)
    current.current = utterance
    utterance.voice = voice
    utterance.lang = voice.lang
    const finish = () => {
      if (current.current !== utterance) return
      current.current = null
      setSpeaking(false)
    }
    utterance.onend = finish
    utterance.onerror = event => { if (current.current === utterance && event.error !== 'canceled') setIssue('This voice could not play the script.'); finish() }
    setSpeaking(true)
    setIssue('')
    window.speechSynthesis.speak(utterance)
  }
  return <details className="fw-media-provider"><summary>Listen with a device voice</summary>
    <label>Device voice<select value={selected || voices[0].voiceURI} disabled={speaking} onChange={e => setSelected(e.target.value)}>
      {voices.map(voice => <option key={voice.voiceURI} value={voice.voiceURI}>{voice.name} · {voice.lang}</option>)}
    </select></label>
    <Button variant="outline" type="button" disabled={!text.trim() && !speaking} onClick={play}>{speaking ? 'Stop reading' : 'Read script aloud'}</Button>
    {issue && <output>{issue}</output>}
  </details>
}
