import type { Itinerary, MapPoint } from './terrain'

export type Coordinates = [number, number]
type Feature = { geometry?: { type?: string; coordinates?: unknown }; properties?: Record<string, unknown> | null }
function coordinate(input: unknown): Coordinates {
  if (!Array.isArray(input) || input.length < 2 || !Number.isFinite(input[0]) || !Number.isFinite(input[1]) ||
    Math.abs(input[0]) > 180 || Math.abs(input[1]) > 90) throw new Error('Use valid GeoJSON longitude and latitude pairs.')
  return [input[0], input[1]]
}
function line(input: unknown): Coordinates[] {
  if (!Array.isArray(input) || input.length < 2 || input.length > 10000) throw new Error('Route lines need 2–10,000 coordinate pairs.')
  return input.map(coordinate)
}

export function readRoute(json: unknown, title: string): Itinerary {
  if (!json || typeof json !== 'object' || !('type' in json) || json.type !== 'FeatureCollection' || !('features' in json) ||
    !Array.isArray(json.features) || json.features.length > 100) throw new Error('Choose a GeoJSON FeatureCollection containing 2–24 stops.')
  const features: Feature[] = json.features
  const points = features.filter(item => item?.geometry?.type === 'Point')
  const lines = features.filter(item => item?.geometry?.type === 'LineString')
  if (points.length < 2 || points.length > 24) throw new Error('Include 2–24 Point features in visit order.')
  if (lines.length && lines.length !== points.length - 1) throw new Error('Include one LineString per leg in visit order, or omit all lines.')
  const stops = points.map(point => coordinate(point.geometry?.coordinates))
  const paths = lines.map(feature => line(feature.geometry?.coordinates))
  const coords = stops.concat(...paths)
  const base = stops[0][0]
  const midLat = stops.reduce((sum, item) => sum + item[1], 0) / stops.length
  const horizontal = Math.max(.05, Math.cos(midLat * Math.PI / 180))
  const lngOffset = (lng: number) => (((lng - base) + 540) % 360 - 180) * horizontal
  let left = Infinity, right = -Infinity, top = -Infinity, bottom = Infinity
  for (const [lng, lat] of coords) { const x = lngOffset(lng); left = Math.min(left, x); right = Math.max(right, x); top = Math.max(top, lat); bottom = Math.min(bottom, lat) }
  const ratio = Math.max((right - left) / 76, (top - bottom) / 76 * (720 / 530), .000001)
  const project = (item: Coordinates): MapPoint => ({
    x: 50 + (lngOffset(item[0]) - (right + left) / 2) / ratio,
    y: 50 - (item[1] - (top + bottom) / 2) / ratio * (720 / 530),
    coordinates: item,
  })
  const trimmed = (value: unknown, fallback = '') => typeof value === 'string' && value.trim() ? value.trim().slice(0, 600) : fallback
  return { title, description: 'Geographic stops and route geometry from your source.', geographic: true,
    stops: points.map((feature, index) => {
      const p = feature.properties ?? {}
      return { ...project(stops[index]), title: trimmed(p.title || p.name, `Stop ${index + 1}`), time: trimmed(p.time, `Stop ${index + 1}`),
        note: trimmed(p.note || p.description), condition: trimmed(p.condition), minutes: typeof p.minutes === 'number' && Number.isFinite(p.minutes) ? Math.max(0, p.minutes) : 0 }
    }),
    waypoints: stops.slice(1).map((_, index) => {
      const path = paths[index] ?? []
      const isStop = (point: Coordinates, stop: Coordinates) => point[0] === stop[0] && point[1] === stop[1]
      return path.filter((point, i) => !(i === 0 && isStop(point, stops[index])) && !(i === path.length - 1 && isStop(point, stops[index + 1]))).map(project)
    }),
  }
}

export async function drivingRoute(stops: Coordinates[], signal: AbortSignal) {
  const path = stops.map(pair => pair.join(',')).join(';')
  const url = `https://router.project-osrm.org/route/v1/driving/${path}?steps=true&overview=false&geometries=geojson`
  const response = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', signal })
  if (!response.ok) throw new Error('The road routing service is unavailable.')
  const result = await response.json()
  const legs: unknown = result?.routes?.[0]?.legs
  if (result.code !== 'Ok' || !Array.isArray(legs) || legs.length !== stops.length - 1) throw new Error('No driving route was found between these stops.')
  return legs.map(leg => {
    if (!Array.isArray(leg?.steps)) throw new Error('The routing service returned incomplete geometry.')
    const points: Coordinates[] = []
    for (const step of leg.steps) {
      const path = step?.geometry?.coordinates
      if (!Array.isArray(path) || path.length + points.length > 10000) throw new Error('This route is too long for the preview.')
      for (const pair of path) {
        const next = coordinate(pair), last = points.at(-1)
        if (!last || last[0] !== next[0] || last[1] !== next[1]) points.push(next)
      }
    }
    if (points.length < 2) throw new Error('The routing service returned an empty leg.')
    return points
  })
}
