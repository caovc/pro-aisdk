import { useEffect, useState } from 'react'
import cues from './audio-fixtures/cues.json'
import waveforms from './audio-fixtures/waveforms.json'
import './audio.css'

const scripts = [
  'The blue door opens into the print studio.',
  'Meet at the river steps after lunch.',
  'Bring a map and a pencil to the workshop.',
]
const titles = ['Print studio', 'River walk', 'Map workshop']
const names = { cedar: 'Cedar', mica: 'Mica' }
type Voice = keyof typeof names
type Track = { src: string; name: string; format: 'mp3' | 'wav'; waveform?: number[] }

function sample(voice: Voice, index: number): Track {
  return {
    src: new URL(`./audio-fixtures/${voice}-s${index}.mp3`, import.meta.url).href,
    name: titles[index], format: 'mp3',
    waveform: waveforms[(voice + '-s' + index) as keyof typeof waveforms],
  }
}

function waveFile(samples: Float32Array, rate: number) {
  const bytes = new ArrayBuffer(44 + samples.length * 2)
  const view = new DataView(bytes)
  function label(offset: number, text: string) {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i))
  }
  label(0, 'RIFF')
  view.setUint32(4, bytes.byteLength - 8, true)
  label(8, 'WAVEfmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, rate, true)
  view.setUint32(28, rate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  label(36, 'data')
  view.setUint32(40, samples.length * 2, true)
  samples.forEach((value, i) => view.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, value)) * 32767), true))
  return new Blob([bytes], { type: 'audio/wav' })
}

async function renderSpeech(text: string, voice: Voice): Promise<Track> {
  const words = text.toLowerCase().match(/[a-z]+|[0-9]/g) ?? []
  const example = scripts.findIndex(s => s.toLowerCase().match(/[a-z]+/g)?.join(' ') === words.join(' '))
  if (example >= 0) return sample(voice, example)

  const response = await fetch(new URL(`./audio-fixtures/${voice}.mp3`, import.meta.url))
  if (!response.ok) throw new Error('The local voice file could not be loaded.')
  const rate = 16000
  const decoder = new OfflineAudioContext(1, 1, rate)
  const buffer = await decoder.decodeAudioData(await response.arrayBuffer())
  const source = buffer.getChannelData(0)
  const bank: Record<string, number[]> = cues[voice]
  const clips: Float32Array[] = []
  for (const word of words) {
    const keys = bank['w' + word] ? ['w' + word] : [...word].map(letter => 'l' + letter)
    for (const key of keys) {
      const [offset, size] = bank[key]
      clips.push(source.subarray(offset, offset + size))
    }
    clips.push(new Float32Array(Math.round(rate * .08)))
  }
  const joined = new Float32Array(clips.reduce((length, clip) => length + clip.length, 0))
  let at = 0
  for (const clip of clips) { joined.set(clip, at); at += clip.length }
  return { src: URL.createObjectURL(waveFile(joined, rate)), name: 'Custom script', format: 'wav' }
}

function Player({ track, label }: { track: Track; label: string }) {
  return <div className="fwa-player"><strong>{track.name}</strong>
    <div className="fwa-signal" aria-hidden="true">{track.waveform?.map((height, i) => <i key={i} style={{height: height + '%'}}/>)}</div>
    <audio key={track.src} aria-label={label} controls preload="metadata" src={track.src}/>
    <a download={'fieldwork-' + track.name.toLowerCase().replaceAll(' ', '-') + '.' + track.format} href={track.src}>Download {track.format.toUpperCase()}</a>
  </div>
}

function Speak({ initialVoice }: { initialVoice: Voice }) {
  const [text, setText] = useState(scripts[0])
  const [voice, setVoice] = useState<Voice>(initialVoice)
  const [track, setTrack] = useState<Track | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => () => { if (track?.format === 'wav') URL.revokeObjectURL(track.src) }, [track])
  const supported = Boolean(text.match(/[a-z0-9]/i)) && !/[^A-Za-z0-9\s.,!?'"():;-]/.test(text)
  async function generate() {
    if (busy || !supported) return
    setBusy(true); setError('')
    try { setTrack(await renderSpeech(text, voice)) }
    catch { setError('This browser could not load the voice. Try a sample script.'); setTrack(null) }
    finally { setBusy(false) }
  }
  function edit(value: string) { setText(value); setTrack(null); setError('') }
  return <>
    <p>Listen to an original script with an offline studio voice. New words are spelled aloud.</p>
    <div className="fwa-line"><label htmlFor="fwa-text">Script <small>{text.length}/200</small></label>
      <div className="fwa-options" aria-label="Example scripts">{scripts.map((s,i) => <button key={s} disabled={busy} aria-label={'Use ' + titles[i]} aria-pressed={s === text} onClick={() => edit(s)}>{i + 1}</button>)}</div></div>
    <form onSubmit={e => {e.preventDefault(); void generate()}}>
      <textarea id="fwa-text" maxLength={200} value={text} disabled={busy} onChange={e => edit(e.target.value)}/>
      <div className="fwa-controls"><label>Voice<select disabled={busy} value={voice} onChange={e => {setVoice(e.target.value as Voice);setTrack(null)}}>{Object.entries(names).map(([value,name]) => <option key={value} value={value}>{name}</option>)}</select></label>
        <button className="fwa-submit" disabled={!supported || busy}>{busy ? 'Preparing audio…' : 'Generate speech'}</button></div>
      {!supported && <small>Enter an English script using letters, numbers and basic punctuation.</small>}
    </form>
    <div role="status">{error || (track ? 'Audio ready to play.' : '')}</div>
    {track && <Player track={track} label="Generated speech"/>}
  </>
}

function Transcribe({ voice }: { voice: Voice }) {
  const [index, setIndex] = useState(voice === 'mica' ? 1 : 0)
  const [visible, setVisible] = useState(false)
  return <>
    <p>Play a bundled recording, then reveal its prepared transcript.</p>
    <label>Sample audio<select value={index} onChange={e => {setIndex(Number(e.target.value));setVisible(false)}}>{titles.map((title,i) => <option key={title} value={i}>{title}</option>)}</select></label>
    <Player track={sample(voice, index)} label="Sample recording"/>
    <button className="fwa-submit" disabled={visible} onClick={() => setVisible(true)}>Transcribe sample</button>
    <div aria-live="polite">{visible && <div className="fwa-transcript"><small>Sample transcript · English</small><p>{scripts[index]}</p></div>}</div>
  </>
}

export default function AudioPreview({ slug }: { slug: string }) {
  const generate = slug.startsWith('basics-generate-speech')
  const eleven = slug.endsWith('elevenlabs')
  const voice: Voice = eleven ? 'mica' : 'cedar'
  return <section key={slug} className="fwa" aria-label={generate ? 'Speech generator' : 'Audio transcription'}>
    <header><span aria-hidden="true">♫</span><div><small>{eleven ? 'ElevenLabs' : 'OpenAI'} pattern · local audio</small><h3>{generate ? 'Speech studio' : 'Audio transcript'}</h3></div></header>
    {generate ? <Speak initialVoice={voice}/> : <Transcribe voice={voice}/>}
  </section>
}
