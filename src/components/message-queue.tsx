import { Button } from '../ui/button'
import { useState } from 'react'
import './message-queue.css'

export interface QueuedPrompt {
  id: string
  content: string
}

export function MessageQueue({ items, onMove, onRemove, onDispatch, onDropBefore, busy }: {
  items: readonly QueuedPrompt[]
  onMove: (id: string, offset: -1 | 1) => void
  onRemove: (id: string) => void
  onDispatch: () => void
  onDropBefore?: (id: string, beforeId: string) => void
  busy: boolean
}) {
  const [grabbed,setGrabbed] = useState<string | null>(null)
  return <section className="queue-list" aria-label="Follow-up queue">
    <details open><summary><strong>Up next</strong><span>{items.length} pending</span></summary>
      {items.length ? <ol>{items.map((item,index)=><li key={item.id}
        onDragOver={event=>{if(grabbed && onDropBefore) event.preventDefault()}}
        onDrop={event=>{event.preventDefault();if(grabbed)onDropBefore?.(grabbed,item.id);setGrabbed(null)}}>
        <span className={'queue-number' + (onDropBefore ? ' can-drag' : '')} draggable={!!onDropBefore}
          title={onDropBefore ? 'Drag before another request' : undefined}
          onDragStart={event=>{event.dataTransfer.setData('text/plain',item.id);event.dataTransfer.effectAllowed='move';setGrabbed(item.id)}}
          onDragEnd={()=>setGrabbed(null)}>{index+1}</span>
        <span>{item.content}</span><div className="queue-row-actions">
          <Button variant="outline" type="button" disabled={index===0} aria-label={`Move ${item.content} up`} onClick={()=>onMove(item.id,-1)}>↑</Button>
          <Button variant="outline" type="button" disabled={index===items.length-1} aria-label={`Move ${item.content} down`} onClick={()=>onMove(item.id,1)}>↓</Button>
          <Button variant="outline" type="button" aria-label={`Remove ${item.content}`} onClick={()=>onRemove(item.id)}>×</Button>
        </div>
      </li>)}</ol> : <p className="queue-empty">The queue is empty.</p>}
    </details>
    <div className="queue-dispatch"><Button variant="outline" type="button" onClick={onDispatch} disabled={busy || !items.length}>Run next prompt</Button></div>
  </section>
}
