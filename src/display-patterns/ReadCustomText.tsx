import { useEffect, useId, useRef, useState } from 'react'
import { Button } from '../ui/button'
import { Textarea } from '../ui/textarea'
import { NativeSelect, NativeSelectOption } from '../ui/native-select'

export function ReadCustomText({ rate, interruptAudio, samplePlaying }: { rate: number; samplePlaying: boolean; interruptAudio: () => void }) {
  const [text, setText] = useState('')
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  const [voice, setVoice] = useState('')
  const [state, setState] = useState<'idle' | 'talking' | 'paused'>('idle')
  const [notice, setNotice] = useState('')
  const task = useRef<SpeechSynthesisUtterance | null>(null)
  const id = useId()
  const engine = typeof window !== 'undefined' ? window.speechSynthesis : undefined
  useEffect(() => {
    if (!engine) return
    const list = () => setVoices(engine.getVoices())
    list(); engine.addEventListener('voiceschanged', list)
    return () => { engine.removeEventListener('voiceschanged', list); if (task.current) { task.current = null; engine.cancel() } }
  }, [engine])

  useEffect(() => {
    if (samplePlaying && task.current) { task.current = null; engine?.cancel(); setState('idle') }
  }, [engine, samplePlaying])

  function stop() {
    task.current = null; engine?.cancel(); setState('idle'); setNotice('Reading stopped.')
  }
  function speak() {
    if (!engine || !text.trim()) return
    interruptAudio()
    if (state === 'paused') { engine.resume(); setState('talking'); return }
    if (state === 'talking') { engine.pause(); setState('paused'); return }
    const utterance = new SpeechSynthesisUtterance(text.trim())
    utterance.voice = voices.find(item => item.voiceURI === voice) ?? null
    utterance.rate = rate
    utterance.onend = () => { if (task.current === utterance) { task.current = null; setState('idle'); setNotice('Reading complete.') } }
    utterance.onerror = event => {
      if (task.current !== utterance) return
      task.current = null; setState('idle'); setNotice(`Voice unavailable (${event.error}). Try another installed voice.`)
    }
    task.current = utterance; setNotice(''); setState('talking')
    engine.speak(utterance)
  }

  return <details className="fwd-entity-index"><summary>Read your own text</summary>
    <div className="fwd-form"><label htmlFor={id}>Text to read</label><Textarea id={id} maxLength={2000} rows={3} disabled={state !== 'idle'} value={text} onChange={event => setText(event.currentTarget.value)} />
      <label>System voice <NativeSelect value={voice} onChange={event => setVoice(event.currentTarget.value)} disabled={state !== 'idle'}>
        <NativeSelectOption value="">System default</NativeSelectOption>{voices.map(item => <NativeSelectOption key={item.voiceURI} value={item.voiceURI}>{item.name} · {item.lang}</NativeSelectOption>)}</NativeSelect></label>
      <div className="fwi-controls"><Button size="sm" disabled={!engine || !text.trim()} onClick={speak}>
        {state === 'talking' ? 'Pause reading' : state === 'paused' ? 'Resume reading' : 'Read text'}</Button>
        <Button variant="outline" size="sm" onClick={stop} disabled={state === 'idle'}>Stop reading</Button></div>
      <span role="status">{engine ? notice : 'System speech is unavailable in this browser.'}</span>
    </div>
  </details>
}
