import type { DemoEntry } from '../catalog-types'
import { DynamicRegistration, InputHooks, PreliminaryResults, RepairCall } from './Demos'

export const toolLifecycleEntries: DemoEntry[] = [
  {id:'tool-api-input-lifecycle-hooks',title:'Tool input lifecycle',description:'Change the chunk size and inspect each callback before the label tool executes.',Demo:InputHooks,usage:"await runInputHooks('Proof A', 8)"},
  {id:'tool-api-preliminary-tool-results',title:'Preliminary tool results',description:'Track each provisional proof check until the tool stream commits its final result.',Demo:PreliminaryResults,usage:'await runPreliminary(3, event => console.log(event))'},
  {id:'tool-api-tool-call-repair',title:'Tool call repair',description:'Repair a numeric model argument and inspect whether the reservation tool was allowed to run.',Demo:RepairCall,usage:"await runRepair('12', true)"},
  {id:'tool-api-dynamic-tool',title:'Dynamic tool registration',description:'Register one label transformation at runtime and inspect the dynamic tool result.',Demo:DynamicRegistration,usage:"await runDynamic('initials', 'Quiet paper studio')"},
]
