import { Card, CardHeader, CardTitle } from '../ui/card'
import { Button } from '../ui/button'
import { useState } from 'react'
import type { ReactNode, ComponentType } from 'react'
import type { DemoEntry } from '../catalog-types'
import './admin.css'

export function Panel({
  title,
  aside,
  children,
}: {
  title: string
  aside?: ReactNode
  children: ReactNode
}) {
  return (
    <Card asChild><section className="adm" aria-label={title}>
      <CardHeader asChild><header>
        <CardTitle asChild><h3>{title}</h3></CardTitle>
        {aside}
      </header></CardHeader>
      {children}
    </section></Card>
  )
}
export function Tabs({
  values,
  value,
  onChange,
  label = 'Scenario',
}: {
  values: readonly string[]
  value: string
  onChange: (v: string) => void
  label?: string
}) {
  return (
    <div className="adm-tabs" role="group" aria-label={label}>
      {values.map((v) => (
        <Button variant="ghost" key={v} aria-pressed={v === value} onClick={() => onChange(v)}>
          {v}
        </Button>
      ))}
    </div>
  )
}
export function Row({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <div className="adm-row">
      <span>{left}</span>
      <span>{right}</span>
    </div>
  )
}
export function Copy({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [done, setDone] = useState('')
  return (
    <>
      <Button variant="outline"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text)
            setDone('Copied')
          } catch {
            setDone(text)
          }
        }}
      >
        {label}
      </Button>
      {done && <small role="status">{done}</small>}
    </>
  )
}
export function download(name: string, content: string) {
  const href = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = href
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(href), 1000)
}
export function entry(
  id: string,
  title: string,
  description: string,
  name: string,
  Demo: ComponentType,
): DemoEntry {
  return {
    id,
    title,
    description,
    Demo,
    usage: 'import { ' + name + ' } from "./admin-patterns"\n\n<' + name + ' />',
  }
}
export const money = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)
