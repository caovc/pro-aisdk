import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { useEffect, useRef, useState } from 'react'
import { Download, Workbench } from './ui'
import { serializeTable } from './data'

type Month = { id: number; label: string; value: string; income: string }
const periods = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun']
const initial = periods.map((label, i) => ({
  id: i + 1,
  label,
  value: String([18, 21, 20, 23, 24, 25][i]),
  income: String([14, 16, 15, 19, 22, 24][i]),
}))
const amount = (value: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 1 }).format(
    value,
  ) + 'k'
function Trend({ values, mode }: { values: number[]; mode: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current?.getContext('2d')
    if (!c) return
    const w = 560,
      h = 155,
      baseline = 135,
      max = Math.max(1, ...values),
      x = (i: number) => 20 + (i * (w - 40)) / Math.max(1, values.length - 1),
      y = (v: number) => baseline - (v / max) * (baseline - 20)
    c.clearRect(0, 0, w, h)
    c.strokeStyle = '#e0e3e8'
    c.lineWidth = 1
    for (let line = 15; line <= baseline; line += 40) {
      c.beginPath()
      c.moveTo(0, line)
      c.lineTo(w, line)
      c.stroke()
    }
    if (mode === 'Bars') {
      const slot = w / values.length
      values.forEach((v, i) => {
        c.fillStyle = '#8071b4'
        c.fillRect(i * slot + slot * 0.2, y(v), slot * 0.6, baseline - y(v))
      })
      return
    }
    const fill = c.createLinearGradient(0, 15, 0, baseline)
    fill.addColorStop(0, '#c9c5ec')
    fill.addColorStop(1, '#f9f8fc')
    c.beginPath()
    c.moveTo(x(0), baseline)
    values.forEach((v, i) => c.lineTo(x(i), y(v)))
    c.lineTo(x(values.length - 1), baseline)
    c.closePath()
    c.fillStyle = fill
    c.fill()
    c.beginPath()
    values.forEach((v, i) => (i ? c.lineTo(x(i), y(v)) : c.moveTo(x(i), y(v))))
    c.strokeStyle = '#635394'
    c.lineWidth = 3
    c.stroke()
    for (let i = 0; i < values.length; i++) {
      c.beginPath()
      c.arc(x(i), y(values[i]), 3.5, 0, Math.PI * 2)
      c.fillStyle = '#635394'
      c.fill()
    }
  }, [values, mode])
  return (
    <canvas
      width={560}
      height={155}
      aria-label={mode + ' chart of monthly burn in thousands: ' + values.join(', ')}
      role="img"
      ref={ref}
    />
  )
}
export function DataBars() {
  const [rows, setRows] = useState<Month[]>(initial),
    [mode, setMode] = useState('Trend'),
    [open, setOpen] = useState(true),
    [month, setMonth] = useState(1),
    [cash, setCash] = useState(45)
  const revenues = rows.reduce((s, r) => s + Number(r.income), 0),
    costs = rows.reduce((s, r) => s + Number(r.value), 0),
    burn = rows.map((r) => Math.max(0, Number(r.value) - Number(r.income))),
    average = Math.max(0, (costs - revenues) / rows.length),
    active = rows.find((r) => r.id === month) ?? rows[0]
  function edit(id: number, key: keyof Omit<Month, 'id'>, value: string) {
    setRows(rows.map((r) => (r.id === id ? { ...r, [key]: value } : r)))
  }
  return (
    <Workbench>
      <div className="art-analysis">
        <aside className="art-analysis-chat">
          <small>Studio finance</small>
          <blockquote>How has the print room's monthly burn changed over the past six months?</blockquote>
          <p>Income, operating costs and cash runway are ready to inspect.</p>
          <Button variant="outline" onClick={() => setOpen(true)}>Open chart artifact</Button>
        </aside>
        {open && (
          <section className="art-finance" aria-label="Chart preview">
            <header className="art-artifact-head">
              <h2>Studio cost analysis</h2>
              <Button variant="ghost" aria-label="Close chart" onClick={() => setOpen(false)}>
                ×
              </Button>
            </header>
            <div className="art-kpis">
              {[
                ['Income', revenues],
                ['Expenses', costs],
                ['Net', revenues - costs],
              ].map(([k, v]) => (
                <div key={k}>
                  <strong>{amount(Number(v))}</strong>
                  <small>{k}</small>
                </div>
              ))}
            </div>
            <div className="art-pane-head">
              <h3>Monthly burn</h3>
              <div className="art-toolbar" aria-label="Chart type">
                {['Trend', 'Bars'].map((m) => (
                  <Button variant="ghost" key={m} aria-pressed={m === mode} onClick={() => setMode(m)}>
                    {m}
                  </Button>
                ))}
              </div>
            </div>
            <Trend values={burn} mode={mode} />
            <div className="art-months">
              {rows.map((r) => (
                <Button variant="ghost" key={r.id} aria-pressed={active.id === r.id} onClick={() => setMonth(r.id)}>
                  {r.label || 'Untitled'}
                </Button>
              ))}
            </div>
            <div className="art-kpis">
              <div>
                <strong>{amount(Math.max(0, +active.value - Number(active.income)))}</strong>
                <small>{active.label} burn</small>
              </div>
              <div>
                <strong>{amount(average)}</strong>
                <small>Average burn</small>
              </div>
              <div>
                <strong>{average ? (cash / average).toFixed(1) + ' mo' : 'Self-funded'}</strong>
                <small>Estimated runway</small>
              </div>
            </div>
            <details>
              <summary>Chart data · {rows.length} months</summary>
              <label>
                Cash reserve ($k)
                <Input
                  type="number"
                  min={0}
                  value={cash}
                  onChange={(e) => setCash(Math.max(0, Number(e.target.value)))}
                />
              </label>
              <small>Period · Income ($k) · Expense ($k)</small>
              {rows.map((r, i) => (
                <div className="art-finance-edit" key={r.id}>
                  <Input
                    aria-label={'Label for row ' + (i + 1)}
                    value={r.label}
                    maxLength={30}
                    onChange={(e) => edit(r.id, 'label', e.target.value)}
                  />
                  {(['income', 'value'] as const).map((k) => (
                    <Input
                      key={k}
                      aria-label={(k === 'value' ? 'Value' : 'Income') + ' for row ' + (i + 1)}
                      type="number"
                      min={0}
                      max={1000000}
                      value={r[k]}
                      onChange={(e) => {
                        if (e.target.value === '' || e.target.validity.valid) edit(r.id, k, e.target.value)
                      }}
                    />
                  ))}
                  <Button variant="ghost"
                    disabled={rows.length === 1}
                    aria-label={'Remove row ' + (i + 1)}
                    onClick={() => setRows(rows.filter((s) => s.id !== r.id))}
                  >
                    −
                  </Button>
                </div>
              ))}
              <Button variant="outline"
                disabled={rows.length >= 10}
                onClick={() =>
                  setRows([
                    ...rows,
                    {
                      id: Math.max(...rows.map((r) => r.id)) + 1,
                      label: 'New row',
                      income: '0',
                      value: '0',
                    },
                  ])
                }
              >
                Add row
              </Button>
            </details>
            <Download
              label="Export CSV"
              name="chart.csv"
              mime="text/csv"
              text={serializeTable(
                [
                  ['Period', 'Income ($k)', 'Expense ($k)'],
                  ...rows.map((r) => [r.label, r.income || '0', r.value || '0']),
                ],
                'csv',
              )}
            />
          </section>
        )}
      </div>
    </Workbench>
  )
}
