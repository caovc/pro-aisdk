import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { clamp, lake } from '../image-interactions/photo'
import { Controls, Display, Download, Status, copyText } from './common'
import { itineraries, paintMap, routeLegs, toCoordinates, type MapPoint } from './terrain'
import './document-map.css'

const center = { x: 0, y: 0 }
const km = (distance: number) => `${distance.toFixed(2)} km`

export function MapItinerary() {
  const [day, setDay] = useState(0)
  const [selected, setSelected] = useState(0)
  const [zoom, setZoom] = useState(100)
  const [pan, setPan] = useState<MapPoint>(center)
  const [overview, setOverview] = useState(false)
  const [notice, setNotice] = useState('')
  const canvas = useRef<HTMLCanvasElement>(null)
  const drag = useRef<{ id: number; x: number; y: number; origin: MapPoint } | null>(null)
  const agenda = itineraries[day]
  const stop = agenda.stops[selected]
  const legs = routeLegs(agenda)
  const distance = legs.reduce((total, leg) => total + leg.distance, 0)
  const text = `${agenda.title}\nIllustrative route · ${km(distance)}\n` + agenda.stops.map((item, index) =>
    `${item.time} — ${item.title}: ${item.note}\n${item.minutes} min on site · ${item.condition}${index ? ' · ' + km(legs[index - 1].distance) + ' from previous stop' : ''}`).join('\n')
  const geoJson = JSON.stringify({ type: 'FeatureCollection', features: [
    ...legs.map(leg => ({ type: 'Feature', properties: { from: leg.from, to: leg.to, kilometers: Number(leg.distance.toFixed(3)), illustrative: true },
      geometry: { type: 'LineString', coordinates: leg.path.map(toCoordinates) } })),
    ...agenda.stops.map(item => ({ type: 'Feature', properties: { title: item.title, time: item.time, minutes: item.minutes, condition: item.condition, illustrative: true },
      geometry: { type: 'Point', coordinates: toCoordinates(item) } })),
  ] }, null, 2)

  useEffect(() => { if (canvas.current) paintMap(canvas.current, routeLegs(itineraries[day]), selected) }, [day, selected])

  function panFromKeyboard(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return
    const directions: Record<string, MapPoint> = {
      ArrowRight: { x: -6, y: 0 }, ArrowLeft: { x: 6, y: 0 }, ArrowUp: { x: 0, y: 6 }, ArrowDown: { x: 0, y: -6 },
    }
    const delta = directions[event.key]
    if (!delta) return
    event.preventDefault()
    setPan(current => ({ x: clamp(current.x + delta.x, -45, 45), y: clamp(current.y + delta.y, -45, 45) }))
  }

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || (event.target as HTMLElement).closest('button')) return
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, origin: pan }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const active = drag.current
    if (!active || active.id !== event.pointerId) return
    const { clientWidth, clientHeight } = event.currentTarget
    setPan({ x: clamp(active.origin.x + (event.clientX - active.x) / clientWidth * 100, -45, 45),
      y: clamp(active.origin.y + (event.clientY - active.y) / clientHeight * 100, -45, 45) })
  }

  function centerStop() {
    setPan({ x: (50 - stop.x) * zoom / 100, y: (50 - stop.y) * zoom / 100 })
    setNotice(`Centered on ${stop.title}.`)
  }

  return <Display title="Field route itinerary" className="fwd-itinerary fwd-terrain-itinerary">
    <Controls label="Itinerary day">{itineraries.map((item, index) => <button type="button" key={item.title} aria-pressed={day === index}
      onClick={() => { setDay(index); setSelected(0); setPan(center); setNotice('') }}>Day {index + 1}</button>)}</Controls>
    <div className="fwd-itinerary-layout">
      <div className="fwd-map" role="region" aria-label="Schematic field map" tabIndex={0} onKeyDown={panFromKeyboard}
        onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={() => { drag.current = null }} onPointerCancel={() => { drag.current = null }}>
        <div className="fwd-map-plot" style={{ transform: `translate(${pan.x}%,${pan.y}%) scale(${zoom / 100})` }}>
          <canvas ref={canvas} width="720" height="530" aria-hidden="true" />
          {agenda.stops.map((item, index) => <button type="button" style={{ left: item.x + '%', top: item.y + '%' }} key={item.title}
            aria-label={`Map stop ${index + 1}: ${item.title}`} aria-pressed={selected === index} onClick={() => setSelected(index)}>{index + 1}</button>)}
        </div>
      </div>
      <div className="fwd-card fwd-itinerary-details"><h4>{agenda.title}</h4><p className="fwd-small">{agenda.description}</p>
        <ul className="fwd-stop-list" aria-label="Stops">{agenda.stops.map((item, index) => <li key={item.title}>
          <button type="button" aria-pressed={selected === index} onClick={() => setSelected(index)}>{item.time} · {item.title}</button></li>)}</ul>
        <article aria-label="Selected stop details" className="fwd-stop-detail"><img src={lake} alt="" />
          <div><strong>{stop.title}</strong><p>{stop.note}</p><small>{stop.minutes} min on site · {stop.condition}</small></div></article>
        {selected > 0 && <p className="fwd-small">{km(legs[selected - 1].distance)} from {legs[selected - 1].from}</p>}
      </div>
    </div>
    <Controls label="Map actions"><button type="button" aria-label="Zoom out map" disabled={zoom === 85} onClick={() => setZoom(clamp(zoom - 15, 85, 130))}>−</button>
      <span className="fwd-small">{zoom}%</span><button type="button" aria-label="Zoom in map" disabled={zoom === 130} onClick={() => setZoom(clamp(zoom + 15, 85, 130))}>+</button>
      <button type="button" onClick={centerStop}>Center selected stop</button>
      <button type="button" onClick={() => { setPan(center); setZoom(100); setNotice('Map view reset.') }}>Reset map view</button></Controls>
    <Controls label="Route exports"><button type="button" aria-expanded={overview} onClick={() => setOverview(!overview)}>{overview ? 'Hide route overview' : 'Show route overview'}</button>
      <button type="button" onClick={async () => setNotice(await copyText(text))}>Copy itinerary</button>
      <Download file="field-route.txt" content={text} label="Download itinerary" />
      <Download file="field-route.geojson" content={geoJson} mime="application/geo+json" label="Download route GeoJSON" /></Controls>
    {overview && <div className="fwd-card" aria-label="Route legs"><strong>{km(distance)} total</strong><ul className="fwd-route-legs">{legs.map((leg, index) => <li key={leg.to}>
      <button type="button" aria-pressed={selected === index + 1} onClick={() => setSelected(index + 1)}>{leg.from} → {leg.to} · {km(leg.distance)}</button></li>)}</ul></div>}
    <p className="fwd-small">Illustrative route. Drag or use arrow keys on the map to pan.</p><Status>{notice}</Status>
  </Display>
}
