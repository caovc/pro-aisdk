import { appliedPatternEntries } from './applied-patterns'
import { artifactPatternEntries } from './artifact-patterns'
import { displayPatternEntries } from './display-patterns'
import { agentWorkspaceEntries } from './agent-workspace'
import { mediaPatternEntries } from './media-patterns'
import { workspacePatternEntries } from './workspace-patterns'
import { adminPatternEntries } from './admin-patterns'
import { agentUtilityEntries } from './agent-utilities'
import { approvalWorkflowEntries } from './approval-workflows'
import { imageInteractionEntries } from './image-interactions'
import { sessionUiEntries } from './sessions-ui'
import { chatPatternEntries } from './chat-patterns'
import { billingUiEntries } from './billing-ui'
import { subscriptionEntries } from './subscriptions'
import { toolLifecycleEntries } from './tool-lifecycle'
import { importEntries } from './imports'
import { writingEntries } from './writing'
import { agentControlEntries } from './agent-controls'
import { planningEntries } from './planning'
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
  { title: 'Blocks', entries: [...sourced(sdkEntries,'sdk'), ...sourced(blockEntries,'blocks'), ...sourced(artifactEntries,'artifacts'), ...sourced(liveEntries,'live'), ...sourced(decisionEntries,'decisions'), ...sourced(freeBlockEntries,'free-blocks'), ...sourced(planningEntries,'planning'), ...sourced(agentControlEntries,'agent-controls'), ...sourced(toolLifecycleEntries,'tool-lifecycle'), ...sourced(chatPatternEntries,'chat-patterns'), ...sourced(approvalWorkflowEntries,'approval-workflows'), ...sourced(agentUtilityEntries,'agent-utilities'), ...sourced(mediaPatternEntries,'media-patterns'), ...sourced(artifactPatternEntries,'artifact-patterns'), ...sourced(appliedPatternEntries,'applied-patterns')] },
  { title: 'Components', entries: [...sourced(componentEntries,'components'), ...sourced(evaluationEntries,'evaluation'), ...sourced(freeEntries,'free'), ...sourced(telemetryEntries,'observability'), ...sourced(recordingEntries,'recordings'), ...sourced(membershipEntries,'workspace-members'), ...sourced(writingEntries,'writing'), ...sourced(importEntries,'imports'), ...sourced(subscriptionEntries,'subscriptions'), ...sourced(billingUiEntries,'billing-ui'), ...sourced(sessionUiEntries,'sessions-ui'), ...sourced(imageInteractionEntries,'image-interactions'), ...sourced(adminPatternEntries,'admin-patterns'), ...sourced(workspacePatternEntries,'workspace-patterns'), ...sourced(agentWorkspaceEntries,'agent-workspace'), ...sourced(displayPatternEntries,'display-patterns')] },
  { title: 'Templates', entries: sourced(templateEntries,'templates') },
]

export const catalog = groups.flatMap(group => group.entries.map(entry => ({
  ...entry, group: group.title, kind: group.title.slice(0, -1),
})))
export type CatalogEntry = typeof catalog[number]
