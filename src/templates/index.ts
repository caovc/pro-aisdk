import type { DemoEntry } from '../catalog-types'
import { ResearchNotebook } from './ResearchNotebook'
import { SupportDesk } from './SupportDesk'
import { EditorialStudio } from './EditorialStudio'

import { SupplyShop } from './SupplyShop'
import { DispatchRoom } from './DispatchRoom'
import { KnowledgeWorkbench } from './KnowledgeWorkbench'
import { TeamChat } from './TeamChat'

export { SupplyShop, DispatchRoom, KnowledgeWorkbench, TeamChat, ResearchNotebook, SupportDesk, EditorialStudio }

export const templateEntries: DemoEntry[] = [
  { id: 'supply-shop', title: 'Supply shop', description: 'Filter supplies by activity, adjust a shared cart and export an itemized estimate.', Demo: SupplyShop, usage: '<SupplyShop />' },
  { id: 'dispatch-room', title: 'Dispatch room', description: 'Pass a brief through planner, writer and human review steps, then export the handoff.', Demo: DispatchRoom, usage: '<DispatchRoom />' },
  { id: 'knowledge-workbench', title: 'Knowledge workbench', description: 'Configure agents, index local documents and test answers against cited passages.', Demo: KnowledgeWorkbench, usage: '<KnowledgeWorkbench />' },
  { id: 'team-chat', title: 'Team chat', description: 'Switch local profiles and workspaces, then edit and export artifacts from individual replies.', Demo: TeamChat, usage: '<TeamChat />' },
  { id: 'research-notebook', title: 'Research notebook', description: 'Search field notes, edit suggested findings and export a brief with source citations.', Demo: ResearchNotebook, usage: '<ResearchNotebook />' },
  { id: 'support-desk', title: 'Support desk', description: 'Review incoming cases, draft replies from a handbook and resolve or reopen each case.', Demo: SupportDesk, usage: '<SupportDesk />' },
  { id: 'editorial-studio', title: 'Editorial studio', description: 'Turn a writing brief into an editable outline, then revise and download a manuscript.', Demo: EditorialStudio, usage: '<EditorialStudio />' },
]
