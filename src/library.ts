import { membershipEntries } from './workspace-members'
import { recordingEntries } from './recordings'
import { telemetryEntries } from './observability'
import { decisionEntries } from './decisions'
import { freeBlockEntries } from './free-blocks'
import { freeEntries } from './free'
import { sdkEntries } from './sdk'
import { liveEntries } from './live'
import { artifactEntries } from './artifacts'
import { componentEntries } from './components'
import { blockEntries } from './blocks'
import { evaluationEntries } from './evaluation'
import { templateEntries } from './templates'
import type { DemoEntry } from './catalog-types'

function sourced(entries: DemoEntry[], directory: string) {
  return entries.map(entry => ({...entry, directory}))
}
export const groups = [
  { title: 'Blocks', entries: [...sourced(sdkEntries,'sdk'), ...sourced(blockEntries,'blocks'), ...sourced(artifactEntries,'artifacts'), ...sourced(liveEntries,'live'), ...sourced(decisionEntries,'decisions'), ...sourced(freeBlockEntries,'free-blocks')] },
  { title: 'Components', entries: [...sourced(componentEntries,'components'), ...sourced(evaluationEntries,'evaluation'), ...sourced(freeEntries,'free'), ...sourced(telemetryEntries,'observability'), ...sourced(recordingEntries,'recordings'), ...sourced(membershipEntries,'workspace-members')] },
  { title: 'Templates', entries: sourced(templateEntries,'templates') },
]

export const catalog = groups.flatMap(group => group.entries.map(entry => ({
  ...entry, group: group.title, kind: group.title.slice(0, -1),
})))
export type CatalogEntry = typeof catalog[number]
