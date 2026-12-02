import { Textarea } from '../ui/textarea'
import { Button } from '../ui/button'
import { useId, useRef, useState, type FormEvent, type KeyboardEvent, type PointerEvent } from 'react'
import { GeographicMap } from './geographic-map'
import { saveFile } from './files'
import { AreaEditor, persistAreas, readAreas, type Area, type Vertex } from './map-areas'
import { Artifact } from './surface'

const mapSeed = [
  { name: 'Library entrance', x: 20, y: 70, note: 'Main check-in point' },
  { name: 'Sorting table', x: 47, y: 41, note: 'Label and sort packets' },
  { name: 'Tool station', x: 79, y: 62, note: 'Shared gloves and trays' },
]
const blocks = [
  [5, 8, 3, 4], [23, 7, 6, 3], [60, 5, 4, 3], [83, 11, 3, 4],
  [8, 31, 4, 3], [12, 54, 3, 2], [29, 61, 4, 3], [7, 77, 3, 4],
  [54, 61, 2, 4], [28, 87, 5, 2], [67, 82, 5, 3], [66, 30, 4, 2],
]
const road = 'M 0,47 Q 15,49 29,59 Q 47,70 66,58 Q 83,46 100,50 M 15,0 Q 14,18 22,31 T 23,70 L 21,100 M 58,0 Q 54,24 61,43 T 61,80 L 61,100 M 0,20 L 17,23 Q 42,25 58,18 T 98,20 M 0,85 Q 32,81 62,80 T 100,76'

function SitePlan() {
  return <g data-map-layer="Site plan">
    <rect width="100" height="100" fill="#f2f0e8" />
    <path d="M 78,0 Q 80,15 91,32 T 94,72 Q 90,87 94,100 H 100 V 0Z" fill="#c7e3e5" />
    <path d="M 25,28 L 54,26 L 57,49 L 35,52 L 28,43Z M 68,53 L 86,46 Q 91,61 86,73 L 69,76Z M 0,69 L 14,70 L 18,76 L 0,79Z" fill="#dce7c9" />
    <path d="M 30,31 L 52,30 M 35,45 L 53,44 M 69,56 L 83,52 M 70,71 L 85,66" fill="none" stroke="#b1c29e" strokeWidth=".4" strokeDasharray="1 1" />
    {blocks.map(([x, y, columns, rows]) => <g key={x + ',' + y}>
      <rect x={x - 1} y={y - 1} width={columns * 3.3 + 1} height={rows * 3.6 + .5} rx=".8" fill="#e9e5d8" stroke="#ddd9cc" strokeWidth=".23" />
      {Array.from({ length: columns * rows }, (_, index) => <rect key={index} x={x + index % columns * 3.3} y={y + Math.floor(index / columns) * 3.6} width={index % 3 === 0 ? 2.3 : 2.7} height={index % 2 === 0 ? 2.1 : 2.65} rx=".25" fill={index % 3 === 0 ? '#cdc7b8' : '#d8d1c0'} />)}
    </g>)}
    <path d={road} stroke="#d3ccba" strokeWidth="2.2" fill="none" />
    <path d={road} stroke="#fcfbf6" strokeWidth="1.6" fill="none" />
    <path d="M 23,70 Q 41,53 47,41 Q 58,34 75,45 L 79,62 M 70,65 Q 75,60 83,66" stroke="#bfb094" strokeWidth=".5" strokeDasharray=".9 1" fill="none" />
    <g fill="#52635e" fontSize="2.1" fontFamily="system-ui,sans-serif">
      <text x="6" y="17">Juniper Row</text>
      <text x="33" y="13">Old Kiln District</text>
      <text x="29" y="82">Mulberry Walk</text>
      <text x="83" y="7">Paper Creek</text>
      <text x="8" y="95">West Reading Room</text>
    </g>
  </g>
}

function parseMap(raw: string): typeof mapSeed {
  const value: unknown = JSON.parse(raw)
  if (!Array.isArray(value) || !value.length || value.length > 30 || !value.every(point =>
    point && typeof point.name === 'string' && point.name.trim() && typeof point.note === 'string' &&
    typeof point.x === 'number' && point.x >= 0 && point.x <= 100 && typeof point.y === 'number' && point.y >= 0 && point.y <= 100,
  )) throw new Error('Enter 1 to 30 points with name, note and coordinates from 0 to 100.')
  return value.map(point => ({ name: point.name, note: point.note, x: point.x, y: point.y }))
}

const zoomSteps = [1, 1.5, 2, 3, 4]
const fullView = { x: 50, y: 50, zoomIndex: 0 }
type MapView = typeof fullView

function constrain(view: MapView): MapView {
  const edge = 50 / zoomSteps[view.zoomIndex]
  return { ...view, x: Math.max(edge, Math.min(100 - edge, view.x)), y: Math.max(edge, Math.min(100 - edge, view.y)) }
}

export function MapArtifact() {
  const [source, setSource] = useState(JSON.stringify(mapSeed, null, 2))
  const [points, setPoints] = useState(mapSeed)
  const [selected, setSelected] = useState(0)
  const [areas, setAreas] = useState(readAreas)
  const [draft, setDraft] = useState<Area[] | null>(null)
  const [activeArea, setActiveArea] = useState(0)
  const [vertex, setVertex] = useState(0)
  const vertexDrag = useRef<{ pointer: number; vertex: number } | null>(null)
  const map = useRef<HTMLDivElement>(null)
  const [tab, setTab] = useState<'Map' | 'Geographic' | 'Source'>('Map')
  const [error, setError] = useState('')
  const [view, setView] = useState(fullView)
  const [layers, setLayers] = useState({ 'Site plan': true, 'Access areas': true, 'Walking route': true })
  const drag = useRef<{ id: number; x: number; y: number; start: MapView } | null>(null)
  const helpId = useId()
  const zoom = zoomSteps[view.zoomIndex]
  const size = 100 / zoom
  const left = view.x - size / 2
  const top = view.y - size / 2
  const target = points[selected]

  function apply(event: FormEvent) {
    event.preventDefault()
    try {
      setPoints(parseMap(source))
      setSelected(0)
      setView(fullView)
      setError('')
      setTab('Map')
    } catch (error) {
      setError(error instanceof SyntaxError ? 'Enter valid JSON.' : error instanceof Error ? error.message : 'Check the point data.')
    }
  }
  function moveVertex(event: PointerEvent<HTMLButtonElement>) {
    if (vertexDrag.current?.pointer !== event.pointerId || !draft || !map.current) return
    const rect = map.current.getBoundingClientRect()
    const coordinate = (n: number) => Math.max(0, Math.min(100, Number(n.toFixed(2))))
    const point: Vertex = [coordinate(left + (event.clientX - rect.left) / rect.width * size), coordinate(top + (event.clientY - rect.top) / rect.height * size)]
    const index = vertexDrag.current.vertex
    setDraft(draft.map((area, i) => i === activeArea ? { ...area, vertices: area.vertices.map((v, j) => j === index ? point : v) } : area))
  }
  function changeZoom(direction: number) {
    setView(current => constrain({ ...current, zoomIndex: Math.max(0, Math.min(zoomSteps.length - 1, current.zoomIndex + direction)) }))
  }
  function moveMap(event: PointerEvent<HTMLDivElement>) {
    if (drag.current?.id !== event.pointerId) return
    const { x, y, start } = drag.current
    const { width, height } = event.currentTarget.getBoundingClientRect()
    const extent = 100 / zoomSteps[start.zoomIndex]
    setView(constrain({ ...start, x: start.x - (event.clientX - x) * extent / width, y: start.y - (event.clientY - y) * extent / height }))
  }
  function mapKeys(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget || event.altKey || event.ctrlKey || event.metaKey) return
    const moves: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
    const move = moves[event.key]
    if (move) setView(current => constrain({ ...current, x: current.x + move[0] * size / 8, y: current.y + move[1] * size / 8 }))
    else if (event.key === '+' || event.key === '=') changeZoom(1)
    else if (event.key === '-') changeZoom(-1)
    else if (event.key === '0') setView(fullView)
    else return
    event.preventDefault()
  }

  return <Artifact title="Courtyard route map" workspace>
    <div className="fwt-actions">
      {(['Map', 'Geographic', 'Source'] as const).map(mode => <Button variant="outline" size="sm" key={mode} type="button" aria-pressed={mode === tab} onClick={() => setTab(mode)}>{mode}</Button>)}
      <Button variant="outline" size="sm" className="fwt-export" type="button" onClick={() => saveFile('courtyard-map.json', JSON.stringify(points, null, 2), 'application/json')}>Export coordinates</Button>
    </div>
    {tab === 'Geographic' ? <GeographicMap /> : tab === 'Source' ? <form className="fwt-form" onSubmit={apply}>
      <label>Map points JSON<Textarea rows={9} value={source} onChange={event => setSource(event.target.value)} spellCheck={false} /></label>
      {error ? <p role="alert">{error}</p> : null}
      <Button variant="outline" size="sm" type="submit" className="fwt-primary">Apply points</Button>
    </form> : <>
      <div className="fwt-map-shell">
        <div ref={map} className="fwt-map" data-pannable={view.zoomIndex > 0} tabIndex={0} role="region" aria-label="Courtyard map" aria-describedby={helpId}
          onKeyDown={mapKeys}
          onPointerDown={event => {
            if (view.zoomIndex === 0 || !event.isPrimary || event.button !== 0 || (event.target as HTMLElement).closest('button')) return
            event.currentTarget.setPointerCapture(event.pointerId)
            drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, start: view }
          }}
          onPointerMove={moveMap}
          onLostPointerCapture={() => { drag.current = null }} >
          <svg viewBox={`${left} ${top} ${size} ${size}`} preserveAspectRatio="none" aria-hidden="true">
            {layers['Site plan'] ? <SitePlan /> : null}
            {layers['Access areas'] ? <g data-map-layer="Access areas">{(draft ?? areas).map((area, i) => <g key={i}>
              <polygon points={area.vertices.map(v => v.join(',')).join(' ')} fill="#6698eb" fillOpacity=".34" stroke={draft && activeArea === i ? '#4b258e' : '#507bc3'} strokeWidth=".42" />
              <text x={area.vertices.reduce((sum, v) => sum + v[0], 0) / area.vertices.length} y={area.vertices.reduce((sum, v) => sum + v[1], 0) / area.vertices.length} textAnchor="middle" fill="#263c53" fontFamily="system-ui,sans-serif" fontSize="2.05">{area.name}</text>
            </g>)}</g> : null}
            {layers['Walking route'] ? <polyline data-map-layer="Walking route" points={points.map(point => `${point.x},${point.y}`).join(' ')} fill="none" stroke="#6949ac" strokeWidth="2.8" vectorEffect="non-scaling-stroke" strokeLinejoin="round" /> : null}
          </svg>
          {draft?.[activeArea]?.vertices.map(([x, y], i) => {
            const px = (x - left) * zoom, py = (y - top) * zoom
            if (px < 0 || px > 100 || py < 0 || py > 100) return null
            return <Button variant="outline" size="icon-xs" key={i} type="button" className="fwt-map-vertex" aria-label={`Edit vertex ${i + 1}`} aria-pressed={i === vertex}
              style={{ left: `clamp(10px, ${px}%, calc(100% - 10px))`, top: `clamp(10px, ${py}%, calc(100% - 10px))` }}
              onClick={() => setVertex(i)} onPointerDown={event => {
                if (!event.isPrimary || event.button !== 0) return
                setVertex(i); vertexDrag.current = { pointer: event.pointerId, vertex: i }; event.currentTarget.setPointerCapture(event.pointerId)
              }} onPointerMove={moveVertex} onLostPointerCapture={() => { vertexDrag.current = null }}>{i + 1}</Button>
          })}
          {points.map((point, index) => {
            const x = (point.x - left) * zoom
            const y = (point.y - top) * zoom
            if (x < 0 || x > 100 || y < 0 || y > 100) return null
            return <Button variant="outline" size="sm" key={index} type="button" className="fwt-map-marker" style={{ left: `clamp(18px, ${x}%, calc(100% - 18px))`, top: `clamp(18px, ${y}%, calc(100% - 18px))` }}
              aria-label={point.name} aria-pressed={selected === index} onClick={() => setSelected(index)}>{index + 1}</Button>
          })}
        </div>
        <span className="fwt-map-north" aria-hidden="true">↑ N</span>
        <div className="fwt-map-control" role="group" aria-label="Map zoom">
          <Button variant="outline" size="sm" type="button" aria-label="Zoom in" disabled={view.zoomIndex === zoomSteps.length - 1} onClick={() => changeZoom(1)}>+</Button>
          <Button variant="outline" size="sm" type="button" aria-label="Zoom out" disabled={view.zoomIndex === 0} onClick={() => changeZoom(-1)}>−</Button>
          <Button variant="outline" size="sm" type="button" onClick={() => setView(fullView)}>Reset view</Button>
        </div>
        <small className="fwt-map-scale">{zoom * 100}% · Site plan</small>
      </div>
      <p id={helpId} className="fwt-map-help">Zoom in to pan. Drag the map or use the arrow keys when the map is focused.</p>
      <fieldset className="fwt-map-layers">
        <legend>Map layers</legend>
        {(Object.keys(layers) as (keyof typeof layers)[]).map(layer => <label key={layer} className="fwt-check">
          <input type="checkbox" disabled={draft !== null && layer === 'Access areas'} checked={layers[layer]} onChange={event => setLayers({ ...layers, [layer]: event.target.checked })} />{layer}
        </label>)}
      </fieldset>
      {draft ? <AreaEditor areas={draft} active={activeArea} select={setActiveArea} vertex={vertex} selectVertex={setVertex} update={setDraft}
        save={() => { setAreas(draft); persistAreas(draft); setDraft(null) }} cancel={() => setDraft(null)} />
        : <Button variant="outline" size="sm" type="button" onClick={() => { setDraft(areas); setActiveArea(0); setVertex(0); setLayers({ ...layers, 'Access areas': true }) }}>Edit access areas</Button>}
      <div className="fwt-box fwt-map-stops">
        <div className="fwt-actions" role="group" aria-label="Route stops">
          {points.map((point, index) => <Button variant="outline" size="sm" key={index} type="button" aria-label={`Center on ${point.name}`} aria-pressed={index === selected} onClick={() => {
            setSelected(index)
            setView(current => constrain({ ...current, x: point.x, y: point.y }))
          }}>{index + 1}. {point.name}</Button>)}
        </div>
        <p role="status"><strong>{target.name}</strong> · {target.note}</p>
      </div>
    </>}
  </Artifact>
}
