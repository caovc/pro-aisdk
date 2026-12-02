import type { ReactNode } from 'react'
import './images.css'

export function ImageDesk({ title, children, className = '' }: { title: string; children: ReactNode; className?: string }) {
  return <section className={'fwi-desk ' + className} aria-label={title}>
    <header className="fwi-head"><h3>{title}</h3></header>
    <div className="fwi-body">{children}</div>
  </section>
}

export function Controls({ label, children }: { label: string; children: ReactNode }) {
  return <div className="fwi-controls" role="group" aria-label={label}>{children}</div>
}

export function Status({ children }: { children: ReactNode }) {
  return <p role="status" className="fwi-status">{children}</p>
}
