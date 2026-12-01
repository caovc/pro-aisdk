import { useState } from 'react'
import { Download, Workbench } from './ui'
import { serializeTable } from './data'

export function DataBars() {
  const [rows,setRows] = useState([{id: 1,label:'Intake',value:'18'},{id:2,label:'Review',value:'12'},{id:3,label:'Delivery',value:'24'}])
  const total = rows.reduce((sum, row) => sum + Number(row.value), 0)
  const max = Math.max(1, ...rows.map(row => Number(row.value)))
  function edit(id: number,key: 'label'|'value',value: string) { setRows(prev => prev.map(row => row.id === id ? {...row,[key]:value} : row)) }
  return <Workbench><section className="art-pane art-chart-surface" aria-label="Chart preview">
    <div className="art-pane-head"><h2>Chart preview</h2><small>{rows.length} rows · Total {total.toLocaleString('en')}</small></div>
    <div role="img" aria-label={rows.map(r=>r.label + ' ' + r.value).join(', ')} className="art-chart">{rows.map(row => <div key={row.id}><span>{row.label || 'Untitled'}</span><i style={{width: 100 * Number(row.value)/max + '%'}}/><b>{row.value || '0'}</b></div>)}</div></section>
    <fieldset><legend>Chart data</legend>{rows.map((row,i)=><div className="art-values" key={row.id}>
      <input aria-label={'Label for row ' + (i+1)} value={row.label} maxLength={40} onChange={e=>edit(row.id,'label',e.target.value)}/>
      <input aria-label={'Value for row ' + (i+1)} type="number" min={0} max={1000000} value={row.value} onChange={e=>{if(e.target.value === '' || e.target.validity.valid) edit(row.id,'value',e.target.value)}}/>
      <button aria-label={'Remove row ' + (i+1)} disabled={rows.length===1} onClick={()=>setRows(prev=>prev.filter(r=>r.id!==row.id))}>Remove</button>
    </div>)}</fieldset>
    <div className="art-actions"><button disabled={rows.length>=10} onClick={()=>setRows(prev=>[...prev,{id:Math.max(...prev.map(r=>r.id))+1,label:'New row',value:'0'}])}>Add row</button>
    <Download label="Export CSV" name="chart.csv" mime="text/csv" text={serializeTable([['Label','Value'],...rows.map(row=>[row.label,row.value || '0'])],'csv')}/></div>
  </Workbench>
}
