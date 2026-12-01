import type { DemoEntry } from '../catalog-types'
import { CustomInstructions } from './CustomInstructions'
import { GhostCompletion, InlinePrompt, SelectionActions } from './EditingDesk'
import { DocumentHistory, ProseDiff } from './RevisionDesk'

export const writingEntries: DemoEntry[] = [
  {
    id: 'document-history', title: 'Document history',
    description: 'Save draft revisions, inspect their differences and restore an earlier version.',
    Demo: DocumentHistory, usage: 'import { DocumentHistory } from "./writing/RevisionDesk"\n\n<DocumentHistory />',
  },
  {
    id: 'prose-diff', title: 'Prose diff',
    description: 'Compare editable passages and follow additions and deletions at word level.',
    Demo: ProseDiff, usage: 'import { ProseDiff } from "./writing/RevisionDesk"\n\n<ProseDiff />',
  },
  {
    id: 'selection-actions', title: 'Selection actions',
    description: 'Preview and apply a local rewrite to one passage while preserving the surrounding draft.',
    Demo: SelectionActions, usage: 'import { SelectionActions } from "./writing/EditingDesk"\n\n<SelectionActions />',
  },
  {
    id: 'inline-prompt', title: 'Inline prompt',
    description: 'Enter an instruction for a selected passage or insert text at the cursor.',
    Demo: InlinePrompt, usage: 'import { InlinePrompt } from "./writing/EditingDesk"\n\n<InlinePrompt />',
  },
  {
    id: 'ghost-completion', title: 'Ghost completion',
    description: 'Review a continuation in the editor, then accept, dismiss or undo it.',
    Demo: GhostCompletion, usage: 'import { GhostCompletion } from "./writing/EditingDesk"\n\n<GhostCompletion />',
  },
  {
    id: 'custom-instructions', title: 'Custom instructions',
    description: 'Save tone, audience and format preferences, then inspect the instructions they produce.',
    Demo: CustomInstructions, usage: 'import { CustomInstructions } from "./writing/CustomInstructions"\n\n<CustomInstructions />',
  },
]
