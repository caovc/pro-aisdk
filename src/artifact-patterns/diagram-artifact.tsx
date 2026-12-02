import { useId, useMemo, useRef, useState } from 'react'
import { saveFile } from './files'
import { Artifact } from './surface'

const graphSeed = `flowchart TD
  A[Receive packet] --> B{Label readable?}
  B -->|Yes| C[Sort by seed type]
  B -->|No| D[Ask for details]
  D --> E[Update the label]
  C --> F[Display for exchange]
  E --> F`

type Node = { id: string; label: string; decision: boolean }
type Edge = { from: string; to: string; label?: string }
type Graph = { nodes: Map<string, Node>; edges: Edge[]; horizontal: boolean }

function nodeAtStart(input: string) {
  const match = /^([A-Za-z0-9_]+)\s*(?:\[([^\]]+)\]|\{([^}]+)\})?/.exec(input)
  if (!match) throw new Error('Use node IDs with optional [labels] or {decisions}.')
  const [token, id, process, decision] = match
  const label = (process ?? decision)?.trim().replace(/^"|"$/g, '')
  return {
    node: { id, label: label || id, decision: decision !== undefined },
    hasLabel: label !== undefined,
    rest: input.slice(token.length).trim(),
  }
}

function readGraph(value: string): Graph {
  const lines = value.trim().split('\n').map(line => line.trim()).filter(line => line && !line.startsWith('%%'))
  if (!/^flowchart (LR|TD|TB)$/.test(lines[0] ?? '')) throw new Error('Start with flowchart LR, flowchart TD or flowchart TB.')
  const nodes = new Map<string, Node>()
  const edges: Edge[] = []
  function add(parsed: ReturnType<typeof nodeAtStart>) {
    if (!nodes.has(parsed.node.id) || parsed.hasLabel) nodes.set(parsed.node.id, parsed.node)
  }
  for (const line of lines.slice(1)) {
    const first = nodeAtStart(line)
    add(first)
    if (!first.rest) continue
    const arrow = /^-->\s*(?:\|([^|]+)\|\s*)?/.exec(first.rest)
    if (!arrow) throw new Error('Put one connection per line, such as A -->|Approved| B.')
    const next = nodeAtStart(first.rest.slice(arrow[0].length))
    if (next.rest) throw new Error('Put one connection per line, such as A -->|Approved| B.')
    add(next)
    edges.push({ from: first.node.id, to: next.node.id, label: arrow[1]?.trim() })
    if (nodes.size > 40 || edges.length > 60) throw new Error('This preview supports up to 40 nodes and 60 connections.')
  }
  if (!edges.length) throw new Error('Add at least one connection.')
  if (nodes.size > 40) throw new Error('This preview supports up to 40 nodes.')
  return { nodes, edges, horizontal: lines[0] === 'flowchart LR' }
}

type Position = { x: number; y: number; rank: number }

function layout(graph: Graph, horizontal: boolean) {
  const ids = [...graph.nodes.keys()]
  const incoming = new Map(ids.map(id => [id, 0]))
  const outgoing = new Map<string, string[]>(ids.map(id => [id, []]))
  for (const { from, to } of graph.edges) {
    if (from === to) continue
    incoming.set(to, incoming.get(to)! + 1)
    outgoing.get(from)!.push(to)
  }
  const ranks = new Map(ids.map(id => [id, 0]))
  const queue = ids.filter(id => incoming.get(id) === 0)
  const placed = new Set<string>()
  while (placed.size < ids.length) {
    // A cycle has no remaining zero-indegree start. Place the first unplaced
    // node so the connection back to it can use the canvas gutter.
    const id = queue.shift() ?? ids.find(candidate => !placed.has(candidate))!
    if (placed.has(id)) continue
    placed.add(id)
    for (const next of outgoing.get(id)!) {
      if (placed.has(next)) continue
      ranks.set(next, Math.max(ranks.get(next)!, ranks.get(id)! + 1))
      incoming.set(next, incoming.get(next)! - 1)
      if (incoming.get(next) === 0) queue.push(next)
    }
  }
  const bands = new Map<number, string[]>()
  for (const [id, rank] of ranks) bands.set(rank, [...(bands.get(rank) ?? []), id])
  const depth = Math.max(...bands.keys()) + 1
  const breadth = Math.max(...[...bands.values()].map(band => band.length))
  const width = horizontal ? depth * 192 + 60 : Math.max(330, breadth * 166 + 48)
  const height = horizontal ? Math.max(200, breadth * 92 + 54) : depth * 104 + 28
  const positions = new Map<string, Position>()
  for (const [rank, band] of bands) {
    band.forEach((id, index) => positions.set(id, horizontal
      ? { x: 126 + rank * 192, y: (index + .5) * (height - 36) / band.length, rank }
      : { x: (index + .5) * (width - 32) / band.length + 16, y: 54 + rank * 104, rank }))
  }
  return { width, height, positions }
}

function edgeGeometry(a: Position, b: Position, source: Node, target: Node, horizontal: boolean, bounds: { width: number; height: number }, offset: number) {
  const aHeight = source.decision ? 30 : 21
  const bHeight = target.decision ? 30 : 21
  if (source.id === target.id) {
    return {
      path: `M ${a.x + 22} ${a.y - 15} C ${a.x + 68} ${a.y - 52}, ${a.x - 67} ${a.y - 52}, ${a.x - 24} ${a.y - 16}`,
      x: a.x, y: a.y - 45,
    }
  }
  if (b.rank <= a.rank) {
    const gutter = 12 + offset % 3 * 6
    return horizontal ? {
      path: `M ${a.x} ${a.y - aHeight} Q ${a.x} ${gutter} ${a.x - 24} ${gutter} H ${b.x + 24} Q ${b.x} ${gutter} ${b.x} ${b.y - bHeight - 2}`,
      x: (a.x + b.x) / 2, y: gutter - 4,
    } : {
      path: `M ${a.x - 74} ${a.y} Q ${gutter} ${a.y} ${gutter} ${a.y - 22} V ${b.y + 22} Q ${gutter} ${b.y} ${b.x - 76} ${b.y}`,
      x: gutter + 20, y: (a.y + b.y) / 2 - 4,
    }
  }
  if (b.rank > a.rank + 1) {
    // Use a clear outer lane when a connection skips an intermediate row.
    const side = a.x < bounds.width / 2 ? -1 : 1
    const lane = side < 0 ? 14 : bounds.width - 14
    const bottom = bounds.height - 12
    return horizontal ? {
      path: `M ${a.x} ${a.y + aHeight} Q ${a.x} ${bottom} ${a.x + 28} ${bottom} H ${b.x - 28} Q ${b.x} ${bottom} ${b.x} ${b.y + bHeight + 3}`,
      x: (a.x + b.x) / 2, y: bottom - 6,
    } : {
      path: `M ${a.x + side * 74} ${a.y} Q ${lane} ${a.y} ${lane} ${a.y + 28} V ${b.y - 26} Q ${lane} ${b.y} ${b.x + side * 77} ${b.y}`,
      x: lane + (side < 0 ? 20 : -20), y: (a.y + b.y) / 2 - 4,
    }
  }
  const centerX = (a.x + b.x) / 2
  const centerY = (a.y + b.y) / 2
  return horizontal ? {
    path: `M ${a.x + 74} ${a.y} C ${centerX} ${a.y}, ${centerX} ${b.y}, ${b.x - 77} ${b.y}`,
    x: centerX, y: centerY - 9,
  } : {
    path: `M ${a.x} ${a.y + aHeight} C ${a.x} ${centerY}, ${b.x} ${centerY}, ${b.x} ${b.y - bHeight - 2}`,
    x: centerX, y: centerY + (aHeight - bHeight) / 2 - 3,
  }
}

function wrapLabel(label: string) {
  const limit = 20
  if (label.length <= limit) return [label]
  const cutoff = label.lastIndexOf(' ', limit)
  const split = cutoff > 0 ? cutoff : limit
  const second = label.slice(split).trimStart()
  return [label.slice(0, split), second.length > limit ? second.slice(0, limit - 1) + '…' : second]
}

export function DiagramArtifact() {
  const [source, setSource] = useState(graphSeed)
  const [tab, setTab] = useState('Diagram')
  const [direction, setDirection] = useState<'source' | 'horizontal' | 'vertical'>('source')
  const [zoom, setZoom] = useState('Fit')
  const svgRef = useRef<SVGSVGElement>(null)
  const marker = `artifact-diagram-${useId()}`
  const { graph, error } = useMemo(() => {
    try { return { graph: readGraph(source), error: '' } }
    catch (failure) { return { graph: null, error: failure instanceof Error ? failure.message : 'Check diagram syntax.' } }
  }, [source])
  const horizontal = direction === 'source' ? !!graph?.horizontal : direction === 'horizontal'
  const placement = useMemo(() => graph ? layout(graph, horizontal) : null, [graph, horizontal])
  function exportSvg() {
    if (svgRef.current) saveFile('workflow.svg', new XMLSerializer().serializeToString(svgRef.current), 'image/svg+xml')
  }

  return <Artifact title="Flow diagram">
    <div className="fwt-actions">
      {['Diagram', 'Source'].map(option => <button type="button" key={option} aria-pressed={option === tab} onClick={() => setTab(option)}>{option}</button>)}
      <button className="fwt-export" type="button" disabled={!!error} onClick={() => saveFile('workflow.mmd', source)}>Download Mermaid source</button>
      {tab === 'Diagram' ? <button type="button" disabled={!!error} onClick={exportSvg}>Download SVG</button> : null}
    </div>
    {tab === 'Source' ? <label>Mermaid source<textarea rows={11} maxLength={16000} spellCheck={false} value={source} onChange={event => setSource(event.target.value)} /></label> : graph && placement ? <>
      <div className="fwt-actions fwt-diagram-options">
        <label>Layout<select value={direction} onChange={event => setDirection(event.target.value as typeof direction)}>
          <option value="source">From source</option><option value="vertical">Top to bottom</option><option value="horizontal">Left to right</option>
        </select></label>
        <label>Zoom<select value={zoom} onChange={event => setZoom(event.target.value)}>
          <option value="Fit">Fit width</option>
          {['100%', '125%', '150%'].map(size => <option key={size}>{size}</option>)}
        </select></label>
        <small>{graph.nodes.size} nodes · {graph.edges.length} connections</small>
      </div>
      <div className="fwt-diagram-scroll" role="region" aria-label="Diagram canvas" tabIndex={0}>
        <div style={{ width: zoom === 'Fit' ? `min(100%, ${placement.width}px)` : placement.width * parseInt(zoom, 10) / 100 }}>
          <svg ref={svgRef} className="fwt-diagram-map" xmlns="http://www.w3.org/2000/svg" width={placement.width} height={placement.height} viewBox={`0 0 ${placement.width} ${placement.height}`} role="img" aria-label="Mermaid flowchart">
            <title>Flow diagram</title>
            <desc>{graph.edges.map(edge => `${graph.nodes.get(edge.from)!.label} to ${graph.nodes.get(edge.to)!.label}${edge.label ? ` (${edge.label})` : ''}`).join('. ')}</desc>
            <defs><marker id={marker} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#66558a" />
            </marker></defs>
            <rect width={placement.width} height={placement.height} rx="8" fill="#fcfbff" />
            {graph.edges.map((edge, index) => {
              const { path, x, y } = edgeGeometry(placement.positions.get(edge.from)!, placement.positions.get(edge.to)!, graph.nodes.get(edge.from)!, graph.nodes.get(edge.to)!, horizontal, placement, index)
              return <g key={index}>
                <path className="fwt-diagram-edge" d={path} markerEnd={`url(#${marker})`} fill="none" stroke="#66558a" strokeWidth="1.55" />
                {edge.label ? <text x={x} y={y} textAnchor="middle" fontSize="10.5" fontWeight="650" fontFamily="system-ui,sans-serif" fill="#4c396f" paintOrder="stroke" stroke="#fcfbff" strokeWidth="3.5" strokeLinejoin="round">{edge.label.length > 24 ? edge.label.slice(0, 23) + '…' : edge.label}</text> : null}
              </g>
            })}
            {[...graph.nodes].map(([id, node]) => {
              const { x, y } = placement.positions.get(id)!
              const lines = wrapLabel(node.label)
              return <g key={id} data-node={node.decision ? 'decision' : 'process'}>
                <title>{node.label}</title>
                {node.decision
                  ? <polygon points={`${x},${y - 30} ${x + 74},${y} ${x},${y + 30} ${x - 74},${y}`} fill="#f4ead5" stroke="#80663a" strokeWidth="1.2" />
                  : <rect x={x - 74} y={y - 21} width="148" height="42" rx="7" fill="#eeebf8" stroke="#8272a1" strokeWidth="1.1" />}
                <text x={x} y={y + (lines.length > 1 ? -1 : 4)} textAnchor="middle" fontFamily="system-ui,sans-serif" fontSize="11.5" fontWeight="600" fill="#292436">
                  {lines.length > 1 ? lines.map((line, index) => <tspan x={x} dy={index ? '13' : '0'} key={index}>{line}</tspan>) : lines[0]}
                </text>
              </g>
            })}
          </svg>
        </div>
      </div>
    </> : null}
    {error ? <p role="alert">{error}</p> : null}
  </Artifact>
}
