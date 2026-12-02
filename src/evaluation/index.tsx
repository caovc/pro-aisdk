import type { DemoEntry } from '../catalog-types'
import { Workbench } from './Workbench'
import './evaluation.css'

const scenarios = [
  ['eval-case-editor','Answer casebook','Edit prompts and answers, save revisions, and carry a casebook between runs.','cases'],
  ['eval-criteria-editor','Evaluation thresholds','Define judge questions, score their answers and export a reusable SDK rubric.','rules'],
  ['eval-scorecard','Quality scorecard','Review fixed and regressed cases, judge reasons and averages for each criterion.','report'],
  ['change-impact','Policy impact','Compare paired measurements and feedback, inspect confidence intervals and export a release decision.','compare'],
] as const
export const evaluationEntries: DemoEntry[] = scenarios.map(([id,title,description,view]) => ({
  id,title,description,Demo:()=> <Workbench view={view}/>,
  usage: `import { Workbench } from './evaluation/Workbench'\n\n<Workbench view="${view}" />`,
}))
