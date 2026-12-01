import type {DemoEntry} from '../catalog-types'
import {ConfidenceRouter,CompositeScorecard,CandidateJudge,OutputVerifier,LoopBreaker,EmailTags,EntityResolution,TableQuery} from './DecisionDemos'

export const decisionEntries:DemoEntry[]=[
  {id:'confidence-router',title:'Confidence router',description:'Route requests by weighted vocabulary evidence, with abstention on weak or tied signals.',Demo:ConfidenceRouter},
  {id:'composite-scorecard',title:'Composite scorecard',description:'Balance grounding, clarity and coverage with adjustable evaluator weights.',Demo:CompositeScorecard},
  {id:'best-of-n-judge',title:'Candidate judge',description:'Rank candidate responses with a local rubric for term coverage and brevity.',Demo:CandidateJudge},
  {id:'output-verifier',title:'Output verifier',description:'Validate a JSON answer, confidence interval and source identifiers as you edit.',Demo:OutputVerifier},
  {id:'loop-breaker',title:'Loop breaker',description:'Pause a tool trace when a cycle repeats or the execution budget runs out.',Demo:LoopBreaker},
  {id:'email-tags',title:'Email classifier',description:'Assign multiple inbox tags using subject and body evidence.',Demo:EmailTags},
  {id:'entity-resolution',title:'Entity matching',description:'Identify similar organization names for duplicate review.',Demo:EntityResolution},
  {id:'table-query',title:'Stock table query',description:'Filter and rank inventory rows before totaling their stock value.',Demo:TableQuery},
]
