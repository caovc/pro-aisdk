import { Button } from '../../ui/button'
import { Textarea } from '../../ui/textarea'
import { useEffect, useRef, useState } from 'react'
import { DeviceSpeech, MediaProvider } from './media-service'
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
      <div className="fwa-options" aria-label="Example scripts">{scripts.map((s,i) => <Button variant="ghost" key={s} disabled={busy} aria-label={'Use ' + titles[i]} aria-pressed={s === text} onClick={() => edit(s)}>{i + 1}</Button>)}</div></div>
    <form onSubmit={e => {e.preventDefault(); void generate()}}>
      <Textarea id="fwa-text" maxLength={200} value={text} disabled={busy} onChange={e => edit(e.target.value)}/>
      <div className="fwa-controls"><label>Voice<select disabled={busy} value={voice} onChange={e => {setVoice(e.target.value as Voice);setTrack(null)}}>{Object.entries(names).map(([value,name]) => <option key={value} value={value}>{name}</option>)}</select></label>
        <Button type="submit" className="fwa-submit" disabled={!supported || busy}>{busy ? 'Preparing audio…' : 'Generate speech'}</Button></div>
      {!supported && <small>Enter an English script using letters, numbers and basic punctuation.</small>}
    </form>
    <div role="status">{error || (track ? 'Audio ready to play.' : '')}</div>
    {track && <Player track={track} label="Generated speech"/>}
    <DeviceSpeech text={text}/>
  </>
}

function Recording({
  voice,
  index,
  select,
}: {
  voice: Voice
  index: number
  select: (i: number) => void
}) {
  const track = sample(voice, index)
  const audio = useRef<HTMLAudioElement>(null)
  const [duration, setDuration] = useState(0)
  const [position, setPosition] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [rate, setRate] = useState(1)
  const [issue, setIssue] = useState('')
  useEffect(() => {
    const player = audio.current
    if (!player) return
    const measure = () => {
      if (Number.isFinite(player.duration)) setDuration(player.duration)
    }
    player.addEventListener('loadedmetadata', measure)
    player.addEventListener('durationchange', measure)
    measure()
    return () => {
      player.removeEventListener('loadedmetadata', measure)
      player.removeEventListener('durationchange', measure)
    }
  }, [track.src])
  const stamp = (seconds: number) =>
    Math.floor(seconds / 60) + ':' + String(Math.floor(seconds) % 60).padStart(2, '0')
  async function toggle() {
    const player = audio.current
    if (!player) return
    if (!player.paused) {
      player.pause()
      return
    }
    try {
      await player.play()
      setIssue('')
    } catch {
      setIssue('Playback could not start. Try the play button again.')
    }
  }
  return (
    <div className="fwa-recording">
      <div className="fwa-transport">
        <Button variant="ghost"
          type="button"
          className="fwa-play"
          aria-label={playing ? 'Pause recording' : 'Play recording'}
          onClick={() => void toggle()}
        >
          <span aria-hidden="true">{playing ? 'Ⅱ' : '▷'}</span>
        </Button>
        <span className="fwa-clock">
          {stamp(position)} <small>/ {duration ? stamp(duration) : '–:––'}</small>
        </span>
        <details className="fwa-settings">
          <summary aria-label="Player settings" title="Player settings">
            <span aria-hidden="true">⚙</span>
          </summary>
          <div>
            <label>
              Sample audio
              <select value={index} onChange={(e) => select(Number(e.target.value))}>
                {titles.map((name, i) => (
                  <option key={name} value={i}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Playback speed
              <select
                value={rate}
                onChange={(e) => {
                  const value = Number(e.target.value)
                  setRate(value)
                  if (audio.current) audio.current.playbackRate = value
                }}
              >
                {[0.75, 1, 1.25, 1.5, 2].map((speed) => (
                  <option key={speed} value={speed}>
                    {speed}×
                  </option>
                ))}
              </select>
            </label>
            <a
              download={'fieldwork-' + track.name.toLowerCase().replaceAll(' ', '-') + '.mp3'}
              href={track.src}
            >
              Download MP3
            </a>
          </div>
        </details>
      </div>
      <div className="fwa-seek">
        <div className="fwa-signal" aria-hidden="true">
          {track.waveform?.map((height, i, all) => (
            <i
              key={i}
              data-played={duration > 0 && i / all.length <= position / duration}
              style={{ height: height + '%' }}
            />
          ))}
        </div>
        <input
          aria-label="Seek recording"
          type="range"
          min={0}
          max={duration || 0}
          step={0.01}
          value={position}
          disabled={!duration}
          aria-valuetext={stamp(position) + ' of ' + stamp(duration)}
          onChange={(e) => {
            const value = Number(e.target.value)
            if (audio.current) audio.current.currentTime = value
            setPosition(value)
          }}
        />
      </div>
      <audio
        ref={audio}
        aria-label="Sample recording"
        preload="metadata"
        src={track.src}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onTimeUpdate={(e) => setPosition(e.currentTarget.currentTime)}
        onError={() => setIssue('The sample recording could not be loaded.')}
      />
      {issue && <small role="alert">{issue}</small>}
    </div>
  )
}
function Transcribe({ voice }: { voice: Voice }) {
  const [index, setIndex] = useState(voice === 'mica' ? 1 : 0)
  const [visible, setVisible] = useState(false)
  return (
    <>
      <p>Play a studio recording and reveal its prepared English transcript.</p>
      <div className="fwa-recording-label">
        <strong>Sample audio</strong>
        <small>{titles[index]}</small>
      </div>
      <Recording
        key={index}
        voice={voice}
        index={index}
        select={(value) => {
          setIndex(value)
          setVisible(false)
        }}
      />
      <Button variant="outline" className="fwa-submit" disabled={visible} onClick={() => setVisible(true)}>
        Transcribe sample
      </Button>
      <div aria-live="polite">
        {visible && (
          <div className="fwa-transcript">
            <small>Sample transcript · English</small>
            <p>{scripts[index]}</p>
          </div>
        )}
      </div>
    </>
  )
}

export default function AudioPreview({ slug }: { slug: string }) {
  const generate = slug.startsWith('basics-generate-speech')
  const eleven = slug.endsWith('elevenlabs')
  const voice: Voice = eleven ? 'mica' : 'cedar'
  return <section key={slug} className={generate?'fwa':'fwa fwa-transcriber'} aria-label={generate ? 'Speech generator' : 'Audio transcription'}>
    <header><span aria-hidden="true">♫</span><div><small>{eleven ? 'ElevenLabs' : 'OpenAI'} pattern · local audio</small><h3>{generate ? 'Speech studio' : 'Audio transcript'}</h3></div></header>
    {generate ? <Speak initialVoice={voice}/> : <Transcribe voice={voice}/>}
    <MediaProvider slug={slug} initialText={scripts[0]}/>
  </section>
}
