import { NativeSelect, NativeSelectOption } from '../ui/native-select'
import { Textarea } from '../ui/textarea'
import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { Badge } from '../ui/badge'
import { useEffect, useId, useMemo, useState } from 'react'
import { Panel } from './ui'
import { SharedDraft } from './shared-draft'
import { BackgroundRun } from './background-run'
import {
  advanceWorkflow, loadGraphSession, makeNode, operationLabels, operations, outgoing,
  startWorkflow, type GraphNode, type Operation, type Workflow,
} from './graph-runtime'

const cardWidth = 144, cardHeight = 70, column = 204, row = 112, margin = 24
function layout(graph: Workflow) {
  const positions = new Map<string, { x: number; y: number }>()
  const lookup = new Map(graph.nodes.map(node => [node.id, node]))
  const counts = new Map<number, number>()
  function visit(root: string, initialColumn: number) {
    const pending: [string, number][] = [[root, initialColumn]]
    for (let i = 0; i < pending.length; i++) {
      const [id, depth] = pending[i]
      const node = lookup.get(id)
      if (positions.has(id) || !node) continue
      const slot = counts.get(depth) ?? 0
      positions.set(id, { x: margin + column * depth, y: margin + row * slot })
      counts.set(depth, slot + 1)
      for (const target of outgoing(node)) pending.push([target, depth + 1])
    }
  }
  visit(graph.start, 0)
  for (const node of graph.nodes) if (!positions.has(node.id)) visit(node.id, 0)
  const width = Math.max(240, ...Array.from(positions.values(), p => p.x + cardWidth + margin))
  const height = Math.max(200, ...Array.from(positions.values(), p => p.y + cardHeight + margin))
  return { positions, width, height }
}

export function GraphStudio({ storage }: { storage: string }) {
  const [session, setSession] = useState(() => loadGraphSession(storage))
  const [selectedId, select] = useState(session.graph.start)
  const [newKind, setNewKind] = useState<Operation>('note')
  const [zoom, setZoom] = useState(100)
  const marker = useId()
  const { graph, run } = session
  const { positions, width, height } = useMemo(() => layout(graph), [graph])
  const chosen = graph.nodes.find(n => n.id === selectedId) || graph.nodes[0]
  const running = run?.state === 'running'
  const latest = run?.trace.at(-1)
  const visited = new Map(run?.trace.map(event => [event.node, event]))
  useEffect(() => {
    try { localStorage.setItem(storage, JSON.stringify(session)) } catch { /* Session can continue in memory. */ }
    if (!running) return
    const timer = window.setTimeout(() => {
      setSession(current => current.run?.state === 'running'
        ? { ...current, run: advanceWorkflow(current.graph, current.run) } : current)
    }, 400)
    return () => clearTimeout(timer)
  }, [running, session, storage])
  function edit(change: Partial<Workflow>) {
    setSession(current => ({ graph: { ...current.graph, ...change }, run: null }))
  }
  function editNode(change: Partial<GraphNode>) {
    if (chosen) edit({ nodes: graph.nodes.map(n => n.id === chosen.id ? { ...n, ...change } : n) })
  }
  function add() {
    let count = graph.nodes.length + 1
    while (graph.nodes.some(n => n.id === 'node-' + count)) count++
    const node = makeNode('node-' + count, operationLabels[newKind] + ' ' + count, newKind)
    edit({ nodes: [...graph.nodes, node], start: graph.start || node.id })
    select(node.id)
  }
  function remove() {
    if (!chosen) return
    const nodes = graph.nodes.filter(n => n.id !== chosen.id).map(n => ({
      ...n, next: n.next === chosen.id ? '' : n.next, otherwise: n.otherwise === chosen.id ? '' : n.otherwise,
    }))
    const start = graph.start === chosen.id ? nodes[0]?.id || '' : graph.start
    edit({ nodes, start })
    select(start)
  }
  function nodeOptions() {
    return <><NativeSelectOption value="">Choose node</NativeSelectOption>{graph.nodes.map(n => <NativeSelectOption key={n.id} value={n.id}>{n.name || n.id}</NativeSelectOption>)}</>
  }
  return <Panel title="Graph editor" aside={<Badge variant={run?.state === 'error' ? 'destructive' : run?.state === 'complete' ? 'success-light' : 'secondary'} role="status">{run?.state ?? 'Ready'}</Badge>}>
    <div className="aw-graph-viewport aw-studio-view" role="region" aria-label="Editable workflow canvas" tabIndex={0}>
      <div className="aw-studio-sizer" style={{ width: width * zoom / 100, height: height * zoom / 100 }}>
        <div className="aw-studio-board" style={{ width, height, transform: 'scale(' + zoom / 100 + ')' }}>
          <svg aria-hidden="true" width={width} height={height}>
            <defs><marker id={marker} markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M 0 0 L 6 3 L 0 6" fill="#87968d" /></marker></defs>
            {graph.nodes.flatMap(node => outgoing(node).map((to, index) => {
              const a = positions.get(node.id), b = positions.get(to)
              if (!a || !b) return null
              const x = a.x + cardWidth, y = a.y + (node.kind === 'condition' ? (index ? 50 : 28) : cardHeight / 2)
              const dy = b.y + cardHeight / 2, bend = b.x > x ? (b.x - x) / 2 : 24
              const path = b.x > x
                ? 'M '+x+' '+y+' C '+(x+bend)+' '+y+' '+(b.x-bend)+' '+dy+' '+b.x+' '+dy
                : 'M '+x+' '+y+' Q '+(x+bend)+' '+y+' '+(x+bend)+' '+(a.y+cardHeight+10)+' L '+(b.x-14)+' '+(a.y+cardHeight+10)+' L '+(b.x-14)+' '+dy+' L '+b.x+' '+dy
              return <g key={node.id+index}><path d={path} stroke="#91a399" fill="none" markerEnd={'url(#'+marker+')'} />
                {node.kind === 'condition' && <text x={x+4} y={y-4}>{index ? 'No' : 'Yes'}</text>}</g>
            }))}
          </svg>
          {graph.nodes.map(node => {
            const pos = positions.get(node.id)!
            const last = visited.get(node.id)
            const info = node.kind === 'assign' ? node.field + ' ← ' + node.value
              : node.kind === 'condition' ? [node.field, node.operator, node.value].join(' ')
              : node.kind === 'input' ? 'JSON payload' : node.kind === 'end' ? 'Return fields' : node.value
            return <button type="button" key={node.id} className="aw-graph-node" data-kind={operationLabels[node.kind]}
              data-state={run?.next === node.id && running ? 'Running' : last ? 'Processed' : 'Waiting'}
              aria-pressed={chosen?.id === node.id} onClick={() => select(node.id)}
              style={{ left: pos.x, top: pos.y, width: cardWidth, height: cardHeight }}>
              <span className="aw-graph-kicker"><i aria-hidden="true" />{operationLabels[node.kind]}</span>
              <strong>{node.name || node.id}</strong><span className="aw-graph-value">{last?.detail || info}</span>
            </button>
          })}
        </div>
      </div>
    </div>
    <div className="aw-tools aw-graph-tools">
      <Button size="sm" variant="outline" disabled={zoom <= 50} onClick={() => setZoom(v => v-25)}>Zoom out</Button>
      <span className="aw-graph-percent">{zoom}%</span>
      <Button size="sm" variant="outline" disabled={zoom >= 175} onClick={() => setZoom(v => v+25)}>Zoom in</Button>
      <Button size="sm" variant="outline" onClick={e => {
        const view = e.currentTarget.closest('.aw-panel')?.querySelector('.aw-studio-view')
        if (view) { setZoom(Math.max(10, Math.min(100, Math.floor(view.clientWidth / width * 100)))); view.scrollTo(0, 0) }
      }}>Fit graph</Button>
    </div>
    <fieldset className="aw-studio-form" disabled={running}>
      <legend>Graph settings</legend>
      <label>Entry node<NativeSelect size="sm" value={graph.start} onChange={e => edit({ start: e.target.value })}>{nodeOptions()}</NativeSelect></label>
      <label>New node type<NativeSelect size="sm" value={newKind} onChange={e => setNewKind(e.target.value as Operation)}>
        {operations.map(k => <NativeSelectOption key={k} value={k}>{operationLabels[k]}</NativeSelectOption>)}</NativeSelect></label>
      <Button size="sm" variant="outline" onClick={add}>Add node</Button>
      <label className="aw-studio-full">Input JSON<Textarea rows={3} value={graph.input} onChange={e => edit({ input: e.target.value })} /></label>
    </fieldset>
    {chosen && <fieldset className="aw-studio-form" disabled={running}>
      <legend>Selected node</legend>
      <label>Node name<Input value={chosen.name} onChange={e => editNode({ name: e.target.value })} /></label>
      <label>Operation<NativeSelect size="sm" value={chosen.kind} onChange={e => editNode({ kind: e.target.value as Operation })}>
        {operations.map(k => <NativeSelectOption key={k} value={k}>{operationLabels[k]}</NativeSelectOption>)}</NativeSelect></label>
      {['assign','condition'].includes(chosen.kind) && <label>Field name<Input value={chosen.field} onChange={e => editNode({ field: e.target.value })} /></label>}
      {chosen.kind === 'condition' && <label>Comparison<NativeSelect size="sm" value={chosen.operator} onChange={e => editNode({ operator: e.target.value as GraphNode['operator'] })}>
        <NativeSelectOption value="equals">Equals</NativeSelectOption><NativeSelectOption value="above">Greater than</NativeSelectOption><NativeSelectOption value="below">Less than</NativeSelectOption><NativeSelectOption value="exists">Exists</NativeSelectOption>
      </NativeSelect></label>}
      {(chosen.kind === 'assign' || chosen.kind === 'note' || chosen.kind === 'condition' && chosen.operator !== 'exists') &&
        <label>{chosen.kind === 'note' ? 'Journal text' : 'Value'}<Input value={chosen.value} onChange={e => editNode({ value: e.target.value })} /></label>}
      {chosen.kind !== 'end' && <label>{chosen.kind === 'condition' ? 'Yes destination' : 'Next node'}
        <NativeSelect size="sm" value={chosen.next} onChange={e => editNode({ next: e.target.value })}>{nodeOptions()}</NativeSelect></label>}
      {chosen.kind === 'condition' && <label>No destination<NativeSelect size="sm" value={chosen.otherwise} onChange={e => editNode({ otherwise: e.target.value })}>{nodeOptions()}</NativeSelect></label>}
      <Button size="sm" variant="outline" onClick={remove}>Remove node</Button>
    </fieldset>}
    <div className="aw-row">
      <small>{latest ? latest.name + ' · ' + latest.detail : 'Select a node to edit its ports.'}</small>
      <div className="aw-tools">
        {run?.state === 'paused' && <Button size="sm" variant="outline" onClick={() => setSession({ graph, run: { ...run, state: 'running' } })}>Resume run</Button>}
        <Button size="sm" variant="default" className="aw-primary" onClick={() => setSession({graph, run: running && run ? { ...run, state:'paused' } : startWorkflow(graph)})}>
          {running ? 'Pause run' : 'Run graph'}
        </Button>
      </div>
    </div>
    {run && <div className="aw-studio-result">
      <ol aria-label="Graph execution events" className="aw-run-log">{run.trace.map((event,i) => <li key={i}><strong>{event.name}</strong> · {event.detail}</li>)}</ol>
      <pre aria-label="Current output fields">{JSON.stringify(run.fields, null, 2)}</pre>
    </div>}
    {import.meta.env.DEV && <>
      <BackgroundRun graph={graph} storage={storage + '.job'} />
      <SharedDraft graph={graph} disabled={running} storage={storage+'.draft'} replace={next=>{ edit(next); select(next.start) }} />
    </>}
  </Panel>
}
