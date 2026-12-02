import { useState } from 'react'
import { Button } from '../ui/button'
import { Card } from '../ui/card'
import { Input } from '../ui/input'
import { NativeSelect } from '../ui/native-select'
import { Textarea } from '../ui/textarea'
import { downloadText } from '../templates/common'
import { dollars, financeRows, merchants, merchantTotals, queryIntents, queryRegister, sampleRegister, sampleStatement, suggestMerchant, type LedgerRow } from './finance'

function ImportStatement({initial,apply}: {initial:string; apply:(rows:LedgerRow[]) => void}) {
  const [raw,setRaw] = useState(initial)
  const [notice,setNotice] = useState('')
  function parse(value:string) {
    try { const next = financeRows(value); apply(next); setNotice('Loaded ' + next.length + ' rows.'); setRaw(value) }
    catch(error) { setNotice(error instanceof Error ? error.message : 'Could not read the statement.') }
  }
  return <details className="decision-details">
    <summary>Import CSV</summary><div>
      <label>Statement CSV<Textarea aria-label="Statement CSV" rows={5} value={raw} maxLength={1000000} onChange={event => setRaw(event.target.value)}/></label>
      <div className="decision-actions"><Button variant="outline" onClick={() => parse(raw)}>Load CSV rows</Button>
        <label>Choose CSV file<Input type="file" accept=".csv,text/csv" onChange={async event => {
          const file = event.currentTarget.files?.[0]
          event.currentTarget.value=''
          if (!file) return
          if (file.size > 1000000) {setNotice('Keep the input below 1 MB.');return}
          try { parse(await file.text()) } catch { setNotice('Could not read this file.') }
        }}/></label></div>
      {notice && <p role="status">{notice}</p>}
    </div>
  </details>
}

export function MerchantStatement() {
  const [rows,setRows] = useState(() => financeRows(sampleStatement))
  const [assignments,setAssignments] = useState<Record<number,string>>({})
  const [ran,setRan] = useState(false)
  const [selected,setSelected] = useState<number | null>(null)
  const [extraNames,setExtraNames] = useState<string[]>([])
  const [newName,setNewName] = useState('')
  const totals = merchantTotals(rows,assignments)
  const selectedRow = rows.find(row => row.id === selected)
  const options = [...merchants.map(item => item.name),...extraNames]
  function match() {
    setAssignments(current => {
      const next = {...current}
      const directory = [...merchants,...extraNames.map(name => ({name,aliases:[]}))]
      for (const row of rows) {
        if (Object.hasOwn(next,row.id)) continue
        const candidate = suggestMerchant(row.vendor,directory)
        if (candidate) next[row.id] = candidate
      }
      return next
    })
    setRan(true)
  }
  function assign(name:string) {
    if (!selectedRow) return
    setAssignments(current => ({...current,[selectedRow.id]:name}))
  }
  return <>
    <div className="decision-ledger-columns"><Card className="decision-ledger-panel" role="region" aria-label="Card statement">
      <h3>Statement</h3>
      <ul className="decision-transactions">{rows.map(row => <li key={row.id}>
        <Button variant="ghost" aria-pressed={selected === row.id} aria-label={'Inspect ' + row.vendor + ', ' + row.date} onClick={() => {setSelected(row.id); setNewName('')}}>
          <time dateTime={row.date}>{row.date.slice(5)}</time><span><strong>{row.vendor}</strong><small>{row.memo}</small></span><b>{dollars(row.cents)}</b>
        </Button>
      </li>)}</ul>
      <div className="decision-ledger-foot"><small>{rows.length} transactions</small><Button className="decision-primary" onClick={match}>{ran ? 'Match remaining' : 'Find merchants'}</Button></div>
    </Card><Card className="decision-ledger-panel" role="region" aria-label="Reconciled merchants">
      <h3>Merchants</h3>
      {ran || totals.length ? <>
        <p>{rows.filter(row => assignments[row.id]).length} matched · {dollars(totals.reduce((sum,item) => sum+item.cents,0))} assigned</p>
        <ul className="decision-merchant-totals">{totals.map(item =>
          <li key={item.name}><strong>{item.name}</strong><span>{item.count} rows</span><b>{dollars(item.cents)}</b></li>)}</ul>
      </> : <p>Find the merchant behind each statement line and total the charges and refunds.</p>}
      {selectedRow && <div className="decision-reconcile">
        <h4>{selectedRow.vendor}</h4>
        <label>Merchant assignment<NativeSelect aria-label="Merchant assignment" value={assignments[selectedRow.id] ?? ''} onChange={event => assign(event.target.value)}>
          <option value="">Unassigned</option>{options.map(name => <option key={name}>{name}</option>)}
        </NativeSelect></label>
        <form onSubmit={event => {
          event.preventDefault()
          const name = newName.trim()
          if (!name) return
          if (!options.includes(name)) setExtraNames(current => [...current,name])
          assign(name); setNewName('')
        }}><label>New merchant<Input value={newName} maxLength={100} onChange={event => setNewName(event.target.value)}/></label>
          <Button type="submit" variant="outline" disabled={!newName.trim()}>Assign new merchant</Button></form>
      </div>}
      {ran && <Button variant="outline" onClick={() => downloadText('merchant-reconciliation.json',JSON.stringify({
        transactions:rows.map(row => ({...row,merchant:assignments[row.id] || null})),totals,
      },null,2),'application/json')}>Export reconciliation</Button>}
    </Card></div>
    <ImportStatement initial={sampleStatement} apply={next => {setRows(next);setAssignments({});setSelected(null);setRan(false);setExtraNames([])}}/>
  </>
}

export function VendorQuery() {
  const [rows,setRows] = useState(() => financeRows(sampleRegister))
  const [phrase,setPhrase] = useState('')
  const [query,setQuery] = useState('')
  const [mode,setMode] = useState<'filter'|'sort'>('filter')
  const [order,setOrder] = useState<'amount'|'newest'>('amount')
  const [hide,setHide] = useState(false)
  const result = queryRegister(rows,query,order,mode)
  return <>
    <Card className="decision-query-console" role="region" aria-label="Query controls">
      <div className="decision-query-switch">{(['filter','sort'] as const).map(key => <Button key={key} variant="outline" aria-pressed={mode===key} onClick={() => setMode(key)}>
        <strong>{key === 'filter' ? 'Filter' : 'Sort'}</strong><small>{key === 'filter' ? 'Highlight matches' : 'Rank matches first'}</small></Button>)}</div>
      <div className="decision-actions">{queryIntents.map(intent =>
        <Button key={intent.label} variant="ghost" aria-pressed={query===intent.label} onClick={() => {setPhrase(intent.label);setQuery(intent.label)}}>{intent.label}</Button>)}</div>
      <form onSubmit={event => {event.preventDefault();setQuery(phrase)}}><label>Search vendor records<Input value={phrase} placeholder="Try paid under $50" onChange={event => setPhrase(event.target.value)}/></label><Button type="submit" aria-label="Apply phrase" title="Apply phrase" className="decision-primary">↑</Button></form>
      <div className="decision-actions"><label>Order by<NativeSelect aria-label="Order by" value={order} onChange={event => setOrder(event.target.value as typeof order)}>
        <option value="amount">Highest amount</option><option value="newest">Most recent</option></NativeSelect></label>
        <Button variant="ghost" aria-pressed={hide} onClick={() => setHide(!hide)}>Hide other rows</Button></div>
    </Card>
    <Card className="decision-ledger-panel" role="region" aria-label="Vendor register">
      <p aria-live="polite">{result.matches.length} matched · {dollars(result.total)}{result.meaning ? ' · ' + result.meaning : ''}</p>
      <div className="decision-scroll" role="region" aria-label="Vendor rows" tabIndex={0}><table><thead><tr><th>Vendor</th><th>Amount</th><th>Date</th></tr></thead>
        <tbody>{result.ordered.filter(row => !hide || result.ids.has(row.id)).map(row => <tr key={row.id} data-matches={result.ids.has(row.id)}>
          <td><strong>{row.vendor}</strong><small>{row.memo}</small></td><td>{dollars(row.cents)}</td><td>{row.date}</td></tr>)}</tbody>
      </table></div>
    </Card>
    <ImportStatement initial={sampleRegister} apply={setRows}/>
  </>
}
