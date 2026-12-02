import type { ReactNode } from 'react'
import './artifacts.css'

export function Artifact({ title, children }: { title: string; children: ReactNode }) {
  return <section className="fwt-artifact" aria-label={title}>
    <header className="fwt-head"><h3>{title}</h3></header>
    <div className="fwt-content">{children}</div>
  </section>
}
