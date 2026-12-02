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
const cohorts = {
  Members: [
    ['Inez', 72, 40],
    ['Noor', 48, 42],
    ['Ari', 20, 25],
    ['Sana', 16, 20],
  ],
  Keys: [
    ['Indexer', 84, 56],
    ['Drafting', 42, 51],
    ['Archive', 22, 14],
    ['Testing', 8, 6],
  ],
  Models: [
    ['Spruce', 90, 54],
    ['Rowan', 34, 39],
    ['Larch', 22, 18],
    ['Cedar', 10, 10],
  ],
} as const
export function TopSpenders() {
  const [group, setGroup] = useState<keyof typeof cohorts>('Members'),
    [all, setAll] = useState(false)
  const rows = cohorts[group],
    sum = rows.reduce((n, x) => n + x[1], 0),
    growth = [...rows].sort((a, b) => b[1] - b[2] - (a[1] - a[2]))[0]
  return (
    <Panel title="Top spenders">
      <Tabs
        values={Object.keys(cohorts)}
        value={group}
        onChange={(v) => {
          setGroup(v as keyof typeof cohorts)
          setAll(false)
        }}
      />
      <h3>
        {money(sum)}{' '}
        <small>
          across {rows.length} {group.toLowerCase()}
        </small>
      </h3>
      <p>
        {rows[0][0]} accounts for {Math.round((rows[0][1] / sum) * 100)}%. {growth[0]} grew most, by{' '}
        {money(growth[1] - growth[2])}.
      </p>
      {rows.slice(0, all ? 4 : 2).map(([name, n]) => (
        <Row
          key={name}
          left={name}
          right={
            <>
              <progress aria-label={name + ' share'} max={sum} value={n} />
              {Math.round((n / sum) * 100)}% · {money(n)}
            </>
          }
        />
      ))}
      <Button variant="outline" onClick={() => setAll(!all)}>{all ? 'Collapse remainder' : 'Show 2 others'}</Button>
    </Panel>
  )
}
export function SeatUsage() {
  const [paid, setPaid] = useState(10),
    [idle, setIdle] = useState(['Mara', 'Cleo', 'Ira']),
    [picked, setPicked] = useState<string[]>(['Mara', 'Cleo', 'Ira']),
    [confirm, setConfirm] = useState(false)
  const active = 5,
    empty = paid - active - idle.length,
    removable = picked.length + empty
  return (
    <Panel title="Seat usage" aside={<small>$12 per seat</small>}>
      <h3>
        {idle.length + empty} of {paid} seats idle or unassigned
      </h3>
      <div className="adm-seats" aria-hidden="true">
        {Array.from({ length: paid }, (_, i) => (
          <i key={i} className={i < active ? '' : i < active + idle.length ? 'idle' : 'empty'} />
        ))}
      </div>
      {idle.map((n, i) => (
        <label key={n}>
          <input
            type="checkbox"
            checked={picked.includes(n)}
            onChange={() => {
              setConfirm(false)
              setPicked(picked.includes(n) ? picked.filter((x) => x !== n) : [...picked, n])
            }}
          />
          {n} · away {32 + i * 9} days
        </label>
      ))}
      <p>
        {empty} unassigned · {active} active members
      </p>
      <Row
        left={'Monthly savings ' + money(removable * 12)}
        right={
          <Button variant="outline"
            disabled={!removable}
            onClick={() => {
              if (!confirm) {
                setConfirm(true)
                return
              }
              setIdle(idle.filter((n) => !picked.includes(n)))
              setPaid(paid - removable)
              setPicked([])
              setConfirm(false)
            }}
          >
            {confirm ? 'Confirm seat removal' : 'Review unused seats'}
          </Button>
        }
      />
    </Panel>
  )
}
const spikes = {
  Research: [24, 27, 25, 32, 26, 111, 29],
  Indexing: [12, 13, 15, 14, 48, 12, 13],
  Routine: [24, 25, 26, 23, 24, 25, 25],
}
export function CostAnomaly() {
  const [caseName, setCase] = useState<keyof typeof spikes>('Research'),
    [expected, setExpected] = useState<string[]>([])
  const data = spikes[caseName],
    max = Math.max(...data),
    idx = data.indexOf(max),
    sorted = [...data].sort((a, b) => a - b),
    usual = sorted[3],
    spike = max >= usual * 2
  return (
    <Panel title="Cost anomaly">
      <Tabs
        values={Object.keys(spikes)}
        value={caseName}
        onChange={(v) => setCase(v as keyof typeof spikes)}
      />
      <h3>
        {money(max)} <small>/ usual {money(usual)}</small>
      </h3>
      <div className="adm-bars" aria-label="Seven daily costs">
        {data.map((n, i) => (
          <i
            key={i}
            data-selected={i === idx}
            style={{ height: Math.round((n / max) * 100) + '%' }}
            title={money(n)}
          />
        ))}
      </div>
      <Row
        left={spike ? 'Largest contributor' : 'Within usual range'}
        right={spike ? caseName + ' job · ' + (max / usual).toFixed(1) + '×' : 'No alert'}
      />
      <Button variant="outline"
        disabled={!spike}
        onClick={() =>
          setExpected(
            expected.includes(caseName) ? expected.filter((x) => x !== caseName) : [...expected, caseName],
          )
        }
      >
        {expected.includes(caseName) ? 'Reopen anomaly' : 'Mark expected'}
      </Button>
      {expected.includes(caseName) && <output>Spike acknowledged for this sample.</output>}
    </Panel>
  )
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
