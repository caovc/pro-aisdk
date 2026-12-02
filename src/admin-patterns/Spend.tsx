import { NativeSelect } from '../ui/native-select'
import { UsageSource, useAdminUsage } from './UsageSource'
import { dailySpike, dimensions, isoDay, rankedSpend, seatActivity, type Dimension } from './usage-log'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { useState } from 'react'
import { Panel, Row, Tabs, entry, money } from './ui'

export function BudgetAlerts() {
  const [spent, setSpent] = useState(340),
    [threshold, setThreshold] = useState(75),
    [person, setPerson] = useState('Finance desk'),
    [action, setAction] = useState('Stop'),
    [sent, setSent] = useState('')
  function run() {
    const next = action === 'Stop' ? Math.min(500, spent + 55) : spent + (action === 'Slow down' ? 20 : 55)
    setSpent(next)
    setSent(
      next >= 500
        ? 'Budget reached · ' + action
        : next >= threshold * 5
          ? 'Alert for ' + person
          : 'Within budget',
    )
  }
  return (
    <Panel title="Budget alerts" aside={<small>Monthly limit</small>}>
      <h3>
        {money(spent)} <small>/ $500</small>
      </h3>
      <progress max={500} value={spent} />
      <label>
        Alert at {threshold}% · {money(threshold * 5)}
        <input
          type="range"
          min={10}
          max={100}
          step={5}
          value={threshold}
          onChange={(e) => {
            setThreshold(+e.target.value)
            setSent('')
          }}
        />
      </label>
      <label>
        Notify
        <select value={person} onChange={(e) => setPerson(e.target.value)}>
          <option>Finance desk</option>
          <option>Studio owner</option>
        </select>
      </label>
      <Tabs
        label="At the cap"
        values={['Notify', 'Slow down', 'Stop']}
        value={action}
        onChange={setAction}
      />
      <Button variant="outline" disabled={spent >= 500 && action === 'Stop'} onClick={run}>
        Simulate run
      </Button>
      <output>{sent || money(Math.max(500 - spent, 0)) + ' remaining'}</output>
    </Panel>
  )
}
const spendItems = [
  { name: 'Archive assistant', amount: 184, cap: 160 },
  { name: 'Print team', amount: 91, cap: 100 },
  { name: 'Index worker', amount: 23, cap: 75 },
]
export function SpendLimits() {
  const [caps, setCaps] = useState(spendItems.map((x) => x.cap)),
    [active, setActive] = useState<number | null>(null),
    [draft, setDraft] = useState(''),
    [all, setAll] = useState(false)
  return (
    <Panel title="Spend limits">
      <h3>{spendItems.filter((x, i) => x.amount >= caps[i]).length} at limit</h3>
      {spendItems.map(
        (x, i) =>
          (all || x.amount >= caps[i] * 0.8) && (
            <div key={x.name}>
              <Row
                left={x.name}
                right={
                  <Button variant="outline"
                    onClick={() => {
                      setActive(i)
                      setDraft(String(caps[i]))
                    }}
                  >
                    {money(x.amount)} / {money(caps[i])}
                  </Button>
                }
              />
              <progress
                className={x.amount >= caps[i] ? 'adm-over-cap' : undefined}
                aria-label={x.name}
                max={caps[i]}
                value={x.amount}
              />
            </div>
          ),
      )}
      <Button variant="outline" onClick={() => setAll(!all)}>{all ? 'Hide lower usage' : 'Show lower usage'}</Button>
      {active !== null && (
        <form
          className="adm-box"
          onSubmit={(e) => {
            e.preventDefault()
            setCaps((v) => v.map((n, i) => (i === active ? +draft : n)))
            setActive(null)
          }}
        >
          <label>
            New limit for {spendItems[active].name}
            <Input
              type="number"
              min={1}
              required
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
          </label>
          <Button type="submit">Save limit</Button>
        </form>
      )}
    </Panel>
  )
}
export function PlanCompare() {
  const [units, setUnits] = useState(175),
    [current, setCurrent] = useState('Studio')
  const costs = [24 + Math.max(0, units - 80) * 0.55, 60 + Math.max(0, units - 240) * 0.3]
  return (
    <Panel title="Plan comparison" aside={<small>Monthly usage</small>}>
      <label>
        Thousands of tokens
        <Input
          type="number"
          min={0}
          max={2000}
          value={units}
          onChange={(e) => setUnits(Math.max(0, Math.min(2000, +e.target.value)))}
        />
      </label>
      <h3>
        {money(Math.abs(costs[1] - costs[0]))} less on {costs[0] <= costs[1] ? 'Studio' : 'Collective'}
      </h3>
      <div className="adm-columns">
        {['Studio', 'Collective'].map((p, i) => (
          <div className="adm-box" key={p}>
            <b>
              {p} {current === p ? '· Current' : ''}
            </b>
            <strong>{money(costs[i])}</strong>
            <progress aria-label={p + ' allowance'} value={units} max={i ? 240 : 80} />
            <small>{i ? 240 : 80}k tokens included</small>
          </div>
        ))}
      </div>
      <p>Collective breaks even at roughly 146k monthly tokens.</p>
      <Button variant="outline" onClick={() => setCurrent(current === 'Studio' ? 'Collective' : 'Studio')}>
        Preview switch to {current === 'Studio' ? 'Collective' : 'Studio'}
      </Button>
    </Panel>
  )
}
export function PaymentMethod() {
  const [state, setState] = useState('Declined'),
    [stored, setStored] = useState(false),
    [edit, setEdit] = useState(false),
    [email, setEmail] = useState('billing@studio.example'),
    [draft, setDraft] = useState(email)
  return (
    <Panel title="Billing method">
      <Tabs
        values={['On file', 'Expiring', 'Declined', 'No method']}
        value={state}
        onChange={(v) => {
          setState(v)
          setStored(false)
        }}
      />
      <h3>
        {state === 'Declined'
          ? 'The last charge needs attention'
          : state === 'Expiring'
            ? 'Replace before renewal'
            : state === 'No method'
              ? 'Choose a sample method'
              : 'Ready for renewal'}
      </h3>
      <Row
        left={
          state === 'No method'
            ? 'No method on file'
            : stored
              ? 'Workshop account · 8051'
              : 'Studio account · 4072'
        }
        right={<small>Sample account</small>}
      />
      <Row
        left={email}
        right={
          <Button variant="outline"
            onClick={() => {
              setDraft(email)
              setEdit(true)
            }}
          >
            Edit email
          </Button>
        }
      />
      {edit && (
        <form
          className="adm-line"
          onSubmit={(e) => {
            e.preventDefault()
            setEmail(draft)
            setEdit(false)
          }}
        >
          <label>
            Billing email
            <Input type="email" required value={draft} onChange={(e) => setDraft(e.target.value)} />
          </label>
          <Button type="submit">Save email</Button>
        </form>
      )}
      <Button variant="outline"
        disabled={stored && state === 'On file'}
        onClick={() => {
          if (stored || state !== 'Declined') setState('On file')
          setStored(true)
        }}
      >
        {stored && state === 'Declined'
          ? 'Retry sample invoice'
          : stored
            ? 'Method updated'
            : 'Use replacement method'}
      </Button>
    </Panel>
  )
}
export function CreditTopUp() {
  const [balance, setBalance] = useState(12),
    [amount, setAmount] = useState('25'),
    [custom, setCustom] = useState(''),
    [auto, setAuto] = useState(false),
    [notice, setNotice] = useState('')
  const quantity = amount === 'Other' ? Number(custom) : Number(amount),
    valid = Number.isInteger(quantity) && quantity >= 1 && quantity <= 1000
  return (
    <Panel title="Usage credits" aside={<small>$6 per day</small>}>
      <h3>{money(balance)} left</h3>
      <p>About {Math.floor(balance / 6)} days at the current pace.</p>
      <progress aria-label="Credit balance" value={balance} max={Math.max(100, balance)} />
      <Tabs values={['10', '25', '50', '100', 'Other']} value={amount} onChange={setAmount} />
      {amount === 'Other' && (
        <label>
          Custom dollars
          <Input
            type="number"
            min={1}
            max={1000}
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
          />
        </label>
      )}
      <label>
        <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> Reload $25 when
        below $10
      </label>
      <div className="adm-line">
        <Button variant="outline"
          disabled={!valid}
          onClick={() => {
            setBalance(balance + quantity)
            setNotice('Added ' + money(quantity) + ' demo credit')
          }}
        >
          Add credit
        </Button>
        <Button variant="outline"
          disabled={balance < 6}
          onClick={() => {
            const next = balance - 6,
              top = auto && next < 10
            setBalance(next + (top ? 25 : 0))
            setNotice(top ? 'Applied $25 automatic refill' : 'Applied one sample day')
          }}
        >
          Use one day
        </Button>
      </div>
      {notice && <output>{notice}</output>}
    </Panel>
  )
}
export function TopSpenders() {
  const source=useAdminUsage()
  const [group,setGroup]=useState<keyof typeof dimensions>('Members')
  const [all,setAll]=useState(false)
  const rows=rankedSpend(source.log,dimensions[group])
  const total=rows.reduce((sum,row)=>sum+row.current,0)
  const countLabel=(count:number)=>count+' '+(count===1?dimensions[group]:group.toLowerCase())
  const growth=[...rows].sort((a,b)=>(b.current-b.previous)-(a.current-a.previous))[0]
  const top=rows.slice(0,2).reduce((sum,row)=>sum+row.current,0)
  const visibleRows=group==='Members'?4:2
  const hidden=rows.slice(visibleRows)
  return <Panel title="Top spenders" aside={<Tabs label="Rank spending by" values={Object.keys(dimensions)} value={group} onChange={value=>{setGroup(value as keyof typeof dimensions);setAll(false)}}/>}>
    <div className="adm-usage-head"><h3>{money(total)} <small>/ {countLabel(rows.length)}</small></h3><small>Last 7 days</small></div>
    {rows.length>0?<p>{countLabel(Math.min(2,rows.length))} {rows.length===1?'accounts':'account'} for {Math.round(top/total*100)}% of spend. {growth.current>growth.previous ? growth.name+' grew most, by '+money(growth.current-growth.previous)+'.':'No increase from the prior week.'}</p>:<p>No spend in this period.</p>}
    <div className="adm-rank-list">
      {rows.slice(0,all?rows.length:visibleRows).map(row=><div className="adm-spend-rank" key={row.name}>
        <span className="adm-spend-fill" aria-hidden="true" style={{width:row.current/total*100+'%'}}/>
        <b>{row.name}</b><span>{Math.round(row.current/total*100)}% · {money(row.current)}</span>
      </div>)}
      {hidden.length>0&&<div className="adm-spend-rank"><Button variant="ghost" aria-expanded={all} onClick={()=>setAll(!all)}>{all?'Collapse remainder':'Show '+hidden.length+(hidden.length===1?' other':' others')}</Button>
        {!all&&<small>{money(hidden.reduce((sum,row)=>sum+row.current,0))}</small>}</div>}
    </div>
    <UsageSource source={source}/>
  </Panel>
}
export function SeatUsage() {
  const source=useAdminUsage()
  const activity=seatActivity(source.log)
  const idle=activity.filter(row=>row.age===null||row.age>=30)
  const active=activity.length-idle.length
  const empty=source.log.paidSeats-source.log.members.length
  const [excluded,setExcluded]=useState<string[]>([])
  const [confirmation,setConfirmation]=useState<typeof source.log | null>(null)
  const confirm=confirmation===source.log
  const picked=idle.map(row=>row.member).filter(member=>!excluded.includes(member))
  const removable=empty+picked.length
  function remove(){
    if(!confirm){setConfirmation(source.log);return}
    const updated={...source.data as object,members:source.log.members.filter(member=>!picked.includes(member)),paidSeats:source.log.paidSeats-removable}
    if(source.replace(updated,'Seat changes saved.')){setExcluded([]);setConfirmation(null)}
  }
  return <Panel title="Seat usage" aside={<small>$12 per seat</small>}>
    <h3>{idle.length+empty} of {source.log.paidSeats} seats idle or unassigned</h3>
    <p>{idle.length} members have no activity in the last 30 days. {empty} seats are unassigned.</p>
    <div className="adm-seats" role="img" aria-label={active+' active seats, '+idle.length+' idle seats and '+empty+' unassigned seats'}>
      {Array.from({length:source.log.paidSeats},(_,i)=><i key={i} className={i<active?'':i<active+idle.length?'idle':'empty'}/>)}
    </div>
    {idle.map(({member,age})=><label key={member} className="adm-idle-member">
      <input type="checkbox" checked={picked.includes(member)} onChange={()=>{setConfirmation(null);setExcluded(items=>items.includes(member)?items.filter(item=>item!==member):[...items,member])}}/>
      <b>{member}</b><small>{age===null?'No usage recorded':'away '+age+' days'}</small>
    </label>)}
    <p>{empty} unassigned · {active} active members</p>
    <Row left={'Monthly savings '+money(removable*12)} right={<Button disabled={!removable} onClick={remove}>{confirm?'Confirm seat removal':'Review unused seats'}</Button>}/>
    <UsageSource source={source}/>
  </Panel>
}
export function CostAnomaly() {
  const source=useAdminUsage()
  const features=[...new Set(source.log.events.map(event=>event.feature))]
  const [chosen,setChosen]=useState('Research')
  const feature=features.includes(chosen)?chosen:(features[0]??'')
  const [group,setGroup]=useState<Dimension>('key')
  const [acknowledged,setAcknowledged]=useState<string[]>([])
  const report=dailySpike(source.log,feature,group)
  const stamp=feature+'-'+(source.log.day-6+report.index)+'-'+report.peak
  const expected=acknowledged.includes(stamp)
  return <Panel title="Cost anomaly" aside={<small>{isoDay(source.log.day-6+report.index)}</small>}>
    {features.length>0&&<Tabs values={features} value={feature} label="Feature" onChange={setChosen}/>}
    <div className="adm-usage-head"><h3>{money(report.peak)} <small>/ usual {money(report.usual)}</small></h3>
      {report.spike&&<b className="adm-spike-caption">{report.usual>0?(report.peak/report.usual).toFixed(1)+'× a usual day':'New spend'}</b>}</div>
    <div className="adm-bars adm-cost-chart" role="img" aria-label={'Seven daily costs: '+report.costs.map(money).join(', ')}>
      {report.costs.map((cost,i)=><i key={i} data-selected={report.spike&&i===report.index} style={{height:(report.peak?Math.max(2,cost/report.peak*100):2)+'%'}} title={isoDay(source.log.day-6+i)+' · '+money(cost)}/>)}
    </div>
    <div className="adm-usage-head"><small>{isoDay(source.log.day-6)}</small><small>{isoDay(source.log.day)}</small></div>
    {report.spike&&report.driver?<><label>Attribute increase to<NativeSelect aria-label="Attribute increase to" value={group} onChange={e=>setGroup(e.target.value as Dimension)}><option value="key">API key</option><option value="member">Member</option><option value="feature">Feature</option></NativeSelect></label>
      <Row left="Largest contributor" right={<><b>{report.driver.name}</b> · +{money(report.driver.growth)} vs other days</>}/></>:<p>Within usual range</p>}
    <Button variant="outline" disabled={!report.spike} onClick={()=>setAcknowledged(items=>expected?items.filter(item=>item!==stamp):[...items,stamp])}>{expected?'Reopen anomaly':'Mark expected'}</Button>
    {expected&&<output>Spike acknowledged for this sample.</output>}
    <UsageSource source={source}/>
  </Panel>
}
export const spendEntries = [
  entry(
    'budget-alerts',
    'Budget alerts',
    'Set a threshold, recipient and action at the spending cap.',
    'BudgetAlerts',
    BudgetAlerts,
  ),
  entry(
    'spend-limits',
    'Spend limits',
    'Inspect usage by owner and edit individual caps.',
    'SpendLimits',
    SpendLimits,
  ),
  entry(
    'plan-compare',
    'Plan compare',
    'Calculate a break-even point and the effect of a plan change.',
    'PlanCompare',
    PlanCompare,
  ),
  entry(
    'payment-method',
    'Payment method',
    'Replace a sample billing method and retry a declined invoice.',
    'PaymentMethod',
    PaymentMethod,
  ),
  entry(
    'credit-top-up',
    'Credit top-up',
    'Estimate days of credit and exercise a local automatic refill.',
    'CreditTopUp',
    CreditTopUp,
  ),
  entry(
    'top-spenders',
    'Top spenders',
    'Rank spend and compare growth by member, key or model.',
    'TopSpenders',
    TopSpenders,
  ),
  entry(
    'seat-usage',
    'Seat usage',
    'Select dormant seats and confirm estimated monthly savings.',
    'SeatUsage',
    SeatUsage,
  ),
  entry(
    'cost-anomaly',
    'Cost anomaly',
    'Inspect daily costs, flag an unexpected increase and review its cause.',
    'CostAnomaly',
    CostAnomaly,
  ),
]
