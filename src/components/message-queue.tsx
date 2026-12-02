import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { useState } from 'react'
import './message-queue.css'

import type { QueuedPrompt } from './queue-state'
export type { QueuedPrompt } from './queue-state'

export function MessageQueue({ items, onMove, onRemove, onDispatch, onDropBefore, onEdit, onEditingChange, busy }: {
  items: readonly QueuedPrompt[]
  onMove: (id: string, offset: -1 | 1) => void
  onRemove: (id: string) => void
  onDispatch: () => void
  onDropBefore?: (id: string, beforeId: string) => void
  onEdit?: (id: string, content: string) => void
  onEditingChange?: (id: string | null) => void
  busy: boolean
}) {
  const [editing,setEditing] = useState<{ id:string; text:string } | null>(null)
  function edit(next: typeof editing) { setEditing(next); onEditingChange?.(next?.id ?? null) }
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
        {editing?.id===item.id && onEdit ? <form className="queue-item-editor" onSubmit={event=>{
          event.preventDefault()
          if (editing.text.trim()) { onEdit(item.id,editing.text.trim()); edit(null) }
        }}>
          <Input autoFocus aria-label="Pending message text" maxLength={1000} value={editing.text} onChange={event=>setEditing({id:item.id,text:event.target.value})}
            onKeyDown={event=>{if(event.key==='Escape'){event.preventDefault();edit(null)}}}/>
          <Button size="sm" type="submit" disabled={!editing.text.trim()}>Save edit</Button><Button size="sm" variant="ghost" onClick={()=>edit(null)}>Cancel edit</Button>
        </form> : <span>{item.content}</span>}<div className="queue-row-actions">
          {onEdit && <Button size="sm" variant="ghost" aria-label={`Edit ${item.content}`} onClick={()=>edit({id:item.id,text:item.content})}>✎</Button>}
          <Button variant="outline" type="button" disabled={index===0} aria-label={`Move ${item.content} up`} onClick={()=>onMove(item.id,-1)}>↑</Button>
          <Button variant="outline" type="button" disabled={index===items.length-1} aria-label={`Move ${item.content} down`} onClick={()=>onMove(item.id,1)}>↓</Button>
          <Button variant="outline" type="button" aria-label={`Remove ${item.content}`} onClick={()=>{if(editing?.id===item.id)edit(null);onRemove(item.id)}}>×</Button>
        </div>
      </li>)}</ol> : <p className="queue-empty">The queue is empty.</p>}
    </details>
    <div className="queue-dispatch"><Button variant="outline" type="button" onClick={onDispatch} disabled={busy || !items.length || editing?.id===items[0]?.id}>Run next prompt</Button></div>
  </section>
}
