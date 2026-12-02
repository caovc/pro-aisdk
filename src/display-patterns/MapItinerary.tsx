import { Button } from '../ui/button'
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { clamp, lake } from '../image-interactions/photo'
import { Controls, Display, Download, Status, copyText } from './common'
import { PlaceLookup } from './PlaceLookup'
import { drivingRoute, readRoute } from './geo-itinerary'
import { itineraries, paintMap, routeLegs, toCoordinates, type Itinerary, type MapPoint } from './terrain'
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
  const [imported, setImported] = useState<Itinerary>()
  const [routing, setRouting] = useState(false)
  const [streetMap, setStreetMap] = useState(false)
  const activeRequest = useRef<AbortController | undefined>(undefined)
  const loadSequence = useRef(0)
  useEffect(() => () => { loadSequence.current++; activeRequest.current?.abort() }, [])
  const agenda = imported ?? itineraries[day]
  const stop = agenda.stops[selected]
  const legs = routeLegs(agenda)
  const distance = legs.reduce((total, leg) => total + leg.distance, 0)
  const geography = Boolean(agenda.geographic)
  const [longitude, latitude] = toCoordinates(stop)
  const streetUrl = `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=16/${latitude}/${longitude}`
  const bbox = [Math.max(-180, longitude - .009), Math.max(-85, latitude - .006), Math.min(180, longitude + .009), Math.min(85, latitude + .006)].join(',')
  const streetEmbed = 'https://www.openstreetmap.org/export/embed.html?' + new URLSearchParams({ bbox, layer: 'mapnik', marker: `${latitude},${longitude}` })
  const text = `${agenda.title}\n${geography ? 'Geographic route' : 'Illustrative route'} · ${km(distance)}\n` + agenda.stops.map((item, index) =>
    `${item.time} — ${item.title}: ${item.note}\n${item.minutes} min on site · ${item.condition}${index ? ' · ' + km(legs[index - 1].distance) + ' from previous stop' : ''}`).join('\n')
  const geoJson = JSON.stringify({ type: 'FeatureCollection', features: [
    ...legs.map(leg => ({ type: 'Feature', properties: { from: leg.from, to: leg.to, kilometers: Number(leg.distance.toFixed(3)), illustrative: !geography },
      geometry: { type: 'LineString', coordinates: leg.path.map(toCoordinates) } })),
    ...agenda.stops.map(item => ({ type: 'Feature', properties: { title: item.title, time: item.time, minutes: item.minutes, condition: item.condition, note: item.note, illustrative: !geography },
      geometry: { type: 'Point', coordinates: toCoordinates(item) } })),
  ] }, null, 2)

  useEffect(() => { if (canvas.current) paintMap(canvas.current, routeLegs(agenda), selected, Boolean(agenda.geographic)) }, [agenda, selected, streetMap])

  function resetView() {
    setSelected(0); setPan(center); setZoom(100); setOverview(false); setStreetMap(false)
  }

  function stopLoading() {
    loadSequence.current++
    activeRequest.current?.abort()
    setRouting(false)
  }

  async function importRoute(file: File) {
    stopLoading()
    const sequence = loadSequence.current
    try {
      if (file.size > 1024 * 1024) throw new Error('Choose a GeoJSON file under 1 MB.')
      const route = readRoute(JSON.parse(await file.text()), file.name.replace(/\.(geojson|json)$/i, ''))
      if (sequence !== loadSequence.current) return
      resetView(); setImported(route); setNotice(`Loaded ${route.stops.length} geographic stops.`)
    } catch (error) { if (sequence === loadSequence.current) setNotice(error instanceof Error ? error.message : 'Could not read the route.') }
  }

  function pointFeatures() {
    return agenda.stops.map(stop => ({ type: 'Feature', properties: { ...stop }, geometry: { type: 'Point', coordinates: toCoordinates(stop) } }))
  }

  async function findRoad() {
    stopLoading()
    const sequence = loadSequence.current
    const control = new AbortController()
    activeRequest.current = control
    const timer = setTimeout(() => control.abort(), 18000)
    setRouting(true); setNotice('Requesting a driving route from OSRM…')
    try {
      const road = await drivingRoute(agenda.stops.map(toCoordinates), control.signal)
      if (sequence !== loadSequence.current) return
      const points = pointFeatures()
      const lines = road.map(path => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: path } }))
      setImported(readRoute({ type: 'FeatureCollection', features: [...points, ...lines] }, agenda.title))
      setNotice('Driving route loaded from OSRM. Distances follow the displayed geometry.')
    } catch (error) {
      if (sequence === loadSequence.current) setNotice(control.signal.aborted ? 'Routing timed out. Try again.' : error instanceof TypeError ? 'The road routing service is unavailable.' : error instanceof Error ? error.message : 'Could not load road directions.')
    } finally { clearTimeout(timer); if (sequence === loadSequence.current) setRouting(false) }
  }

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
    <Controls label="Itinerary day">{itineraries.map((item, index) => <Button variant="outline" size="sm" type="button" key={index} aria-pressed={!imported && day === index}
      onClick={() => { stopLoading(); resetView(); setImported(undefined); setDay(index); setNotice('') }}>Day {index + 1}</Button>)}</Controls>
    <div className="fwd-itinerary-layout">
      {streetMap ? <div className="fwd-street-map">
        <iframe title="OpenStreetMap centered on selected stop" src={streetEmbed} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" />
        <a href={streetUrl} target="_blank" rel="noreferrer">Open street map · © OpenStreetMap contributors</a>
      </div> : <div className="fwd-map" role="region" aria-label={geography ? "Geographic route map" : "Schematic field map"} tabIndex={0} onKeyDown={panFromKeyboard}
        onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={() => { drag.current = null }} onPointerCancel={() => { drag.current = null }}>
        <div className="fwd-map-plot" style={{ transform: `translate(${pan.x}%,${pan.y}%) scale(${zoom / 100})` }}>
          <canvas ref={canvas} width="720" height="530" aria-hidden="true" />
          {agenda.stops.map((item, index) => <Button variant="outline" size="sm" type="button" style={{ left: item.x + '%', top: item.y + '%' }} key={index}
            aria-label={`Map stop ${index + 1}: ${item.title}`} aria-pressed={selected === index} onClick={() => setSelected(index)}>{index + 1}</Button>)}
        </div>
      </div>}
      <div className="fwd-card fwd-itinerary-details"><h4>{agenda.title}</h4><p className="fwd-small">{agenda.description}</p>
        <ul className="fwd-stop-list" aria-label="Stops">{agenda.stops.map((item, index) => <li key={index}>
          <Button variant="outline" size="sm" type="button" aria-pressed={selected === index} onClick={() => setSelected(index)}>{item.time} · {item.title}</Button></li>)}</ul>
        <article aria-label="Selected stop details" className="fwd-stop-detail">{!geography && <img src={lake} alt="" />}
          <div><strong>{stop.title}</strong><p>{stop.note}</p><small>{[stop.minutes ? `${stop.minutes} min on site` : '', stop.condition, geography ? `${latitude.toFixed(5)}, ${longitude.toFixed(5)}` : ''].filter(Boolean).join(' · ')}</small></div></article>
        {selected > 0 && <p className="fwd-small">{km(legs[selected - 1].distance)} from {legs[selected - 1].from}</p>}
      </div>
    </div>
    <Controls label="Map actions"><Button variant="outline" size="sm" type="button" aria-label="Zoom out map" disabled={streetMap || zoom === 85} onClick={() => setZoom(clamp(zoom - 15, 85, 130))}>−</Button>
      <span className="fwd-small">{zoom}%</span><Button variant="outline" size="sm" type="button" aria-label="Zoom in map" disabled={streetMap || zoom === 130} onClick={() => setZoom(clamp(zoom + 15, 85, 130))}>+</Button>
      <Button variant="outline" size="sm" type="button" disabled={streetMap} onClick={centerStop}>Center selected stop</Button>
      <Button variant="outline" size="sm" type="button" onClick={() => { setPan(center); setZoom(100); setNotice('Map view reset.') }}>Reset map view</Button>
      <Button variant="outline" size="sm" aria-pressed={streetMap} disabled={Math.abs(latitude) >= 85} title={Math.abs(latitude) >= 85 ? 'Street tiles end near 85° latitude' : undefined} onClick={() => setStreetMap(!streetMap)}>{streetMap ? 'Show route map' : 'Show street map'}</Button></Controls>
    <Controls label="Route exports"><Button variant="outline" size="sm" type="button" aria-expanded={overview} onClick={() => setOverview(!overview)}>{overview ? 'Hide route overview' : 'Show route overview'}</Button>
      <Button variant="outline" size="sm" type="button" onClick={async () => setNotice(await copyText(text))}>Copy itinerary</Button>
      <Download file="field-route.txt" content={text} label="Download itinerary" />
      <Download file="field-route.geojson" content={geoJson} mime="application/geo+json" label="Download route GeoJSON" /></Controls>
    {overview && <div className="fwd-card" aria-label="Route legs"><strong>{km(distance)} total</strong><ul className="fwd-route-legs">{legs.map((leg, index) => <li key={leg.to}>
      <Button variant="outline" size="sm" type="button" aria-pressed={selected === index + 1} onClick={() => setSelected(index + 1)}>{leg.from} → {leg.to} · {km(leg.distance)}</Button></li>)}</ul></div>}
    <details className="fwd-entity-index"><summary>Route sources</summary><Controls label="Geographic data">
      <label className="fwd-file">Import route GeoJSON<input type="file" accept=".geojson,.json,application/geo+json,application/json" onChange={event => {
        const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''; if (file) void importRoute(file)
      }} /></label>
      {routing ? <Button variant="outline" size="sm" onClick={() => { stopLoading(); setNotice('Routing canceled.') }}>Cancel routing</Button> :
        <Button variant="outline" size="sm" onClick={findRoad}>Find driving route</Button>}
      <a href={streetUrl} target="_blank" rel="noreferrer">Open selected coordinates</a></Controls>
      <p className="fwd-small">Import ordered GeoJSON points, with optional route lines. Driving directions send stop coordinates to OSRM. Street maps load OpenStreetMap for the selected stop.</p>
      <PlaceLookup disabled={agenda.stops.length >= 24} onAdd={place => {
        stopLoading()
        const features = [...pointFeatures(), { type: 'Feature', properties: { title: place.title }, geometry: { type: 'Point', coordinates: place.coordinates } }]
        const existing = routeLegs(agenda).map(leg => ({ type: 'Feature', geometry: { type: 'LineString', coordinates: leg.path.map(toCoordinates) } }))
        existing.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: [toCoordinates(agenda.stops.at(-1)!), place.coordinates] } })
        setImported(readRoute({ type: 'FeatureCollection', features: [...features, ...existing] }, agenda.title))
        setSelected(agenda.stops.length); setPan(center); setNotice('Place added to the itinerary.')
      }} /></details>
    <p className="fwd-small">{geography ? 'Geographic route.' : 'Illustrative route.'} Drag or use arrow keys on the route map to pan.</p><Status>{notice}</Status>
  </Display>
}
