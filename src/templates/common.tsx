import type { ReactNode } from 'react'
import './templates.css'

export function Template({ title, label, children }: {title: string; label: string; children: ReactNode}) {
  return <section className="lab-template" aria-label={title}>
    <header className="lab-mast"><strong>{title}</strong><span>{label}</span></header>
    {children}
  </section>
}

export function downloadText(filename: string, text: string, mime = 'text/markdown') {
  const url = URL.createObjectURL(new Blob([text], { type: mime + ';charset=utf-8' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
