import { useEffect, useId, useRef, useState } from 'react'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import type { Coordinates } from './geo-itinerary'

interface Place { title: string; coordinates: Coordinates }

export function PlaceLookup({ onAdd, disabled }: { onAdd: (place: Place) => void; disabled: boolean }) {
  const [query, setQuery] = useState('')
  const [places, setPlaces] = useState<Place[]>([])
  const [message, setMessage] = useState('')
  const input = useId()
  const controller = useRef<AbortController | undefined>(undefined)
  const lastRequest = useRef(0)
  useEffect(() => () => controller.current?.abort(), [])
  async function lookup() {
    if (!query.trim()) return
    if (Date.now() - lastRequest.current < 1100) { setMessage('Wait a moment before searching again.'); return }
    lastRequest.current = Date.now()
    controller.current?.abort()
    const job = new AbortController()
    controller.current = job
    const timer = setTimeout(() => job.abort(), 15000)
    setMessage('Looking up places…'); setPlaces([])
    try {
      const params = new URLSearchParams({ q: query.trim(), format: 'jsonv2', limit: '4' })
      const response = await fetch('https://nominatim.openstreetmap.org/search?' + params, { credentials: 'omit', referrerPolicy: 'strict-origin-when-cross-origin', signal: job.signal })
      if (!response.ok) throw new Error()
      const rows: unknown = await response.json()
      if (!Array.isArray(rows)) throw new Error()
      const found: Place[] = []
      for (const row of rows.slice(0, 4)) {
        if (!row || typeof row.display_name !== 'string' || !row.display_name.trim()) continue
        const lon = Number.parseFloat(row.lon), lat = Number.parseFloat(row.lat)
        if (Number.isFinite(lon) && Number.isFinite(lat) && Math.abs(lon) <= 180 && Math.abs(lat) <= 90) found.push({ title: row.display_name.slice(0, 400), coordinates: [lon, lat] })
      }
      if (controller.current === job) { setPlaces(found); setMessage(found.length ? 'Select a place to append it to the itinerary.' : 'No places found.') }
    } catch { if (controller.current === job) setMessage('Place search unavailable. Import GeoJSON to use your own coordinates.') }
    finally { clearTimeout(timer) }
  }

  return <div className="fwd-place-lookup"><form className="fwi-controls" onSubmit={event => { event.preventDefault(); void lookup() }}>
    <label htmlFor={input}>Find a place</label><Input id={input} type="search" maxLength={180} value={query} onChange={event => setQuery(event.currentTarget.value)} />
    <Button variant="outline" size="sm" type="submit" disabled={!query.trim() || disabled}>Search Nominatim</Button></form>
    <span className="fwd-small" role="status">{message}</span>
    {places.length > 0 && <ul aria-label="Place matches">{places.map((place, index) => <li key={index}>
      <Button variant="outline" size="sm" disabled={disabled} onClick={() => { onAdd(place); setPlaces([]); setMessage('') }}>Add {place.title}</Button>
    </li>)}</ul>}
    <small>Place data © OpenStreetMap contributors.</small>
  </div>
}
