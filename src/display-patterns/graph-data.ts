import type { GraphPoint, Relation } from './graph-layout'

const sampleEntities = [
  { id: 'trail', title: 'North trail', type: 'Route', note: 'Primary access for the morning field crew.', steward: 'Survey crew', checkpoint: 'Gate inspection, 08:15' },
  { id: 'radio', title: 'Radio kits', type: 'Equipment', note: 'Stored at the front desk beside spare batteries.', steward: 'Dispatch desk', checkpoint: 'Battery check, 08:20' },
  { id: 'station', title: 'Field station', type: 'Place', note: 'Meet here before the equipment check.', steward: 'Dispatch desk', checkpoint: 'Opening briefing, 08:30' },
  { id: 'crew', title: 'Survey crew', type: 'Team', note: 'Records route changes and coordinates the shift.', steward: 'Riley Chen', checkpoint: 'Arrival verified' },
  { id: 'dock', title: 'Boathouse', type: 'Place', note: 'Sheltered meeting point on the lake.', steward: 'Survey crew', checkpoint: 'Handoff, 10:45' },
  { id: 'log', title: 'Field log', type: 'Document', note: 'Contains the last route inspection and supply handoff.', steward: 'Survey crew', checkpoint: 'Updated after morning visit' },
  { id: 'ridge', title: 'Survey ridge', type: 'Place', note: 'The team checks sight lines by the second switchback.', steward: 'Survey crew', checkpoint: 'Sight line survey, 09:15' },
  { id: 'desk', title: 'Dispatch desk', type: 'Team', note: 'Issues radios and confirms sign-out details.', steward: 'Riley Chen', checkpoint: 'Next handoff, noon' },
  { id: 'south', title: 'South crossing', type: 'Route', note: 'The crew checks standing water on the eastern approach.', steward: 'Survey crew', checkpoint: 'Footbridge inspection, 10:30' },
  { id: 'kit', title: 'Dry bags', type: 'Equipment', note: 'Pick up clean bags before the dock visit.', steward: 'Dispatch desk', checkpoint: 'Three ready' },
  { id: 'plan', title: 'Access brief', type: 'Document', note: 'Records the current route choice and weather concerns.', steward: 'Survey crew', checkpoint: 'Review by 13:00' },
  { id: 'pier', title: 'West dock', type: 'Place', note: 'Inspect the ramp and railings before unloading.', steward: 'Dock team', checkpoint: 'Ramp inspection, 09:00' },
  { id: 'dockteam', title: 'Dock team', type: 'Team', note: 'Prepares the ramp and follows up on lake-side details.', steward: 'Jo Dyer', checkpoint: 'Crew ready' },
  { id: 'weather', title: 'Weather log', type: 'Document', note: 'Contains the wind and rain measurements for the latest shift.', steward: 'Dock team', checkpoint: 'Update at 12:00' },
] as const

export type Kind = (typeof sampleEntities)[number]['type']
export const kinds: Kind[] = ['Route', 'Equipment', 'Place', 'Team', 'Document']
const sampleRelations: Relation[] = [
  ['trail', 'radio'], ['trail', 'station'], ['trail', 'crew'], ['dock', 'trail'], ['station', 'log'], ['radio', 'station'], ['crew', 'log'],
  ['trail', 'ridge'], ['station', 'desk'], ['desk', 'kit'], ['desk', 'radio'], ['crew', 'ridge'], ['crew', 'south'], ['south', 'log'],
  ['south', 'plan'], ['plan', 'station'], ['plan', 'log'], ['dock', 'pier'], ['dockteam', 'pier'], ['dockteam', 'weather'], ['pier', 'kit'], ['weather', 'south'],
]

export interface Entity {
  id: string; title: string; type: string; note: string; steward: string; checkpoint: string
}
export interface GraphData {
  entities: readonly Entity[]
  relations: readonly Relation[]
  positions?: Record<string, GraphPoint>
}
export const sampleGraph: GraphData = { entities: sampleEntities, relations: sampleRelations }
export const graphStorage = 'fieldwork:knowledge-graph:v1'

export function parseGraph(value: unknown): GraphData {
  if (!value || typeof value !== 'object') throw new Error('Expected an object with entities and relations.')
  const graph = value as Partial<GraphData>
  if (!Array.isArray(graph.entities) || !graph.entities.length || graph.entities.length > 100) throw new Error('Supply between 1 and 100 entities.')
  if (!Array.isArray(graph.relations) || graph.relations.length > 400) throw new Error('Supply a relations array with up to 400 links.')
  const ids = new Set<string>()
  const entities = graph.entities.map(row => {
    if (!row || typeof row !== 'object' || typeof row.id !== 'string' || !row.id.trim() || row.id.length > 120 || ids.has(row.id)) throw new Error('Each entity needs a unique id.')
    ids.add(row.id)
    if (typeof row.title !== 'string' || !row.title.trim() || row.title.length > 180) throw new Error('Each entity needs a title, up to 180 characters.')
    const field = (key: 'note' | 'type' | 'steward' | 'checkpoint') => {
      if (row[key] == null) return ''
      if (typeof row[key] !== 'string' || row[key].length > 3000) throw new Error('Entity details must be short text fields.')
      return row[key]
    }
    return { id: row.id, title: row.title, type: field('type') || 'Entity', note: field('note'), steward: field('steward'), checkpoint: field('checkpoint') }
  })
  const seen = new Set<string>()
  const relations = graph.relations.map(edge => {
    if (!Array.isArray(edge) || edge.length !== 2 || !ids.has(edge[0]) || !ids.has(edge[1]) || edge[0] === edge[1]) throw new Error('Each relation must link two different existing entity IDs.')
    const key = JSON.stringify([...edge].sort())
    if (seen.has(key)) throw new Error('Each relation must be unique.')
    seen.add(key)
    return [edge[0], edge[1]] as const
  })
  const positions: Record<string, GraphPoint> = Object.create(null)
  if (graph.positions != null) {
    if (typeof graph.positions !== 'object' || Array.isArray(graph.positions)) throw new Error('Positions must be keyed by entity id.')
    for (const [id, point] of Object.entries(graph.positions)) {
      if (!ids.has(id) || !point || !Number.isFinite(point.x) || !Number.isFinite(point.y) || point.x < 3 || point.x > 97 || point.y < 3 || point.y > 97) throw new Error('Positions must use entity IDs and coordinates between 3 and 97.')
      positions[id] = { x: point.x, y: point.y }
    }
  }
  return { entities, relations, positions }
}

export function loadGraph() {
  try {
    const saved = localStorage.getItem(graphStorage)
    if (saved) return parseGraph(JSON.parse(saved))
  } catch { /* Browser storage can be empty, unavailable or from an older version. */ }
  return sampleGraph
}
