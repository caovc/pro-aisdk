import { MediaProvider } from '../free-blocks/previews/media-service'
import { Card } from '../ui/card'
import { Button } from '../ui/button'
import { useEffect, useRef, useState } from 'react'
import { Choice, Controls, Display, Download, Status, copyText } from './common'
import { ReadCustomText } from './ReadCustomText'
import { fieldReport as report, fieldReportText as reportText, printableReport } from './report-data'
import narration from './supply-brief.mp3?url'
import lowerNarration from './supply-brief-low.mp3?url'

export function ResearchReport() {
  const [visible, setVisible] = useState(report.length)
  const [running, setRunning] = useState(false)
  const [active, setActive] = useState(0)
  const [notice, setNotice] = useState('')
  const printFrame = useRef<HTMLIFrameElement>(null)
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
      <Download file="trail-station-report.html" content={printableReport} mime="text/html" label="Download printable report" />
      <Button variant="outline" size="sm" disabled={visible < report.length} onClick={() => printFrame.current?.contentWindow?.print()}>Print report</Button>
      <Button variant="outline" size="sm" type="button" onClick={() => { setVisible(0); setRunning(true); setActive(0); setNotice('Replaying local report.') }}>Replay report</Button></Controls></div>
    <div className="fwd-report-layout"><nav aria-label="Report contents" className="fwd-report-nav">
      {report.slice(0, visible).map((section, index) => <Button variant="outline" size="sm" type="button" key={section.title} aria-pressed={active === index} onClick={() => {
        setActive(index); headings.current[index]?.focus(); headings.current[index]?.scrollIntoView({ block: 'nearest' })
      }}>{section.title}</Button>)}
    </nav><article className="fwd-card fwd-report-main">
      <div className="fwd-metrics"><div><strong>8 min</strong><small>Median wait</small></div><div><strong>7</strong><small>Observed arrivals</small></div><div><strong>6 min</strong><small>Wait reduction</small></div></div>
      {report.slice(0, visible).map((section, index) => <section key={section.title} tabIndex={-1} ref={element => { headings.current[index] = element }}>
        <h4>{section.title}</h4><p>{section.text}</p><details><summary>Source {index + 1}</summary><p>{section.evidence}</p>
          <table aria-label={section.title + ' source records'}><tbody>{section.records.map(([label, entry]) =>
            <tr key={label}><th scope="row">{label}</th><td>{entry}</td></tr>)}</tbody></table></details></section>)}
      {visible < report.length && <p role="status">Preparing section {visible + 1} of {report.length}…</p>}
    </article></div>
    <iframe ref={printFrame} title="Printable research report" className="fwd-print-frame" aria-hidden="true" tabIndex={-1} srcDoc={printableReport} />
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
    <MediaProvider slug="speech-openai" initialText={transcript} />
    <ReadCustomText samplePlaying={playing} rate={Number.parseFloat(rate)} interruptAudio={() => audio.current?.pause()} />
    {error && <div role="alert" className="fwi-controls"><span>Audio could not be played.</span><Button variant="outline" size="sm" type="button" onClick={reset}>Reload audio</Button></div>}
  </Display>
}
