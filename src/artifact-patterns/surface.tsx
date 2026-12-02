import type { ReactNode } from 'react'
import { Card, CardHeader, CardContent } from '../ui/card'
import './artifacts.css'

export function Artifact({ title, children, workspace }: { title: string; children: ReactNode; workspace?: boolean }) {
  return <Card role="region" size="sm" data-workspace={workspace || undefined} className="fwt-artifact" aria-label={title}>
    <CardHeader className="fwt-head"><h3>{title}</h3></CardHeader>
    <CardContent className="fwt-content">{children}</CardContent>
  </Card>
}
