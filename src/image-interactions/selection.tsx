import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { useId, useRef, useState, type PointerEvent } from 'react'
import { centeredRegion, clamp, downloadPhoto, draggedRegion, gradeFromInstruction, gradePhoto, lake, lakeAlt, relativePoint, type Point, type Region } from './photo'
import { Controls, ImageDesk, Status } from './surface'

const cabinRegion: Region = { x: 72, y: 35, width: 18, height: 18 }
const brushes = [{ name: 'Small brush', size: 8 }, { name: 'Medium brush', size: 17 }, { name: 'Large brush', size: 28 }]
const coordinateNames = { x: 'Left', y: 'Top', width: 'Width', height: 'Height' }

export function EditRegion() {
  const [source, setSource] = useState(lake)
  const [previousImage, setPreviousImage] = useState<string>()
  const [region, setRegion] = useState<Region | null>(cabinRegion)
  const [previousRegion, setPreviousRegion] = useState<Region | null>()
  const [size, setSize] = useState(17)
  const [instruction, setInstruction] = useState('Warm the light over the boathouse')
  const [status, setStatus] = useState('')
  const [pending, setPending] = useState(false)
  const gesture = useRef<{ start: Point; previous: Region | null; id: number } | null>(null)
  const instructionId = useId()

  function select(next: Region | null) {
    setPreviousRegion(region)
    setRegion(next)
    setStatus('')
  }

  function startSelection(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || gesture.current) return
    const start = relativePoint(event, event.currentTarget)
    gesture.current = { start, previous: region, id: event.pointerId }
    event.currentTarget.setPointerCapture(event.pointerId)
    setRegion(centeredRegion(start, size))
  }

  function moveSelection(event: PointerEvent<HTMLDivElement>) {
    const active = gesture.current
    if (!active || active.id !== event.pointerId) return
    const point = relativePoint(event, event.currentTarget)
    if (Math.hypot(point.x - active.start.x, point.y - active.start.y) < 2) return
    setRegion(draggedRegion(active.start, point))
  }

  function endSelection(event: PointerEvent<HTMLDivElement>) {
    const active = gesture.current
    if (!active || active.id !== event.pointerId) return
    gesture.current = null
    const end = relativePoint(event, event.currentTarget)
    const moved = Math.hypot(end.x - active.start.x, end.y - active.start.y) >= 2
    setPreviousRegion(active.previous)
    setRegion(moved ? draggedRegion(active.start, end) : centeredRegion(active.start, size))
    setStatus('Region selected.')
  }

  function coordinate(field: keyof Region, value: number) {
    if (!region || !Number.isFinite(value)) return
    const max = { x: 100 - region.width, y: 100 - region.height, width: 100 - region.x, height: 100 - region.y }
    select({ ...region, [field]: clamp(value, field === 'width' || field === 'height' ? 2 : 0, max[field]) })
  }

  async function apply() {
    if (!region || pending || !instruction.trim()) return
    const grade = gradeFromInstruction(instruction)
    if (!grade) { setStatus('Try a warm, cool, brighter, misty or grayscale edit.'); return }
    setPending(true)
    setStatus('Applying the local edit…')
    try {
      const edited = await gradePhoto(source, grade, region)
      setPreviousImage(source)
      setSource(edited)
      setStatus(`${grade.name} applied inside the selected region.`)
    } catch {
      setStatus('The edit could not be rendered. Try again.')
    } finally { setPending(false) }
  }

  return <ImageDesk title="Local retouch">
    <div className="fwi-photo fwi-draw" onPointerDown={startSelection} onPointerMove={moveSelection}
      onPointerUp={endSelection} onPointerCancel={() => {
        const previous = gesture.current?.previous
        gesture.current = null
        if (previous !== undefined) setRegion(previous)
      }}>
      <img alt={lakeAlt} src={source} draggable={false} width="1536" height="1024" />
      {region && <span className="fwi-mask" aria-hidden="true" style={{ left: region.x + '%', top: region.y + '%', width: region.width + '%', height: region.height + '%' }} />}
    </div>
    <Controls label="Selection tools">
      {brushes.map(brush => <Button variant="ghost" key={brush.size} type="button" aria-pressed={size === brush.size} onClick={() => setSize(brush.size)}>{brush.name}</Button>)}
      <Button variant="outline" type="button" disabled={previousRegion === undefined} onClick={() => { setRegion(previousRegion ?? null); setPreviousRegion(undefined); setStatus('Selection undone.') }}>Undo selection</Button>
      <Button variant="outline" type="button" disabled={!region} onClick={() => select(null)}>Clear selection</Button>
    </Controls>
    <details className="fwi-details">
      <summary>Region coordinates</summary>
      <p>Set the region as a percentage of the image, or drag directly on the photo.</p>
      {!region ? <Button variant="outline" type="button" onClick={() => select(cabinRegion)}>Select boathouse</Button> : <div className="fwi-coordinates">
        {Object.entries(coordinateNames).map(([field, label]) => <label key={field}>{label} (%)
          <Input type="number" min="0" max="100" value={Number(region[field as keyof Region].toFixed(1))}
            onChange={event => coordinate(field as keyof Region, Number(event.currentTarget.value))} />
        </label>)}
      </div>}
    </details>
    <form className="fwi-form" onSubmit={event => { event.preventDefault(); void apply() }}>
      <label htmlFor={instructionId}>Edit instruction</label>
      <div className="fwi-controls"><Input id={instructionId} value={instruction} maxLength={140} onChange={event => setInstruction(event.currentTarget.value)} />
        <Button type="submit" className="fwi-primary" disabled={!region || pending || !instruction.trim()}>Apply local edit</Button></div>
    </form>
    {source !== lake && <Controls label="Edited image actions">
      <Button variant="outline" type="button" disabled={!previousImage || pending} onClick={() => { if (previousImage) setSource(previousImage); setPreviousImage(undefined); setStatus('Edit undone.') }}>Undo edit</Button>
      <Button variant="outline" type="button" onClick={() => downloadPhoto(source, 'fieldwork-retouch.png')}>Download edit</Button>
    </Controls>}
    <Status>{status}</Status>
  </ImageDesk>
}

const dispatchFacts = [
  { id: 'pickup', title: 'Pickup window', value: '08:30–09:00', detail: 'Dock 4 receives the photography crate between 08:30 and 09:00.' },
  { id: 'state', title: 'Assignment state', value: 'On hold', detail: 'The assignment is paused until the crew confirms its contact number.' },
  { id: 'owner', title: 'Dispatch owner', value: 'Riley Chen', detail: 'Riley can remove the hold after checking the contact number.' },
  { id: 'hold', title: 'Hold notice', value: 'Confirm driver contact before dispatch.', detail: 'The dispatcher needs a reachable driver number before releasing the crate.' },
] as const

type FactId = (typeof dispatchFacts)[number]['id']
interface Mark extends Point { id: number; fact?: FactId }

export function PointAndAsk() {
  const board = useRef<HTMLDivElement>(null)
  const nextId = useRef(0)
  const [marks, setMarks] = useState<Mark[]>([])
  const [question, setQuestion] = useState('What is blocking this dispatch?')
  const [answer, setAnswer] = useState<{ question: string; notes: string[] }>()
  const questionId = useId()

  function add(point: Point, fact?: FactId) {
    if (marks.length >= 5) return
    const id = ++nextId.current
    setMarks(current => [...current, { ...point, fact, id }])
    setAnswer(undefined)
  }

  function markFact(fact: FactId) {
    const panel = board.current
    const item = panel?.querySelector(`[data-fact="${fact}"]`)
    if (!panel || !item) return
    const bounds = item.getBoundingClientRect()
    add(relativePoint({ clientX: bounds.left + bounds.width / 2, clientY: bounds.top + bounds.height / 2 }, panel), fact)
  }

  return <ImageDesk title="Ask about a marked detail">
    <div className="fwi-controls fwi-spread"><p>Select up to five positions on the sample dispatch board.</p>
      <Button variant="outline" type="button" disabled={!marks.length} onClick={() => { setMarks([]); setAnswer(undefined) }}>Clear marks</Button></div>
    <div className="fwi-dispatch" ref={board} onClick={event => {
      const target = (event.target as Element).closest<HTMLElement>('[data-fact]')
      add(relativePoint(event, event.currentTarget), target?.dataset.fact as FactId | undefined)
    }}>
      <div className="fwi-dispatch-heading"><strong>North Lake dispatch</strong><small>Crate 418</small></div>
      <div className="fwi-dispatch-grid">{dispatchFacts.map(fact => <div key={fact.id} data-fact={fact.id}>
        <span>{fact.title}</span><strong>{fact.value}</strong></div>)}</div>
      {marks.map((mark, index) => <span aria-hidden="true" className="fwi-mark-dot" key={mark.id}
        style={{ left: clamp(mark.x, 3, 97) + '%', top: clamp(mark.y, 5, 95) + '%' }}>{index + 1}</span>)}
    </div>
    <details className="fwi-details"><summary>Mark a detail by name</summary>
      <Controls label="Mark locations">{dispatchFacts.map(fact => <Button variant="outline" key={fact.id} type="button" disabled={marks.length >= 5} onClick={() => markFact(fact.id)}>Mark {fact.title.toLowerCase()}</Button>)}</Controls>
    </details>
    {marks.length > 0 && <ol className="fwi-mark-list" aria-label="Selected marks">{marks.map((mark, index) => <li key={mark.id}>
      <span>{dispatchFacts.find(fact => fact.id === mark.fact)?.title || 'Board position'} · {Math.round(mark.x)}%, {Math.round(mark.y)}%</span>
      <Button variant="ghost" type="button" aria-label={`Remove mark ${index + 1}`} onClick={() => { setMarks(marks.filter(item => item.id !== mark.id)); setAnswer(undefined) }}>Remove</Button>
    </li>)}</ol>}
    <form className="fwi-form" onSubmit={event => {
      event.preventDefault()
      if (!marks.length || !question.trim()) return
      setAnswer({ question: question.trim(), notes: marks.map((mark, index) => `Mark ${index + 1}: ${dispatchFacts.find(fact => fact.id === mark.fact)?.detail || 'This marker is outside the labeled dispatch facts.'}`) })
    }}><label htmlFor={questionId}>Question about marks</label>
      <div className="fwi-controls"><Input id={questionId} value={question} maxLength={250} onChange={event => setQuestion(event.currentTarget.value)} />
        <Button className="fwi-primary" disabled={!marks.length || !question.trim()} type="submit">Ask about marks</Button></div>
    </form>
    {answer && <section className="fwi-note" aria-label="Local mark answer"><strong>{answer.question}</strong>
      <ul>{answer.notes.map(note => <li key={note}>{note}</li>)}</ul><small>Answer drawn from the marked fields on this sample board.</small></section>}
  </ImageDesk>
}
