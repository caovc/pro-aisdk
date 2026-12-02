import { useState } from 'react'
import { Button } from '../ui/button'
import { downloadJson } from '../observability/surface'
import { readStepMeter } from './step-meter'

const money = (amount:number|null) => amount===null ? 'Unpriced' : '$'+amount.toFixed(5)
export function StepReceipt({data}:{data:unknown}) {
  const [group,setGroup] = useState('By step')
  const [copied,setCopied] = useState('')
  const meter=readStepMeter(data)
  const lines=group==='By step' ? meter.steps.map(s=>({...s,label:s.label+' · '+s.tool})) : meter.tools
  return <div className="fwo-stack rec-meter">
    <div className="rec-watermark"><strong>{money(meter.cost)}</strong><span>{meter.tokens.toLocaleString('en-US')} tokens · {meter.steps.length} steps</span></div>
    <div className="rec-token-bar" aria-hidden="true">{meter.categories.map(row=><i key={row.label} style={{flex:row.tokens}}/>)}</div>
    <dl className="rec-categories rec-priced">{meter.categories.map(row=><div key={row.label}><dt>{row.label}</dt><dd>{row.tokens.toLocaleString('en-US')}</dd><dd>{money(row.cost)}</dd></div>)}</dl>
    <div className="aui-row aui-between"><strong>Cost breakdown</strong><div className="rec-segments" role="group" aria-label="Group costs">{['By step','By tool'].map(name=>
      <Button key={name} size="xs" variant="ghost" aria-pressed={name===group} onClick={()=>setGroup(name)}>{name}</Button>)}</div></div>
    <div className="rec-cost-lines">{lines.map(line=><div className="rec-line" key={line.label}><span>{line.label}</span><small>{line.tokens.toLocaleString('en-US')}</small><strong>{money(line.cost)}</strong></div>)}</div>
    <small>Cache savings · {money(meter.savings)}</small>
    <div className="fwo-actions"><Button size="sm" variant="outline" onClick={()=>downloadJson('step-usage-receipt.json',data)}>Export receipt</Button>
      <Button size="sm" variant="ghost" onClick={async()=>{try{await navigator.clipboard.writeText(JSON.stringify(meter,null,2));setCopied('Receipt copied.')}catch{setCopied('Clipboard unavailable. Use Export receipt.')}}}>Copy receipt</Button></div>
    {copied && <small role="status">{copied}</small>}
  </div>
}
