import type { ReactNode } from 'react'

export function Notebook({ title, context, children }: { title: string; context: string; children: ReactNode }) {
  return <section className="fwo-notebook" aria-label={title}>
    <header className="fwo-mast"><h3>{title}</h3><span>{context}</span></header>
    <div className="fwo-content">{children}</div>
  </section>
}

export function downloadJson(filename: string, value: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
