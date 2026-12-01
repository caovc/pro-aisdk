import type { ComponentType } from 'react'

export interface DemoEntry {
  id: string
  title: string
  description: string
  Demo: ComponentType
  usage?: string
}
