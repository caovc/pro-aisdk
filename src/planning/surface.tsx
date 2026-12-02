import { Card, CardContent, CardHeader, CardTitle } from '../ui/card'
import type { ReactNode } from 'react'

export function PlanningPanel({ title, meta, children }: { title: string; meta: string; children: ReactNode }) {
  return <Card asChild><section className="fwp-panel" aria-label={title}>
    <CardHeader asChild><header className="fwp-header"><CardTitle asChild><h3>{title}</h3></CardTitle><span>{meta}</span></header></CardHeader>
    <CardContent className="fwp-content">{children}</CardContent>
  </section></Card>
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
