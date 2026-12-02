import { useEffect, useId, useRef, useState } from 'react'
import { clamp } from '../image-interactions/photo'
import { Choice, Controls, Display, Download, Status, copyText } from './common'
import pages from './brief.json'
import brief from './field-station-brief.pdf?url'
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
      <button type="button" disabled={visible < report.length} onClick={async () => setNotice(await copyText(reportText))}>Copy report</button>
      <Download file="trail-station-report.md" content={reportText} label="Download Markdown" />
      <button type="button" onClick={() => { setVisible(0); setRunning(true); setActive(0); setNotice('Replaying local report.') }}>Replay report</button></Controls></div>
    <div className="fwd-report-layout"><nav aria-label="Report contents" className="fwd-report-nav">
      {report.slice(0, visible).map((section, index) => <button type="button" key={section.title} aria-pressed={active === index} onClick={() => {
        setActive(index); headings.current[index]?.focus(); headings.current[index]?.scrollIntoView({ block: 'nearest' })
      }}>{section.title}</button>)}
    </nav><article className="fwd-card fwd-report-main">
      <div className="fwd-metrics"><div><strong>8 min</strong><small>Median wait</small></div><div><strong>7</strong><small>Observed arrivals</small></div><div><strong>6 min</strong><small>Wait reduction</small></div></div>
      {report.slice(0, visible).map((section, index) => <section key={section.title} tabIndex={-1} ref={element => { headings.current[index] = element }}>
        <h4>{section.title}</h4><p>{section.text}</p><details><summary>Source {index + 1}</summary><p>{section.evidence}</p></details></section>)}
      {visible < report.length && <p role="status">Preparing section {visible + 1} of {report.length}…</p>}
    </article></div>
    <Status>{notice}</Status>
  </Display>
}

export function PdfViewer() {
  const [page, setPage] = useState(0)
  const [zoom, setZoom] = useState('100%')
  const [query, setQuery] = useState('')
  const pageInfo = pages[page]
  const term = query.trim().toLowerCase()
  const matches = term ? pages.flatMap((item, index) => item.paragraphs.some(text => text.toLowerCase().includes(term)) ? [index] : []) : []
  const searchId = useId()

  return <Display title="Field station PDF" className="fwd-pdf">
    <Controls label="PDF controls">
      <button type="button" disabled={page === 0} onClick={() => setPage(value => value - 1)}>Previous page</button>
      <span className="fwd-small" role="status">Page {page + 1} of {pages.length}</span>
      <button type="button" disabled={page === pages.length - 1} onClick={() => setPage(value => value + 1)}>Next page</button>
      <Choice label="Zoom" value={zoom} options={['75%', '100%', '125%']} onChange={setZoom} />
      <a href={brief} download="field-station-brief.pdf">Download PDF</a>
    </Controls>
    <div className="fwd-form"><label htmlFor={searchId}>Find in document</label><input id={searchId} type="search" value={query} onChange={event => setQuery(event.currentTarget.value)} />
      {term && <div className="fwi-controls">{matches.length ? matches.map(index => <button type="button" key={index}
        onClick={() => setPage(index)}>Match on page {index + 1}</button>) : <span className="fwd-small">No matching pages.</span>}</div>}</div>
    <div className="fwd-pdf-layout"><div className="fwd-pdf-pages" role="group" aria-label="Page previews">{pages.map((item, index) => <button type="button"
      key={item.title} aria-pressed={page === index} onClick={() => setPage(index)}><small>Page {index + 1}</small>{item.title}</button>)}</div>
      <article className="fwd-card fwd-pdf-page" aria-label={pageInfo.title} style={{ fontSize: `${Number.parseInt(zoom, 10) / 100 * 14}px` }}>
        <small>{pageInfo.kicker}</small><h4>{pageInfo.title}</h4>
        {pageInfo.paragraphs.map(text => <p key={text}>{term && text.toLowerCase().includes(term) ? <mark>{text}</mark> : text}</p>)}
      </article>
    </div>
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
    <div className="fwd-card fwd-audio-controls"><Controls label="Narration controls">
      <button className="fwi-primary" type="button" onClick={async () => {
        if (!audio.current) return
        if (playing) audio.current.pause()
        else try { await audio.current.play() } catch { setError(true) }
      }}>{playing ? 'Pause narration' : 'Play narration'}</button>
      <label className="fwd-seek"><span>{seconds(elapsed)} / {seconds(duration)}</span><input aria-label="Playback position" type="range" min="0" max={duration || 1} step="0.05" value={elapsed}
        onChange={event => { if (audio.current) audio.current.currentTime = Number(event.currentTarget.value); setElapsed(Number(event.currentTarget.value)) }} /></label>
      <Choice label="Speed" value={rate} options={['0.75×', '1×', '1.25×', '1.5×']} onChange={value => { setRate(value); if (audio.current) audio.current.playbackRate = Number.parseFloat(value) }} />
      <Choice label="Voice" value={voice} options={['Briar', 'Reed']} onChange={value => { setVoice(value); reset() }} />
    </Controls></div>
    {error && <div role="alert" className="fwi-controls"><span>Audio could not be played.</span><button type="button" onClick={reset}>Reload audio</button></div>}
  </Display>
}

const entities = [
  { id: 'trail', title: 'North trail', type: 'Route', x: 48, y: 34, note: 'Primary access for the morning field crew.' },
  { id: 'radio', title: 'Radio kits', type: 'Equipment', x: 18, y: 55, note: 'Stored at the front desk beside spare batteries.' },
  { id: 'station', title: 'Field station', type: 'Place', x: 55, y: 68, note: 'Meet here before the equipment check.' },
  { id: 'crew', title: 'Survey crew', type: 'Team', x: 80, y: 42, note: 'Records route changes and coordinates the shift.' },
  { id: 'dock', title: 'Boathouse', type: 'Place', x: 25, y: 18, note: 'Sheltered meeting point on the lake.' },
  { id: 'log', title: 'Field log', type: 'Document', x: 71, y: 82, note: 'Contains the last route inspection and supply handoff.' },
] as const
const relations: readonly (readonly [string, string])[] = [['trail', 'radio'], ['trail', 'station'], ['trail', 'crew'], ['dock', 'trail'], ['station', 'log'], ['radio', 'station'], ['crew', 'log']]

export function KnowledgeGraph() {
  const [selected, setSelected] = useState<string>('trail')
  const [query, setQuery] = useState('')
  const [nearby, setNearby] = useState(false)
  const [zoom, setZoom] = useState(100)
  const active = entities.find(node => node.id === selected) ?? entities[0]
  const friends = relations.filter(pair => pair.includes(active.id)).flat()
  const visible = entities.filter(node => (!nearby || friends.includes(node.id)) && (node.title + ' ' + node.type).toLowerCase().includes(query.trim().toLowerCase()))
  const search = useId()
  return <Display title="Fieldwork knowledge graph" className="fwd-graph">
    <div className="fwi-controls"><label htmlFor={search}>Find an entity</label><input id={search} value={query} type="search" onChange={event => setQuery(event.currentTarget.value)} />
      <button type="button" aria-pressed={nearby} onClick={() => setNearby(!nearby)}>Nearby entities</button></div>
    <div className="fwd-graph-layout"><div className="fwd-graph-canvas"><div className="fwd-graph-map" style={{ transform: `scale(${zoom / 100})` }}>
      {relations.map(([from, to]) => {
        const start = visible.find(node => node.id === from)
        const end = visible.find(node => node.id === to)
        if (!start || !end) return null
        return <i aria-hidden="true" className="fwd-edge" key={from + to} style={{ left: start.x + '%', top: start.y + '%',
          width: Math.hypot(end.x - start.x, end.y - start.y) + '%', transform: `rotate(${Math.atan2(end.y - start.y, end.x - start.x)}rad)` }} />
      })}
      {visible.map(node => <button type="button" key={node.id} aria-pressed={active.id === node.id} style={{ left: node.x + '%', top: node.y + '%' }}
        onClick={() => setSelected(node.id)}>{node.title}</button>)}
    </div></div><aside className="fwd-card"><small>{active.type}</small><h4>{active.title}</h4><p>{active.note}</p><p>{new Set(friends).size - 1} connected entities</p></aside></div>
    {!visible.length && <p role="status">No matching entities.</p>}
    <Controls label="Graph zoom"><button type="button" aria-label="Zoom out" disabled={zoom <= 85} onClick={() => setZoom(clamp(zoom - 15, 85, 130))}>−</button>
      <span className="fwd-small">{zoom}%</span><button type="button" aria-label="Zoom in" disabled={zoom >= 130} onClick={() => setZoom(clamp(zoom + 15, 85, 130))}>+</button>
      <button type="button" onClick={() => setZoom(100)}>Reset zoom</button></Controls>
  </Display>
}
