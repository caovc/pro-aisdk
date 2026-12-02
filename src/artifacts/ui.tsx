import { Textarea } from '../ui/textarea'
import { Button } from '../ui/button'
import type { ReactNode } from 'react'
import { useId } from 'react'
import './artifacts.css'

export function Field({title, value, onChange, rows = 4, maxLength = 12000}: {title: string, value: string, onChange: (next: string) => void, rows?: number, maxLength?: number}) {
  const id = useId()
  return <div className="art-field"><label htmlFor={id}>{title}</label><Textarea id={id} maxLength={maxLength} rows={rows} value={value} onChange={event => onChange(event.target.value)} /></div>
}
export function Workbench({children}: {children: ReactNode}) {
  return <section className="art-workbench">{children}</section>
}

export function Download({name,text,mime = 'text/plain',label}: {name: string, text: string, mime?: string, label: string}) {
  function download() {
    const url = URL.createObjectURL(new Blob([text], { type: mime + ';charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = name
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return <Button variant="outline" type="button" onClick={download} disabled={!text}>{label}</Button>
}
