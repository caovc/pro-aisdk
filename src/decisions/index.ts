import type {DemoEntry} from '../catalog-types'
import {ConfidenceRouter,CompositeScorecard,CandidateJudge,OutputVerifier,LoopBreaker,EmailTags,EntityResolution,TableQuery} from './DecisionDemos'

export const decisionEntries:DemoEntry[]=[
  {id:'confidence-router',title:'Confidence router',description:'Route requests by weighted vocabulary evidence, with abstention on weak or tied signals.',Demo:ConfidenceRouter},
  {id:'composite-scorecard',title:'Composite scorecard',description:'Balance grounding, clarity and coverage with adjustable evaluator weights.',Demo:CompositeScorecard},
  {id:'best-of-n-judge',title:'Candidate judge',description:'Rank candidate responses with a local rubric for term coverage and brevity.',Demo:CandidateJudge},
  {id:'output-verifier',title:'Output verifier',description:'Check a proposed answer against its cited passage, confidence threshold and user question.',Demo:OutputVerifier},
  {id:'loop-breaker',title:'Loop breaker',description:'Retrieve supporting facts until a coverage target or lookup limit stops the run, or inspect a tool trace.',Demo:LoopBreaker},
  {id:'email-tags',title:'Email classifier',description:'Assign multiple inbox tags using subject and body evidence.',Demo:EmailTags},
  {id:'entity-resolution',title:'Entity matching',description:'Reconcile statement lines against merchants, review refunds and compare duplicate organization names.',Demo:EntityResolution},
  {id:'table-query',title:'Table query',description:'Search vendor amounts and dates by phrase, rank matching records or inspect a stock table.',Demo:TableQuery},
]
