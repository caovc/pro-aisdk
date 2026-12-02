import type { DemoEntry } from '../catalog-types'
import { DynamicRegistration, InputHooks, PreliminaryResults, RepairCall } from './Demos'

export const toolLifecycleEntries: DemoEntry[] = [
  {id:'tool-api-input-lifecycle-hooks',title:'Tool input lifecycle',description:'Inspect live SDK callbacks, interrupt a streamed label and retry after a malformed HTTP frame.',Demo:InputHooks,usage:"await runInputHooks('Proof A', 8)"},
  {id:'tool-api-preliminary-tool-results',title:'Preliminary tool results',description:'Track provisional proof checks, resume after a reload and inspect the final SDK result.',Demo:PreliminaryResults,usage:'await runPreliminary(3, event => console.log(event))'},
  {id:'tool-api-tool-call-repair',title:'Tool call repair',description:'Inspect raw model JSON, permitted repairs and the reservation tool’s actual execution count.',Demo:RepairCall,usage:"await runRepair('12', true)"},
  {id:'tool-api-dynamic-tool',title:'Dynamic tool registration',description:'Compare two registered schemas and execute a discovered label tool through the local HTTP catalog.',Demo:DynamicRegistration,usage:"await runDynamic('initials', 'Quiet paper studio')"},
]
