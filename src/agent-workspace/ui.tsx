import { Card, CardHeader } from '../ui/card'
import { Button } from '../ui/button'
import { cloneElement, useEffect, useId, useState, type ReactElement, type ReactNode } from 'react'
import './workspace.css'

export function Panel({
  title,
  aside,
  children,
  wide = false,
}: {
  title: string
  aside?: ReactNode
  children: ReactNode
  wide?: boolean
}) {
  return (
    <Card role="article" className={'aw-panel' + (wide ? ' aw-wide' : '')}>
      <CardHeader>
        <h3>{title}</h3>
        {aside}
      </CardHeader>
      {children}
    </Card>
  )
}
export function Segments<T extends string>({
  disabled = false,
  values,
  value,
  onChange,
  label,
}: {
  disabled?: boolean
  values: readonly T[]
  value: T
  onChange: (value: T) => void
  label: string
}) {
  return (
    <div className="aw-segments" role="group" aria-label={label}>
      {values.map((item) => (
        <Button size="sm" variant="outline" key={item} disabled={disabled} type="button" aria-pressed={value === item} onClick={() => onChange(item)}>
          {item}
        </Button>
      ))}
    </div>
  )
}
export function Toggle({ label, on, change }: { label: string; on: boolean; change: () => void }) {
  return (
    <Button size="sm" variant="outline"
      className="aw-toggle"
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={on}
      onClick={change}
    >
      <span />
    </Button>
  )
}
export function Output({ value }: { value: unknown }) {
  return (
    <pre className="aw-output" tabIndex={0}>
      {JSON.stringify(value, null, 2)}
    </pre>
  )
}
export function Field({ label, children }: { label: string; children: ReactElement<{ id?: string }> }) {
  const id = useId()
  return (
    <div className="aw-field">
      <label htmlFor={id}>{label}</label>
      {cloneElement(children, { id })}
    </div>
  )
}
export function usePlayback(steps: number, delay = 450) {
  const [index, setIndex] = useState(-1)
  const [playing, setPlaying] = useState(false)
  useEffect(() => {
    if (!playing) return
    const timer = window.setTimeout(() => {
      if (index < steps - 1) setIndex(index + 1)
      else setPlaying(false)
    }, delay)
    return () => clearTimeout(timer)
  }, [index, playing, steps, delay])
  return {
    index,
    playing,
    start: (from = 0) => {
      setIndex(from)
      setPlaying(true)
    },
    stop: () => setPlaying(false),
    reset: () => {
      setIndex(-1)
      setPlaying(false)
    },
  }
}
export function Spark({ values, label }: { values: number[]; label: string }) {
  const id = useId()
  const max = Math.max(...values, 1)
  return (
    <div className="aw-spark" role="img" aria-labelledby={id}>
      <span id={id} className="aw-sr">
        {label}: {values.join(', ')}
      </span>
      {values.map((n, i) => (
        <i key={i} title={String(n)} style={{ height: Math.max(7, Math.round((100 * n) / max)) + '%' }} />
      ))}
    </div>
  )
}
