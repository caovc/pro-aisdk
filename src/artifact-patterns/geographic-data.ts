export type Coordinate = [number, number]
type Geometry = { type: 'Point'; coordinates: Coordinate } | { type: 'LineString'; coordinates: Coordinate[] } | { type: 'Polygon'; coordinates: Coordinate[][] }
export type Feature = { type: 'Feature'; properties: { name: string }; geometry: Geometry }
export type Collection = { type: 'FeatureCollection'; features: Feature[] }

function feature(name: string, geometry: Geometry): Feature { return { type: 'Feature', properties: { name }, geometry } }
const a: Coordinate = [0.1208, 52.2054], b: Coordinate = [0.1240, 52.2058], c: Coordinate = [0.1224, 52.2075]
const junction: Coordinate = [0.1221, 52.2062]
export const sample: Collection = { type: 'FeatureCollection', features: [
  feature('West gate', { type: 'Point', coordinates: a }), feature('East gate', { type: 'Point', coordinates: b }), feature('Reading terrace', { type: 'Point', coordinates: c }),
  feature('Market path', { type: 'LineString', coordinates: [a, junction, b] }), feature('Terrace path', { type: 'LineString', coordinates: [junction, c] }),
  feature('Garden boundary', { type: 'Polygon', coordinates: [[[0.1209, 52.2064], [0.1217, 52.2067], [0.1214, 52.2072], [0.1206, 52.2068], [0.1209, 52.2064]]] }),
] }

function record(value: unknown): value is Record<string, unknown> { return !!value && typeof value === 'object' }
function coordinate(value: unknown): Coordinate {
  if (!Array.isArray(value) || value.length < 2 || !value.slice(0, 2).every(n => typeof n === 'number' && Number.isFinite(n)) ||
    Math.abs(value[0]) > 180 || Math.abs(value[1]) > 85.05112878) throw new Error('Use valid longitude and Web Mercator latitude (−85.05° to 85.05°).')
  return [value[0], value[1]]
}
function line(input: unknown, min: number) {
  if (!Array.isArray(input) || input.length < min || input.length > 4000) throw new Error('A path needs at least two coordinates and at most 4,000.')
  return input.map(coordinate)
}
export function readCollection(value: string): Collection {
  if (value.length > 500000) throw new Error('Use a GeoJSON document under 500 KB.')
  const source: unknown = JSON.parse(value)
  if (!record(source) || source.type !== 'FeatureCollection' || !Array.isArray(source.features) || !source.features.length || source.features.length > 250) throw new Error('Use a FeatureCollection with 1 to 250 features.')
  let vertexCount = 0
  const features = source.features.map((f, i) => {
    if (!record(f) || f.type !== 'Feature' || !record(f.geometry)) throw new Error('Each feature needs a geometry.')
    const { type, coordinates } = f.geometry
    const name = record(f.properties) && typeof f.properties.name === 'string' && f.properties.name.trim() ? f.properties.name.trim().slice(0, 120) : 'Feature ' + (i + 1)
    let geometry: Geometry
    if (type === 'Point') geometry = { type, coordinates: coordinate(coordinates) }
    else if (type === 'LineString') geometry = { type, coordinates: line(coordinates, 2) }
    else if (type === 'Polygon' && Array.isArray(coordinates) && coordinates.length && coordinates.length <= 64) {
      geometry = { type, coordinates: coordinates.map(ring => {
        const points = line(ring, 4)
        if (points[0].toString() !== points.at(-1)?.toString()) throw new Error('Close each polygon ring by repeating its first coordinate.')
        return points
      }) }
    } else throw new Error('Supported geometries are Point, LineString and Polygon.')
    vertexCount += vertices(geometry).length
    if (vertexCount > 4000) throw new Error('Limit the collection to 4,000 vertices.')
    return feature(name, geometry)
  })
  return { type: 'FeatureCollection', features }
}
export function vertices(shape: Geometry): Coordinate[] {
  if (shape.type === 'Point') return [shape.coordinates]
  return shape.type === 'LineString' ? shape.coordinates : shape.coordinates.flat()
}
export function project([lon, lat]: Coordinate): Coordinate {
  const angle = lat * Math.PI / 180
  return [(lon + 180) / 360, (1 - Math.asinh(Math.tan(angle)) / Math.PI) / 2]
}
export function distance(a: Coordinate, b: Coordinate) {
  const rad = Math.PI / 180
  const h = Math.sin((b[1] - a[1]) * rad / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin((b[0] - a[0]) * rad / 2) ** 2
  return 12742000 * Math.asin(Math.min(1, Math.sqrt(h)))
}
export type Camera = { x: number; y: number; zoom: number }
export function wrap(x: number, center: number) { return x - Math.round(x - center) }
export function fitMap(data: Collection): Camera {
  const points = data.features.flatMap(f => vertices(f.geometry)).map(project)
  const x = points.map(p => wrap(p[0], points[0][0])), y = points.map(p => p[1])
  const l = Math.min(...x), r = Math.max(...x), t = Math.min(...y), b = Math.max(...y)
  const zoom = Math.min(18, Math.max(1, Math.floor(Math.log2(Math.min(660 / ((r - l) || .000001), 340 / ((b - t) || .000001)) / 256))))
  return { x: (r + l) / 2, y: (t + b) / 2, zoom }
}
export function shortestPath(data: Collection, from: Coordinate, to: Coordinate) {
  const network = new Map<string, Map<string, number>>()
  const places = new Map<string, Coordinate>()
  for (const f of data.features) {
    if (f.geometry.type !== 'LineString') continue
    const points = f.geometry.coordinates
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i]
      const keyA = a.toString(), keyB = b.toString()
      places.set(keyA, a); places.set(keyB, b)
      const cost = distance(a, b)
      if (!network.has(keyA)) network.set(keyA, new Map())
      if (!network.has(keyB)) network.set(keyB, new Map())
      network.get(keyA)!.set(keyB, cost); network.get(keyB)!.set(keyA, cost)
    }
  }
  const start = from.toString(), end = to.toString()
  if (!network.has(start) || !network.has(end)) return null
  const pending = new Set(network.keys()), best = new Map([[start, 0]]), previous = new Map<string, string>()
  while (pending.size) {
    let nearest: string | undefined, minimum = Infinity
    for (const key of pending) {
      const cost = best.get(key) ?? Infinity
      if (cost < minimum) { nearest = key; minimum = cost }
    }
    if (!nearest) return null
    if (nearest === end) {
      const path: Coordinate[] = []
      for (let id: string | undefined = end; id !== undefined; id = previous.get(id)) path.push(places.get(id)!)
      return { coordinates: path.reverse(), metres: minimum }
    }
    pending.delete(nearest)
    for (const [next, weight] of network.get(nearest)!) {
      const total = minimum + weight
      if (total < (best.get(next) ?? Infinity)) { best.set(next, total); previous.set(next, nearest) }
    }
  }
  return null
}
