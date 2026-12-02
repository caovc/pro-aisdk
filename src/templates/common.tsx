import type { ReactNode } from 'react'
import { Card, CardHeader } from '../ui/card'
import { Badge } from '../ui/badge'
import './templates.css'

export function Template({ title, label, children }: {title: string; label: string; children: ReactNode}) {
  return <Card role="region" className="lab-template" aria-label={title}>
    <CardHeader className="lab-mast"><strong>{title}</strong><Badge variant="outline">{label}</Badge></CardHeader>
    {children}
  </Card>
}

export function downloadText(filename: string, text: string, mime = 'text/markdown') {
  const url = URL.createObjectURL(new Blob([text], { type: mime + ';charset=utf-8' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
