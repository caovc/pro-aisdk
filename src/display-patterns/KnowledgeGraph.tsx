import { useId, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { clamp } from '../image-interactions/photo'
import { Controls, Display } from './common'
import { directionalNode, layoutGraph, type Relation } from './graph-layout'
import './document-map.css'

const entities = [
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

type Kind = (typeof entities)[number]['type']
const kinds: Kind[] = ['Route', 'Equipment', 'Place', 'Team', 'Document']
const relations: Relation[] = [
  ['trail', 'radio'], ['trail', 'station'], ['trail', 'crew'], ['dock', 'trail'], ['station', 'log'], ['radio', 'station'], ['crew', 'log'],
  ['trail', 'ridge'], ['station', 'desk'], ['desk', 'kit'], ['desk', 'radio'], ['crew', 'ridge'], ['crew', 'south'], ['south', 'log'],
  ['south', 'plan'], ['plan', 'station'], ['plan', 'log'], ['dock', 'pier'], ['dockteam', 'pier'], ['dockteam', 'weather'], ['pier', 'kit'], ['weather', 'south'],
]
const positions = layoutGraph(entities.map(entity => entity.id), relations)

export function KnowledgeGraph() {
  const [selected, setSelected] = useState<string>('trail')
  const [focusId, setFocusId] = useState<string>('trail')
  const [query, setQuery] = useState('')
  const [nearby, setNearby] = useState(false)
  const [zoom, setZoom] = useState(100)
  const [center, setCenter] = useState<string>()
  const [kind, setKind] = useState<Kind>()
  const [showNote, setShowNote] = useState(false)
  const nodes = useRef(new Map<string, HTMLButtonElement>())
  const search = useId()
  const active = entities.find(node => node.id === selected) ?? entities[0]
  const friends = new Set(relations.flatMap(([from, to]) => from === active.id ? [to] : to === active.id ? [from] : []))
  const term = query.trim().toLowerCase()
  const visible = entities.filter(node => (!nearby || node.id === active.id || friends.has(node.id)) && (!kind || node.type === kind) &&
    `${node.title} ${node.type} ${node.steward}`.toLowerCase().includes(term))
  const visibleIds = visible.map(node => node.id)
  const tabNode = visibleIds.some(id => id === focusId) ? focusId : visibleIds.includes(active.id) ? active.id : visibleIds[0]
  const centerPoint = center ? positions.get(center) : undefined
  const scale = zoom / 100
  const shift = centerPoint ? { x: (50 - centerPoint.x) * scale, y: (50 - centerPoint.y) * scale } : { x: 0, y: 0 }

  function choose(id: string) { setSelected(id); setFocusId(id); setShowNote(false) }

  function navigate(event: KeyboardEvent<HTMLButtonElement>, id: string) {
    if (!event.key.startsWith('Arrow') && event.key !== 'Home' && event.key !== 'End') return
    event.preventDefault()
    const next = directionalNode(id, event.key, visibleIds, positions)
    if (next) nodes.current.get(next)?.focus()
  }

  return <Display title="Fieldwork knowledge graph" className="fwd-graph fwd-linked-graph">
    <div className="fwi-controls"><label htmlFor={search}>Find an entity</label><input id={search} value={query} type="search" onChange={event => setQuery(event.currentTarget.value)} />
      <button type="button" aria-pressed={nearby} onClick={() => setNearby(!nearby)}>Nearby entities</button></div>
    <div className="fwd-graph-layout"><div className="fwd-graph-canvas"><div className="fwd-graph-map" role="group" aria-label="Graph nodes"
      style={{ transform: `translate(${shift.x}%, ${shift.y}%) scale(${scale})` }}>
      {relations.map(([from, to]) => {
        if (!visibleIds.some(id => id === from) || !visibleIds.some(id => id === to)) return null
        const start = positions.get(from)!
        const end = positions.get(to)!
        return <i aria-hidden="true" className="fwd-edge" key={from + to} data-related={from === active.id || to === active.id}
          style={{ left: start.x + '%', top: start.y + '%', width: Math.hypot(end.x - start.x, end.y - start.y) + '%', transform: `rotate(${Math.atan2(end.y - start.y, end.x - start.x)}rad)` }} />
      })}
      {visible.map(node => {
        const point = positions.get(node.id)!
        return <button type="button" key={node.id} className="fwd-node" aria-label={node.title} title={node.title} data-kind={node.type}
          aria-pressed={active.id === node.id} tabIndex={node.id === tabNode ? 0 : -1} style={{ left: point.x + '%', top: point.y + '%' }}
          ref={element => { if (element) nodes.current.set(node.id, element); else nodes.current.delete(node.id) }}
          onFocus={() => setFocusId(node.id)} onKeyDown={event => navigate(event, node.id)} onClick={() => choose(node.id)}>
          <span aria-hidden="true">{node.title}</span>
        </button>
      })}
    </div></div><aside className="fwd-card" aria-label="Selected entity">
      <small>{active.type}</small><h4>{active.title}</h4><p>{active.note}</p>
      <dl className="fwd-entity-facts"><div><dt>Steward</dt><dd>{active.steward}</dd></div><div><dt>Checkpoint</dt><dd>{active.checkpoint}</dd></div></dl>
      <p>{friends.size} connected entities</p>
      <button type="button" aria-expanded={showNote} onClick={() => setShowNote(!showNote)}>{showNote ? 'Hide linked note' : 'Open linked note'}</button>
      {showNote ? <p className="fwd-linked-note">{active.checkpoint}. {active.note}</p> : null}
    </aside></div>
    {visible.length ? <p className="fwd-small">Arrow keys move between nodes. Enter opens the focused entity.</p> : <p role="status">No matching entities.</p>}
    <Controls label="Entity types">{kinds.map(item => <button type="button" key={item} data-kind={item} aria-pressed={kind === item}
      onClick={() => setKind(kind === item ? undefined : item)}>{item} {entities.filter(node => node.type === item).length}</button>)}</Controls>
    <Controls label="Graph zoom"><button type="button" aria-label="Zoom out" disabled={zoom <= 85} onClick={() => setZoom(clamp(zoom - 15, 85, 130))}>−</button>
      <span className="fwd-small">{zoom}%</span><button type="button" aria-label="Zoom in" disabled={zoom >= 130} onClick={() => setZoom(clamp(zoom + 15, 85, 130))}>+</button>
      <button type="button" disabled={!visibleIds.includes(active.id)} onClick={() => setCenter(active.id)}>Center selected</button>
      <button type="button" onClick={() => { setZoom(100); setCenter(undefined) }}>Reset zoom</button></Controls>
    {visible.length > 0 && <details className="fwd-entity-index"><summary>Browse entities as a list</summary><ul>{visible.map(node => <li key={node.id}>
      <button type="button" aria-current={active.id === node.id ? 'true' : undefined} onClick={() => choose(node.id)}>{node.title}</button></li>)}</ul></details>}
  </Display>
}
