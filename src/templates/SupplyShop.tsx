import { useState } from 'react'
import { Template, downloadText } from './common'

const stock = [
  { id: 'folio', name: 'Pocket folio', price: 12, use: 'writing' },
  { id: 'pencil', name: 'Graphite pencil set', price: 8, use: 'drawing' },
  { id: 'atlas', name: 'Blank field atlas', price: 18, use: 'drawing' },
  { id: 'journal', name: 'Grid journal', price: 14, use: 'writing' },
]
export function SupplyShop() {
  const [use, setUse] = useState('all')
  const [cart, setCart] = useState<Record<string, number>>({})
  const [receipt, setReceipt] = useState('')
  const selected = stock.filter(p => cart[p.id] > 0)
  const total = selected.reduce((n, p) => n + p.price * cart[p.id], 0)
  function adjust(id: string, count: number) {
    setReceipt('')
    setCart(c => ({ ...c, [id]: Math.max(0, (c[id] ?? 0) + count) }))
  }
  return <Template title="Field supply" label="Shopping assistant">
    <div className="lab-market"><aside className="lab-pane">
      <label>Shopping for<select aria-label="Shopping for" value={use} onChange={e => setUse(e.target.value)}><option value="all">Everyday supplies</option><option value="drawing">Drawing</option><option value="writing">Writing</option></select></label>
      <small>Catalog assistant</small><p>{use === 'all' ? 'Browse all studio supplies.' : 'Showing supplies suited to ' + use + '.'}</p></aside>
      <div className="lab-shelf"><h4>Supply shelf</h4>
        {stock.filter(p => use === 'all' || p.use === use).map(p => <div className="lab-note" key={p.id}><span className="lab-product"><i aria-hidden="true" className={'lab-swatch lab-swatch-' + p.id} /><span><strong>{p.name}</strong><small>${p.price} · {p.use}</small></span></span><button aria-label={'Add ' + p.name} onClick={() => adjust(p.id, 1)}>Add</button></div>)}</div></div>
    <div className="lab-bottom"><h4>Order assistant</h4>
      {selected.length === 0 && <p>Your supply bag is empty.</p>}
      {selected.map(p => <div key={p.id} className="lab-note"><span>{cart[p.id]} × {p.name}</span><button aria-label={'Remove one ' + p.name} onClick={() => adjust(p.id,-1)}>Remove one</button></div>)}
      <div className="lab-actions"><b>Total ${total}</b><button disabled={!selected.length} onClick={() => setReceipt('# Supply estimate\n\n' + selected.map(p => '- ' + cart[p.id] + ' × ' + p.name + ' · $' + (cart[p.id] * p.price)).join('\n') + '\n\nTotal $' + total)}>Prepare estimate</button></div>
      {receipt && <div className="lab-actions"><span>Estimate ready</span><button onClick={() => downloadText('supply-estimate.md', receipt)}>Download estimate</button></div>}
    </div></Template>
}
