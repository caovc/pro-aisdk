import { Badge } from '../ui/badge'
import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { clamp } from '../image-interactions/photo'
import { Controls, Display, Download } from './common'
import { directionalNode, layoutGraph } from './graph-layout'
import { graphStorage, loadGraph, parseGraph, sampleGraph, kinds, type GraphData } from './graph-data'
import './document-map.css'

export function KnowledgeGraph() {
  const [graph, setGraph] = useState(loadGraph)
  const [notice, setNotice] = useState('')
  const importSequence = useRef(0)
  const [sourceUrl, setSourceUrl] = useState('')
  const urlId = useId()
  const remote = useRef<AbortController | undefined>(undefined)
  useEffect(() => () => { importSequence.current++; remote.current?.abort() }, [])
  const { entities, relations } = graph
  const types = [...new Set(entities.map(entity => entity.type))].sort((a, b) => kinds.indexOf(a as typeof kinds[number]) - kinds.indexOf(b as typeof kinds[number]))
  const positions = useMemo(() => {
    const layout = layoutGraph(entities.map(entity => entity.id), relations)
    for (const [id, point] of Object.entries(graph.positions ?? {})) {
      const node = layout.get(id)
      if (node) Object.assign(node, point)
    }
    return layout
  }, [graph, entities, relations])
  const [selected, setSelected] = useState(() => entities[0].id)
  const [focusId, setFocusId] = useState(() => entities[0].id)
  const [query, setQuery] = useState('')
  const [nearby, setNearby] = useState(false)
  const [zoom, setZoom] = useState(100)
  const [center, setCenter] = useState<string>()
  const [kind, setKind] = useState<string>()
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

  function persist(next: GraphData, message: string) {
    setGraph(next)
    try {
      if (next === sampleGraph) localStorage.removeItem(graphStorage)
      else localStorage.setItem(graphStorage, JSON.stringify(next))
      setNotice(message)
    } catch { setNotice(message + ' Browser storage is unavailable for this session.') }
  }

  function replace(next: GraphData, message: string) {
    choose(next.entities[0].id); setQuery(''); setKind(undefined); setNearby(false); setCenter(undefined); setZoom(100)
    persist(next, message)
  }

  async function importFile(file: File) {
    remote.current?.abort()
    const sequence = ++importSequence.current
    try {
      if (file.size > 1024 * 1024) throw new Error('Choose a graph JSON file under 1 MB.')
      const next = parseGraph(JSON.parse(await file.text()))
      if (sequence === importSequence.current) replace(next, `Imported ${next.entities.length} entities and ${next.relations.length} relations.`)
    } catch (error) { if (sequence === importSequence.current) setNotice(error instanceof Error ? error.message : 'Could not read this graph.') }
  }

  async function connect() {
    const sequence = ++importSequence.current
    remote.current?.abort()
    const control = new AbortController()
    remote.current = control
    const timer = setTimeout(() => control.abort(), 15000)
    try {
      const url = new URL(sourceUrl)
      if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Enter an HTTPS JSON URL without embedded credentials.')
      setNotice('Reading source…')
      const response = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: control.signal })
      if (!response.ok || !response.body) throw new Error('Source is unavailable. Check the URL and its cross-origin access.')
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let content = '', bytes = 0
      try {
        for (;;) {
          const part = await reader.read()
          if (part.done) break
          bytes += part.value.length
          if (bytes > 1024 * 1024) { await reader.cancel(); throw new Error('Source exceeds the 1 MB limit.') }
          content += decoder.decode(part.value, { stream: true })
        }
      } finally { reader.releaseLock() }
      const next = parseGraph(JSON.parse(content + decoder.decode()))
      if (sequence === importSequence.current) replace(next, `Imported ${next.entities.length} entities from ${url.hostname}.`)
    } catch (error) {
      if (sequence === importSequence.current) setNotice(error instanceof TypeError ? 'Source is unavailable. Check the HTTPS URL and its cross-origin access.' : error instanceof Error ? error.message : 'Could not read source.')
    } finally { clearTimeout(timer) }
  }

  function move(dx: number, dy: number) {
    const point = positions.get(active.id)!
    persist({ ...graph, positions: { ...graph.positions, [active.id]: { x: clamp(point.x + dx, 3, 97), y: clamp(point.y + dy, 3, 97) } } }, 'Layout saved.')
  }

  function navigate(event: KeyboardEvent<HTMLButtonElement>, id: string) {
    if (!event.key.startsWith('Arrow') && event.key !== 'Home' && event.key !== 'End') return
    event.preventDefault()
    const next = directionalNode(id, event.key, visibleIds, positions)
    if (next) nodes.current.get(next)?.focus()
  }

  return <Display title="Fieldwork knowledge graph" className="fwd-graph fwd-linked-graph">
    <div className="fwi-controls"><label htmlFor={search}>Find an entity</label><Input id={search} value={query} type="search" onChange={event => setQuery(event.currentTarget.value)} />
      <Button variant="outline" size="sm" type="button" aria-pressed={nearby} onClick={() => setNearby(!nearby)}>Nearby entities</Button></div>
    <div className="fwd-graph-layout"><div className="fwd-graph-canvas"><div className="fwd-graph-map" role="group" aria-label="Graph nodes"
      style={{ transform: `translate(${shift.x}%, ${shift.y}%) scale(${scale})` }}>
      {relations.map(([from, to]) => {
        if (!visibleIds.some(id => id === from) || !visibleIds.some(id => id === to)) return null
        const start = positions.get(from)!
        const end = positions.get(to)!
        return <i aria-hidden="true" className="fwd-edge" key={JSON.stringify([from, to])} data-related={from === active.id || to === active.id}
          style={{ left: start.x + '%', top: start.y + '%', width: Math.hypot(end.x - start.x, end.y - start.y) + '%', transform: `rotate(${Math.atan2(end.y - start.y, end.x - start.x)}rad)` }} />
      })}
      {visible.map(node => {
        const point = positions.get(node.id)!
        return <Button variant="outline" size="sm" type="button" key={node.id} className="fwd-node" aria-label={node.title} title={node.title} data-kind={node.type}
          aria-pressed={active.id === node.id} tabIndex={node.id === tabNode ? 0 : -1} style={{ left: point.x + '%', top: point.y + '%' }}
          ref={element => { if (element) nodes.current.set(node.id, element); else nodes.current.delete(node.id) }}
          onFocus={() => setFocusId(node.id)} onKeyDown={event => navigate(event, node.id)} onClick={() => choose(node.id)}>
          <span aria-hidden="true">{node.title}</span>
        </Button>
      })}
    </div></div><aside className="fwd-card" aria-label="Selected entity">
      <Badge variant="secondary">{active.type}</Badge><h4>{active.title}</h4><p>{active.note}</p>
      <dl className="fwd-entity-facts">{active.steward && <div><dt>Steward</dt><dd>{active.steward}</dd></div>}{active.checkpoint && <div><dt>Checkpoint</dt><dd>{active.checkpoint}</dd></div>}</dl>
      <p>{friends.size} connected entities</p>
      <Button variant="outline" size="sm" type="button" aria-expanded={showNote} onClick={() => setShowNote(!showNote)}>{showNote ? 'Hide linked note' : 'Open linked note'}</Button>
      {showNote ? <p className="fwd-linked-note">{[active.checkpoint, active.note].filter(Boolean).join('. ') || 'No linked note.'}</p> : null}
    </aside></div>
    {visible.length ? <p className="fwd-small">Arrow keys move between nodes. Enter opens the focused entity.</p> : <p role="status">No matching entities.</p>}
    <Controls label="Entity types">{types.map(item => <Button variant="outline" size="sm" type="button" key={item} data-kind={item} aria-pressed={kind === item}
      onClick={() => setKind(kind === item ? undefined : item)}>{item} {entities.filter(node => node.type === item).length}</Button>)}</Controls>
    <Controls label="Graph zoom"><Button variant="outline" size="sm" type="button" aria-label="Zoom out" disabled={zoom <= 85} onClick={() => setZoom(clamp(zoom - 15, 85, 130))}>−</Button>
      <span className="fwd-small">{zoom}%</span><Button variant="outline" size="sm" type="button" aria-label="Zoom in" disabled={zoom >= 130} onClick={() => setZoom(clamp(zoom + 15, 85, 130))}>+</Button>
      <Button variant="outline" size="sm" type="button" disabled={!visibleIds.includes(active.id)} onClick={() => setCenter(active.id)}>Center selected</Button>
      <Button variant="outline" size="sm" type="button" onClick={() => { setZoom(100); setCenter(undefined) }}>Reset zoom</Button></Controls>
    {visible.length > 0 && <details className="fwd-entity-index"><summary>Browse entities as a list</summary><ul>{visible.map(node => <li key={node.id}>
      <Button variant="outline" size="sm" type="button" aria-current={active.id === node.id ? 'true' : undefined} onClick={() => choose(node.id)}>{node.title}</Button></li>)}</ul></details>}
    <details className="fwd-entity-index"><summary>Graph data and layout</summary>
      <Controls label="Selected node position">{([['Left', -4, 0], ['Right', 4, 0], ['Up', 0, -4], ['Down', 0, 4]] as const).map(([label, dx, dy]) =>
        <Button variant="outline" size="sm" type="button" key={label} onClick={() => move(dx, dy)}>Move {label.toLowerCase()}</Button>)}
        <Button variant="outline" size="sm" type="button" onClick={() => persist({ ...graph, positions: {} }, 'Automatic layout restored.')}>Arrange automatically</Button></Controls>
      <Controls label="Graph data"><label className="fwd-file">Import graph JSON<input type="file" accept=".json,application/json" onChange={event => {
        const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''; if (file) void importFile(file)
      }} /></label><Download file="knowledge-graph.json" content={JSON.stringify(graph, null, 2)} mime="application/json" label="Export graph JSON" />
        <Button variant="outline" size="sm" type="button" onClick={() => { importSequence.current++; remote.current?.abort(); replace(sampleGraph, 'Sample graph restored.') }}>Restore sample graph</Button></Controls>
      <form className="fwi-controls" onSubmit={event => { event.preventDefault(); void connect() }}>
        <label htmlFor={urlId}>Graph source URL</label><Input type="url" id={urlId} value={sourceUrl} required placeholder="https://…" onChange={event => setSourceUrl(event.currentTarget.value)} />
        <Button variant="outline" size="sm" type="submit">Load source</Button>
      </form>
      <p className="fwd-small">Export the current graph for a JSON example. Each entity needs an id and title. Each relation is a pair of entity IDs.</p>
      {notice && <p className="fwd-small" role="status">{notice}</p>}
    </details>
  </Display>
}
