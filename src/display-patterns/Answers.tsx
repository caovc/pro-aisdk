import { Card } from '../ui/card'
import { Button } from '../ui/button'
import { useEffect, useRef, useState } from 'react'
import { Choice, Controls, Display, Download, Status, copyText } from './common'
import narration from './supply-brief.mp3?url'
import lowerNarration from './supply-brief-low.mp3?url'

const report = [
  { title: 'Overview', text: 'After three mornings of trail checks, the north path is consistently clear at opening. The south crossing needs additional drainage before the next group arrives.', evidence: 'Field inspection notes, 12–18 November.' },
  { title: 'What changed', text: 'Moving the briefing to the north gate had the largest measurable impact. The median wait at the trailhead fell from 14 to 8 minutes.', evidence: 'Seven volunteer sign-in records.' },
  { title: 'Recommended work', text: 'Open the north gate first, put radio batteries by the entrance, and ask the next crew to record a photo of the south approach.', evidence: 'Equipment trial and crew interview.' },
]
const reportText = '# Trail station response times\n\n' + report.map(section => `## ${section.title}\n\n${section.text}\n\nSource: ${section.evidence}`).join('\n\n')

export function ResearchReport() {
  const [visible, setVisible] = useState(report.length)
  const [running, setRunning] = useState(false)
  const [active, setActive] = useState(0)
  const [notice, setNotice] = useState('')
  const headings = useRef<(HTMLElement | null)[]>([])
  useEffect(() => {
    if (!running || visible >= report.length) return
    const id = setTimeout(() => setVisible(value => value + 1), 530)
    return () => clearTimeout(id)
  }, [visible, running])
  return <Display title="Trail station research report" className="fwd-report">
    <div className="fwi-controls fwi-spread"><small>Three local sources · Operations analysis</small><Controls label="Report actions">
      <Button variant="outline" size="sm" type="button" disabled={visible < report.length} onClick={async () => setNotice(await copyText(reportText))}>Copy report</Button>
      <Download file="trail-station-report.md" content={reportText} label="Download Markdown" />
      <Button variant="outline" size="sm" type="button" onClick={() => { setVisible(0); setRunning(true); setActive(0); setNotice('Replaying local report.') }}>Replay report</Button></Controls></div>
    <div className="fwd-report-layout"><nav aria-label="Report contents" className="fwd-report-nav">
      {report.slice(0, visible).map((section, index) => <Button variant="outline" size="sm" type="button" key={section.title} aria-pressed={active === index} onClick={() => {
        setActive(index); headings.current[index]?.focus(); headings.current[index]?.scrollIntoView({ block: 'nearest' })
      }}>{section.title}</Button>)}
    </nav><article className="fwd-card fwd-report-main">
      <div className="fwd-metrics"><div><strong>8 min</strong><small>Median wait</small></div><div><strong>7</strong><small>Observed arrivals</small></div><div><strong>6 min</strong><small>Wait reduction</small></div></div>
      {report.slice(0, visible).map((section, index) => <section key={section.title} tabIndex={-1} ref={element => { headings.current[index] = element }}>
        <h4>{section.title}</h4><p>{section.text}</p><details><summary>Source {index + 1}</summary><p>{section.evidence}</p></details></section>)}
      {visible < report.length && <p role="status">Preparing section {visible + 1} of {report.length}…</p>}
    </article></div>
    <Status>{notice}</Status>
  </Display>
}

const transcript = 'Two things changed at the field station this month. The supply cabinet now opens at eight in the morning. Volunteers can pick up trail radios from the front desk. Return each radio to its charging cradle before the end of your shift.'
const seconds = (time: number) => `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, '0')}`

export function ReadAloud() {
  const audio = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [duration, setDuration] = useState(0)
  const [rate, setRate] = useState('1×')
  const [voice, setVoice] = useState('Briar')
  const [error, setError] = useState(false)
  function reset() { audio.current?.load(); setPlaying(false); setElapsed(0); setError(false) }
  return <Display title="Listen to a reply" className="fwd-narration">
    <p className="fwd-user-note">What changed at the station this month?</p>
    <p>{transcript}</p>
    <audio ref={audio} preload="metadata" src={voice === 'Briar' ? narration : lowerNarration} onTimeUpdate={event => setElapsed(event.currentTarget.currentTime)}
      onLoadedMetadata={event => { setDuration(event.currentTarget.duration); event.currentTarget.playbackRate = Number.parseFloat(rate) }}
      onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} onError={() => { setError(true); setPlaying(false) }} />
    <Card size="sm" className="fwd-card fwd-audio-controls"><Controls label="Narration controls">
      <Button variant="default" size="sm" className="fwi-primary" type="button" onClick={async () => {
        if (!audio.current) return
        if (playing) audio.current.pause()
        else try { await audio.current.play() } catch { setError(true) }
      }}>{playing ? 'Pause narration' : 'Play narration'}</Button>
      <label className="fwd-seek"><span>{seconds(elapsed)} / {seconds(duration)}</span><input aria-label="Playback position" type="range" min="0" max={duration || 1} step="0.05" value={elapsed}
        onChange={event => { if (audio.current) audio.current.currentTime = Number(event.currentTarget.value); setElapsed(Number(event.currentTarget.value)) }} /></label>
      <Choice label="Speed" value={rate} options={['0.75×', '1×', '1.25×', '1.5×']} onChange={value => { setRate(value); if (audio.current) audio.current.playbackRate = Number.parseFloat(value) }} />
      <Choice label="Voice" value={voice} options={['Briar', 'Reed']} onChange={value => { setVoice(value); reset() }} />
    </Controls></Card>
    {error && <div role="alert" className="fwi-controls"><span>Audio could not be played.</span><Button variant="outline" size="sm" type="button" onClick={reset}>Reload audio</Button></div>}
  </Display>
}
