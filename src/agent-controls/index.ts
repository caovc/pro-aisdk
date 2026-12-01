import type { DemoEntry } from '../catalog-types'
import { ArrayOutput, ChoiceOutput, CustomerContext, HistoryWindow, StopRules, ToolContext } from './Demos'

export const agentControlEntries: DemoEntry[] = [
  {id:'agent-api-loop-control-stop-when', title:'Agent stop rules', description:'Compare a tool milestone and a step budget on the same print review loop.', Demo:StopRules, usage:'await runStopLoop(4, true)'},
  {id:'agent-api-prepare-step-trim-messages', title:'Agent history window', description:'Review the actual model input before and after a tool call as the retained turn count changes.', Demo:HistoryWindow, usage:'await runHistoryWindow(2)'},
  {id:'agent-api-call-options-customer-context', title:'Customer call options', description:'Use a customer account to prepare model instructions for the current service request.', Demo:CustomerContext, usage:"await runCustomer('studio', 'Review the proof')"},
  {id:'agent-api-structured-agent-output-choice', title:'Validated choices', description:'Route a note into a defined set of lanes and inspect an out-of-range response.', Demo:ChoiceOutput, usage:"await runChoice('Ship the proofs')"},
  {id:'agent-api-structured-agent-output-array', title:'Validated work orders', description:'Turn each line of a brief into a typed work item and test array validation.', Demo:ArrayOutput, usage:"await runArray('Cut stock\\nFold proof')"},
  {id:'tool-api-context', title:'Tool execution context', description:'Read different workshop schedules with the same tool arguments and different execution context.', Demo:ToolContext, usage:"await runToolContext('bindery')"},
]
