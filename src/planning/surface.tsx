import type { ReactNode } from 'react'

export function PlanningPanel({ title, meta, children }: { title: string; meta: string; children: ReactNode }) {
  return <section className="fwp-panel" aria-label={title}>
    <header className="fwp-header"><h3>{title}</h3><span>{meta}</span></header>
    <div className="fwp-content">{children}</div>
  </section>
}

export function savePlanMarkdown(title: string, steps: { title: string; done: boolean }[]) {
  const lines = [`# ${title}`, '', ...steps.map(step => `- [${step.done ? 'x' : ' '}] ${step.title}`)]
  const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/markdown' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = 'work-plan.md'
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
