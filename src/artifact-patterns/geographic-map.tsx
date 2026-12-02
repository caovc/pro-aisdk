import { Textarea } from '../ui/textarea'
import { Input } from '../ui/input'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Button } from '../ui/button'
import { saveFile } from './files'
import { fitMap, project, readCollection, sample, shortestPath, wrap, type Coordinate, type Feature } from './geographic-data'

type TileSource = { template: string; attribution: string }
type Address = { name: string; point: Coordinate }
const Width = 800, Height = 420
const key = 'fieldwork.artifact.geographic.v1'
function load() {
  try { return readCollection(localStorage.getItem(key) || JSON.stringify(sample)) } catch { return sample }
}
function tileSource(value: string, attribution: string): TileSource {
  if (!['{z}', '{x}', '{y}'].every(token => value.includes(token)) || !attribution.trim()) throw new Error('Include {z}, {x}, {y} and the tile provider’s attribution.')
  if (new URL(value).protocol !== 'https:') throw new Error('Use an HTTPS tile URL.')
  return { template: value.trim(), attribution: attribution.trim() }
}

export function GeographicMap() {
  const [data, setData] = useState(load)
  const [input, setInput] = useState(() => JSON.stringify(data, null, 2))
  const [camera, setCamera] = useState(() => fitMap(data))
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<Address | null>(null)
  const [query, setQuery] = useState('')
  const [found, setFound] = useState<Address[] | null>(null)
  const [lookedUp, setLookedUp] = useState('')
  const [tileUrl, setTileUrl] = useState('')
  const [credit, setCredit] = useState('')
  const [tiles, setTiles] = useState<TileSource | null>(null)
  const [tileError, setTileError] = useState('')
  const [from, setFrom] = useState(0), [to, setTo] = useState(1)
  const [showRoute, setShowRoute] = useState(false)
  const [geocoder, setGeocoder] = useState('')
  const [busy, setBusy] = useState(false)
  const request = useRef<AbortController | null>(null)
  const lastSearch = useRef(0)
  const cache = useRef(new Map<string, Address[]>())
  const pointer = useRef<{ id: number; clientX: number; clientY: number; camera: typeof camera } | null>(null)
  const stops = useMemo(() => data.features.flatMap(f => f.geometry.type === 'Point' ? [{ name: f.properties.name, point: f.geometry.coordinates }] : []), [data])
  const route = useMemo(() => showRoute && stops[from] && stops[to] ? shortestPath(data, stops[from].point, stops[to].point) : null, [data, stops, from, to, showRoute])
  useEffect(() => () => { request.current?.abort() }, [])
  const count = 2 ** camera.zoom, pixels = count * 256
  function position(point: Coordinate) {
    const [x, y] = project(point)
    return [(wrap(x, camera.x) - camera.x) * pixels + Width / 2, (y - camera.y) * pixels + Height / 2]
  }
  function linePath(path: Coordinate[]) { return path.map((v, i) => (i ? 'L' : 'M') + position(v).join(' ')).join(' ') }
  function focus(address: Address) {
    const [x, y] = project(address.point)
    setSelected(address); setCamera(current => ({ ...current, x, y }))
  }
  function openCollection(event: FormEvent) {
    event.preventDefault()
    try {
      const next = readCollection(input)
      setData(next); setCamera(fitMap(next)); setSelected(null); setFound(null); setError(''); setFrom(0); setTo(1); setShowRoute(false)
      try { localStorage.setItem(key, JSON.stringify(next)) } catch { /* Browsers may disable storage. */ }
    } catch (failure) { setError(failure instanceof SyntaxError ? 'Enter valid GeoJSON.' : (failure as Error).message) }
  }
  async function search(event: FormEvent) {
    event.preventDefault()
    const term = query.trim()
    if (!term || busy) return
    setLookedUp(term); setFound(null); setError('')
    if (!geocoder.trim()) { setFound(stops.filter(stop => stop.name.toLowerCase().includes(term.toLowerCase()))); return }
    try {
      const url = new URL(geocoder.trim())
      if (url.protocol !== 'https:') throw new Error('Use an HTTPS search endpoint.')
      url.searchParams.set('q', term); url.searchParams.set('format', 'jsonv2'); url.searchParams.set('limit', '5')
      const existing = cache.current.get(url.href)
      if (existing) { setFound(existing); return }
      if (Date.now() - lastSearch.current < 1100) throw new Error('Wait a moment before searching again.')
      request.current?.abort()
      const controller = new AbortController()
      request.current = controller
      lastSearch.current = Date.now()
      setBusy(true)
      const response = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' }, credentials: 'omit' })
      if (!response.ok) throw new Error('The address service returned HTTP ' + response.status + '.')
      const rows: unknown = await response.json()
      if (!Array.isArray(rows)) throw new Error('The address service returned an unsupported response.')
      const results: Address[] = rows.slice(0, 5).flatMap(item => {
        const lon = Number(item?.lon), lat = Number(item?.lat)
        return typeof item?.display_name === 'string' && item?.lat != null && item?.lon != null &&
          Number.isFinite(lon) && Number.isFinite(lat) && Math.abs(lon) <= 180 && Math.abs(lat) <= 85.05112878
          ? [{ name: item.display_name, point: [lon, lat] as Coordinate }] : []
      })
      cache.current.set(url.href, results); setFound(results)
    } catch (failure) { if ((failure as Error).name !== 'AbortError') setError((failure as Error).message) }
    finally { setBusy(false) }
  }
  const tileImages = []
  const x0 = camera.x * count - Width / 512, y0 = camera.y * count - Height / 512
  if (tiles) {
    for (let x = Math.floor(x0); x < x0 + Width / 256; x++) for (let y = Math.max(0, Math.floor(y0)); y < Math.min(count, y0 + Height / 256); y++) {
      const src = tiles.template.replaceAll('{z}', String(camera.zoom)).replaceAll('{x}', String(((x % count) + count) % count)).replaceAll('{y}', String(y))
      tileImages.push(<image key={x + '-' + y} href={src} x={(x - x0) * 256} y={(y - y0) * 256} width={256} height={256}
        onError={() => setTileError('Some map tiles could not be loaded. The geographic features are still available.')} />)
    }
  }
  function draw(f: Feature, i: number) {
    if (f.geometry.type === 'Point') {
      const [x, y] = position(f.geometry.coordinates)
      return <g key={i}><circle cx={x} cy={y} r={6} fill="#6e4ba4" stroke="white" strokeWidth={2} /><text x={x + 9} y={y - 8}>{f.properties.name}</text></g>
    }
    return f.geometry.type === 'Polygon'
      ? <path key={i} fill="#719ee5" fillOpacity=".36" fillRule="evenodd" stroke="#597bb4" d={f.geometry.coordinates.map(ring => linePath(ring) + ' Z').join(' ')} />
      : <path key={i} d={linePath(f.geometry.coordinates)} stroke="#9689a6" strokeWidth={3} fill="none" />
  }
  return <section className="fwt-geographic" aria-label="Geographic map workspace">
    <svg role="img" aria-label="Geographic map" viewBox={`0 0 ${Width} ${Height}`} tabIndex={0}
      onPointerDown={event => { if (!event.isPrimary || event.button !== 0) return
        event.currentTarget.setPointerCapture(event.pointerId); pointer.current = { id: event.pointerId, clientX: event.clientX, clientY: event.clientY, camera }
      }} onLostPointerCapture={() => { pointer.current = null }}
      onPointerMove={event => {
        const start = pointer.current
        if (start?.id !== event.pointerId) return
        const scale = Width / event.currentTarget.getBoundingClientRect().width / pixels
        setCamera({ ...start.camera, x: start.camera.x - (event.clientX - start.clientX) * scale, y: Math.min(1, Math.max(0, start.camera.y - (event.clientY - start.clientY) * scale)) })
      }} onKeyDown={event => {
        const delta: Record<string, Coordinate> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
        const move = delta[event.key]
        if (move) { event.preventDefault(); setCamera({ ...camera, x: camera.x + move[0] * 60 / pixels, y: Math.min(1, Math.max(0, camera.y + move[1] * 60 / pixels)) }) }
      }}>
      {tileImages}
      {data.features.map((f, i) => f.geometry.type === 'Polygon' && draw(f, i))}
      {data.features.map((f, i) => f.geometry.type === 'LineString' && draw(f, i))}
      {route ? <path data-route="selected" d={linePath(route.coordinates)} stroke="#6a3caa" strokeWidth={5} fill="none" /> : null}
      {data.features.map((f, i) => f.geometry.type === 'Point' && draw(f, i))}
      {selected ? <circle cx={position(selected.point)[0]} cy={position(selected.point)[1]} r={12} fill="none" stroke="#55308e" strokeWidth={3} /> : null}
    </svg>
    <div className="fwt-actions">
      <Button variant="outline" size="sm" disabled={camera.zoom >= 19} onClick={() => setCamera({ ...camera, zoom: camera.zoom + 1 })}>Zoom in</Button>
      <Button variant="outline" size="sm" disabled={camera.zoom <= 1} onClick={() => setCamera({ ...camera, zoom: camera.zoom - 1 })}>Zoom out</Button>
      <Button variant="outline" size="sm" onClick={() => setCamera(fitMap(data))}>Fit features</Button>
      <small>Zoom {camera.zoom}{tiles ? ' · ' + tiles.attribution : ''}</small>
    </div>
    {tileError ? <p role="alert">{tileError}</p> : null}
    <form className="fwt-actions" onSubmit={search}>
      <label>Find a place<Input value={query} maxLength={180} onChange={e => setQuery(e.target.value)} /></label>
      <Button variant="outline" size="sm" type="submit" disabled={busy || !query.trim()}>{busy ? 'Searching…' : 'Search places'}</Button>
    </form>
    {found ? <div className="fwt-actions">{found.length ? found.map((address, i) => <Button variant="outline" size="sm" key={i} onClick={() => focus(address)}>{address.name}</Button>) : <p>No place found for “{lookedUp}”.</p>}</div> : null}
    {selected ? <p role="status">{selected.name} · {selected.point[1].toFixed(5)}°, {selected.point[0].toFixed(5)}°</p> : null}
    {stops.length > 1 ? <div className="fwt-box"><div className="fwt-actions">
      {['From stop', 'To stop'].map((label, i) => <label key={label}>{label}<select value={i ? to : from} onChange={e => { (i ? setTo : setFrom)(Number(e.target.value)); setShowRoute(false) }}>
        {stops.map((stop, j) => <option key={j} value={j}>{stop.name}</option>)}</select></label>)}
      <Button variant="outline" size="sm" disabled={from === to} onClick={() => setShowRoute(true)}>Find shortest path</Button></div>
      {showRoute ? route ? <div className="fwt-actions"><p role="status">{Math.round(route.metres)} m · {route.coordinates.length - 1} path segments</p>
        <Button variant="outline" size="sm" onClick={() => saveFile('walking-route.geojson', JSON.stringify({ type: 'Feature', properties: { name: stops[from].name + ' to ' + stops[to].name, metres: route.metres }, geometry: { type: 'LineString', coordinates: route.coordinates } }), 'application/geo+json')}>Export route</Button></div> : <p role="status">These stops do not share a connected path in this collection.</p> : null}
    </div> : null}
    <details><summary>GeoJSON features</summary><form className="fwt-form" onSubmit={openCollection}>
      <label>Feature collection<Textarea rows={6} maxLength={500000} spellCheck={false} value={input} onChange={e => setInput(e.target.value)} /></label>
      <div className="fwt-actions"><Button variant="outline" size="sm" type="submit">Load collection</Button><Button variant="outline" size="sm" onClick={() => saveFile('site.geojson', JSON.stringify(data, null, 2), 'application/geo+json')}>Export collection</Button></div>
    </form></details>
    <details><summary>Map services</summary><div className="fwt-form">
      <label>XYZ tile URL<Input type="url" placeholder="https://your-map.example/{z}/{x}/{y}.png" value={tileUrl} onChange={e => setTileUrl(e.target.value)} /></label>
      <label>Tile attribution<Input value={credit} onChange={e => setCredit(e.target.value)} /></label>
      <div className="fwt-actions"><Button variant="outline" size="sm" onClick={() => { try { setTiles(tileSource(tileUrl, credit)); setTileError('') } catch (failure) { setTileError((failure as Error).message) } }}>Use tile service</Button>
        {tiles ? <Button variant="outline" size="sm" onClick={() => { setTiles(null); setTileError('') }}>Hide tiles</Button> : null}</div>
      <label>Nominatim search URL<Input type="url" placeholder="https://your-geocoder.example/search" value={geocoder} onChange={e => setGeocoder(e.target.value)} /></label>
      <p>Search uses named points in this collection. Set a service URL to send submitted searches to your geocoder.</p>
    </div></details>
    {error ? <p role="alert">{error}</p> : null}
  </section>
}
