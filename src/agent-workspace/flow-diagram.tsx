import { NativeSelect, NativeSelectOption } from '../ui/native-select'
import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { Badge } from '../ui/badge'
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { GraphStudio } from './graph-studio'
import { Panel, Segments } from './ui'
import {
  actionNames,
  defaults,
  loadEdition,
  planEdition,
  type Action,
  type GraphSettings,
  type Point,
} from './workflow-engine'
import './workflow-specific.css'

type Run = {
  plan: ReturnType<typeof planEdition>
  index: number
  elapsed: number[]
  state: 'running' | 'stopped' | 'complete'
}
type Card = { id: string; kind: string; title: string; value: string; detail: string }
const origin = { x: 0, y: 0 }
const presets = ['Approved', 'Escalated', 'Failed'] as const
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* The current view remains editable without storage. */
  }
}
function loadReceipt(key: string) {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || 'null')
    return Array.isArray(saved) && saved.every((t) => typeof t === 'string') ? (saved as string[]) : []
  } catch {
    return []
  }
}
export function FlowDiagram({ single = false }: { single?: boolean }) {
  const storage = 'fieldwork.edition.graph.v1.' + (single ? 'step' : 'canvas')
  const [mode, setMode] = useState<'Edition example' | 'Custom graph'>(() => {
    try { return localStorage.getItem(storage + '.mode') === 'custom' ? 'Custom graph' : 'Edition example' }
    catch { return 'Edition example' }
  })
  return <div className="aw-demo aw-wide-demo aw-workflow">
    {mode === 'Custom graph' ? <GraphStudio storage={storage + '.studio'} /> : <EditionDiagram storage={storage} single={single} />}
    <Segments label="Workflow editor" values={['Edition example', 'Custom graph'] as const} value={mode} onChange={next => {
      setMode(next)
      try { localStorage.setItem(storage + '.mode', next === 'Custom graph' ? 'custom' : 'edition') } catch { /* Session-only mode. */ }
    }} />
  </div>
}
function EditionDiagram({ storage, single }: { storage: string; single: boolean }) {
  const [settings, setSettings] = useState(() => loadEdition(storage))
  const [receipt, setReceipt] = useState(() => loadReceipt(storage + '.receipt'))
  const [focus, setFocus] = useState('decision'),
    [zoom, setZoom] = useState(100)
  const [run, setRun] = useState<Run | null>(null)
  const [baseWidth, setBaseWidth] = useState(0)
  const graph = useRef<HTMLDivElement>(null),
    viewport = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: string; start: Point; prior: Point } | null>(null)
  const pan = useRef<{ start: Point; left: number } | null>(null)
  const [wires, setWires] = useState<{ d: string; routed: boolean }[]>([])
  const predicted = planEdition(settings),
    running = run?.state === 'running'
  const other = predicted.branch === 'invalid' ? 'invalid' : 'over'
  const active = run?.plan || predicted
  useLayoutEffect(() => {
    const view = viewport.current
    if (!view) return
    const measure = () => setBaseWidth(view.clientWidth)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(view)
    return () => observer.disconnect()
  }, [])
  useEffect(() => write(storage, settings), [settings, storage])
  useEffect(() => {
    if (!run || run.state !== 'running') return
    const started = performance.now()
    const timer = window.setTimeout(() => {
      const elapsed = [...run.elapsed, Math.round(performance.now() - started)]
      if (run.index + 1 < run.plan.events.length) {
        setRun({ ...run, elapsed, index: run.index + 1 })
        return
      }
      const record = run.plan.events.map((event) => event.text)
      setRun({ ...run, elapsed, state: 'complete' })
      setReceipt(record)
      write(storage + '.receipt', record)
    }, 360)
    return () => clearTimeout(timer)
  }, [run, storage])
  function update(edit: Partial<GraphSettings>) {
    setSettings((current) => ({ ...current, ...edit }))
    setRun(null)
  }
  function preset(name: (typeof presets)[number]) {
    update({
      quantity: name === 'Approved' ? '120' : name === 'Escalated' ? '720' : '',
      stock: '480',
      requireProof: false,
      signed: true,
      within: 'reserve',
      over: 'handoff',
    })
    setFocus('decision')
  }
  function move(id: string, x: number, y: number) {
    setSettings((current) => ({
      ...current,
      positions: {
        ...current.positions,
        [id]: {
          x: Math.round(Math.min(75, Math.max(-75, x))),
          y: Math.round(Math.min(45, Math.max(-45, y))),
        },
      },
    }))
  }
  const input: Card = {
    id: 'input',
    kind: 'Order form',
    title: 'Receive request',
    value: 'FW-118 · ' + (settings.quantity || '—') + ' sheets',
    detail: 'Read the requested edition size from order FW-118.',
  }
  const decision: Card = {
    id: 'decision',
    kind: 'Condition',
    title: 'Inspect edition',
    value: settings.stock + ' sheets available',
    detail: predicted.events[1].text,
  }
  const descriptions: Record<Action, string> = {
    reserve: 'Allocate the requested paper from available stock.',
    handoff: 'Send the order to the editorial queue with the current stock level.',
    hold: 'Keep the order on hold for a manual decision.',
    error: 'Record the invalid order without changing available stock.',
  }
  function endpoint(id: 'within' | 'over' | 'invalid'): Card {
    const action = id === 'invalid' ? 'error' : settings[id]
    return {
      id,
      kind: action === 'error' ? 'Error handler' : action === 'handoff' ? 'Handoff' : 'Action',
      title: actionNames[action],
      value:
        action === 'reserve'
          ? 'Paper ledger'
          : action === 'handoff'
            ? 'Editorial queue'
            : action === 'hold'
              ? 'Pending orders'
              : 'Validation log',
      detail: descriptions[action],
    }
  }
  const reviews: Card[] = Array.from({ length: settings.reviews }, (_, i) => ({
    id: 'review-' + i,
    title: 'Review ' + (i + 1),
    kind: 'Review',
    value: 'Journal entry ' + (i + 1),
    detail: 'Acknowledge the decision in the local run journal.',
  }))
  const journal: Card = {
    id: 'receipt',
    title: 'Order receipt',
    kind: 'Output',
    value: run?.state === 'complete' ? run.plan.outcome : 'Awaiting run',
    detail: receipt.length
      ? receipt[2]
      : 'The completed run records its result and remaining stock here.',
  }
  const selected =
    [input, decision, endpoint('within'), endpoint(other), ...reviews, journal].find(
      (n) => n.id === focus,
    ) || decision
  useLayoutEffect(() => {
    const board = graph.current
    if (!board) return
    const draw = () => {
      const bounds = board.getBoundingClientRect()
      const points = new Map(
        Array.from(board.querySelectorAll<HTMLElement>('[data-node]'), (n) => [
          n.dataset.node,
          n.getBoundingClientRect(),
        ]),
      )
      const lines: { d: string; routed: boolean }[] = []
      function link(from: string, to: string, routed = true, vertical = false) {
        const start = points.get(from),
          end = points.get(to)
        if (!start || !end) return
        const x = start.right - bounds.left,
          y = start.top + start.height / 2 - bounds.top
        const dest = end.left - bounds.left,
          row = end.top + end.height / 2 - bounds.top,
          mid = (x + dest) / 2
        const d = vertical
          ? 'M ' +
            (start.left + start.width / 2 - bounds.left) +
            ' ' +
            (start.bottom - bounds.top) +
            ' L ' +
            (end.left + end.width / 2 - bounds.left) +
            ' ' +
            (end.top - bounds.top)
          : 'M ' + x + ' ' + y + ' C ' + mid + ' ' + y + ', ' + mid + ' ' + row + ', ' + dest + ' ' + row
        lines.push({ d, routed })
      }
      link('input', 'decision')
      link('decision', 'within', predicted.branch === 'within')
      link('decision', other, predicted.branch === other)
      let tail = predicted.branch as string
      for (let i = 0; i < settings.reviews; i++) {
        link(tail, 'review-' + i, true, true)
        tail = 'review-' + i
      }
      if (!single) {
        link(tail, 'receipt')
        link(predicted.branch === 'within' ? other : 'within', 'receipt', false)
      }
      setWires(lines)
    }
    draw()
    const observer = new ResizeObserver(draw)
    observer.observe(board)
    board.querySelectorAll('[data-node]').forEach((n) => observer.observe(n))
    return () => observer.disconnect()
  }, [settings.positions, settings.reviews, predicted.branch, other, single, zoom])
  function markPointer(e: PointerEvent<HTMLButtonElement>, id: string) {
    if (e.button !== 0 || single) return
    setFocus(id)
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { id, start: { x: e.clientX, y: e.clientY }, prior: settings.positions[id] || origin }
  }
  function card(item: Card) {
    const index = active.events.findIndex((e) => e.id === item.id)
    const state =
      item.id === 'receipt'
        ? run?.state === 'complete'
          ? 'Recorded'
          : 'Waiting'
        : index < 0
          ? 'Bypassed'
          : !run || index > run.index
            ? 'Waiting'
            : index === run.index && running
              ? 'Running'
              : 'Processed'
    const summary = item.id === 'decision'
      ? (settings.quantity || '—') + ' requested / ' + settings.stock + ' available'
      : item.id === 'input' ? 'Order FW-118'
      : state === 'Processed' ? active.events[index]?.text : undefined
    const pt = settings.positions[item.id] || origin
    return (
      <button
        type="button"
        className="aw-graph-node"
        data-node={item.id}
        data-kind={item.kind}
        data-state={state}
        aria-pressed={focus === item.id}
        style={{ transform: 'translate(' + pt.x + 'px,' + pt.y + 'px)' }}
        onClick={() => setFocus(item.id)}
        onPointerDown={(e) => markPointer(e, item.id)}
        onPointerMove={(e) => {
          const d = drag.current
          if (d?.id === item.id)
            move(
              item.id,
              d.prior.x + ((e.clientX - d.start.x) * 100) / zoom,
              d.prior.y + ((e.clientY - d.start.y) * 100) / zoom,
            )
        }}
        onPointerUp={() => {
          drag.current = null
        }}
        onPointerCancel={() => {
          drag.current = null
        }}
        onKeyDown={(e) => {
          if (single) return
          const directions: Record<string, Point> = {
            ArrowLeft: { x: -1, y: 0 },
            ArrowRight: { x: 1, y: 0 },
            ArrowUp: { x: 0, y: -1 },
            ArrowDown: { x: 0, y: 1 },
          }
          const d = directions[e.key]
          if (d) {
            e.preventDefault()
            setFocus(item.id)
            move(item.id, pt.x + d.x * (e.shiftKey ? 16 : 4), pt.y + d.y * (e.shiftKey ? 16 : 4))
          }
        }}
      >
        <span className="aw-graph-kicker">
          <i aria-hidden="true" />
          {item.kind}
          {run?.elapsed[index] !== undefined && <time title="Elapsed time in the local playback">{run.elapsed[index]} ms</time>}
        </span>
        <strong>{item.title}</strong>
        <span className="aw-graph-value">{item.value}</span>
        <span className="aw-graph-readout">
          {summary && <span>{summary}</span>}
          <span className="aw-graph-state">{state}</span>
        </span>
      </button>
    )
  }
  function fork(id: 'within' | 'over' | 'invalid', caption: string) {
    return (
      <div className="aw-graph-branch" data-routed={predicted.branch === id}>
        <span className="aw-graph-port-label">{caption}</span>
        {card(endpoint(id))}
        {predicted.branch === id &&
          reviews.map((r) => (
            <div className="aw-graph-review" key={r.id}>
              {card(r)}
            </div>
          ))}
      </div>
    )
  }
  function fit() {
    setZoom(100)
    viewport.current?.scrollTo({ left: 0, top: 0 })
  }
  return (
    <>
      <Segments label="Run path" values={presets} value={predicted.outcome} onChange={preset} />
      <Panel
        title={single ? 'Workflow step' : 'Edition workflow'}
        aside={
          <Badge variant={run?.state === 'complete' ? 'success-light' : 'secondary'} className="aw-graph-trace">
            {running
              ? 'Running'
              : run?.state === 'complete'
                ? 'Trace available'
                : run?.state === 'stopped'
                  ? 'Stopped'
                  : 'Ready'}
          </Badge>
        }
      >
        <div
          className="aw-graph-viewport"
          ref={viewport}
          data-detail={single}
          tabIndex={0}
          aria-label="Workflow canvas viewport"
          onKeyDown={(e) => {
            if (e.target !== e.currentTarget) return
            const view = e.currentTarget
            const next: Record<string, number> = {
              ArrowLeft: view.scrollLeft - 32,
              ArrowRight: view.scrollLeft + 32,
              Home: 0,
              End: view.scrollWidth,
            }
            if (e.key in next) {
              e.preventDefault()
              view.scrollLeft = next[e.key]
            }
          }}
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0 || (e.target as Element).closest('button')) return
            pan.current = { start: { x: e.clientX, y: e.clientY }, left: e.currentTarget.scrollLeft }
            e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onPointerMove={(e) => {
            if (pan.current)
              e.currentTarget.scrollLeft = pan.current.left + pan.current.start.x - e.clientX
          }}
          onPointerUp={() => {
            pan.current = null
          }}
          onPointerCancel={() => {
            pan.current = null
          }}
        >
          <div
            className="aw-graph"
            style={{
              width: baseWidth || '100%',
              zoom: zoom / 100,
              marginInline: zoom < 100 ? 'auto' : undefined,
            }}
            ref={graph}
            role="group"
            aria-label="Edition request workflow"
          >
            <svg className="aw-graph-wires" aria-hidden="true">
              {wires.map((w, i) => (
                <path key={i} d={w.d} transform={'scale(' + 100 / zoom + ')'} data-routed={w.routed} />
              ))}
            </svg>
            <div className="aw-graph-trunk">{card(input)}</div>
            <div className="aw-graph-trunk">{card(decision)}</div>
            <div className="aw-graph-fork">
              {fork('within', 'In stock')}
              {fork(
                other,
                other === 'invalid' ? 'Invalid' : settings.requireProof ? 'Needs review' : 'Over limit',
              )}
            </div>
            {!single && <div className="aw-graph-destination">{card(journal)}</div>}
          </div>
        </div>
        <div className="aw-graph-inspector" aria-live="polite">
          <strong>
            {selected.kind} · {selected.title}
          </strong>
          <span>Path: {predicted.outcome}</span>
          <p>{selected.detail}</p>
        </div>
        <details className="aw-graph-config">
          <summary>Edit workflow</summary>
          <fieldset disabled={running}>
            <legend>Order and branch rules</legend>
            <label>
              Requested sheets
              <Input
                inputMode="numeric"
                maxLength={8}
                value={settings.quantity}
                onChange={(e) => update({ quantity: e.target.value })}
              />
            </label>
            <label>
              Available sheets
              <Input
                inputMode="numeric"
                maxLength={8}
                value={settings.stock}
                onChange={(e) => update({ stock: e.target.value })}
              />
            </label>
            <label>
              In-stock action
              <NativeSelect size="sm"
                value={settings.within}
                onChange={(e) => update({ within: e.target.value as GraphSettings['within'] })}
              >
                {(['reserve', 'handoff', 'hold'] as const).map((a) => (
                  <NativeSelectOption value={a} key={a}>
                    {actionNames[a]}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </label>
            <label>
              Review action
              <NativeSelect size="sm"
                value={settings.over}
                onChange={(e) => update({ over: e.target.value as GraphSettings['over'] })}
              >
                {(['handoff', 'hold'] as const).map((a) => (
                  <NativeSelectOption value={a} key={a}>
                    {actionNames[a]}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </label>
            <label>
              <input
                type="checkbox"
                checked={settings.requireProof}
                onChange={(e) => update({ requireProof: e.target.checked })}
              />
              Require signed proof
            </label>
            {settings.requireProof && (
              <label>
                <input
                  type="checkbox"
                  checked={settings.signed}
                  onChange={(e) => update({ signed: e.target.checked })}
                />
                Proof signed
              </label>
            )}
          </fieldset>
          {!single && (
            <p>
              Drag a node or focus it and press the arrow keys. Hold Shift for a larger move. Pan the
              zoomed canvas by dragging its background or using its horizontal scrollbar.
            </p>
          )}
        </details>
        <div className="aw-tools aw-graph-tools">
          {!single && (
            <Button size="sm" variant="outline"
              disabled={running || settings.reviews >= 8}
              onClick={() => update({ reviews: settings.reviews + 1 })}
            >
              Add step
            </Button>
          )}
          <Button size="sm" variant="outline" disabled={zoom <= 75} onClick={() => setZoom((v) => Math.max(75, v - 25))}>
            Zoom out
          </Button>
          <span className="aw-graph-percent">{zoom}%</span>
          <Button size="sm" variant="outline" disabled={zoom >= 200} onClick={() => setZoom((v) => Math.min(200, v + 25))}>
            Zoom in
          </Button>
          <Button size="sm" variant="outline" onClick={fit}>Fit</Button>
          {!single && settings.reviews > 0 && (
            <Button size="sm" variant="outline"
              disabled={running}
              onClick={() => {
                update({ reviews: settings.reviews - 1 })
                setFocus('decision')
              }}
            >
              Remove last step
            </Button>
          )}
          <Button size="sm" variant="outline"
            disabled={running}
            onClick={() => {
              setSettings(defaults)
              setReceipt([])
              write(storage + '.receipt', [])
              setRun(null)
              setFocus('decision')
              fit()
            }}
          >
            Reset workflow
          </Button>
        </div>
        <div className="aw-row">
          <small>
            {run
              ? 'Step ' + (run.index + 1) + ' of ' + run.plan.events.length
              : 'Select a node to inspect it.'}
          </small>
          <Button size="sm" variant="default"
            className="aw-primary"
            onClick={() =>
              running && run
                ? setRun({ ...run, state: 'stopped' })
                : setRun({ plan: planEdition(settings), state: 'running', index: 0, elapsed: [] })
            }
          >
            {running ? 'Stop' : 'Run example'}
          </Button>
        </div>
        {run && (
          <ol className="aw-run-log" aria-label="Execution events">
            {run.plan.events.slice(0, run.index + 1).map((event) => (
              <li key={event.id}>{event.text}</li>
            ))}
          </ol>
        )}
        {!run && receipt.length > 0 && (
          <details className="aw-graph-config">
            <summary>Last completed run</summary>
            <ol className="aw-run-log">
              {receipt.map((event, i) => (
                <li key={i}>{event}</li>
              ))}
            </ol>
          </details>
        )}
      </Panel>
    </>
  )
}
