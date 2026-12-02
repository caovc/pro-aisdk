import {useState} from 'react'
import {Input} from '../ui/input'
import {Button} from '../ui/button'
import {Card, CardHeader, CardTitle} from '../ui/card'
import {Tabs, TabsList, TabsTrigger} from '../ui/tabs'
import {usePlanningRecord} from '../planning/record'
import {downloadJson} from './surface'
import {parseSamples,quote,type Sample} from './estimate'

const money = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:6})
const examples:Sample[] = [9000,12000,15000].map((input,index) => ({model:'Field desk',input,output:3000 + index * 1500,reported:null,durationMs:900 + index * 300}))
const settings = {samples:examples,inputTokens:'12000',outputTokens:'4500',inputRate:'0.5',outputRate:'2',runs:'20',failed:'4',balance:'200',unit:'0.01',hold:null as {credits:number;usd:number;count:number} | null}
const fields = [
  ['runs','Runs'],['failed','Failed rows'],['inputTokens','Input tokens per run'],['outputTokens','Output tokens per run'],
  ['inputRate','Input cost per million'],['outputRate','Output cost per million'],['balance','Credit balance'],['unit','USD per credit'],
] as const
export function RunEstimate() {
  const [state,change,ready] = usePlanningRecord('fieldwork.run-estimate.v1',settings)
  const [scope,setScope] = useState('all')
  const [mode,setMode] = useState('credits')
  const [customCount,setCustomCount] = useState(0)
  const [message,setMessage] = useState('')
  const manual = !state.samples.length
  const source:Sample[] = manual ? [{model:'Manual input',input:Number(state.inputTokens),output:Number(state.outputTokens),reported:null}] : state.samples
  const selected = scope === 'all' ? Number(state.runs) : Math.min(Number(state.runs),scope === 'failed' ? Number(state.failed) : scope === 'fit' ? customCount : 10)
  const valid = fields.every(([key])=>state[key].trim() !== '' && Number.isFinite(Number(state[key])) && Number(state[key]) >= 0)
    && [state.runs,state.failed,state.balance].every(value=>Number.isSafeInteger(Number(value)))
  const value = valid ? quote(source,{input:Number(state.inputRate),output:Number(state.outputRate)},selected,Number(state.unit)) : null
  const balance = Number(state.balance) - (state.hold?.credits || 0)
  const fit = value && value.usd > 0 ? Math.min(selected,Math.floor(Number((balance * Number(state.unit) * selected / value.usd).toPrecision(12)))) : selected
  const timed = source.flatMap(row => row.durationMs === undefined ? [] : [row.durationMs])
  const seconds = timed.length ? Math.ceil(timed.reduce((a,b)=>a+b,0) * selected / timed.length / 1000) : null
  const price = (dollars: number) => mode === 'usd' ? money.format(dollars) : Math.ceil(Number((dollars/Number(state.unit)).toPrecision(12))).toLocaleString() + ' credits'
  async function importFile(file?: File) {
    if (!file) return
    try {
      if (file.size > 1_000_000) throw new Error('Choose a JSON file under 1 MB.')
      const samples = parseSamples(await file.text())
      change(current => ({...current,samples}))
      setMessage('Imported ' + samples.length + ' usage receipts.')
    } catch (err) {setMessage(err instanceof Error ? err.message : 'Could not read receipts.')}
  }
  return <section className="fwo-price-stage" aria-label="Run cost worksheet">
    <Tabs value={mode} onValueChange={setMode}><TabsList aria-label="Display estimate"><TabsTrigger value="credits">In credits</TabsTrigger><TabsTrigger value="usd">In dollars</TabsTrigger></TabsList></Tabs>
    <Card className="fwo-price-card"><CardHeader asChild><header><CardTitle asChild><h3>Run estimate</h3></CardTitle><span>{[...new Set(source.map(row=>row.model))].slice(0,2).join(' / ')}</span></header></CardHeader>
      {ready ? <>
        <div className="fwo-price-total" aria-live="polite">{value ? price(value.usd) : '—'}</div>
        {seconds !== null && Number.isFinite(seconds) && <small>About {seconds} seconds at the sampled serial rate</small>}
        <small>{value ? price(value.min) + ' to ' + price(value.max) + (manual ? ' from manual inputs.' : ' from ' + source.length + ' preview rows.') : 'Enter valid rates and whole row counts.'}</small>
        <Tabs value={scope} onValueChange={setScope}><TabsList aria-label="Rows to estimate"><TabsTrigger value="all">All {state.runs}</TabsTrigger><TabsTrigger value="failed">Failed {Math.min(Number(state.failed),Number(state.runs)) || 0}</TabsTrigger><TabsTrigger value="first">First 10</TabsTrigger>{scope === 'fit' && <TabsTrigger value="fit">Selected {customCount}</TabsTrigger>}</TabsList></Tabs>
        <progress aria-label="Quoted share of available credits" max={Math.max(1,balance)} value={Math.min(Math.max(1,balance),value?.credits || 0)}/>
        <div className="fwo-price-balance"><span>{balance.toLocaleString()} credits available</span><span>{value && (balance >= value.credits ? (balance-value.credits).toLocaleString() + ' after reservation' : (value.credits-balance).toLocaleString() + ' more needed')}</span></div>
        {value && !state.hold && value.credits > balance && <div className="fwo-price-actions">
          {fit > 0 && <Button size="sm" variant="outline" onClick={()=>{setCustomCount(fit);setScope('fit')}}>Use {fit} rows that fit</Button>}
          <Button size="sm" variant="ghost" onClick={()=>{change(current=>current.hold ? current : {...current,balance:String(Math.max(Number(current.balance),value.credits))});setMessage('Updated this worksheet’s local balance.')}}>Add {value.credits - balance} local {value.credits - balance === 1 ? 'credit' : 'credits'}</Button>
        </div>}
        <div className="fwo-price-actions">{state.hold ? <Button size="sm" variant="outline" onClick={()=>{change(current=>({...current,hold:null}));setMessage('Reservation released.')}}>Release {state.hold.credits} credits</Button> : <Button size="sm" disabled={!value || value.count < 1 || value.credits > balance} onClick={()=>{
          if(value) change(current=>current.hold || Number(current.balance) < value.credits ? current : {...current,hold:{credits:value.credits,usd:value.usd,count:value.count}})
        }}>Reserve estimate</Button>}
          <Button size="sm" variant="ghost" disabled={!value} onClick={()=>value && downloadJson('run-estimate.json',{...value,samples:source,unit:'USD',usdPerCredit:Number(state.unit),availableCredits:balance,held:state.hold,estimatedSeconds:seconds})}>Export quote</Button></div>
        <details><summary>Usage samples and pricing</summary><label>Import AI SDK receipts<Input type="file" accept="application/json,.json" onChange={event=>{const file=event.target.files?.[0];event.target.value='';void importFile(file)}}/></label>
          <p>Reported costs use the receipt amount. Rows without a cost use the rates below. Credits are local to this worksheet.</p>
          <div className="fwo-columns">{fields.map(([key,label])=><label key={key}>{label}<Input type="number" min="0" step={['inputRate','outputRate','unit'].includes(key)?'any':1} disabled={key === 'balance' && !!state.hold} value={state[key]} onChange={e=>{
            const next=e.target.value
            change(current=>key === 'balance' && current.hold ? current : {...current,[key]:next,...(key==='inputTokens'||key==='outputTokens'?{samples:[]}: {})})
          }}/></label>)}</div></details>
        <output aria-live="polite">{message}</output>
      </> : <p role="status">Loading saved estimate…</p>}
    </Card></section>
}
