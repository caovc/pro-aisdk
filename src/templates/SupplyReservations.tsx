import { useRef, useState } from 'react'
import { Button } from '../ui/button'
import { Card } from '../ui/card'
import { downloadText } from './common'
import { workspaceRequest, workspaceService } from './ServerAccount'
import { stock } from './supply-data'

type Receipt = {id:string; created:number; status:'Reserved'|'Released'; total:number; items:{id:string;name:string;unitPrice:number;quantity:number}[]}
type Shelf = {account:string|null; inventory:Record<string,number>; reservations:Receipt[]}
export function SupplyReservations({cart,onReserved}:{cart:Record<string,number>;onReserved:()=>void}) {
  const [shelf,setShelf] = useState<Shelf|null>(null)
  const [busy,setBusy] = useState(false)
  const [notice,setNotice] = useState('')
  const pending = useRef<{key:string;id:string}|null>(null)
  if (!workspaceService) return null
  const selected = Object.fromEntries(stock.filter(product => cart[product.id] > 0).map(product => [product.id,cart[product.id]]))
  async function execute(action:'load'|'reserve'|'release', id?:string) {
    if (busy) return
    setBusy(true)
    setNotice('')
    try {
      let result: Shelf
      if (action === 'load') result = await workspaceRequest('supplies')
      else if (action === 'release') {
        result = await workspaceRequest('reservations','DELETE',{name:shelf?.account,id})
      } else {
        const key = JSON.stringify([shelf?.account,selected])
        if (pending.current?.key !== key) pending.current = {key,id:crypto.randomUUID()}
        result = await workspaceRequest('reservations','POST',{name:shelf?.account,id:pending.current.id,items:selected})
        pending.current = null
        onReserved()
      }
      setShelf(result)
      if (action !== 'load') setNotice(action === 'release' ? 'Items returned to shared stock.' : 'Reservation recorded.')
    } catch(error) { setNotice(error instanceof Error ? error.message : 'Could not reach shared stock.') }
    finally { setBusy(false) }
  }
  return <details className="lab-model-draft"><summary>Shared stock and reservations</summary>
    <Button variant="outline" disabled={busy} onClick={()=>void execute('load')}>{shelf ? 'Refresh stock' : 'Check shared stock'}</Button>
    {shelf && <div className="lab-order-list">
      <ul>{stock.map(product=><li key={product.id}>{product.name} · {shelf.inventory[product.id]} available</li>)}</ul>
      {shelf.account ? <Button disabled={busy || !Object.keys(selected).length} onClick={()=>void execute('reserve')}>Reserve bag for {shelf.account}</Button>
        : <p><a href="#team-chat">Sign in to Team Chat</a> to reserve these supplies.</p>}
      {shelf.reservations.map(receipt=><Card size="sm" className="lab-order" key={receipt.id} aria-label={'Reservation ' + receipt.id}>
        <strong>{receipt.status} · ${receipt.total}</strong>
        <span>{receipt.items.map(line=>line.quantity + ' × ' + line.name).join(', ')}</span>
        <small>{new Date(receipt.created).toLocaleString()} · {receipt.id.slice(0,8)}</small>
        <div className="lab-actions"><Button variant="outline" onClick={()=>downloadText('reservation-' + receipt.id + '.json',JSON.stringify(receipt,null,2),'application/json')}>Download reservation</Button>
          {receipt.status === 'Reserved' && <Button variant="outline" disabled={busy} onClick={()=>void execute('release',receipt.id)}>Release reservation</Button>}
        </div>
      </Card>)}
    </div>}
    {notice && <p role="status">{notice}</p>}
  </details>
}
