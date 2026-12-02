import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { useEffect, useId, useState } from 'react'
import { downloadPhoto, gradeFromInstruction, gradePhoto, grades, lake, lakeAlt, type Grade } from './photo'
import { Controls, ImageDesk, Status } from './surface'

function buildSet(prompt: string, attempt: number): Grade[] {
  const preferred = gradeFromInstruction(prompt)
  const options = grades.filter(grade => grade.id !== preferred?.id)
  const start = Array.from(prompt).reduce((n, char) => n + (char.codePointAt(0) ?? 0), attempt) % options.length
  const rotated = [...options.slice(start), ...options.slice(0, start)]
  return (preferred ? [preferred, ...rotated] : rotated).slice(0, 4)
}

const initialPrompt = 'Warm sunrise over a mountain lake'

export function ImageResults() {
  const [draft, setDraft] = useState(initialPrompt)
  const [prompt, setPrompt] = useState(initialPrompt)
  const [attempt, setAttempt] = useState(0)
  const [selected, setSelected] = useState<string>()
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const promptId = useId()
  const options = buildSet(prompt, attempt)
  const picked = options.find(result => result.id === selected) ?? options[0]

  async function exportSelection() {
    setBusy(true)
    try {
      downloadPhoto(await gradePhoto(lake, picked), `fieldwork-selection-${picked.id}.png`)
      setNotice(`Downloaded ${picked.name}.`)
    } catch { setNotice('The selected result could not be exported.') }
    finally { setBusy(false) }
  }

  return <ImageDesk title="Image contact sheet">
    <div className="fwi-gallery" role="group" aria-label="Image results">{options.map((option, index) => <Button variant="ghost" type="button" key={option.id}
      aria-pressed={picked.id === option.id} onClick={() => { setSelected(option.id); setNotice(`Selected ${option.name}.`) }}>
      <img src={lake} alt="" width="1536" height="1024" style={{ filter: option.filter }} />
      <span><small>{String(index + 1).padStart(2, '0')}</small>{option.name}</span>
    </Button>)}</div>
    <form className="fwi-form" onSubmit={event => {
      event.preventDefault()
      if (!draft.trim()) return
      setPrompt(draft.trim()); setAttempt(value => value + 1); setSelected(undefined); setNotice('Refreshed the local result set.')
    }}><label htmlFor={promptId}>Describe a treatment</label>
      <div className="fwi-controls"><Input id={promptId} maxLength={140} value={draft} onChange={event => setDraft(event.currentTarget.value)} />
        <Button type="submit" disabled={!draft.trim()}>Regenerate set</Button></div>
    </form>
    <div className="fwi-controls fwi-spread"><p>Selected: <strong>{picked.name}</strong></p>
      <Button variant="outline" className="fwi-primary" type="button" disabled={busy} onClick={() => { void exportSelection() }}>Download selected</Button></div>
    <Status>{notice}</Status>
  </ImageDesk>
}

const cells = Array.from({ length: 96 }, (_, index) => (index * 31 + Math.floor(index / 11) * 43 + 9) % 100)
type RevealMode = 'automatic' | 'manual' | 'simulation'

function RevealPanel({ mode, title }: { mode: RevealMode; title: string }) {
  const [progress, setProgress] = useState(0)
  const [running, setRunning] = useState(mode === 'automatic')
  const [interruption, setInterruption] = useState<'paused' | 'cancelled' | null>(null)
  const complete = progress >= 100
  useEffect(() => {
    if (!running || complete) return
    const timeout = setTimeout(() => setProgress(current => Math.min(100, current + 10)), 145)
    return () => clearTimeout(timeout)
  }, [running, complete, progress])

  function restart() { setProgress(0); setInterruption(null); setRunning(true) }
  function stop(kind: 'paused' | 'cancelled') {
    setRunning(false)
    setInterruption(kind)
    if (kind === 'cancelled') setProgress(0)
  }
  const phase = complete ? 'Image ready' : interruption === 'paused' ? 'Reveal paused' : interruption === 'cancelled' ? 'Simulation stopped' :
    progress > 63 ? 'Bringing out details' : progress > 25 ? 'Developing color' : 'Setting composition'

  return <section className="fwi-loader-panel" aria-label={title}>
    <h4>{title}</h4>
    <div className="fwi-loader-photo">
      <img src={lake} alt={lakeAlt} width="1536" height="1024" aria-hidden={!complete} />
      {!complete && <div aria-hidden="true" className="fwi-mosaic">{cells.map((stage, index) => <span key={index}
        style={{ opacity: stage < progress ? 0 : .63 + stage / 400 }} />)}</div>}
    </div>
    <div role="status" className="fwi-loader-phase">{phase}</div>
    <progress aria-label={title + ' progress'} value={progress} max="100" />
    <Controls label={title + ' controls'}>
      {mode === 'manual' ? <Button variant="outline" type="button" onClick={() => {
        setProgress(complete ? 0 : 100); setInterruption(null)
      }}>{complete ? 'Reset reveal' : 'Reveal image'}</Button> : mode === 'automatic' ?
        <Button variant="outline" type="button" onClick={() => {
          if (complete) restart()
          else if (running) stop('paused')
          else { setInterruption(null); setRunning(true) }
        }}>{complete ? 'Replay reveal' : running ? 'Pause reveal' : 'Resume reveal'}</Button> :
        running && !complete ? <Button variant="outline" type="button" onClick={() => stop('cancelled')}>Stop simulation</Button> :
          <Button variant="outline" type="button" onClick={restart}>{complete ? 'Run again' : 'Start simulation'}</Button>}
    </Controls>
  </section>
}

export function ImageLoader() {
  return <ImageDesk title="Progressive image reveal">
    <div className="fwi-loaders">
      <RevealPanel mode="automatic" title="Automatic reveal" />
      <RevealPanel mode="manual" title="Manual reveal" />
      <RevealPanel mode="simulation" title="Render simulation" />
    </div>
  </ImageDesk>
}
