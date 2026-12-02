import { Button } from '../../ui/button'
import { useRef, useState } from 'react'
import type { CSSProperties, PointerEvent, ReactNode } from 'react'

const minZoom = 25
const maxZoom = 200
const zoomStep = 25

export function WorkflowCanvas({ topology, children }: { topology: 'branch' | 'loop'; children: ReactNode }) {
  const viewport = useRef<HTMLDivElement>(null)
  const diagram = useRef<HTMLDivElement>(null)
  const drag = useRef<{ pointer: number; x: number; y: number; left: number; top: number } | null>(null)
  const [zoom, setZoom] = useState(100)
  const [locked, setLocked] = useState(false)
  const [dragging, setDragging] = useState(false)

  function fit() {
    const view = viewport.current
    const layout = diagram.current
    if (!view || !layout) return
    const bounds = layout.getBoundingClientRect()
    const heightLimit = parseFloat(getComputedStyle(view).maxBlockSize)
    const target = Math.floor(Math.min(100, zoom * view.clientWidth / bounds.width, zoom * heightLimit / bounds.height))
    setZoom(Math.max(minZoom, target))
    view.scrollTo(0, 0)
  }

  function beginPan(event: PointerEvent<HTMLDivElement>) {
    const view = event.currentTarget
    if (locked || event.pointerType === 'touch' || event.button !== 0 ||
      !(event.target instanceof HTMLElement) || event.target.closest('button') ||
      (view.scrollWidth <= view.clientWidth && view.scrollHeight <= view.clientHeight)) return
    drag.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY, left: view.scrollLeft, top: view.scrollTop }
    view.setPointerCapture(event.pointerId)
    setDragging(true)
  }

  function pan(event: PointerEvent<HTMLDivElement>) {
    const origin = drag.current
    if (locked || !origin || origin.pointer !== event.pointerId) return
    event.currentTarget.scrollTo(origin.left + origin.x - event.clientX, origin.top + origin.y - event.clientY)
  }

  function endPan(event: PointerEvent<HTMLDivElement>) {
    if (drag.current?.pointer !== event.pointerId) return
    drag.current = null
    setDragging(false)
  }

  return <section className="fwk-canvas" aria-label="Workflow topology" data-topology={topology}>
    <div className="fwk-canvas-viewport" ref={viewport}
      role="group" aria-label="Diagram viewport" tabIndex={locked ? -1 : 0} inert={locked}
      data-locked={locked} data-dragging={dragging}
      onPointerDown={beginPan} onPointerMove={pan} onLostPointerCapture={endPan}>
      <div className="fwk-diagram" ref={diagram} style={{ '--fwk-scale': zoom / 100 } as CSSProperties}>{children}</div>
    </div>
    <div className="fwk-canvas-controls" role="group" aria-label="Canvas controls">
      <Button variant="ghost" type="button" aria-label="Zoom out" title="Zoom out" disabled={locked || zoom <= minZoom}
        onClick={() => setZoom(value => Math.max(minZoom, value - zoomStep))}>−</Button>
      <span className="fwk-zoom" aria-live="polite">{zoom}%</span>
      <Button variant="ghost" type="button" aria-label="Zoom in" title="Zoom in" disabled={locked || zoom >= maxZoom}
        onClick={() => setZoom(value => Math.min(maxZoom, value + zoomStep))}>+</Button>
      <Button variant="outline" type="button" disabled={locked} onClick={fit}>Fit view</Button>
      <Button variant="ghost" type="button" aria-pressed={locked} onClick={() => setLocked(value => !value)}>Lock view</Button>
    </div>
  </section>
}
