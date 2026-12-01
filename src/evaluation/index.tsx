import type { DemoEntry } from '../catalog-types'
import { Workbench } from './Workbench'
import './evaluation.css'

const scenarios = [
  ['eval-case-editor','Answer casebook','Edit expected and candidate answers and inspect their measured overlap.','cases'],
  ['eval-criteria-editor','Evaluation thresholds','Tune content and time constraints and see which examples still pass.','rules'],
  ['eval-scorecard','Quality scorecard','Review accuracy and latency failures on a small local evaluation set.','report'],
  ['change-impact','Policy impact','Compare baseline outcomes against a proposed evaluation policy.','compare'],
] as const
export const evaluationEntries: DemoEntry[] = scenarios.map(([id,title,description,view]) => ({
  id,title,description,Demo:()=> <Workbench view={view}/>,
  usage: `import { Workbench } from './evaluation/Workbench'\n\n<Workbench view="${view}" />`,
}))
