import type { DemoEntry } from '../catalog-types'
import { Workbench } from './Workbench'
import './evaluation.css'

const scenarios = [
  ['eval-case-editor','Answer casebook','Edit prompts and answers, save revisions, and carry a casebook between runs.','cases'],
  ['eval-criteria-editor','Evaluation thresholds','Weight judge ratings and word overlap, inspect the rubric, and set latency limits.','rules'],
  ['eval-scorecard','Quality scorecard','Inspect per-case measurements and rerun the saved dataset.','report'],
  ['change-impact','Policy impact','Compare two recorded runs on matching cases and inspect the pass-rate interval.','compare'],
] as const
export const evaluationEntries: DemoEntry[] = scenarios.map(([id,title,description,view]) => ({
  id,title,description,Demo:()=> <Workbench view={view}/>,
  usage: `import { Workbench } from './evaluation/Workbench'\n\n<Workbench view="${view}" />`,
}))
