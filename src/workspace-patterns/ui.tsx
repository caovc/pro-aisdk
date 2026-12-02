import { Card as Surface, CardHeader, CardTitle } from '../ui/card'
import { Button } from '../ui/button'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'

export function useLocal<T>(name: string, initial: T) {
  const key = 'fieldwork:workspace:v1:' + name
  const [value, setValue] = useState<T>(() => {
    try {
      const stored = localStorage.getItem(key)
      if (!stored) return initial
      const parsed: unknown = JSON.parse(stored)
      if (parsed === null || typeof parsed !== typeof initial || Array.isArray(initial) !== Array.isArray(parsed)) return initial
      return parsed as T
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* The preview remains usable without storage. */ }
  }, [key, value])
  return [value, setValue] as const
}

export function Card({ title, children, tools, wide = false, name, className = '' }: {
  title: string
  children: ReactNode
  tools?: ReactNode
  wide?: boolean
  name?: string
  className?: string
}) {
  return <Surface asChild><section className={`fww-card fww-stack ${wide ? 'fww-wide' : ''} ${className}`} aria-label={name ?? title}>
    <CardHeader asChild><header className="fww-row fww-between"><CardTitle asChild><strong className="fww-card-title">{title}</strong></CardTitle>{tools}</header></CardHeader>{children}
  </section></Surface>
}

export function Switch({ label, enabled, onChange, detail, disabled = false }: {
  label: string
  enabled: boolean
  onChange: (checked: boolean) => void
  detail?: string
  disabled?: boolean
}) {
  return <label className="fww-row fww-between fww-switch">
    <span><strong>{label}</strong>{detail ? <small>{detail}</small> : null}</span>
    <input type="checkbox" role="switch" checked={enabled} disabled={disabled} onChange={(event) => onChange(event.currentTarget.checked)} />
  </label>
}

export function Segments<T extends string>({ label, items, selected, onSelect }: {
  label: string; items: readonly T[]; selected: T; onSelect: (item: T) => void
}) {
  return <div className="fww-segments fww-row" role="group" aria-label={label}>
    {items.map((item) => <Button variant="ghost" type="button" key={item} aria-pressed={selected === item} onClick={() => onSelect(item)}>{item}</Button>)}
  </div>
}

export function downloadText(name: string, text: string, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function copyText(text: string) {
  try { await navigator.clipboard.writeText(text); return 'Copied.' } catch { return 'Clipboard unavailable.' }
}
