import { useEffect, useRef, useState } from 'react'
import type { FormEvent, PointerEvent } from 'react'
import { saveFile } from './files'
import { Artifact } from './surface'

type Point = { x: number; y: number }
type Stroke = { color: string; points: Point[] }

function repaint(canvas: HTMLCanvasElement, strokes: Stroke[]) {
  const context = canvas.getContext('2d')
  if (!context) return
  context.fillStyle = '#fbfaff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  for (const stroke of strokes) {
    context.strokeStyle = stroke.color
    context.fillStyle = stroke.color
    context.lineWidth = 4
    context.lineJoin = 'round'
    context.lineCap = 'round'
    context.beginPath()
    context.moveTo(stroke.points[0].x, stroke.points[0].y)
    if (stroke.points.length === 1) {
      context.arc(stroke.points[0].x, stroke.points[0].y, 2, 0, Math.PI * 2)
      context.fill()
    } else {
      stroke.points.slice(1).forEach(point => context.lineTo(point.x, point.y))
      context.stroke()
    }
  }
}

export function DrawingArtifact() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const active = useRef<Stroke | null>(null)
  const [color, setColor] = useState('#543ca9')
  const [strokes, setStrokes] = useState<Stroke[]>([])
  useEffect(() => { if (canvas.current) repaint(canvas.current, strokes) }, [strokes])
  function point(event: PointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    return { x: (event.clientX - rect.left) * event.currentTarget.width / rect.width, y: (event.clientY - rect.top) * event.currentTarget.height / rect.height }
  }
  return <Artifact title="Workshop whiteboard">
    <div className="fwt-actions">
      <label>Ink color<input type="color" value={color} onChange={event => setColor(event.target.value)} /></label>
      <button type="button" disabled={!strokes.length} onClick={() => setStrokes(items => items.slice(0, -1))}>Undo stroke</button>
      <button type="button" disabled={!strokes.length} onClick={() => setStrokes([])}>Clear drawings</button>
      <button type="button" onClick={() => canvas.current?.toBlob(blob => { if (blob) saveFile('whiteboard.png', blob) })}>Download PNG</button>
    </div>
    <canvas ref={canvas} className="fwt-drawing" width={680} height={340} aria-label="Drawing area"
      onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); active.current = { color, points: [point(event)] }; repaint(event.currentTarget, [...strokes, active.current]) }}
      onPointerMove={event => { if (active.current) { active.current.points.push(point(event)); repaint(event.currentTarget, [...strokes, active.current]) } }}
      onPointerUp={() => { const entry = active.current; if (entry) setStrokes(items => [...items, entry]); active.current = null }}
      onPointerCancel={() => { active.current = null; if (canvas.current) repaint(canvas.current, strokes) }}
    />
    <p role="status">{strokes.length} {strokes.length === 1 ? 'stroke' : 'strokes'} saved</p>
  </Artifact>
}

const mapSeed = [
  { name: 'Library entrance', x: 20, y: 70, note: 'Main check-in point' },
  { name: 'Sorting table', x: 47, y: 41, note: 'Label and sort packets' },
  { name: 'Tool station', x: 79, y: 62, note: 'Shared gloves and trays' },
]

function parseMap(raw: string): typeof mapSeed {
  const value: unknown = JSON.parse(raw)
  if (!Array.isArray(value) || !value.length || value.length > 30 || !value.every(point =>
    point && typeof point.name === 'string' && point.name.trim() && typeof point.note === 'string' &&
    typeof point.x === 'number' && point.x >= 0 && point.x <= 100 && typeof point.y === 'number' && point.y >= 0 && point.y <= 100,
  )) throw new Error('Enter a list of points with name, note and coordinates from 0 to 100.')
  return value.map(point => ({ name: point.name, note: point.note, x: point.x, y: point.y }))
}

export function MapArtifact() {
  const [source, setSource] = useState(JSON.stringify(mapSeed, null, 2))
  const [points, setPoints] = useState(mapSeed)
  const [selected, setSelected] = useState(0)
  const [tab, setTab] = useState<'Map' | 'Source'>('Map')
  const [error, setError] = useState('')
  return <Artifact title="Courtyard route map">
    <div className="fwt-actions">{(['Map', 'Source'] as const).map(mode =>
      <button type="button" key={mode} aria-pressed={mode === tab} onClick={() => setTab(mode)}>{mode}</button>)}</div>
    {tab === 'Source' ? <form className="fwt-form" onSubmit={event => {
      event.preventDefault()
      try { setPoints(parseMap(source)); setSelected(0); setError(''); setTab('Map') } catch (error) { setError(error instanceof Error ? error.message : 'Check the point data.') }
    }}><label>Map points JSON<textarea rows={7} value={source} onChange={event => setSource(event.target.value)} /></label>
      {error ? <p role="alert">{error}</p> : null}
      <button type="submit" className="fwt-primary">Apply points</button>
    </form> : <>
      <div className="fwt-map" aria-label="Courtyard map">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polyline points={points.map(point => `${point.x},${point.y}`).join(' ')} fill="none" stroke="#58499c" strokeWidth=".7" />
        </svg>
        {points.map((point, index) => <button type="button" key={index} style={{ left: point.x + '%', top: point.y + '%' }}
          aria-label={point.name} aria-pressed={selected === index} onClick={() => setSelected(index)}>{index + 1}</button>)}
      </div>
      <p role="status"><strong>{points[selected].name}</strong> · {points[selected].note}</p>
    </>}
    <button type="button" onClick={() => saveFile('courtyard-map.json', JSON.stringify(points, null, 2), 'application/json')}>Export coordinates</button>
  </Artifact>
}

const sceneSeed = { shape: 'Sphere', color: '#6952b5', angle: 35 }
export function SceneArtifact() {
  const [scene, setScene] = useState(sceneSeed)
  const [source, setSource] = useState(JSON.stringify(sceneSeed, null, 2))
  const [error, setError] = useState('')
  function apply(event: FormEvent) {
    event.preventDefault()
    try {
      const value = JSON.parse(source)
      if (!['Sphere', 'Cube'].includes(value.shape) || typeof value.color !== 'string' || !/^#[a-f\d]{6}$/i.test(value.color) ||
          typeof value.angle !== 'number' || value.angle < 0 || value.angle > 360) throw new Error()
      setScene({ shape: value.shape, color: value.color, angle: value.angle }); setError('')
    } catch { setError('Choose Sphere or Cube, a six-digit color and an angle from 0 to 360.') }
  }
  return <Artifact title="Scene inspector"><div className="fwt-split">
    <form className="fwt-form" onSubmit={apply}><label>Scene JSON<textarea rows={6} value={source} onChange={event => setSource(event.target.value)} /></label>
      {error ? <p role="alert">{error}</p> : null}<button className="fwt-primary" type="submit">Render scene</button></form>
    <div className="fwt-scene" role="img" aria-label={`${scene.shape} rotated ${scene.angle} degrees`}>
      <div className="fwt-shape" data-shape={scene.shape} style={{ '--shape': scene.color, '--angle': `${scene.angle}deg` } as React.CSSProperties}>
        {scene.shape === 'Cube' ? ['front', 'back', 'left', 'right', 'top', 'bottom'].map(face => <i key={face} data-face={face} />) : null}
      </div>
    </div>
  </div>
    <label>Inspect angle<input type="range" min={0} max={360} value={scene.angle} onChange={event => {
      const next = { ...scene, angle: event.target.valueAsNumber }; setScene(next); setSource(JSON.stringify(next, null, 2))
    }} /></label>
    <button type="button" onClick={() => saveFile('scene.json', JSON.stringify(scene, null, 2), 'application/json')}>Export scene JSON</button>
  </Artifact>
}

interface CardSpec { title: string; caption: string; color: string }
const cardSeed: CardSpec = { title: 'Seed exchange day', caption: 'Bring labeled packets to the courtyard.', color: '#523d98' }
function cardSpec(raw: string): CardSpec {
  const data = JSON.parse(raw)
  if (typeof data.title !== 'string' || !data.title.trim() || typeof data.caption !== 'string' || !/^#[a-f\d]{6}$/i.test(data.color)) {
    throw new Error('Provide a title, caption and six-digit hex color.')
  }
  return { title: data.title.slice(0, 70), caption: data.caption.slice(0, 100), color: data.color }
}

function paintCard(canvas: HTMLCanvasElement, card: CardSpec, progress = 1) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const { width, height } = canvas
  ctx.fillStyle = card.color
  ctx.fillRect(0, 0, width, height)
  ctx.fillStyle = '#ffffff22'
  ctx.fillRect(0, height * .84, width * progress, height * .16)
  ctx.globalAlpha = Math.min(1, progress * 4 + .05)
  ctx.fillStyle = '#fff'
  ctx.font = 'bold 43px system-ui'
  ctx.fillText(card.title, 36, height * .46, width - 72)
  ctx.font = '20px system-ui'
  ctx.fillText(card.caption, 36, height * .60, width - 72)
  ctx.globalAlpha = 1
}

export function RasterArtifact({ motion = false }: { motion?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const recorder = useRef<MediaRecorder | null>(null)
  const captureFrame = useRef<number | null>(null)
  const [source, setSource] = useState(JSON.stringify(cardSeed, null, 2))
  const [spec, setSpec] = useState(cardSeed)
  const [now, setNow] = useState(motion ? 0 : 3)
  const [playing, setPlaying] = useState(false)
  const [error, setError] = useState('')
  const [recording, setRecording] = useState(false)
  const [message, setMessage] = useState('')
  useEffect(() => { if (canvas.current) paintCard(canvas.current, spec, now / 3) }, [now, spec])
  useEffect(() => {
    if (!playing) return
    const timer = window.setInterval(() => setNow(value => Math.min(3, value + .05)), 50)
    return () => window.clearInterval(timer)
  }, [playing])
  useEffect(() => { if (now >= 3 && playing) setPlaying(false) }, [now, playing])
  useEffect(() => () => {
    if (captureFrame.current !== null) window.cancelAnimationFrame(captureFrame.current)
    if (recorder.current?.state === 'recording') {
      recorder.current.onstop = null
      recorder.current.stop()
      recorder.current.stream.getTracks().forEach(track => track.stop())
    }
  }, [])

  function render(event: FormEvent) {
    event.preventDefault()
    try { setSpec(cardSpec(source)); setNow(motion ? 0 : 3); setPlaying(false); setError('') }
    catch (error) { setError(error instanceof Error ? error.message : 'Check the JSON.') }
  }

  function exportMotion() {
    if (!canvas.current || typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported('video/webm')) {
      setMessage('This browser cannot record WebM.')
      return
    }
    setPlaying(false)
    const frame = document.createElement('canvas')
    frame.width = canvas.current.width
    frame.height = canvas.current.height
    paintCard(frame, spec, 0)
    const stream = frame.captureStream(30)
    const writer = new MediaRecorder(stream, { mimeType: 'video/webm' })
    recorder.current = writer
    const fragments: Blob[] = []
    writer.ondataavailable = event => fragments.push(event.data)
    writer.onstop = () => {
      stream.getTracks().forEach(track => track.stop())
      saveFile('event-title.webm', new Blob(fragments, { type: 'video/webm' }))
      setRecording(false)
      setMessage('Video exported.')
    }
    writer.start()
    setRecording(true)
    setMessage('Recording three seconds…')
    const start = performance.now()
    function draw(time: number) {
      const progress = Math.min(1, (time - start) / 3000)
      paintCard(frame, spec, progress)
      if (progress < 1) captureFrame.current = requestAnimationFrame(draw)
      else { captureFrame.current = null; writer.stop() }
    }
    captureFrame.current = requestAnimationFrame(draw)
  }

  return <Artifact title={motion ? 'Motion title renderer' : 'Image card renderer'}>
    <form className="fwt-split" onSubmit={render}>
      <label>Card JSON<textarea rows={7} value={source} onChange={event => setSource(event.target.value)} /></label>
      <canvas ref={canvas} className="fwt-raster" width={640} height={360} aria-label={spec.title} />
      {error ? <p role="alert">{error}</p> : null}
      <button type="submit" className="fwt-primary">Render card</button>
    </form>
    {motion ? <>
      <label>Playback time<input type="range" min={0} max={3} step={.05} value={now} onChange={event => { setPlaying(false); setNow(event.target.valueAsNumber) }} /></label>
      <div className="fwt-actions"><button type="button" onClick={() => { if (!playing && now >= 3) setNow(0); setPlaying(value => !value) }}>{playing ? 'Pause' : 'Play'}</button>
        <button type="button" disabled={recording} onClick={exportMotion}>Export WebM</button><p role="status">{message}</p></div>
    </> : <button type="button" onClick={() => canvas.current?.toBlob(blob => { if (blob) saveFile('event-card.png', blob) })}>Download PNG</button>}
  </Artifact>
}
